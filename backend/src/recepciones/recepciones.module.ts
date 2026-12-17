import { Module } from '@nestjs/common';
import { Reloj, RelojSistema } from '../comun/reloj.js';
import { RecepcionesController } from './recepciones.controller.js';
import { RecepcionesService } from './recepciones.service.js';

@Module({
  controllers: [RecepcionesController],
  providers: [RecepcionesService, { provide: Reloj, useClass: RelojSistema }],
})
export class RecepcionesModule {}
