#!/bin/sh
# Ejecuta todas las pruebas (servidor y cliente) en Docker.
#   sh scripts/test.sh
set -e
cd "$(dirname "$0")/.."
docker compose run --rm --build backend-test
docker compose run --rm --build frontend-test
echo 'Todas las pruebas pasaron.'
