/**
 * Precios de referencia publicados por la gerencia comercial (COP por kg de
 * cacao a humedad base). Cada precio rige desde su publicación hasta la
 * siguiente. Van como configuración (enunciado 4.1): publicar un precio nuevo
 * es agregar una fila aquí y desplegar.
 */
export interface PublicacionPrecio {
  /** Instante de publicación, con zona horaria explícita. */
  readonly publicadoEn: string;
  readonly precioCopKg: number;
}

export const PRECIOS_CACAO: readonly PublicacionPrecio[] = [
  { publicadoEn: '2026-11-17T06:00:00-05:00', precioCopKg: 14800 },
  { publicadoEn: '2026-11-18T06:00:00-05:00', precioCopKg: 15150 },
  { publicadoEn: '2026-11-19T06:00:00-05:00', precioCopKg: 15020 },
  { publicadoEn: '2026-11-20T06:00:00-05:00', precioCopKg: 14950 },
];
