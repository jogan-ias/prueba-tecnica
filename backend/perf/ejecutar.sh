#!/bin/sh
# Prepara la base app_perf, arranca la API compilada y mide el rendimiento.
#   docker compose run --rm --build backend-perf
set -e

case "$DATABASE_URL" in
  *";database=app_perf;"* | *";database=app_perf") ;;
  *) echo "La medición reinicia la base: DATABASE_URL debe apuntar a database=app_perf." >&2; exit 1 ;;
esac

pnpm exec prisma generate
pnpm exec prisma migrate reset --force
node prisma/seeds/seed.mjs
pnpm exec nest build

node dist/main.js > /tmp/api.log 2>&1 &
API_PID=$!
trap 'kill $API_PID 2>/dev/null || true' EXIT

for i in $(seq 1 60); do
  if wget -q -O /dev/null --header="Authorization: Bearer tok-svc-op01" "http://localhost:3000/api/v1/recepciones?tamano=1"; then break; fi
  sleep 1
done

node perf/medir.mjs
