import { validarClaveIdempotencia, validarListado, validarRecepcion } from './validacion.js';

const AHORA = new Date('2026-11-19T10:00:00-05:00');

const valido = {
  cedula_productor: '91234518',
  peso_bruto_kg: 120.0,
  humedad_pct: 9.5,
  fecha_hora_pesaje: '2026-11-19T09:40:00-05:00',
};

function camposConError(cuerpo: unknown): string[] {
  const r = validarRecepcion(cuerpo, AHORA);
  return r.ok ? [] : r.errores.map((e) => e.campo);
}

describe('validarRecepcion', () => {
  it('acepta un cuerpo válido y lo convierte a enteros', () => {
    const r = validarRecepcion(valido, AHORA);
    expect(r).toEqual({
      ok: true,
      valor: {
        cedula: '91234518',
        pesoBrutoCentikg: 12000,
        humedadDecimas: 95,
        fechaHoraPesaje: new Date('2026-11-19T14:40:00Z'),
        precioCopKg: 15020,
      },
    });
  });

  it('reporta todos los campos con error a la vez', () => {
    expect(camposConError({})).toEqual([
      'cedula_productor',
      'peso_bruto_kg',
      'humedad_pct',
      'fecha_hora_pesaje',
    ]);
  });

  it('rechaza un cuerpo que no es objeto', () => {
    expect(camposConError(null)).toHaveLength(4);
  });

  describe('cedula_productor', () => {
    it.each(['123456', '1234567890'])('acepta %s', (cedula) => {
      expect(camposConError({ ...valido, cedula_productor: cedula })).toEqual([]);
    });
    it.each(['12345', '12345678901', '91.234.518', ' 91234518', 'abc123456', 91234518])(
      'rechaza %s',
      (cedula) => {
        expect(camposConError({ ...valido, cedula_productor: cedula })).toEqual(['cedula_productor']);
      },
    );
  });

  describe('peso_bruto_kg', () => {
    it.each([0.01, 2000, 63.4, 250.5])('acepta %d', (peso) => {
      expect(camposConError({ ...valido, peso_bruto_kg: peso })).toEqual([]);
    });
    it.each([0, -1, 2000.01, 1.005, '120', null, Number.NaN])('rechaza %s', (peso) => {
      expect(camposConError({ ...valido, peso_bruto_kg: peso })).toEqual(['peso_bruto_kg']);
    });
  });

  describe('humedad_pct', () => {
    it.each([0, 100, 12, 6.8])('acepta %d', (h) => {
      expect(camposConError({ ...valido, humedad_pct: h })).toEqual([]);
    });
    it.each([-0.1, 100.1, 9.55, '9.5'])('rechaza %s', (h) => {
      expect(camposConError({ ...valido, humedad_pct: h })).toEqual(['humedad_pct']);
    });
  });

  describe('fecha_hora_pesaje', () => {
    it.each([
      '2026-11-19T10:00:00-05:00', // igual al registro
      '2026-11-19T10:01:30-05:00', // reloj de la tablet adelantado < 2 min
      '2026-11-18T10:00:00-05:00', // exactamente 24 h antes
      '2026-11-19T15:00:00Z',
    ])('acepta %s', (f) => {
      expect(camposConError({ ...valido, fecha_hora_pesaje: f })).toEqual([]);
    });
    it.each([
      '2026-11-19T10:02:01-05:00', // futura más allá de la tolerancia
      '2026-11-18T09:59:59-05:00', // más de 24 h antes
      '2026-11-19T09:40:00', // sin zona horaria: ambigua
      '19/11/2026 09:40',
      '',
      1763563200000,
    ])('rechaza %s', (f) => {
      expect(camposConError({ ...valido, fecha_hora_pesaje: f })).toEqual(['fecha_hora_pesaje']);
    });

    it('rechaza un pesaje anterior a la primera publicación de precio', () => {
      const r = validarRecepcion(
        { ...valido, fecha_hora_pesaje: '2026-11-17T05:00:00-05:00' },
        new Date('2026-11-17T10:00:00-05:00'),
      );
      expect(r.ok).toBe(false);
    });
  });
});

describe('validarClaveIdempotencia', () => {
  it('acepta un UUID y lo normaliza a minúsculas', () => {
    expect(validarClaveIdempotencia('3F2504E0-4F89-41D3-9A0C-0305E82C3301')).toEqual({
      ok: true,
      valor: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    });
  });
  it.each([undefined, '', 'abc', ['3f2504e0-4f89-41d3-9a0c-0305e82c3301']])('rechaza %s', (c) => {
    expect(validarClaveIdempotencia(c).ok).toBe(false);
  });
});

describe('validarListado', () => {
  it('usa hoy, página 1 y tamaño 50 por defecto', () => {
    const r = validarListado({}, '2026-11-19');
    expect(r).toEqual({
      ok: true,
      valor: {
        fecha: '2026-11-19',
        desde: new Date('2026-11-19T05:00:00Z'),
        hasta: new Date('2026-11-20T05:00:00Z'),
        pagina: 1,
        tamano: 50,
      },
    });
  });

  it.each([
    [{ fecha: '2026-02-30' }, 'fecha'],
    [{ fecha: '19-11-2026' }, 'fecha'],
    [{ pagina: '0' }, 'pagina'],
    [{ pagina: '1.5' }, 'pagina'],
    [{ tamano: '51' }, 'tamano'],
    [{ tamano: '0' }, 'tamano'],
    [{ tamano: ['10', '20'] }, 'tamano'],
  ])('rechaza %o en %s', (consulta, campo) => {
    const r = validarListado(consulta, '2026-11-19');
    expect(r.ok ? [] : r.errores.map((e) => e.campo)).toEqual([campo]);
  });
});
