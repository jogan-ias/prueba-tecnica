import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Operario, SESIONES_SIMULADAS } from './sesiones-simuladas.js';

interface PeticionConSesion {
  headers: Record<string, string | string[] | undefined>;
  operario?: Operario;
}

/** Exige `Authorization: Bearer <token>` y deja el operario en la petición. */
@Injectable()
export class SesionGuard implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest<PeticionConSesion>();
    const encabezado = peticion.headers['authorization'];
    const token =
      typeof encabezado === 'string' && encabezado.startsWith('Bearer ')
        ? encabezado.slice('Bearer '.length).trim()
        : undefined;
    const operario = token ? SESIONES_SIMULADAS[token] : undefined;
    if (!operario) {
      throw new UnauthorizedException({ mensaje: 'Sesión inválida o vencida.' });
    }
    peticion.operario = operario;
    return true;
  }
}

/** Operario autenticado de la petición (lo deja SesionGuard). */
export const OperarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): Operario =>
    contexto.switchToHttp().getRequest<PeticionConSesion>().operario as Operario,
);
