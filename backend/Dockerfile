FROM node:22-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile
COPY . .
EXPOSE 3000
# Genera Prisma Client (src/generated está en .gitignore), aplica migraciones,
# carga los productores iniciales (idempotente) y arranca en modo watch.
CMD ["sh", "-c", "pnpm prisma:generate && pnpm exec prisma migrate deploy && pnpm exec prisma db seed && pnpm start:dev"]
