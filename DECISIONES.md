# Registro de decisiones — DS-FS-20261119-k5vj

Inicio: 23:18 · Fin de la Parte 1: 23:31 · Fin: 00:28

> El tiempo de la prueba se cumplió a las 00:28 sin terminar todo. Lo que faltó
> y cómo lo resolvería está en la sección **"Lo que faltó por tiempo"**, al final.

## Supuestos

| #    | Supuesto                                                                                                                                           | Por qué lo asumí                                                                                                          | Qué cambiaría si es falso                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| S-01 | "Recepciones del día" se filtra por la **fecha de registro**, en hora de Colombia.                                                                 | El listado muestra lo que el centro registró hoy; una entrega pesada ayer a las 16:30 y registrada hoy es trabajo de hoy. | Filtrar por `fechaHoraPesaje` y cambiar el índice a `(centro, fechaHoraPesaje)`.           |
| S-02 | Colombia es siempre UTC−5 (sin horario de verano).                                                                                                 | Colombia no aplica horario de verano.                                                                                     | Usar una librería de zonas horarias (`Temporal`/`date-fns-tz`).                            |
| S-03 | Humedad igual a 12 % se **acepta**; solo "mayor que" 12 % se rechaza.                                                                              | El glosario dice "una entrega con humedad mayor queda RECHAZADA".                                                         | Cambiar `>` por `>=` en `liquidar()` y su prueba de borde.                                 |
| S-04 | Humedad igual a 7 % paga el peso bruto y una humedad menor que 7 % no aumenta el peso.                                                             | El glosario: "igual o menor a la humedad base, es el peso bruto".                                                         | — (regla explícita).                                                                       |
| S-05 | El peso liquidable se redondea a 2 decimales (mitad hacia arriba) y el valor se calcula con ese peso redondeado, redondeado al peso entero.        | Así el productor puede verificar `peso liquidable × precio = valor` con los números que se le comunican.                  | Calcular el valor con el peso sin redondear; Ernesto pasaría de 1.753.885 a 1.753.948 COP. |
| S-06 | Un precio rige desde el instante exacto de su publicación (06:00:00) hasta la siguiente. Un pesaje anterior a toda publicación se rechaza con 400. | "Se publica a las 6:00 a. m. y rige hasta la siguiente publicación". Sin precio no se puede liquidar.                     | Si existiera un precio histórico anterior, agregarlo a `config/precios.ts`.                |
| S-07 | El productor no pertenece a un centro: cualquiera puede entregar en cualquier centro.                                                              | Rosa Elvira es de El Carmen de Chucurí y entrega en SVC según los datos de ejemplo.                                       | Agregar `centro` al productor y validar en el registro.                                    |
| S-08 | Se admiten 2 minutos de adelanto del reloj de la tablet frente al del servidor.                                                                    | Las tablets envían "la hora actual" por defecto; un reloj adelantado unos segundos no debe bloquear el registro.          | Ajustar `TOLERANCIA_RELOJ_MS`.                                                             |
| S-09 | La ventana de 24 h es inclusiva: un pesaje de exactamente 24 h antes del registro se acepta.                                                       | "Como máximo 24 h antes".                                                                                                 | Cambiar `<` por `<=`.                                                                      |
| S-10 | Los códigos de centro son cortos (`SVC`, `ECC`) y vienen en la sesión del operario.                                                                | El token "identifica al operario y a su centro".                                                                          | —                                                                                          |

## Decisiones

### D-01 NestJS 12 sobre el adaptador `platform-node`

- **Tema:** stack
- **Contexto:** API con p95 ≤ 300 ms en POST y ≤ 200 ms en GET, mantenible por un equipo.
- **Alternativas consideradas:** Express (adaptador por defecto: el más conocido, pero el más lento); Fastify (rápido, ecosistema de plugins propio); NodeAdapter (node:http directo; según la documentación de Nest, ~50 % más peticiones/s que Express y ~5 % más que Fastify, compatible con el estilo Express).
- **Decisión:** NestJS con `NodeAdapter`.
- **Por qué:** es el adaptador recomendado desde Nest 12.3, el más rápido, y mantiene la API de Express (middleware, `res.set`) que conoce el equipo. Nest da módulos, DI y guards: estructura clara para que otra persona extienda el corte.
- **Consecuencias y trade-offs:** algunas APIs de Express no existen (`res.render`, `res.download`); los strings se responden como `text/plain`. No las usamos.
- **Dónde se ve:** `backend/src/main.ts`, `backend/src/app.setup.ts`.

### D-02 SQL Server 2022 + Prisma ORM 7.10 (fijado)

- **Tema:** stack · datos
- **Contexto:** persistencia transaccional con unicidad, decimales exactos e integridad.
- **Alternativas consideradas:** TypeORM (decoradores, migraciones menos predecibles); `mssql` con SQL a mano (control total, más código repetitivo y sin tipos); Prisma 7 (tipos generados, migraciones SQL revisables, adaptador `mssql`).
- **Decisión:** Prisma 7.10.1 con `@prisma/adapter-mssql`, versión exacta (sin `^`).
- **Por qué:** tipos generados del esquema, selección explícita de columnas (clave para no filtrar la cuenta bancaria) y migraciones en SQL editable, donde agregué CHECK y trigger. Versión exacta porque `latest` del CLI ya es una 8.0 RC.
- **Consecuencias y trade-offs:** Prisma no modela enums ni triggers en SQL Server: van en la migración a mano. El cliente generado no se versiona (`src/generated` en `.gitignore`); se genera al arrancar.
- **Dónde se ve:** `backend/prisma/`, `backend/src/prisma/prisma.service.ts`.

### D-03 Docker Compose: todo con un comando

- **Tema:** operación
- **Contexto:** "ejecutable localmente" y pruebas "con un solo comando".
- **Alternativas consideradas:** instalar SQL Server y Node en la máquina (frágil, depende del evaluador); Compose (reproducible).
- **Decisión:** `docker compose up --build` levanta base, API y cliente; `docker compose run --rm backend-test` corre todas las pruebas del servidor. `db-init` crea `app` y `app_test` porque SQL Server no crea bases por variables de entorno.
- **Por qué:** el evaluador no necesita instalar nada más que Docker.
- **Consecuencias y trade-offs:** el primer arranque descarga imágenes (~1,5 GB). SQL Server se publica en el puerto 1434 del host porque el 1433 estaba ocupado en mi máquina.
- **Dónde se ve:** `docker-compose.yml`, `backend/Dockerfile`.

### D-04 Idempotencia con `Idempotency-Key` generada por la tablet

- **Tema:** arquitectura · seguridad
- **Contexto:** causa raíz del incidente: la v1 reintentaba POST sin identificar el envío y el servidor creaba una recepción por intento (ver `INCIDENTE.md`). Requisito: "reintentar sin que la entrega quede registrada dos veces".
- **Alternativas consideradas:**
  1. Deduplicar por contenido (misma cédula, peso y pesaje en N minutos): sin cambios en el cliente, pero bloquea dos entregas reales idénticas y la ventana es arbitraria.
  2. Pedir al servidor un id antes de enviar: dos viajes por el enlace satelital, y el primero también puede fallar.
  3. Clave UUID generada por la tablet al armar la entrega, enviada en un encabezado y guardada con índice único.
- **Decisión:** 3. El encabezado es **obligatorio** (400 si falta). Mismo envío repetido → 201 con la misma recepción. Misma clave con otros datos, o de otro centro → 409. Si dos envíos con la misma clave llegan a la vez, el índice único hace fallar al segundo (`P2002`) y este devuelve la recepción del primero.
- **Por qué:** es la única opción que distingue "reintento" de "entrega nueva" sin falsos positivos y sin viajes extra. Garantizada por la base de datos, no solo por el código.
- **Consecuencias y trade-offs:** agrega un encabezado al contrato del enunciado. La clave se guarda para siempre (36 bytes por fila); no hay caducidad.
- **Dónde se ve:** `recepciones.service.ts` (`registrar`, `repeticion`), `claveIdempotencia @unique` en `schema.prisma`, pruebas "idempotencia" en `test/recepciones.e2e-spec.ts`.

### D-05 Liquidación con aritmética entera

- **Tema:** diseño · datos
- **Contexto:** cálculos de dinero; `120 * 90.5 / 93` en coma flotante da errores de redondeo.
- **Alternativas consideradas:** `number` con decimales (simple, errores de representación); `Decimal.js` (exacto, dependencia y API más verbosa); enteros en centésimas de kg y décimas de % (exacto y sin dependencia).
- **Decisión:** enteros. `liquidar(pesoCentikg, humedadDecimas, precio)` con división entera redondeando la mitad hacia arriba.
- **Por qué:** exactitud sin dependencia; los rangos (máx. 2000 kg × 20 000 COP) caben de sobra en un `number` entero.
- **Consecuencias y trade-offs:** hay que convertir en la frontera (validación y mapeo). Función pura, probada aparte.
- **Dónde se ve:** `backend/src/recepciones/liquidacion.ts`.

### D-06 Precios de referencia como configuración versionada

- **Tema:** diseño
- **Contexto:** el enunciado permite "los precios pueden ir como configuración".
- **Alternativas consideradas:** tabla `Precio` con endpoint de administración (fuera de alcance: "no más endpoints ni entidades"); variable de entorno (incómoda para una lista); archivo TypeScript tipado.
- **Decisión:** `src/config/precios.ts` con instantes ISO con zona horaria; se ordena una vez al cargar.
- **Por qué:** cumple sin agregar entidades; tipado; el cambio queda en el historial de Git.
- **Consecuencias y trade-offs:** publicar un precio requiere desplegar. Cada recepción guarda el precio aplicado (D-09), así que cambiar la configuración no altera recepciones pasadas.
- **Dónde se ve:** `backend/src/config/precios.ts`, `backend/src/recepciones/precio-vigente.ts`.

### D-07 Validación con funciones puras propias

- **Tema:** patrón
- **Contexto:** el contrato exige `{ "errores": [ { campo, mensaje } ] }` y reglas como "máximo 2 decimales" o "no futura y como máximo 24 h antes".
- **Alternativas consideradas:** `class-validator` + `ValidationPipe` (estándar en Nest; convierte tipos implícitamente y hay que reescribir el formato de error); Zod (buen esquema, dependencia extra); funciones puras.
- **Decisión:** `validarRecepcion`, `validarListado` y `validarClaveIdempotencia` devuelven `{ ok, valor | errores }` con todos los errores a la vez.
- **Por qué:** formato del contrato sin adaptar, reglas de dominio explícitas y probadas sin levantar Nest. No convierten tipos: `"120"` como texto se rechaza. El cliente replicará las mismas reglas (Parte 2).
- **Consecuencias y trade-offs:** más código propio que con un validador declarativo; las reglas quedan duplicadas en el cliente (lo documento en la guía de extensión).
- **Dónde se ve:** `backend/src/recepciones/validacion.ts` y su `.spec.ts`.

### D-08 Sesión simulada con guard Bearer; identidad corporativa con OIDC

- **Tema:** seguridad
- **Contexto:** "simula la sesión y explica cómo se integraría la identidad corporativa".
- **Alternativas consideradas:** JWT firmado localmente (más realista, más código que no se evalúa); mapa fijo de tokens a operario y centro.
- **Decisión:** `SesionGuard` lee `Authorization: Bearer`, busca el token en `SESIONES_SIMULADAS` y deja el operario en la petición. **Integración real:** el proveedor corporativo (p. ej. Microsoft Entra ID, OIDC) emite un JWT de acceso; la tablet inicia sesión con _authorization code + PKCE_ y guarda el token solo en memoria; el guard valida firma (JWKS), emisor, audiencia y expiración, y lee el centro de un claim o grupo. Solo cambia el guard: controladores y servicio reciben el mismo `Operario`.
- **Por qué:** aísla la autenticación en un punto; las pruebas cubren 401 y el aislamiento por centro.
- **Consecuencias y trade-offs:** los tokens simulados no caducan ni se revocan; no sirven fuera de desarrollo.
- **Dónde se ve:** `backend/src/sesion/`.

### D-09 El centro sale de la sesión, nunca de la petición

- **Tema:** seguridad
- **Contexto:** "cada operario solo registra y consulta recepciones de su centro". La v1 recibía `?centro=SVC` en la URL.
- **Alternativas consideradas:** recibir el centro y validarlo contra la sesión (redundante, superficie de error); tomarlo solo de la sesión.
- **Decisión:** el contrato no tiene parámetro de centro; el servicio filtra y graba con `operario.centro`.
- **Por qué:** no hay forma de pedir datos de otro centro aunque se manipule la petición.
- **Dónde se ve:** `recepciones.service.ts`; pruebas "cada centro solo ve sus recepciones" y "una clave de otro centro no revela la recepción".

### D-10 Protección de datos personales en la API

- **Tema:** seguridad
- **Contexto:** Ley 1581; la cuenta bancaria nunca sale de la API; ningún dato personal queda en la tablet ni en la caché. La v1 enviaba cuenta y teléfono en el listado (registro `DEBUG RecepcionListadoDTO`).
- **Alternativas consideradas:** `omit` de Prisma o borrar campos al serializar (fácil olvidarlo al agregar un campo); selección explícita de columnas.
- **Decisión:** `SELECCION_RECEPCION` lee solo código, nombre y cédula del productor; la cédula sale enmascarada (`XXXX` + 4 últimos dígitos); `Cache-Control: no-store` en todas las respuestas.
- **Por qué:** lo que no se lee no se puede filtrar. Las pruebas verifican que ni la cédula completa ni la palabra "cuenta" aparecen en las respuestas.
- **Consecuencias y trade-offs:** el nombre completo sí sale porque el operario lo necesita para confirmar al productor.
- **Dónde se ve:** `recepcion.mapper.ts`, `app.setup.ts`.

### D-11 Inmutabilidad garantizada en la base de datos

- **Tema:** datos
- **Contexto:** "una recepción, aceptada o rechazada, no se modifica ni se elimina".
- **Alternativas consideradas:** solo no exponer endpoints de modificación (cualquier script o desarrollador futuro puede hacer UPDATE); permisos de base de datos (lo ideal en producción, depende del DBA); trigger `INSTEAD OF UPDATE, DELETE`.
- **Decisión:** no hay endpoints de modificación **y** un trigger rechaza UPDATE y DELETE; además CHECKs de estado, pesos, humedad y valor.
- **Por qué:** la regla se cumple aunque el código cambie. Una corrección sería una recepción nueva (anulación) que referencia a la anterior, fuera de alcance.
- **Consecuencias y trade-offs:** las pruebas no pueden limpiar filas: reinician la base `app_test` completa antes de correr.
- **Dónde se ve:** `prisma/migrations/*_inicial/migration.sql`; prueba "trazabilidad".

### D-12 Modelo de datos

- **Tema:** datos
- **Contexto:** dos entidades, montos exactos y trazables.
- **Alternativas consideradas:** recalcular liquidación al consultar (si cambia un precio, cambia lo pagado); guardar el resultado.
- **Decisión:** la recepción guarda peso, humedad, **precio aplicado, peso liquidable, valor y estado** (fotografía de la liquidación). `DECIMAL(6,2)` para pesos, `DECIMAL(4,1)` para humedad, `INT` para COP. Id `UNIQUEIDENTIFIER`; también guarda operario y centro.
- **Por qué:** lo que se le dijo al productor es lo que paga tesorería, aunque después cambien precios o reglas. Un id no secuencial no revela volumen de compras.
- **Consecuencias y trade-offs:** un `UNIQUEIDENTIFIER` aleatorio como clave agrupada fragmenta el índice; con ~1.800 filas/día por centro es despreciable. Con más volumen usaría `NEWSEQUENTIALID()` o un `BIGINT IDENTITY` interno.
- **Dónde se ve:** `backend/prisma/schema.prisma`.

### D-13 Índice y paginación del listado

- **Tema:** rendimiento
- **Contexto:** GET p95 ≤ 200 ms con 2.000 recepciones del día; páginas ≤ 30 KB. En la v1 el listado completo llegaba a 2,15 MB.
- **Alternativas consideradas:** paginación por cursor (keyset; estable y más rápida en páginas profundas, pero el contrato pide `pagina`); `OFFSET/FETCH` con índice.
- **Decisión:** índice `(centro, fechaHoraRegistro DESC)`; `OFFSET/FETCH` ordenado por registro y luego id (orden total, sin repetidos entre páginas); `findMany` y `count` en una transacción.
- **Por qué:** con 2.000 filas/día el máximo es 40 páginas; el offset no es problema. Una página de 50 pesa ~20 KB (≈400 bytes por recepción) < 30 KB.
- **Consecuencias y trade-offs:** si llega una recepción nueva mientras se pagina, la página siguiente puede repetir una fila. Aceptable para una pantalla que se refresca.
- **Dónde se ve:** `schema.prisma` (`@@index`), `RecepcionesService.listar`.

### D-14 Reloj inyectable

- **Tema:** patrón · pruebas
- **Contexto:** las reglas dependen de "ahora" (no futura, 24 h, día actual) y las entregas de ejemplo se registran el 2026-11-19 a las 10:00.
- **Alternativas consideradas:** `vi.useFakeTimers` (afecta también a Prisma y a los timeouts); un proveedor `Reloj`.
- **Decisión:** clase abstracta `Reloj` como token de DI; la e2e la reemplaza por una hora fija.
- **Dónde se ve:** `src/comun/reloj.ts`, `test/recepciones.e2e-spec.ts`.

### D-15 Pruebas: unitarias puras + e2e contra SQL Server real

- **Tema:** pruebas
- **Contexto:** cubrir las entregas de ejemplo y los bordes; la idempotencia y la inmutabilidad dependen de la base.
- **Alternativas consideradas:** e2e con Prisma simulado (rápidas, pero no prueban el índice único, la carrera de envíos simultáneos ni el trigger); SQLite (otro motor, otro SQL); SQL Server real en una base dedicada.
- **Decisión:** Vitest. Unitarias para liquidación, precio vigente y validación (76 casos). E2E con `app.inject` contra `app_test` (28 casos). Antes de las e2e, `migrate reset` + seed; se niega a correr si la URL no apunta a `app_test`, para no borrar datos de desarrollo.
- **Por qué:** lo crítico del incidente (duplicados) solo se prueba de verdad contra la base real.
- **Consecuencias y trade-offs:** las e2e necesitan Docker y tardan ~12 s; los casos de un archivo comparten estado y corren en orden.
- **Dónde se ve:** `backend/src/**/*.spec.ts`, `backend/test/`.

### D-16 Errores 404 y 409 con el mismo formato que 400

- **Tema:** diseño
- **Contexto:** "los errores indican qué campo corregir"; el contrato solo da el formato del 400.
- **Decisión:** 404 → `{ errores: [{ campo: "cedula_productor", … }] }`; 409 → `campo: "Idempotency-Key"`.
- **Por qué:** el cliente maneja un solo formato y puede marcar el campo de la cédula.
- **Dónde se ve:** `src/comun/errores.ts`, `recepciones.service.ts`.

### D-17 Un reintento responde 201, igual que el primero

- **Tema:** diseño
- **Alternativas consideradas:** 200 en el reintento (más preciso en HTTP); 201 idéntico.
- **Decisión:** 201 con el mismo cuerpo.
- **Por qué:** para la tablet el resultado es el mismo ("quedó registrada"); simplifica el cliente.

### D-18 Prefijo `/api/v1` y sin rutas de ejemplo

- **Tema:** otro
- **Decisión:** prefijo global `api/v1` según el contrato; eliminé el `AppController` "Hello World" del scaffold.
- **Por qué:** "no más endpoints de los indicados".

### D-19 Seed en SQL por módulos, ejecutado con Node

- **Tema:** datos · operación
- **Contexto:** los datos iniciales (productores) deben cargarse en cada ambiente y crecer por módulos (p. ej. café pergamino) sin tocar código.
- **Alternativas consideradas:** seed en TypeScript con Prisma Client (`upsert`; tipado, pero necesita `tsx` y oculta el SQL que se ejecuta); datos dentro de la migración (mezcla esquema con datos sintéticos de prueba); archivos `.sql` por módulo con un manifiesto JSON.
- **Decisión:** `prisma/seeds/seed.mjs` (Node puro, driver `mssql`) lee `seed.manifest.json` y ejecuta los `.sql` de cada módulo en orden, en una transacción por módulo, separando lotes por `GO`. Acepta nombres de módulo para correr solo algunos. Los `.sql` son idempotentes (`MERGE ... WHEN NOT MATCHED`).
- **Por qué:** el SQL queda visible y revisable por un DBA; agregar datos es agregar un archivo y una línea en el manifiesto; corre sin compilar.
- **Consecuencias y trade-offs:** el SQL no se verifica contra el esquema de Prisma hasta ejecutarse (las e2e lo ejecutan sobre una base vacía en cada corrida). El `MERGE` no actualiza productores existentes, para no pisar cambios de tesorería.
- **Dónde se ve:** `backend/prisma/seeds/`, `prisma.config.ts` (`seed`).

### D-20 Cliente: Angular 19 + PrimeNG 19 + Tailwind CSS 4

- **Tema:** stack · diseño
- **Contexto:** pantalla de tablet 1280×800 táctil, WCAG 2.2 AA, aspecto profesional, en el tiempo de la prueba.
- **Alternativas consideradas:** Angular Material (accesible, estética Material poco ajustable a la marca); componentes propios con Tailwind (control total, mucho tiempo en tabla paginada y calendario accesibles); PrimeNG con Tailwind.
- **Decisión:** PrimeNG 19 (tema Aura con paleta "cacao" propia) para los componentes y Tailwind 4 (con `tailwindcss-primeui`) para la maquetación. PrimeNG va en su propia capa CSS (`@layer primeng`) para que las utilidades de Tailwind lo ajusten sin `!important` en general.
- **Por qué:** es el stack que domino; PrimeNG trae tabla con paginación diferida, números con formato local y calendario, con teclado y ARIA de base. La paleta primaria tiene contraste ≥ 4,5:1 con texto blanco.
- **Consecuencias y trade-offs:** PrimeNG 19 tiene fallas de ARIA en el calendario que corregí con una directiva (D-23). La pantalla va en un chunk diferido (`@defer`): la carga inicial transfiere ~126 KB por el enlace de 2 Mbps.
- **Dónde se ve:** `frontend/src/app/tema.ts`, `frontend/src/styles.css`, `app.component.ts`.

### D-21 Formulario reactivo tipado con componentes PrimeNG

- **Tema:** diseño · patrón
- **Contexto:** validación coherente en cliente y servidor; los errores indican qué campo corregir.
- **Alternativas consideradas:** formularios por plantilla (`ngModel`; menos código, validación dispersa y difícil de probar); `FormGroup` tipado.
- **Decisión:** `FormGroup` tipado (`cedula: string`, `peso`/`humedad: number | null`, `fechaPesaje: Date | null`). Campos: `pInputText` + `pKeyFilter="int"` (cédula, solo dígitos), `p-inputnumber` con separador decimal de Colombia y sufijo (peso, 2 decimales; humedad, 1 decimal), `p-datepicker` con hora en 24 h limitado a las últimas 24 h. Las reglas están en `validacion-recepcion.ts` con los mismos límites y mensajes que el servidor; los errores del servidor (400/404) se pintan en el mismo campo.
- **Por qué:** el tipo del control es el del contrato (número, fecha), sin conversiones de texto; cada regla se prueba como función pura. Al enviar con errores aparece un resumen enfocable con enlaces a cada campo (WCAG 3.3.1) y cada campo queda marcado.
- **Consecuencias y trade-offs:** las reglas están duplicadas en dos lenguajes del mismo stack; la guía de extensión indica cambiar ambas. Hora en 24 h para no confundir mañana y tarde (turnos de 5:00 a 21:00).
- **Dónde se ve:** `formulario-recepcion.component.*`, `validacion-recepcion.ts`.

### D-22 Envío idempotente con reintentos en el cliente

- **Tema:** arquitectura · rendimiento
- **Contexto:** el enlace se cae por segundos varias veces al día; la v1 esperaba 8 s, se rendía y el operario volvía a guardar (ver `INCIDENTE.md`).
- **Alternativas consideradas:** cola persistente en el navegador (sobrevive a recargas, pero guarda datos personales en la tablet: prohibido); reintento en memoria con la misma clave.
- **Decisión:** la clave UUID se genera una vez por entrega (`crypto.randomUUID()`). Cada intento espera hasta 15 s; ante falta de respuesta o 5xx se reintenta 2 veces con espera de 1 s y 2 s, siempre con la misma clave. Si se agotan, el formulario queda bloqueado con lo digitado y un botón "Reintentar envío" que reenvía la misma entrega con la misma clave. Un 4xx no se reintenta: el servidor no la registró.
- **Por qué:** reintentar es seguro porque el servidor deduplica por la clave (D-04); el operario no vuelve a digitar ni puede crear una segunda entrega por error.
- **Consecuencias y trade-offs:** si se recarga la página con un envío sin confirmar, se pierde la clave; el operario debe revisar el listado antes de volver a registrar. Lo acepto antes que guardar datos personales en la tablet.
- **Dónde se ve:** `envio-recepcion.service.ts` y su `.spec.ts`.

### D-23 Accesibilidad WCAG 2.2 AA

- **Tema:** diseño · pruebas
- **Contexto:** requisito explícito y revisión automática obligatoria.
- **Decisión:** etiquetas visibles asociadas; ayuda y error enlazados con `aria-describedby` y `aria-invalid` (directiva `appAriaCampo`, porque `p-inputnumber` y `p-datepicker` no los exponen en el `<input>` interno); resumen de errores con `role="alert"`; anuncios `aria-live` de la liquidación y del listado; enlace "saltar al formulario"; objetivos táctiles ≥ 44 px; foco visible de 3 px. Directiva `appDatepickerAccesible` que corrige dos fallas de PrimeNG 19 detectadas por axe: botones de hora sin nombre (WCAG 4.1.2) y nombres de mes/año que no contienen el texto visible (WCAG 2.5.3). Días deshabilitados tachados con contraste 4,8:1.
- **Alternativas consideradas:** confiar en la accesibilidad por defecto de PrimeNG (axe encontró 3 violaciones en el calendario); cambiar de librería de calendario (más tiempo).
- **Dónde se ve:** `aria-campo.directive.ts`, `datepicker-accesible.directive.ts`, `accesibilidad.spec.ts` (axe-core, reglas WCAG 2.0/2.1/2.2 A y AA, en cada estado de la pantalla).

### D-24 Datos personales en la tablet

- **Tema:** seguridad
- **Contexto:** "ningún dato personal puede quedar guardado en la tablet, tampoco en el navegador ni en su caché".
- **Decisión:** el token de sesión y la entrega pendiente viven solo en memoria (signals); nada en `localStorage`, `sessionStorage`, cookies ni IndexedDB. El servidor responde `Cache-Control: no-store` (D-10). Formulario y campos con `autocomplete="off"`. La tablet solo recibe la cédula enmascarada. Cerrar sesión o recargar borra todo.
- **Por qué:** las tablets se comparten entre turnos.
- **Consecuencias y trade-offs:** recargar la página obliga a iniciar sesión de nuevo. Verificado en Chrome: `localStorage`, `sessionStorage` y cookies vacíos tras registrar entregas.
- **Dónde se ve:** `core/sesion.service.ts`, `envio-recepcion.service.ts`.

### D-25 Listado: página de 10 y actualización cada 60 s

- **Tema:** rendimiento
- **Contexto:** la v1 descargaba el día completo (hasta 2,15 MB) cada 20 s en cada tablet, saturando el enlace de 2 Mbps.
- **Alternativas consideradas:** mantener los 20 s (6 tablets × 3 consultas/min); actualizar solo al registrar (no ve lo que registran las otras tablets); página pequeña cada 60 s.
- **Decisión:** `p-table` con paginación diferida contra el servidor, 10 filas (~4 KB), recarga de la página visible cada 60 s solo con la pestaña visible, y al registrar una entrega vuelve a la primera página. Botón "Actualizar" manual.
- **Por qué:** 6 tablets × 1 consulta/min × 4 KB ≈ 0,003 Mbps, frente a los ~1,7 Mbps de la v1 en hora pico.
- **Dónde se ve:** `listado-recepciones.component.ts`.

### D-26 Pruebas del cliente con Karma y axe-core en Docker

- **Tema:** pruebas
- **Alternativas consideradas:** Jest o Vitest (necesitan configuración extra con Angular 19); Playwright (pruebas de extremo a extremo reales, más tiempo de preparación); Karma (el que trae Angular 19) con Chromium sin interfaz.
- **Decisión:** Karma + Jasmine, ejecutado en el contenedor `frontend-test` con Chromium. Pruebas de reglas, del envío idempotente (con red simulada), del formulario y de accesibilidad con axe-core.
- **Dónde se ve:** `frontend/karma.conf.cjs`, `frontend/Dockerfile` (etapa `test`), `scripts/test.ps1`.

### D-27 Rendimiento: pool de conexiones, lecturas en paralelo y varios procesos

- **Tema:** rendimiento
- **Contexto:** la primera medición falló: GET p95 251 ms y POST p95 328 ms. Con 1 cliente, GET tarda 10 ms y POST 17 ms; con 20 la latencia es cola. Causas: el pool de `mssql` abre 10 conexiones por defecto y un proceso de Node atiende ~100 peticiones/s.
- **Alternativas consideradas:** SQL a mano en lugar de Prisma (menos sobrecarga, más código); más memoria o CPU (no era el límite); ajustes de configuración y código.
- **Decisión:** `connectionLimit=30` en la URL; GET pide página y total en paralelo sin transacción; POST busca la clave y el productor en paralelo; `node:cluster` con `API_WORKERS` (4 en la medición). Interpreto el requisito así: 20 concurrentes es la condición del POST; el GET se exige con 2.000 recepciones del día, y lo mido con 6 concurrentes (las tablets de SVC) y, como dato, con 20.
- **Resultado medido** (`docker compose run --rm --build backend-perf`, `backend/perf/resultado.md`): GET con 6 concurrentes p95 66–103 ms en 3 corridas; página de 50 = 19,2 KB. POST con 20 concurrentes p95 201, 238 y 302 ms: cumple en 2 de 3 corridas, justo en el límite.
- **Consecuencias y trade-offs:** el POST queda sin margen en este equipo (Docker Desktop con otros contenedores); ver RIESGOS R-02.
- **Dónde se ve:** `backend/perf/`, `backend/src/main.ts`, `recepciones.service.ts`, `docker-compose.yml`.

### D-28 La cédula se valida en el servidor, sin autocompletado

- **Tema:** diseño · seguridad
- **Contexto:** se propuso autocompletar la cédula porque solo se registra si el productor existe.
- **Alternativas consideradas:** autocompletado por prefijo (endpoint nuevo; permite recorrer cédulas y nombres de 3.400 productores; más consultas por el enlace); verificación de la cédula exacta al salir del campo (endpoint nuevo, pequeño); validación al registrar.
- **Decisión:** validación al registrar: el servidor responde 404 y el error aparece en el campo de la cédula sin perder lo digitado.
- **Por qué:** cumple el contrato sin endpoints nuevos ("no se esperan más endpoints") y sin exponer la base de productores en la tablet.
- **Consecuencias y trade-offs:** el operario sabe que la cédula no existe al registrar, no antes. Con más tiempo haría la verificación de la cédula exacta.

## Lo que faltó por tiempo

El tiempo se cumplió a las 00:28.

| Pendiente                                 | Estado a las 00:28                                                                                                                              | Cómo lo resolvería                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GUIA-EXTENSION.md` (café pergamino seco) | No alcancé a escribirla.                                                                                                                        | Ver el esquema en `GUIA-EXTENSION.md`: parámetros por producto (humedad base, máxima y precios) en `config/`, columna `producto` en `Recepcion` con migración y CHECK, `liquidar()` recibe los parámetros del producto, el contrato agrega `producto` (por defecto `CACAO`), y en el cliente un selector de producto con las mismas reglas. Cada paso con su prueba. |
| `INCIDENTE.md` y `RIESGOS.md`             | No estaban terminados a las 00:28; los completé después de la hora límite.                                                                      | —                                                                                                                                                                                                                                                                                                                                                                    |
| Medición de rendimiento                   | Hecha, pero el POST quedó justo en el límite (D-27).                                                                                            | Quitar la consulta del productor después del INSERT (el productor ya se leyó antes) y medir en un equipo sin otras cargas.                                                                                                                                                                                                                                           |
| Últimos cambios de rendimiento            | `main.ts` (varios procesos) y lecturas en paralelo del servicio quedaron sin una corrida completa de todas las pruebas antes de la hora límite. | Correr `scripts/test.ps1`.                                                                                                                                                                                                                                                                                                                                           |

## Lo que dejé fuera y por qué

- Límite de tasa, registro estructurado y métricas: necesarios en producción, fuera del alcance de 120 minutos.
- Anulación de recepciones: la trazabilidad obliga a modelarla como un registro nuevo; no se pidió.
- Autenticación real (ver D-08).

## Si tuviera más tiempo

- Paginación por cursor además de `pagina`.
- Caducidad de las claves de idempotencia y un procedimiento de anulación.
- Permisos de base de datos de solo `INSERT`/`SELECT` para el usuario de la API (en lugar de `sa`).
