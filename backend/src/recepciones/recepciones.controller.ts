import { Body, Controller, Get, Headers, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { ErroresException } from '../comun/errores.js';
import { Reloj } from '../comun/reloj.js';
import { fechaColombia } from '../comun/tiempo-colombia.js';
import { OperarioActual, SesionGuard } from '../sesion/sesion.guard.js';
import type { Operario } from '../sesion/sesiones-simuladas.js';
import { RecepcionDto } from './recepcion.mapper.js';
import { Pagina, RecepcionesService } from './recepciones.service.js';
import { validarClaveIdempotencia, validarListado, validarRecepcion } from './validacion.js';

@Controller('recepciones')
@UseGuards(SesionGuard)
export class RecepcionesController {
  constructor(
    private readonly servicio: RecepcionesService,
    private readonly reloj: Reloj,
  ) {}

  @Post()
  @HttpCode(201)
  async registrar(
    @OperarioActual() operario: Operario,
    @Headers('idempotency-key') clave: unknown,
    @Body() cuerpo: unknown,
  ): Promise<RecepcionDto> {
    const claveValida = validarClaveIdempotencia(clave);
    const entrada = validarRecepcion(cuerpo, this.reloj.ahora());
    const errores = [
      ...(claveValida.ok ? [] : claveValida.errores),
      ...(entrada.ok ? [] : entrada.errores),
    ];
    if (!claveValida.ok || !entrada.ok) throw new ErroresException(errores);
    return this.servicio.registrar(operario, claveValida.valor, entrada.valor);
  }

  @Get()
  async listar(
    @OperarioActual() operario: Operario,
    @Query() consulta: Record<string, unknown>,
  ): Promise<Pagina<RecepcionDto>> {
    const valida = validarListado(consulta, fechaColombia(this.reloj.ahora()));
    if (!valida.ok) throw new ErroresException(valida.errores);
    return this.servicio.listar(operario, valida.valor);
  }
}
