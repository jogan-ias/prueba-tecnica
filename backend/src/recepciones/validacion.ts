import { ErrorCampo } from '../comun/errores.js';
import { rangoDiaColombia } from '../comun/tiempo-colombia.js';
import { precioVigente } from './precio-vigente.js';

export const PESO_MAXIMO_KG = 2000;
/** Ventana hacia atrás permitida para la hora de pesaje. */
export const VENTANA_PESAJE_MS = 24 * 60 * 60 * 1000;
/** Tolerancia al desfase del reloj de la tablet frente al servidor. */
export const TOLERANCIA_RELOJ_MS = 2 * 60 * 1000;
export const TAMANO_MAXIMO_PAGINA = 50;

const CEDULA = /^\d{6,10}$/;
const ISO_CON_ZONA =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EntradaRecepcion {
  cedula: string;
  pesoBrutoCentikg: number;
  humedadDecimas: number;
  fechaHoraPesaje: Date;
  precioCopKg: number;
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; errores: ErrorCampo[] };

function tieneMaxDecimales(valor: number, decimales: number): boolean {
  const escala = 10 ** decimales;
  return Math.abs(Math.round(valor * escala) - valor * escala) < 1e-6;
}

const esNumero = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * Valida el cuerpo de POST /recepciones. Devuelve todos los errores a la vez,
 * cada uno con el campo a corregir. `ahora` es la hora de registro del servidor.
 */
export function validarRecepcion(cuerpo: unknown, ahora: Date): Resultado<EntradaRecepcion> {
  const errores: ErrorCampo[] = [];
  const b = (typeof cuerpo === 'object' && cuerpo !== null ? cuerpo : {}) as Record<
    string,
    unknown
  >;

  const cedula = b['cedula_productor'];
  if (typeof cedula !== 'string' || !CEDULA.test(cedula)) {
    errores.push({
      campo: 'cedula_productor',
      mensaje: 'La cédula debe tener entre 6 y 10 dígitos, sin puntos ni espacios.',
    });
  }

  const peso = b['peso_bruto_kg'];
  if (!esNumero(peso)) {
    errores.push({ campo: 'peso_bruto_kg', mensaje: 'El peso bruto es obligatorio y debe ser un número.' });
  } else if (peso <= 0 || peso > PESO_MAXIMO_KG) {
    errores.push({ campo: 'peso_bruto_kg', mensaje: `El peso bruto debe ser mayor que 0 y hasta ${PESO_MAXIMO_KG} kg.` });
  } else if (!tieneMaxDecimales(peso, 2)) {
    errores.push({ campo: 'peso_bruto_kg', mensaje: 'El peso bruto admite máximo 2 decimales.' });
  }

  const humedad = b['humedad_pct'];
  if (!esNumero(humedad)) {
    errores.push({ campo: 'humedad_pct', mensaje: 'La humedad es obligatoria y debe ser un número.' });
  } else if (humedad < 0 || humedad > 100) {
    errores.push({ campo: 'humedad_pct', mensaje: 'La humedad debe estar entre 0 y 100 %.' });
  } else if (!tieneMaxDecimales(humedad, 1)) {
    errores.push({ campo: 'humedad_pct', mensaje: 'La humedad admite máximo 1 decimal.' });
  }

  const textoPesaje = b['fecha_hora_pesaje'];
  let pesaje: Date | null = null;
  let precio: number | null = null;
  if (typeof textoPesaje !== 'string' || !ISO_CON_ZONA.test(textoPesaje) || Number.isNaN(Date.parse(textoPesaje))) {
    errores.push({
      campo: 'fecha_hora_pesaje',
      mensaje: 'La fecha y hora de pesaje debe tener formato ISO 8601 con zona horaria.',
    });
  } else {
    pesaje = new Date(textoPesaje);
    if (pesaje.getTime() > ahora.getTime() + TOLERANCIA_RELOJ_MS) {
      errores.push({ campo: 'fecha_hora_pesaje', mensaje: 'La fecha y hora de pesaje no puede ser futura.' });
    } else if (pesaje.getTime() < ahora.getTime() - VENTANA_PESAJE_MS) {
      errores.push({
        campo: 'fecha_hora_pesaje',
        mensaje: 'La fecha y hora de pesaje no puede ser de hace más de 24 horas.',
      });
    } else {
      precio = precioVigente(pesaje);
      if (precio === null) {
        errores.push({
          campo: 'fecha_hora_pesaje',
          mensaje: 'No hay precio de referencia publicado para la fecha y hora de pesaje.',
        });
      }
    }
  }

  if (errores.length > 0) return { ok: false, errores };
  return {
    ok: true,
    valor: {
      cedula: cedula as string,
      pesoBrutoCentikg: Math.round((peso as number) * 100),
      humedadDecimas: Math.round((humedad as number) * 10),
      fechaHoraPesaje: pesaje as Date,
      precioCopKg: precio as number,
    },
  };
}

export function validarClaveIdempotencia(clave: unknown): Resultado<string> {
  if (typeof clave === 'string' && UUID.test(clave)) {
    return { ok: true, valor: clave.toLowerCase() };
  }
  return {
    ok: false,
    errores: [
      {
        campo: 'Idempotency-Key',
        mensaje: 'El encabezado Idempotency-Key es obligatorio y debe ser un UUID.',
      },
    ],
  };
}

export interface ConsultaListado {
  fecha: string;
  desde: Date;
  hasta: Date;
  pagina: number;
  tamano: number;
}

const ENTERO_POSITIVO = /^[1-9]\d{0,5}$/;

/** Valida la consulta de GET /recepciones. Sin fecha, usa el día actual en Colombia. */
export function validarListado(
  consulta: Record<string, unknown>,
  hoy: string,
): Resultado<ConsultaListado> {
  const errores: ErrorCampo[] = [];
  const fecha = consulta['fecha'] ?? hoy;
  const rango = typeof fecha === 'string' ? rangoDiaColombia(fecha) : null;
  if (!rango) {
    errores.push({ campo: 'fecha', mensaje: 'La fecha debe ser una fecha válida con formato AAAA-MM-DD.' });
  }

  const pagina = consulta['pagina'] ?? '1';
  if (typeof pagina !== 'string' || !ENTERO_POSITIVO.test(pagina)) {
    errores.push({ campo: 'pagina', mensaje: 'La página debe ser un entero mayor o igual a 1.' });
  }

  const tamano = consulta['tamano'] ?? String(TAMANO_MAXIMO_PAGINA);
  if (
    typeof tamano !== 'string' ||
    !ENTERO_POSITIVO.test(tamano) ||
    Number(tamano) > TAMANO_MAXIMO_PAGINA
  ) {
    errores.push({ campo: 'tamano', mensaje: `El tamaño de página debe ser un entero entre 1 y ${TAMANO_MAXIMO_PAGINA}.` });
  }

  if (errores.length > 0 || !rango) return { ok: false, errores };
  return {
    ok: true,
    valor: {
      fecha: fecha as string,
      desde: rango.desde,
      hasta: rango.hasta,
      pagina: Number(pagina),
      tamano: Number(tamano),
    },
  };
}
