import { liquidar } from './liquidacion.js';

describe('liquidar', () => {
  describe('entregas de ejemplo (enunciado 4.1)', () => {
    it.each([
      // cédula, peso (centikg), humedad (décimas), precio, estado, liquidable (centikg), valor
      ['1098765432', 6340, 68, 15020, 'ACEPTADA', 6340, 952_268],
      ['91234518', 12000, 95, 15020, 'ACEPTADA', 11677, 1_753_885],
      ['63450937', 4500, 131, 15020, 'RECHAZADA', 0, 0],
      ['1101203344', 8000, 70, 15150, 'ACEPTADA', 8000, 1_212_000],
      ['37820116', 25050, 120, 15150, 'ACEPTADA', 23703, 3_591_005],
    ])('%s', (_cedula, peso, humedad, precio, estado, liquidable, valor) => {
      expect(liquidar(peso, humedad, precio)).toEqual({
        estado,
        pesoLiquidableCentikg: liquidable,
        valorAPagarCop: valor,
      });
    });
  });

  describe('casos de borde', () => {
    it('humedad igual a la base (7 %) paga el peso bruto', () => {
      expect(liquidar(10000, 70, 15000).pesoLiquidableCentikg).toBe(10000);
    });

    it('humedad apenas sobre la base (7,1 %) descuenta peso', () => {
      // 100 × 92,9 / 93 = 99,8925… → 99,89
      expect(liquidar(10000, 71, 15000).pesoLiquidableCentikg).toBe(9989);
    });

    it('humedad 0 % paga el peso bruto (no premia el grano más seco)', () => {
      expect(liquidar(10000, 0, 15000)).toEqual({
        estado: 'ACEPTADA',
        pesoLiquidableCentikg: 10000,
        valorAPagarCop: 1_500_000,
      });
    });

    it('humedad exactamente en la máxima (12 %) se acepta', () => {
      expect(liquidar(10000, 120, 15000).estado).toBe('ACEPTADA');
    });

    it('humedad apenas sobre la máxima (12,1 %) se rechaza con peso y valor en 0', () => {
      expect(liquidar(10000, 121, 15000)).toEqual({
        estado: 'RECHAZADA',
        pesoLiquidableCentikg: 0,
        valorAPagarCop: 0,
      });
    });

    it('humedad 100 % se rechaza', () => {
      expect(liquidar(10000, 1000, 15000).estado).toBe('RECHAZADA');
    });

    it('peso mínimo (0,01 kg) redondea el valor al peso entero', () => {
      // 0,01 × 15 020 = 150,2 → 150
      expect(liquidar(1, 70, 15020).valorAPagarCop).toBe(150);
    });

    it('peso máximo (2000 kg) no desborda', () => {
      expect(liquidar(200000, 70, 15150).valorAPagarCop).toBe(30_300_000);
    });

    it('redondea la mitad hacia arriba en el valor', () => {
      // 237,03 × 15 150 = 3 591 004,5 → 3 591 005
      expect(liquidar(25050, 120, 15150).valorAPagarCop).toBe(3_591_005);
    });
  });
});
