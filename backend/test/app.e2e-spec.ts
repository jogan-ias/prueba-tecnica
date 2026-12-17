import { Test, TestingModule } from '@nestjs/testing';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('AppController (e2e)', () => {
  let app: NestNodeApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // La ruta raíz no usa la base de datos.
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = moduleFixture.createNestApplication<NestNodeApplication>(
      new NodeAdapter(),
    );
    await app.init();
  });

  it('/ (GET)', async () => {
    const result = await app.inject({ method: 'GET', url: '/' });
    expect(result.statusCode).toBe(200);
    expect(result.body).toBe('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
