import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ErroresException } from '../comun/errores.js';
import { Reloj } from '../comun/reloj.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Operario } from '../sesion/sesiones-simuladas.js';
import { liquidar } from './liquidacion.js';
import {
  aRecepcionDto,
  FilaRecepcion,
  RecepcionDto,
  SELECCION_RECEPCION,
} from './recepcion.mapper.js';
import { ConsultaListado, EntradaRecepcion } from './validacion.js';

export interface Pagina<T> {
  items: T[];
  pagina: number;
  tamano: number;
  total: number;
}

const centikg = (kg: number) => (kg / 100).toFixed(2);

@Injectable()
export class RecepcionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reloj: Reloj,
  ) {}

  /**
   * Registra y liquida una entrega. Es idempotente por `clave`: si la tablet
   * reintenta el mismo envío, devuelve la recepción ya registrada en lugar de
   * crear otra (causa raíz del incidente del 14 de noviembre).
   */
  async registrar(
    operario: Operario,
    clave: string,
    entrada: EntradaRecepcion,
  ): Promise<RecepcionDto> {
    // Dos lecturas independientes en paralelo: un viaje a la base en lugar de dos.
    const [previa, productor] = await Promise.all([
      this.buscarPorClave(clave),
      this.prisma.productor.findUnique({
        where: { cedula: entrada.cedula },
        select: { id: true },
      }),
    ]);
    if (previa) return this.repeticion(previa, operario, entrada);
    if (!productor) {
      throw new ErroresException(
        [
          {
            campo: 'cedula_productor',
            mensaje: 'No existe un productor con esa cédula.',
          },
        ],
        HttpStatus.NOT_FOUND,
      );
    }

    const liquidacion = liquidar(
      entrada.pesoBrutoCentikg,
      entrada.humedadDecimas,
      entrada.precioCopKg,
    );
    try {
      const fila = await this.prisma.recepcion.create({
        data: {
          claveIdempotencia: clave,
          centro: operario.centro,
          operario: operario.id,
          productorId: productor.id,
          pesoBrutoKg: centikg(entrada.pesoBrutoCentikg),
          humedadPct: (entrada.humedadDecimas / 10).toFixed(1),
          pesoLiquidableKg: centikg(liquidacion.pesoLiquidableCentikg),
          precioReferenciaCopKg: entrada.precioCopKg,
          valorAPagarCop: liquidacion.valorAPagarCop,
          estado: liquidacion.estado,
          fechaHoraPesaje: entrada.fechaHoraPesaje,
          fechaHoraRegistro: this.reloj.ahora(),
        },
        select: SELECCION_RECEPCION,
      });
      return aRecepcionDto(fila);
    } catch (error) {
      // Dos envíos con la misma clave llegaron a la vez: gana el primero.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const ganadora = await this.buscarPorClave(clave);
        if (ganadora) return this.repeticion(ganadora, operario, entrada);
      }
      throw error;
    }
  }

  /** Recepciones del día del centro del operario, más recientes primero. */
  async listar(
    operario: Operario,
    consulta: ConsultaListado,
  ): Promise<Pagina<RecepcionDto>> {
    const where: Prisma.RecepcionWhereInput = {
      centro: operario.centro,
      fechaHoraRegistro: { gte: consulta.desde, lt: consulta.hasta },
    };
    // Página y total en paralelo, sin transacción: con recepciones llegando, el
    // total puede ir una fila adelante de la página; no afecta a la pantalla.
    const [filas, total] = await Promise.all([
      this.prisma.recepcion.findMany({
        where,
        select: SELECCION_RECEPCION,
        orderBy: [{ fechaHoraRegistro: 'desc' }, { id: 'desc' }],
        skip: (consulta.pagina - 1) * consulta.tamano,
        take: consulta.tamano,
      }),
      this.prisma.recepcion.count({ where }),
    ]);
    return {
      items: filas.map(aRecepcionDto),
      pagina: consulta.pagina,
      tamano: consulta.tamano,
      total,
    };
  }

  private buscarPorClave(clave: string) {
    return this.prisma.recepcion.findUnique({
      where: { claveIdempotencia: clave },
      select: SELECCION_RECEPCION,
    });
  }

  /** Una clave repetida solo es válida para la misma entrega del mismo centro. */
  private repeticion(
    previa: FilaRecepcion,
    operario: Operario,
    entrada: EntradaRecepcion,
  ): RecepcionDto {
    const mismaEntrega =
      previa.centro === operario.centro &&
      previa.productor.cedula === entrada.cedula &&
      Math.round(previa.pesoBrutoKg.toNumber() * 100) ===
        entrada.pesoBrutoCentikg &&
      Math.round(previa.humedadPct.toNumber() * 10) ===
        entrada.humedadDecimas &&
      previa.fechaHoraPesaje.getTime() === entrada.fechaHoraPesaje.getTime();
    if (!mismaEntrega) {
      throw new ErroresException(
        [
          {
            campo: 'Idempotency-Key',
            mensaje: 'La clave ya se usó para otra entrega.',
          },
        ],
        HttpStatus.CONFLICT,
      );
    }
    return aRecepcionDto(previa);
  }
}
