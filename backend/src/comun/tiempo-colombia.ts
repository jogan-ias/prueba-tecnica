/** Colombia no tiene horario de verano: siempre UTC−5. */
const DESFASE_MS = -5 * 60 * 60 * 1000;
const UN_DIA_MS = 24 * 60 * 60 * 1000;

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha calendario (YYYY-MM-DD) en Colombia de un instante. */
export function fechaColombia(instante: Date): string {
  return new Date(instante.getTime() + DESFASE_MS).toISOString().slice(0, 10);
}

/** Instante con desfase de Colombia, p. ej. 2026-11-19T09:40:00-05:00. */
export function isoColombia(instante: Date): string {
  return (
    new Date(instante.getTime() + DESFASE_MS).toISOString().slice(0, 19) +
    '-05:00'
  );
}

/**
 * Rango [desde, hasta) en UTC que cubre el día calendario de Colombia.
 * Devuelve null si la fecha no existe (p. ej. 2026-02-30).
 */
export function rangoDiaColombia(
  fecha: string,
): { desde: Date; hasta: Date } | null {
  const m = FECHA.exec(fecha);
  if (!m) return null;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const inicioUtc = Date.UTC(anio, mes - 1, dia);
  const comprobacion = new Date(inicioUtc);
  if (
    comprobacion.getUTCFullYear() !== anio ||
    comprobacion.getUTCMonth() !== mes - 1 ||
    comprobacion.getUTCDate() !== dia
  ) {
    return null;
  }
  const desde = new Date(inicioUtc - DESFASE_MS);
  return { desde, hasta: new Date(desde.getTime() + UN_DIA_MS) };
}
