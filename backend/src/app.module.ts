import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { RecepcionesModule } from './recepciones/recepciones.module.js';

@Module({
  imports: [PrismaModule, RecepcionesModule],
})
export class AppModule {}
