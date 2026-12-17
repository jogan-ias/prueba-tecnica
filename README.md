# Recepción de cacao — corte vertical SVC (DS-FS-20261119-k5vj)

Registro y liquidación de entregas de cacao en grano seco en el centro de acopio
de San Vicente de Chucurí (SVC): API, persistencia y pantalla de la tablet.

| Capa            | Tecnología                                                         |
| --------------- | ------------------------------------------------------------------ |
| API             | NestJS 12 sobre `@nestjs/platform-node` (node:http)                |
| Persistencia    | SQL Server 2022 + Prisma ORM 7 (adaptador `@prisma/adapter-mssql`) |
| Cliente         | Angular 19                                                         |
| Ejecución local | Docker Compose                                                     |

## Requisitos

- Docker Desktop (con Docker Compose v2).
- Opcional, para trabajar fuera de Docker: Node.js 22 y pnpm (`corepack enable`).

## Instalar y ejecutar

```powershell
docker compose up --build
```

Levanta, en orden:

1. `db`: SQL Server en `localhost:1434` (usuario `sa`, contraseña `App_Passw0rd!`).
2. `db-init`: crea las bases `app` (aplicación) y `app_test` (pruebas) y termina.
3. `backend`: genera Prisma Client, aplica las migraciones, carga los productores
   iniciales y arranca la API en http://localhost:3000/api/v1.
4. `frontend`: Angular en http://localhost:4200. El servidor de desarrollo
   reenvía `/api` al backend (mismo origen, sin CORS). Inicie sesión con
   uno de los operarios simulados.

Variables opcionales en un archivo `.env` en la raíz: `MSSQL_SA_PASSWORD`,
`DB_NAME`, `DB_HOST_PORT`.

## Probar

Todas las pruebas (servidor y cliente) con un solo comando:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test.ps1     # Windows
sh scripts/test.sh                                            # Linux / macOS
```

Ejecuta, en Docker:

| Servicio        | Qué prueba                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `backend-test`  | Unitarias de reglas de negocio (Vitest) + e2e de la API contra SQL Server (`app_test`).                                                   |
| `frontend-test` | Validación del cliente, envío idempotente, formulario y revisión automática de accesibilidad WCAG 2.2 AA con axe-core (Karma + Chromium). |

Cada uno también corre por separado: `docker compose run --rm --build backend-test`
o `docker compose run --rm --build frontend-test`.

Las e2e reinician la base `app_test` al empezar; se niegan a correr contra
cualquier otra base.

Fuera de Docker (con `db` levantado), desde `backend/`:

```powershell
pnpm test                       # unitarias, sin base de datos
$env:DATABASE_URL='sqlserver://localhost:1434;database=app_test;user=sa;password={App_Passw0rd!};encrypt=true;trustServerCertificate=true'
pnpm test:e2e                   # e2e contra app_test
```

## API

Todas las peticiones llevan `Authorization: Bearer <token>`. La sesión es
simulada (ver `DECISIONES.md`); tokens disponibles:

| Token          | Operario  | Centro |
| -------------- | --------- | ------ |
| `tok-svc-op01` | OP-SVC-01 | SVC    |
| `tok-svc-op02` | OP-SVC-02 | SVC    |
| `tok-ecc-op01` | OP-ECC-01 | ECC    |

### `POST /api/v1/recepciones`

Encabezado obligatorio `Idempotency-Key: <UUID>`: lo genera la tablet una vez
por entrega y lo repite en cada reintento. Un reintento con la misma clave
devuelve la recepción ya registrada, sin crear otra.

```powershell
curl.exe -X POST http://localhost:3000/api/v1/recepciones `
  -H "Authorization: Bearer tok-svc-op01" `
  -H "Idempotency-Key: 6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b" `
  -H "Content-Type: application/json" `
  -d '{\"cedula_productor\":\"91234518\",\"peso_bruto_kg\":120.00,\"humedad_pct\":9.5,\"fecha_hora_pesaje\":\"2026-11-19T09:40:00-05:00\"}'
```

| Código | Cuándo                                                                         |
| ------ | ------------------------------------------------------------------------------ |
| 201    | Registrada (o reintento de una ya registrada). Cuerpo: `Recepcion`.            |
| 400    | `{ "errores": [ { "campo", "mensaje" } ] }`, un elemento por campo a corregir. |
| 401    | Sin token o token inválido.                                                    |
| 404    | El productor no existe (`campo: cedula_productor`).                            |
| 409    | La `Idempotency-Key` ya se usó para otra entrega.                              |

### `GET /api/v1/recepciones?fecha=AAAA-MM-DD&pagina=1&tamano=50`

Recepciones registradas ese día (hora de Colombia) en el centro del operario,
más recientes primero. `fecha` por defecto es hoy; `tamano` máximo 50.

## Estructura

```text
backend/
  prisma/schema.prisma            modelos Productor y Recepcion
  prisma/migrations/              migración inicial (+ CHECK y trigger de inmutabilidad)
  prisma/seeds/                   datos iniciales en SQL, por módulos (ver abajo)
  src/config/precios.ts           precios de referencia (configuración)
  src/recepciones/liquidacion.ts  reglas de liquidación (funciones puras)
  src/recepciones/validacion.ts   validación del contrato
  src/recepciones/*.service.ts    registro idempotente y listado paginado
  src/sesion/                     sesión simulada (guard Bearer)
  test/                           pruebas e2e
frontend/
  src/app/core/                   sesión simulada (solo en memoria) e interceptor del token
  src/app/recepciones/
    formulario-recepcion.*        formulario (FormGroup tipado + componentes PrimeNG)
    validacion-recepcion.ts       reglas del cliente (las mismas del servidor)
    envio-recepcion.service.ts    envío idempotente con reintentos
    liquidacion.component.ts      liquidación de la última entrega
    listado-recepciones.*         recepciones del día, paginadas (p-table lazy)
  src/app/accesibilidad.spec.ts   revisión axe-core WCAG 2.2 AA
  src/app/tema.ts                 tema PrimeNG Aura "cacao" y textos en español
scripts/test.ps1, scripts/test.sh comando único de pruebas
```

## Datos iniciales (seed)

```text
backend/prisma/seeds/
  seed.mjs                 ejecutor (Node, sin compilar)
  seed.manifest.json       módulos y archivos, en orden de ejecución
  productores/init.sql     productores de la sección 4.1
```

```powershell
node prisma/seeds/seed.mjs               # todos los módulos del manifiesto
node prisma/seeds/seed.mjs productores   # solo los módulos indicados
pnpm prisma:seed                         # lo mismo que el primero, vía Prisma
```

Usa `DATABASE_URL`. Cada módulo corre en una transacción y los archivos se
dividen en lotes con `GO`. Los `.sql` deben ser idempotentes (`MERGE` o
`IF NOT EXISTS`), porque el seed corre en cada arranque del contenedor.

Para agregar un módulo: crea `prisma/seeds/<modulo>/<archivo>.sql` y agrégalo a
`seed.manifest.json` después de los módulos de los que depende.

Documentos: `DECISIONES.md`, `INCIDENTE.md`, `RIESGOS.md`, `GUIA-EXTENSION.md`.
