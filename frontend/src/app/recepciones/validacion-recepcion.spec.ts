import {
  aIsoConZona,
  ahoraAlMinuto,
  errorCedula,
  errorFechaPesaje,
  errorHumedad,
  errorPeso,
} from './validacion-recepcion';

/** Los mismos casos de borde que backend/src/recepciones/validacion.spec.ts. */
describe('validacion-recepcion (coherente con el servidor)', () => {
  describe('cédula', () => {
    for (const ok of ['123456', '1234567890', '91234518']) {
      it(`acepta ${ok}`, () => expect(errorCedula(ok)).toBeNull());
    }
    for (const mal of [
      '',
      '12345',
      '12345678901',
      '91.234.518',
      ' 91234518',
      'abc123456',
    ]) {
      it(`rechaza "${mal}"`, () => expect(errorCedula(mal)).not.toBeNull());
    }
  });

  describe('peso bruto', () => {
    for (const ok of [0.01, 2000, 63.4, 250.5, 120]) {
      it(`acepta ${ok}`, () => expect(errorPeso(ok)).toBeNull());
    }
    it('rechaza vacío', () => expect(errorPeso(null)).toContain('Escriba'));
    it('rechaza 0', () => expect(errorPeso(0)).toContain('mayor que 0'));
    it('rechaza negativos', () =>
      expect(errorPeso(-1)).toContain('mayor que 0'));
    it('rechaza más de 2000', () =>
      expect(errorPeso(2000.01)).toContain('hasta 2000'));
    it('rechaza 3 decimales', () =>
      expect(errorPeso(1.005)).toContain('2 decimales'));
    it('rechaza NaN', () => expect(errorPeso(Number.NaN)).toContain('número'));
  });

  describe('humedad', () => {
    for (const ok of [0, 100, 12, 6.8, 9.5]) {
      it(`acepta ${ok}`, () => expect(errorHumedad(ok)).toBeNull());
    }
    it('rechaza vacío', () => expect(errorHumedad(null)).toContain('Escriba'));
    it('rechaza negativos', () =>
      expect(errorHumedad(-0.1)).toContain('entre 0 y 100'));
    it('rechaza más de 100', () =>
      expect(errorHumedad(100.1)).toContain('entre 0 y 100'));
    it('rechaza 2 decimales', () =>
      expect(errorHumedad(9.55)).toContain('1 decimal'));
  });

  describe('fecha y hora de pesaje', () => {
    const ahora = new Date(2026, 10, 19, 10, 0); // 19 nov 2026 10:00 hora local
    const en = (h: number, m: number, dia = 19) =>
      new Date(2026, 10, dia, h, m);
    it('acepta la hora actual', () =>
      expect(errorFechaPesaje(en(10, 0), ahora)).toBeNull());
    it('acepta 1 minuto en el futuro (desfase del reloj)', () =>
      expect(errorFechaPesaje(en(10, 1), ahora)).toBeNull());
    it('rechaza 3 minutos en el futuro', () =>
      expect(errorFechaPesaje(en(10, 3), ahora)).toContain('futura'));
    it('acepta exactamente 24 h antes', () =>
      expect(errorFechaPesaje(en(10, 0, 18), ahora)).toBeNull());
    it('rechaza más de 24 h antes', () =>
      expect(errorFechaPesaje(en(9, 59, 18), ahora)).toContain('24 horas'));
    it('rechaza vacío', () =>
      expect(errorFechaPesaje(null, ahora)).not.toBeNull());
    it('rechaza una fecha inválida', () =>
      expect(errorFechaPesaje(new Date('x'), ahora)).toContain('no es válida'));
  });

  describe('conversiones', () => {
    it('envía la hora con segundos y el desfase horario de la tablet', () => {
      const fecha = new Date(2026, 10, 19, 9, 40);
      const iso = aIsoConZona(fecha);
      expect(iso).toMatch(/^2026-11-19T09:40:00[+-]\d{2}:\d{2}$/);
      expect(new Date(iso).getTime()).toBe(fecha.getTime());
    });

    it('propone la hora actual sin segundos', () => {
      const d = ahoraAlMinuto(new Date(2026, 10, 19, 9, 5, 42, 300));
      expect(d.getTime()).toBe(new Date(2026, 10, 19, 9, 5).getTime());
    });
  });
});
