/** Tipos del contrato de la API (sección 4.2 del enunciado). */

export type EstadoRecepcion = 'ACEPTADA' | 'RECHAZADA';

export interface Recepcion {
  id: string;
  productor: { codigo: string; nombre: string; cedula_enmascarada: string };
  peso_bruto_kg: number;
  humedad_pct: number;
  peso_liquidable_kg: number;
  precio_referencia_cop_kg: number;
  valor_a_pagar_cop: number;
  estado: EstadoRecepcion;
  fecha_hora_pesaje: string;
  fecha_hora_registro: string;
}

export interface NuevaRecepcion {
  cedula_productor: string;
  peso_bruto_kg: number;
  humedad_pct: number;
  fecha_hora_pesaje: string;
}

export interface PaginaRecepciones {
  items: Recepcion[];
  pagina: number;
  tamano: number;
  total: number;
}

export interface ErrorCampo {
  campo: string;
  mensaje: string;
}
