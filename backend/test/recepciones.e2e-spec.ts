import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/app.setup.js';
import { Reloj } from '../src/comun/reloj.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Hora de registro de las entregas de ejemplo (enunciado 4.1). */
const AHORA = new Date('2026-11-19T10:00:00-05:00');
const URL = '/api/v1/recepciones';
const SVC = 'Bearer tok-svc-op01';
const SVC_TARDE = 'Bearer tok-svc-op02';
const ECC = 'Bearer tok-ecc-op01';

let app: NestNodeApplication;
let prisma: PrismaService;

interface Envio {
  cuerpo?: unknown;
  token?: string;
  clave?: string;
}

function registrar({ cuerpo, token = SVC, clave = randomUUID() }: Envio) {
  return app.inject({
    method: 'POST',
    url: URL,
    headers: { authorization: token, 'idempotency-key': clave },
    payload: cuerpo as object,
  });
}

function listar(query: string, token = SVC) {
  return app.inject({
    method: 'GET',
    url: `${URL}?${query}`,
    headers: { authorization: token },
  });
}

const entrega = (
  cedula: string,
  peso: number,
  humedad: number,
  pesaje: string,
) => ({
  cedula_productor: cedula,
  peso_bruto_kg: peso,
  humedad_pct: humedad,
  fecha_hora_pesaje: pesaje,
});

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Reloj)
    .useValue({ ahora: () => new Date(AHORA) })
    .compile();
  app = configurarApp(
    modulo.createNestApplication<NestNodeApplication>(new NodeAdapter()),
  );
  await app.init();
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app.close();
});

describe('POST /api/v1/recepciones', () => {
  describe('entregas de ejemplo del 2026-11-19 en SVC', () => {
    it.each([
      [
        '1098765432',
        63.4,
        6.8,
        '2026-11-19T08:12:00-05:00',
        'PR-0101',
        'ACEPTADA',
        63.4,
        15020,
        952_268,
      ],
      [
        '91234518',
        120.0,
        9.5,
        '2026-11-19T09:40:00-05:00',
        'PR-0102',
        'ACEPTADA',
        116.77,
        15020,
        1_753_885,
      ],
      [
        '63450937',
        45.0,
        13.1,
        '2026-11-19T09:55:00-05:00',
        'PR-0103',
        'RECHAZADA',
        0,
        15020,
        0,
      ],
      [
        '1101203344',
        80.0,
        7.0,
        '2026-11-19T05:40:00-05:00',
        'PR-0104',
        'ACEPTADA',
        80,
        15150,
        1_212_000,
      ],
      [
        '37820116',
        250.5,
        12.0,
        '2026-11-18T16:30:00-05:00',
        'PR-0105',
        'ACEPTADA',
        237.03,
        15150,
        3_591_005,
      ],
    ])(
      '%s',
      async (
        cedula,
        peso,
        humedad,
        pesaje,
        codigo,
        estado,
        liquidable,
        precio,
        valor,
      ) => {
        const r = await registrar({
          cuerpo: entrega(cedula, peso, humedad, pesaje),
        });

        expect(r.statusCode).toBe(201);
        const cuerpo = r.json();
        expect(cuerpo).toEqual({
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          productor: {
            codigo,
            nombre: expect.any(String),
            cedula_enmascarada: `XXXX${cedula.slice(-4)}`,
          },
          peso_bruto_kg: peso,
          humedad_pct: humedad,
          peso_liquidable_kg: liquidable,
          precio_referencia_cop_kg: precio,
          valor_a_pagar_cop: valor,
          estado,
          fecha_hora_pesaje: pesaje,
          fecha_hora_registro: '2026-11-19T10:00:00-05:00',
        });
        // Ni la cédula completa ni la cuenta bancaria salen de la API.
        expect(r.body).not.toContain(cedula);
        expect(r.body.toLowerCase()).not.toContain('cuenta');
        expect(r.headers['cache-control']).toBe('no-store');
      },
    );
  });

  describe('idempotencia (incidente del 14 de noviembre)', () => {
    it('un reintento con la misma clave devuelve la misma recepción sin duplicarla', async () => {
      const clave = randomUUID();
      const cuerpo = entrega('13567202', 92, 7.5, '2026-11-19T09:50:00-05:00');

      const primero = await registrar({ cuerpo, clave });
      const reintento = await registrar({ cuerpo, clave });

      expect(primero.statusCode).toBe(201);
      expect(reintento.statusCode).toBe(201);
      expect(reintento.json()).toEqual(primero.json());
      expect(
        await prisma.recepcion.count({ where: { claveIdempotencia: clave } }),
      ).toBe(1);
    });

    it('envíos simultáneos con la misma clave crean una sola recepción', async () => {
      const clave = randomUUID();
      const cuerpo = entrega('13567202', 40, 8, '2026-11-19T09:55:00-05:00');

      const respuestas = await Promise.all(
        Array.from({ length: 5 }, () => registrar({ cuerpo, clave })),
      );

      expect(respuestas.map((r) => r.statusCode)).toEqual([
        201, 201, 201, 201, 201,
      ]);
      expect(new Set(respuestas.map((r) => r.json().id)).size).toBe(1);
      expect(
        await prisma.recepcion.count({ where: { claveIdempotencia: clave } }),
      ).toBe(1);
    });

    it('la misma clave con otra entrega es un conflicto', async () => {
      const clave = randomUUID();
      await registrar({
        cuerpo: entrega('13567202', 10, 7, '2026-11-19T09:00:00-05:00'),
        clave,
      });

      const r = await registrar({
        cuerpo: entrega('13567202', 11, 7, '2026-11-19T09:00:00-05:00'),
        clave,
      });

      expect(r.statusCode).toBe(409);
      expect(r.json().errores[0].campo).toBe('Idempotency-Key');
    });

    it('una clave de otro centro no revela la recepción', async () => {
      const clave = randomUUID();
      const cuerpo = entrega('13567202', 10, 7, '2026-11-19T09:00:00-05:00');
      await registrar({ cuerpo, clave, token: ECC });

      const r = await registrar({ cuerpo, clave, token: SVC });

      expect(r.statusCode).toBe(409);
    });

    it('exige el encabezado Idempotency-Key', async () => {
      const r = await app.inject({
        method: 'POST',
        url: URL,
        headers: { authorization: SVC },
        payload: entrega('13567202', 10, 7, '2026-11-19T09:00:00-05:00'),
      });

      expect(r.statusCode).toBe(400);
      expect(r.json().errores.map((e: { campo: string }) => e.campo)).toEqual([
        'Idempotency-Key',
      ]);
    });
  });

  describe('errores', () => {
    it('400 con cada campo a corregir', async () => {
      const r = await registrar({
        cuerpo: {
          cedula_productor: '123',
          peso_bruto_kg: 0,
          humedad_pct: 9.55,
          fecha_hora_pesaje: '2026-11-19T11:00:00-05:00',
        },
      });

      expect(r.statusCode).toBe(400);
      expect(r.json()).toEqual({
        errores: [
          { campo: 'cedula_productor', mensaje: expect.any(String) },
          { campo: 'peso_bruto_kg', mensaje: expect.any(String) },
          { campo: 'humedad_pct', mensaje: expect.any(String) },
          { campo: 'fecha_hora_pesaje', mensaje: expect.any(String) },
        ],
      });
    });

    it('404 si el productor no existe, señalando el campo', async () => {
      const r = await registrar({
        cuerpo: entrega('99999999', 10, 7, '2026-11-19T09:00:00-05:00'),
      });

      expect(r.statusCode).toBe(404);
      expect(r.json().errores[0].campo).toBe('cedula_productor');
    });

    it.each([
      ['sin token', undefined],
      ['token desconocido', 'Bearer otro'],
      ['esquema distinto de Bearer', 'Basic tok-svc-op01'],
    ])('401 %s', async (_caso, token) => {
      const r = await app.inject({
        method: 'POST',
        url: URL,
        headers: token ? { authorization: token } : {},
        payload: entrega('13567202', 10, 7, '2026-11-19T09:00:00-05:00'),
      });
      expect(r.statusCode).toBe(401);
    });
  });
});

describe('GET /api/v1/recepciones', () => {
  // A esta altura SVC tiene 5 entregas de ejemplo + 3 de las pruebas de idempotencia.
  const TOTAL_SVC = 8;

  it('lista las recepciones del día del centro, más recientes primero', async () => {
    const r = await listar('fecha=2026-11-19&pagina=1&tamano=50');

    expect(r.statusCode).toBe(200);
    const pagina = r.json();
    expect(pagina).toMatchObject({ pagina: 1, tamano: 50, total: TOTAL_SVC });
    expect(pagina.items).toHaveLength(TOTAL_SVC);
    const registros = pagina.items.map(
      (i: { fecha_hora_registro: string }) => i.fecha_hora_registro,
    );
    expect([...registros].sort((a, b) => b.localeCompare(a))).toEqual(
      registros,
    );
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('otro operario del mismo centro ve las mismas recepciones', async () => {
    const r = await listar('fecha=2026-11-19', SVC_TARDE);
    expect(r.json().total).toBe(TOTAL_SVC);
  });

  it('cada centro solo ve sus recepciones', async () => {
    const r = await listar('fecha=2026-11-19', ECC);
    expect(r.json().total).toBe(1);
  });

  it('pagina sin repetir ni perder recepciones', async () => {
    const ids: string[] = [];
    for (let pagina = 1; pagina <= 3; pagina++) {
      const r = await listar(`fecha=2026-11-19&pagina=${pagina}&tamano=3`);
      ids.push(...r.json().items.map((i: { id: string }) => i.id));
    }
    expect(ids).toHaveLength(TOTAL_SVC);
    expect(new Set(ids).size).toBe(TOTAL_SVC);
  });

  it('una página más allá del final viene vacía con el total', async () => {
    const r = await listar('fecha=2026-11-19&pagina=99&tamano=50');
    expect(r.json()).toEqual({
      items: [],
      pagina: 99,
      tamano: 50,
      total: TOTAL_SVC,
    });
  });

  it('el día anterior no tiene recepciones (filtra por fecha de registro)', async () => {
    const r = await listar('fecha=2026-11-18');
    expect(r.json().total).toBe(0);
  });

  it('sin fecha usa el día actual de Colombia', async () => {
    const r = await listar('');
    expect(r.json().total).toBe(TOTAL_SVC);
  });

  it('no expone cédulas completas ni cuentas bancarias', async () => {
    const r = await listar('fecha=2026-11-19');
    for (const cedula of [
      '1098765432',
      '91234518',
      '63450937',
      '1101203344',
      '37820116',
      '13567202',
    ]) {
      expect(r.body).not.toContain(cedula);
    }
    expect(r.body.toLowerCase()).not.toContain('cuenta');
  });

  it.each([
    ['tamano=51', 'tamano'],
    ['pagina=0', 'pagina'],
    ['fecha=2026-13-01', 'fecha'],
  ])('400 con %s', async (query, campo) => {
    const r = await listar(query);
    expect(r.statusCode).toBe(400);
    expect(r.json().errores[0].campo).toBe(campo);
  });

  it('401 sin token', async () => {
    const r = await app.inject({ method: 'GET', url: URL });
    expect(r.statusCode).toBe(401);
  });
});

describe('trazabilidad', () => {
  it('la base de datos impide modificar o eliminar una recepción', async () => {
    const una = await prisma.recepcion.findFirstOrThrow({
      select: { id: true },
    });

    await expect(
      prisma.recepcion.update({
        where: { id: una.id },
        data: { valorAPagarCop: 1 },
      }),
    ).rejects.toThrow(/inmutables/);
    await expect(
      prisma.recepcion.delete({ where: { id: una.id } }),
    ).rejects.toThrow(/inmutables/);
  });
});
