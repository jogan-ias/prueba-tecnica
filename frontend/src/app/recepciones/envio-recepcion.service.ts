import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { TimeoutError, firstValueFrom, retry, throwError, timeout, timer } from 'rxjs';
import { ErrorCampo, NuevaRecepcion, Recepcion } from './recepcion.modelo';
import { RecepcionesApi } from './recepciones.api';

/** Tiempo máximo de espera de cada intento (la v1 usaba 8 s y se rendía antes que el enlace). */
export const TIEMPO_ESPERA_MS = 15_000;
/** Reintentos automáticos tras el primer intento, con espera creciente. */
export const REINTENTOS_AUTOMATICOS = 2;
export const ESPERA_BASE_MS = 1_000;

export type ResultadoEnvio =
  /** El servidor confirmó el registro (o un reintento de uno ya registrado). */
  | { tipo: 'registrada'; recepcion: Recepcion }
  /** El servidor respondió que no: la entrega NO quedó registrada; hay que corregir. */
  | { tipo: 'rechazada'; errores: ErrorCampo[] }
  /** Sin respuesta: puede o no haber quedado registrada. Reintentar es seguro. */
  | { tipo: 'sin-confirmar' };

interface EnvioPendiente {
  clave: string;
  cuerpo: NuevaRecepcion;
}

/** Errores en los que no sabemos si el servidor guardó la entrega. */
function sinRespuestaDefinitiva(error: unknown): boolean {
  if (error instanceof TimeoutError) return true;
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}

/**
 * Envía una entrega garantizando que no se registre dos veces:
 * la clave de idempotencia se genera una sola vez por entrega y se repite en
 * cada reintento, automático o manual, hasta que el servidor responda.
 * La entrega pendiente vive solo en memoria (no se guarda en el navegador).
 */
@Injectable({ providedIn: 'root' })
export class EnvioRecepcionService {
  private readonly api = inject(RecepcionesApi);
  private pendiente: EnvioPendiente | null = null;

  /** Hay una entrega enviada sin confirmar: el formulario se bloquea hasta reintentar. */
  readonly sinConfirmar = signal(false);
  readonly enviando = signal(false);

  /** Envía una entrega nueva. */
  enviar(cuerpo: NuevaRecepcion): Promise<ResultadoEnvio> {
    if (this.pendiente) throw new Error('Hay una entrega sin confirmar: use reintentar().');
    this.pendiente = { clave: crypto.randomUUID(), cuerpo };
    return this.intentar();
  }

  /** Vuelve a enviar la entrega sin confirmar, con la misma clave. */
  reintentar(): Promise<ResultadoEnvio> {
    if (!this.pendiente) throw new Error('No hay ninguna entrega pendiente.');
    return this.intentar();
  }

  private async intentar(): Promise<ResultadoEnvio> {
    const { clave, cuerpo } = this.pendiente as EnvioPendiente;
    this.enviando.set(true);
    try {
      const recepcion = await firstValueFrom(
        this.api.registrar(cuerpo, clave).pipe(
          timeout(TIEMPO_ESPERA_MS),
          retry({
            count: REINTENTOS_AUTOMATICOS,
            delay: (error, intento) =>
              sinRespuestaDefinitiva(error) ? timer(ESPERA_BASE_MS * 2 ** (intento - 1)) : throwError(() => error),
          }),
        ),
      );
      this.terminar();
      return { tipo: 'registrada', recepcion };
    } catch (error) {
      if (sinRespuestaDefinitiva(error)) {
        this.sinConfirmar.set(true);
        return { tipo: 'sin-confirmar' };
      }
      // Respuesta 4xx: el servidor no la registró. La próxima entrega usará otra clave.
      this.terminar();
      return { tipo: 'rechazada', errores: erroresDe(error) };
    } finally {
      this.enviando.set(false);
    }
  }

  private terminar(): void {
    this.pendiente = null;
    this.sinConfirmar.set(false);
  }
}

function erroresDe(error: unknown): ErrorCampo[] {
  if (error instanceof HttpErrorResponse) {
    const errores = (error.error as { errores?: unknown } | null)?.errores;
    if (Array.isArray(errores) && errores.length > 0) return errores as ErrorCampo[];
    if (error.status === 401) return [{ campo: '', mensaje: 'La sesión terminó. Inicie sesión de nuevo.' }];
  }
  return [{ campo: '', mensaje: 'No se pudo registrar la entrega.' }];
}
