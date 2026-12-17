import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/preparar-bd.ts'],
    // Comparten una sola base de datos: un archivo a la vez.
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
