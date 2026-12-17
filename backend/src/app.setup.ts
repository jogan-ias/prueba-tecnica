import type { NestNodeApplication } from '@nestjs/platform-node';

/** Configuración común a main.ts y a las pruebas e2e. */
export function configurarApp(app: NestNodeApplication): NestNodeApplication {
  app.setGlobalPrefix('api/v1');
  // Las respuestas contienen datos personales: ningún navegador ni proxy las guarda.
  app.use((_req: unknown, res: { setHeader(n: string, v: string): void }, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.enableShutdownHooks();
  return app;
}
