// Carga de datos iniciales con SQL, por módulos.
//
//   node prisma/seeds/seed.mjs                 todos los módulos del manifiesto, en orden
//   node prisma/seeds/seed.mjs productores     solo los módulos indicados
//
// El orden y los archivos de cada módulo están en seed.manifest.json. Cada
// módulo corre en una transacción: si un archivo falla, el módulo no deja
// cambios a medias. Los archivos se dividen en lotes con `GO`, como en SSMS.
// Los .sql deben ser idempotentes (MERGE / IF NOT EXISTS): el seed corre en
// cada arranque del contenedor.

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';

const DIRECTORIO = dirname(fileURLToPath(import.meta.url));

/**
 * Convierte la URL de Prisma para SQL Server en la configuración de `mssql`:
 * sqlserver://HOST[:PUERTO];database=DB;user=USR;password={CLAVE};encrypt=true;trustServerCertificate=true
 */
export function configDesdeUrl(url) {
  const m = /^sqlserver:\/\/([^;]+)(.*)$/i.exec(url ?? '');
  if (!m)
    throw new Error(
      'DATABASE_URL debe tener el formato sqlserver://HOST:PUERTO;database=…',
    );

  const [servidor, puerto] = m[1].split(':');
  const parametros = {};
  // Separa por ';' respetando valores entre llaves, que pueden contener ';'.
  for (const [, clave, valor] of m[2].matchAll(
    /;\s*([^=;]+)=(\{(?:[^}]|\}\})*\}|[^;]*)/g,
  )) {
    const limpio = valor.startsWith('{')
      ? valor.slice(1, -1).replaceAll('}}', '}')
      : valor;
    parametros[clave.trim().toLowerCase()] = limpio;
  }
  const verdadero = (v, porDefecto) =>
    v === undefined ? porDefecto : /^(true|yes|1)$/i.test(v);

  return {
    server: servidor,
    port: puerto ? Number(puerto) : 1433,
    database: parametros['database'] ?? parametros['initial catalog'],
    user: parametros['user'] ?? parametros['username'] ?? parametros['uid'],
    password: parametros['password'] ?? parametros['pwd'],
    options: {
      encrypt: verdadero(parametros['encrypt'], true),
      trustServerCertificate: verdadero(
        parametros['trustservercertificate'],
        false,
      ),
    },
  };
}

/** Divide un script en lotes por las líneas `GO`. */
export function dividirEnLotes(script) {
  return script
    .split(/^\s*GO\s*;?\s*$/im)
    .map((lote) => lote.trim())
    .filter((lote) => lote.length > 0);
}

async function leerManifiesto() {
  const texto = await readFile(join(DIRECTORIO, 'seed.manifest.json'), 'utf8');
  const modulos = JSON.parse(texto);
  if (
    !Array.isArray(modulos) ||
    modulos.some((m) => typeof m.module !== 'string' || !Array.isArray(m.files))
  ) {
    throw new Error(
      'seed.manifest.json debe ser una lista de { "module": string, "files": string[] }',
    );
  }
  return modulos;
}

async function ejecutarModulo(pool, { module: nombre, files }) {
  const transaccion = new sql.Transaction(pool);
  await transaccion.begin();
  try {
    for (const archivo of files) {
      const ruta = join(DIRECTORIO, nombre, archivo);
      const lotes = dividirEnLotes(await readFile(ruta, 'utf8'));
      for (const lote of lotes) {
        await new sql.Request(transaccion).batch(lote);
      }
      console.log(
        `  ✔ ${nombre}/${archivo} (${lotes.length} lote${lotes.length === 1 ? '' : 's'})`,
      );
    }
    await transaccion.commit();
  } catch (error) {
    await transaccion.rollback();
    throw new Error(`Falló el módulo "${nombre}": ${error.message}`, {
      cause: error,
    });
  }
}

async function main() {
  const solicitados = process.argv.slice(2);
  const manifiesto = await leerManifiesto();
  const desconocidos = solicitados.filter(
    (s) => !manifiesto.some((m) => m.module === s),
  );
  if (desconocidos.length > 0) {
    throw new Error(
      `Módulos que no están en seed.manifest.json: ${desconocidos.join(', ')}`,
    );
  }
  const modulos =
    solicitados.length > 0
      ? manifiesto.filter((m) => solicitados.includes(m.module))
      : manifiesto;

  const pool = await sql.connect(configDesdeUrl(process.env.DATABASE_URL));
  try {
    for (const modulo of modulos) {
      console.log(`Módulo ${modulo.module}`);
      await ejecutarModulo(pool, modulo);
    }
    console.log(`Seed completo: ${modulos.length} módulo(s).`);
  } finally {
    await pool.close();
  }
}

// Solo corre al invocarse directamente (permite importar las funciones en pruebas).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
