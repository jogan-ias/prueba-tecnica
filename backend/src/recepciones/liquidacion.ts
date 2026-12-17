/** Humedad a la que se negocia el precio de referencia, en décimas de %. */
export const HUMEDAD_BASE_DECIMAS = 70;
/** Humedad máxima de recibo, en décimas de %. Por encima, la entrega se rechaza. */
export const HUMEDAD_MAXIMA_DECIMAS = 120;

export type EstadoRecepcion = 'ACEPTADA' | 'RECHAZADA';

export interface Liquidacion {
  estado: EstadoRecepcion;
  /** Peso liquidable en centésimas de kg (entero). */
  pesoLiquidableCentikg: number;
  valorAPagarCop: number;
}

/** División entera redondeando la mitad hacia arriba (operandos no negativos). */
function dividirRedondeando(numerador: number, denominador: number): number {
  return Math.floor((2 * numerador + denominador) / (2 * denominador));
}

/**
 * Liquida una entrega. Trabaja con enteros (centésimas de kg y décimas de %)
 * para no acumular errores de coma flotante en dinero.
 *
 * - Humedad <= base: peso liquidable = peso bruto.
 * - Humedad > base: peso bruto × (100 − h) / (100 − base), redondeado a 2 decimales.
 * - Humedad > máxima: RECHAZADA, peso liquidable y valor en 0.
 * - Valor = peso liquidable (ya redondeado) × precio, redondeado al peso entero.
 */
export function liquidar(
  pesoBrutoCentikg: number,
  humedadDecimas: number,
  precioCopKg: number,
): Liquidacion {
  if (humedadDecimas > HUMEDAD_MAXIMA_DECIMAS) {
    return { estado: 'RECHAZADA', pesoLiquidableCentikg: 0, valorAPagarCop: 0 };
  }

  const pesoLiquidableCentikg =
    humedadDecimas <= HUMEDAD_BASE_DECIMAS
      ? pesoBrutoCentikg
      : dividirRedondeando(
          pesoBrutoCentikg * (1000 - humedadDecimas),
          1000 - HUMEDAD_BASE_DECIMAS,
        );

  return {
    estado: 'ACEPTADA',
    pesoLiquidableCentikg,
    valorAPagarCop: dividirRedondeando(pesoLiquidableCentikg * precioCopKg, 100),
  };
}
