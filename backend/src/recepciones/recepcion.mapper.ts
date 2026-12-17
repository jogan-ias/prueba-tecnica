import { Prisma } from '../generated/prisma/client.js';
import { isoColombia } from '../comun/tiempo-colombia.js';

/**
 * Columnas que lee la API. Selección explícita: la cuenta bancaria del
 * productor nunca se lee para el centro (Ley 1581; solo tesorería la usa).
 */
export const SELECCION_RECEPCION = {
  id: true,
  centro: true,
  pesoBrutoKg: true,
  humedadPct: true,
  pesoLiquidableKg: true,
  precioReferenciaCopKg: true,
  valorAPagarCop: true,
  estado: true,
  fechaHoraPesaje: true,
  fechaHoraRegistro: true,
  productor: { select: { codigo: true, nombre: true, cedula: true } },
} satisfies Prisma.RecepcionSelect;

export type FilaRecepcion = Prisma.RecepcionGetPayload<{ select: typeof SELECCION_RECEPCION }>;

/** Recepción tal como la define el contrato de la API. */
export interface RecepcionDto {
  id: string;
  productor: { codigo: string; nombre: string; cedula_enmascarada: string };
  peso_bruto_kg: number;
  humedad_pct: number;
  peso_liquidable_kg: number;
  precio_referencia_cop_kg: number;
  valor_a_pagar_cop: number;
  estado: 'ACEPTADA' | 'RECHAZADA';
  fecha_hora_pesaje: string;
  fecha_hora_registro: string;
}

export const enmascararCedula = (cedula: string): string => `XXXX${cedula.slice(-4)}`;

export function aRecepcionDto(fila: FilaRecepcion): RecepcionDto {
  return {
    id: fila.id.toLowerCase(),
    productor: {
      codigo: fila.productor.codigo,
      nombre: fila.productor.nombre,
      cedula_enmascarada: enmascararCedula(fila.productor.cedula),
    },
    peso_bruto_kg: fila.pesoBrutoKg.toNumber(),
    humedad_pct: fila.humedadPct.toNumber(),
    peso_liquidable_kg: fila.pesoLiquidableKg.toNumber(),
    precio_referencia_cop_kg: fila.precioReferenciaCopKg,
    valor_a_pagar_cop: fila.valorAPagarCop,
    estado: fila.estado as RecepcionDto['estado'],
    fecha_hora_pesaje: isoColombia(fila.fechaHoraPesaje),
    fecha_hora_registro: isoColombia(fila.fechaHoraRegistro),
  };
}
