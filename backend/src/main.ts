import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';
import { NestFactory } from '@nestjs/core';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';
import { configurarApp } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
  );
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

/**
 * Node atiende cada proceso en un solo hilo: para usar varios núcleos se
 * arrancan API_WORKERS procesos que comparten el puerto (node:cluster).
 * La API no guarda estado en memoria, así que cualquier proceso atiende
 * cualquier petición. API_WORKERS=0 usa un proceso por núcleo.
 */
const pedidos = Number(process.env.API_WORKERS ?? 1);
const procesos = pedidos === 0 ? availableParallelism() : Math.max(1, pedidos);

if (procesos > 1 && cluster.isPrimary) {
  for (let i = 0; i < procesos; i++) cluster.fork();
  // Si un proceso muere, se reemplaza.
  cluster.on('exit', () => cluster.fork());
} else {
  await bootstrap();
}
