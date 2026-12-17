/**
 * SESIÓN SIMULADA (solo desarrollo y pruebas). En producción el token sería un
 * JWT emitido por el proveedor de identidad corporativo y validado por firma;
 * el centro vendría en un claim. Ver DECISIONES.md.
 */
export interface Operario {
  id: string;
  nombre: string;
  centro: string;
}

export const SESIONES_SIMULADAS: Readonly<Record<string, Operario>> = {
  'tok-svc-op01': { id: 'OP-SVC-01', nombre: 'Operario mañana SVC', centro: 'SVC' },
  'tok-svc-op02': { id: 'OP-SVC-02', nombre: 'Operario tarde SVC', centro: 'SVC' },
  'tok-ecc-op01': { id: 'OP-ECC-01', nombre: 'Operario El Carmen', centro: 'ECC' },
};
