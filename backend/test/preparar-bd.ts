import { execSync } from 'node:child_process';

/**
 * Se ejecuta una vez antes de las pruebas e2e: deja la base de pruebas con la
 * migración y los productores iniciales. Como `migrate reset` borra todo, se
 * niega a correr si DATABASE_URL no apunta a una base llamada app_test.
 */
export default function prepararBaseDeDatos(): void {
  const url = process.env.DATABASE_URL ?? '';
  if (!/;database=app_test(;|$)/i.test(url)) {
    throw new Error(
      'Las pruebas e2e reinician la base de datos: DATABASE_URL debe apuntar a database=app_test.',
    );
  }
  execSync('pnpm exec prisma migrate reset --force', { stdio: 'inherit' });
  execSync('pnpm exec prisma db seed', { stdio: 'inherit' });
}
