import { HttpException, HttpStatus } from '@nestjs/common';

export interface ErrorCampo {
  campo: string;
  mensaje: string;
}

/** Respuesta de error del contrato: { "errores": [ { campo, mensaje } ] }. */
export class ErroresException extends HttpException {
  constructor(errores: ErrorCampo[], estado: HttpStatus = HttpStatus.BAD_REQUEST) {
    super({ errores }, estado);
  }
}
