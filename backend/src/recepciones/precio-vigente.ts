import { PRECIOS_CACAO, PublicacionPrecio } from '../config/precios.js';

interface Vigencia {
  desde: number;
  precio: number;
}

export function ordenarPrecios(
  precios: readonly PublicacionPrecio[],
): Vigencia[] {
  return precios
    .map((p) => ({ desde: Date.parse(p.publicadoEn), precio: p.precioCopKg }))
    .sort((a, b) => a.desde - b.desde);
}

const PRECIOS = ordenarPrecios(PRECIOS_CACAO);

/**
 * Precio vigente en el instante del pesaje: la última publicación hecha en ese
 * instante o antes. Devuelve null si el pesaje es anterior a toda publicación.
 */
export function precioVigente(
  pesaje: Date,
  precios: Vigencia[] = PRECIOS,
): number | null {
  const t = pesaje.getTime();
  let vigente: number | null = null;
  for (const p of precios) {
    if (p.desde > t) break;
    vigente = p.precio;
  }
  return vigente;
}
