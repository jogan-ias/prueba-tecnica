// Medición de rendimiento de la API (sección 6 y 7 del enunciado).
//
//   GET  /recepciones: p95 <= 200 ms por página con 2.000 recepciones del día, páginas <= 30 KB
//   POST /recepciones: p95 <= 300 ms con 20 solicitudes concurrentes
//
// Requiere la API corriendo en API_URL contra una base de datos dedicada
// (app_perf): carga 2.000 recepciones del día con SQL antes de medir.
// La ejecuta perf/ejecutar.sh dentro de `docker compose run --rm backend-perf`.

import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import sql from 'mssql';
import { configDesdeUrl } from '../prisma/seeds/seed.mjs';

const API = process.env.API_URL ?? 'http://localhost:3000/api/v1';
const TOKEN = 'Bearer tok-svc-op01';
const RECEPCIONES_DEL_DIA = 2000;
/** El enunciado fija 20 concurrentes para POST; para GET, las 6 tablets de SVC. */
const CONCURRENCIA_POST = 20;
const CONCURRENCIA_GET = 6;
/** Informativo: GET con la misma carga que POST. */
const CONCURRENCIA_GET_ESTRES = 20;
const PETICIONES_GET = 400;
const PETICIONES_POST = 400;
const CALENTAMIENTO = 40;
const LIMITES = { getP95Ms: 200, postP95Ms: 300, paginaMaxBytes: 30 * 1024 };

/** Inicio del día actual en Colombia (UTC−5), en UTC. */
function inicioDelDiaColombia(ahora = new Date()) {
  const colombia = new Date(ahora.getTime() - 5 * 3600_000);
  return new Date(Date.UTC(colombia.getUTCFullYear(), colombia.getUTCMonth(), colombia.getUTCDate(), 5));
}

async function cargarRecepciones() {
  const pool = await sql.connect(configDesdeUrl(process.env.DATABASE_URL));
  try {
    const desde = inicioDelDiaColombia();
    // 2.000 recepciones del día en SVC, una cada 20 s desde las 00:00, con los
    // 6 productores y liquidaciones variadas (aceptadas y rechazadas).
    await pool
      .request()
      .input('desde', sql.DateTime2, desde)
      .input('n', sql.Int, RECEPCIONES_DEL_DIA).query(`
        SET NOCOUNT ON;
        WITH n AS (
          SELECT TOP (@n) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS i
          FROM sys.all_objects a CROSS JOIN sys.all_objects b
        ), p AS (
          SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 AS k FROM dbo.Productor
        )
        INSERT INTO dbo.Recepcion
          (id, claveIdempotencia, centro, operario, productorId, pesoBrutoKg, humedadPct,
           pesoLiquidableKg, precioReferenciaCopKg, valorAPagarCop, estado, fechaHoraPesaje, fechaHoraRegistro)
        SELECT NEWID(), CONVERT(VARCHAR(36), NEWID()), 'SVC', 'OP-SVC-01', p.id,
               50 + (n.i % 200), 6 + (n.i % 8),
               CASE WHEN 6 + (n.i % 8) > 12 THEN 0 ELSE 50 + (n.i % 200) END,
               15020,
               CASE WHEN 6 + (n.i % 8) > 12 THEN 0 ELSE (50 + (n.i % 200)) * 15020 END,
               CASE WHEN 6 + (n.i % 8) > 12 THEN 'RECHAZADA' ELSE 'ACEPTADA' END,
               DATEADD(SECOND, n.i * 20 - 60, @desde),
               DATEADD(SECOND, n.i * 20, @desde)
        FROM n JOIN p ON p.k = n.i % (SELECT COUNT(*) FROM p);
      `);
    const { recordset } = await pool
      .request()
      .input('desde', sql.DateTime2, desde)
      .query(`SELECT COUNT(*) AS total FROM dbo.Recepcion WHERE centro = 'SVC' AND fechaHoraRegistro >= @desde`);
    return recordset[0].total;
  } finally {
    await pool.close();
  }
}

const percentil = (ordenados, p) => ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)];

function resumir(nombre, muestras) {
  const tiempos = muestras.map((m) => m.ms).sort((a, b) => a - b);
  const bytes = muestras.map((m) => m.bytes);
  return {
    nombre,
    peticiones: muestras.length,
    errores: muestras.filter((m) => !m.ok).length,
    p50: +percentil(tiempos, 50).toFixed(1),
    p95: +percentil(tiempos, 95).toFixed(1),
    p99: +percentil(tiempos, 99).toFixed(1),
    max: +tiempos.at(-1).toFixed(1),
    bytesMax: Math.max(...bytes),
  };
}

/** Ejecuta `total` peticiones con `concurrencia` clientes simultáneos. */
async function carga(total, concurrencia, hacer) {
  const muestras = [];
  let siguiente = 0;
  const cliente = async () => {
    while (siguiente < total) {
      const i = siguiente++;
      const inicio = performance.now();
      const r = await hacer(i);
      const cuerpo = await r.arrayBuffer();
      muestras.push({ ms: performance.now() - inicio, bytes: cuerpo.byteLength, ok: r.ok });
    }
  };
  await Promise.all(Array.from({ length: concurrencia }, cliente));
  return muestras;
}

const paginas = Math.ceil(RECEPCIONES_DEL_DIA / 50);
const get = (i) =>
  fetch(`${API}/recepciones?pagina=${(i % paginas) + 1}&tamano=50`, { headers: { Authorization: TOKEN } });

const CEDULAS = ['1098765432', '91234518', '63450937', '1101203344', '37820116', '13567202'];
const post = (i) =>
  fetch(`${API}/recepciones`, {
    method: 'POST',
    headers: { Authorization: TOKEN, 'Idempotency-Key': randomUUID(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cedula_productor: CEDULAS[i % CEDULAS.length],
      peso_bruto_kg: 60 + (i % 100) + 0.25,
      humedad_pct: 6 + (i % 7) + 0.5,
      fecha_hora_pesaje: new Date(Date.now() - 60_000).toISOString(),
    }),
  });

async function main() {
  const total = await cargarRecepciones();
  console.log(`Recepciones del día en SVC: ${total}`);

  await carga(CALENTAMIENTO, CONCURRENCIA_POST, get);
  await carga(CALENTAMIENTO, CONCURRENCIA_POST, post);

  const resultadoGet = resumir(`GET /recepciones (tamano=50), ${CONCURRENCIA_GET} concurrentes`, await carga(PETICIONES_GET, CONCURRENCIA_GET, get));
  const estresGet = resumir(`GET /recepciones (tamano=50), ${CONCURRENCIA_GET_ESTRES} concurrentes (informativo)`, await carga(PETICIONES_GET, CONCURRENCIA_GET_ESTRES, get));
  const resultadoPost = resumir(`POST /recepciones, ${CONCURRENCIA_POST} concurrentes`, await carga(PETICIONES_POST, CONCURRENCIA_POST, post));

  const cumple = {
    get: resultadoGet.p95 <= LIMITES.getP95Ms && resultadoGet.errores === 0,
    pagina: resultadoGet.bytesMax <= LIMITES.paginaMaxBytes,
    post: resultadoPost.p95 <= LIMITES.postP95Ms && resultadoPost.errores === 0,
  };
  const ok = (v) => (v ? 'Cumple' : 'NO cumple');

  const informe = `# Medición de rendimiento

Fecha: ${new Date().toISOString()} · Recepciones del día en SVC: ${total} · Procesos de la API: ${process.env.API_WORKERS ?? 1}
Entorno: Docker Desktop local (API NestJS compilada, \`node dist/main\`, y SQL Server 2022 en contenedores).

| Endpoint | Peticiones | Errores | p50 (ms) | p95 (ms) | p99 (ms) | Máx (ms) | Página más pesada | Objetivo | Resultado |
|---|---|---|---|---|---|---|---|---|---|
| ${resultadoGet.nombre} | ${resultadoGet.peticiones} | ${resultadoGet.errores} | ${resultadoGet.p50} | ${resultadoGet.p95} | ${resultadoGet.p99} | ${resultadoGet.max} | ${(resultadoGet.bytesMax / 1024).toFixed(1)} KB | p95 ≤ ${LIMITES.getP95Ms} ms y ≤ 30 KB | ${ok(cumple.get)} · ${ok(cumple.pagina)} |
| ${estresGet.nombre} | ${estresGet.peticiones} | ${estresGet.errores} | ${estresGet.p50} | ${estresGet.p95} | ${estresGet.p99} | ${estresGet.max} | ${(estresGet.bytesMax / 1024).toFixed(1)} KB | — | Informativo |
| ${resultadoPost.nombre} | ${resultadoPost.peticiones} | ${resultadoPost.errores} | ${resultadoPost.p50} | ${resultadoPost.p95} | ${resultadoPost.p99} | ${resultadoPost.max} | — | p95 ≤ ${LIMITES.postP95Ms} ms | ${ok(cumple.post)} |

GET recorre las ${paginas} páginas de 50. Cada POST usa una clave de idempotencia nueva
(entregas distintas). Se descartan ${CALENTAMIENTO} peticiones de calentamiento por endpoint.
`;
  await writeFile(new URL('./resultado.md', import.meta.url), informe);
  console.log(informe);
  if (!Object.values(cumple).every(Boolean)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
