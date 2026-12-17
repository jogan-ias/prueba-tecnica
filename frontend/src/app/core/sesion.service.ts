import { Injectable, computed, signal } from '@angular/core';

export interface OperarioSimulado {
  token: string;
  nombre: string;
  centro: string;
  centroNombre: string;
}

/**
 * SESIÓN SIMULADA: los mismos tokens fijos que acepta el backend. En producción
 * el token vendría del proveedor de identidad corporativo (OIDC + PKCE).
 */
export const OPERARIOS_SIMULADOS: readonly OperarioSimulado[] = [
  { token: 'tok-svc-op01', nombre: 'Operario mañana SVC', centro: 'SVC', centroNombre: 'San Vicente de Chucurí' },
  { token: 'tok-svc-op02', nombre: 'Operario tarde SVC', centro: 'SVC', centroNombre: 'San Vicente de Chucurí' },
  { token: 'tok-ecc-op01', nombre: 'Operario El Carmen', centro: 'ECC', centroNombre: 'El Carmen de Chucurí' },
];

/**
 * El token vive solo en memoria: la tablet es compartida entre turnos y no
 * debe guardar nada en localStorage, sessionStorage ni cookies. Recargar la
 * página cierra la sesión.
 */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly actual = signal<OperarioSimulado | null>(null);

  readonly operario = this.actual.asReadonly();
  readonly activa = computed(() => this.actual() !== null);
  readonly token = computed(() => this.actual()?.token ?? null);

  iniciar(operario: OperarioSimulado): void {
    this.actual.set(operario);
  }

  cerrar(): void {
    this.actual.set(null);
  }
}
