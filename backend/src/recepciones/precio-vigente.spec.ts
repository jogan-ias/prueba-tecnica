import { precioVigente } from './precio-vigente.js';

const en = (iso: string) => new Date(iso);

describe('precioVigente', () => {
  it.each([
    ['2026-11-19T08:12:00-05:00', 15020],
    ['2026-11-19T09:40:00-05:00', 15020],
    // Antes de las 6:00 rige todavía el precio del día anterior.
    ['2026-11-19T05:40:00-05:00', 15150],
    ['2026-11-18T16:30:00-05:00', 15150],
  ])('pesaje %s usa %i COP/kg', (pesaje, precio) => {
    expect(precioVigente(en(pesaje))).toBe(precio);
  });

  it('el precio rige desde el instante exacto de su publicación', () => {
    expect(precioVigente(en('2026-11-19T06:00:00-05:00'))).toBe(15020);
    expect(precioVigente(en('2026-11-19T05:59:59-05:00'))).toBe(15150);
  });

  it('la última publicación sigue vigente después', () => {
    expect(precioVigente(en('2026-11-25T12:00:00-05:00'))).toBe(14950);
  });

  it('antes de la primera publicación no hay precio', () => {
    expect(precioVigente(en('2026-11-17T05:59:59-05:00'))).toBeNull();
  });

  it('compara instantes, no textos: acepta otras zonas horarias', () => {
    // 2026-11-19 11:00 UTC = 06:00 en Colombia.
    expect(precioVigente(en('2026-11-19T11:00:00Z'))).toBe(15020);
  });
});
