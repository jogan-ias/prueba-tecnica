import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seeds/seed.mjs',
  },
  datasource: {
    // sqlserver://HOST:PORT;database=DB;user=USER;password={PASSWORD};encrypt=true;trustServerCertificate=true
    url: env('DATABASE_URL'),
  },
});
