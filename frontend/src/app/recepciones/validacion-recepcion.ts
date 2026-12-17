import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Reglas del formulario. Son las mismas del servidor
 * (backend/src/recepciones/validacion.ts), con los mismos límites y mensajes:
 * si cambias una, cambia la otra. El servidor siempre vuelve a validar.
 */
export const PESO_MAXIMO_KG = 2000;
export const TOLERANCIA_RELOJ_MS = 2 * 60 * 1000;
export const VENTANA_PESAJE_MS = 24 * 60 * 60 * 1000;

const CEDULA = /^\d{6,10}$/;

/** Misma comprobación de decimales que el servidor. */
function tieneMaxDecimales(valor: number, decimales: number): boolean {
  const escala = 10 ** decimales;
  return Math.abs(Math.round(valor * escala) - valor * escala) < 1e-6;
}

const esNumero = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

export function errorCedula(valor: string): string | null {
  if (!valor) return 'Escriba la cédula del productor.';
  return CEDULA.test(valor)
    ? null
    : 'La cédula debe tener entre 6 y 10 dígitos, sin puntos ni espacios.';
}

export function errorPeso(valor: number | null): string | null {
  if (valor === null) return 'Escriba el peso bruto que marca la báscula.';
  if (!esNumero(valor)) return 'El peso bruto debe ser un número.';
  if (valor <= 0 || valor > PESO_MAXIMO_KG)
    return `El peso bruto debe ser mayor que 0 y hasta ${PESO_MAXIMO_KG} kg.`;
  if (!tieneMaxDecimales(valor, 2))
    return 'El peso bruto admite máximo 2 decimales.';
  return null;
}

export function errorHumedad(valor: number | null): string | null {
  if (valor === null) return 'Escriba la humedad medida.';
  if (!esNumero(valor)) return 'La humedad debe ser un número.';
  if (valor < 0 || valor > 100) return 'La humedad debe estar entre 0 y 100 %.';
  if (!tieneMaxDecimales(valor, 1))
    return 'La humedad admite máximo 1 decimal.';
  return null;
}

export function errorFechaPesaje(
  valor: Date | null,
  ahora: Date,
): string | null {
  if (valor === null) return 'Indique la fecha y hora del pesaje.';
  if (!(valor instanceof Date) || Number.isNaN(valor.getTime()))
    return 'La fecha y hora de pesaje no es válida.';
  if (valor.getTime() > ahora.getTime() + TOLERANCIA_RELOJ_MS)
    return 'La fecha y hora de pesaje no puede ser futura.';
  if (valor.getTime() < ahora.getTime() - VENTANA_PESAJE_MS) {
    return 'La fecha y hora de pesaje no puede ser de hace más de 24 horas.';
  }
  return null;
}

/** Adapta una regla a un validador de Angular: el error queda en `{ regla: mensaje }`. */
export function validador<T>(regla: (valor: T) => string | null): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const mensaje = regla(control.value as T);
    return mensaje ? { regla: mensaje } : null;
  };
}

/** Fecha de la tablet → "2026-11-19T09:40:00-05:00" (con el desfase horario local). */
export function aIsoConZona(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  const desfase = -fecha.getTimezoneOffset();
  const signo = desfase >= 0 ? '+' : '-';
  const abs = Math.abs(desfase);
  return (
    `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}` +
    `T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}:${dos(fecha.getSeconds())}` +
    `${signo}${dos(Math.floor(abs / 60))}:${dos(abs % 60)}`
  );
}

/** Hora actual sin segundos: es lo que el operario ve y puede ajustar en el selector. */
export function ahoraAlMinuto(ahora = new Date()): Date {
  const d = new Date(ahora);
  d.setSeconds(0, 0);
  return d;
}
