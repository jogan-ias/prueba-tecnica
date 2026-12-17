# Medición de rendimiento

Fecha: 2026-12-17T05:35:30.617Z · Recepciones del día en SVC: 2000 · Procesos de la API: 4
Entorno: Docker Desktop local (API NestJS compilada, `node dist/main`, y SQL Server 2022 en contenedores).

| Endpoint | Peticiones | Errores | p50 (ms) | p95 (ms) | p99 (ms) | Máx (ms) | Página más pesada | Objetivo | Resultado |
|---|---|---|---|---|---|---|---|---|---|
| GET /recepciones (tamano=50), 6 concurrentes | 400 | 0 | 48.1 | 101.7 | 128.1 | 233.8 | 19.1 KB | p95 ≤ 200 ms y ≤ 30 KB | Cumple · Cumple |
| GET /recepciones (tamano=50), 20 concurrentes (informativo) | 400 | 0 | 76 | 118.8 | 133.1 | 143.6 | 19.1 KB | — | Informativo |
| POST /recepciones, 20 concurrentes | 400 | 0 | 117.2 | 198.5 | 277.5 | 414.5 | — | p95 ≤ 300 ms | Cumple |

GET recorre las 40 páginas de 50. Cada POST usa una clave de idempotencia nueva
(entregas distintas). Se descartan 40 peticiones de calentamiento por endpoint.
