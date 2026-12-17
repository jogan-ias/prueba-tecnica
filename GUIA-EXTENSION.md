# Guía de extensión: café pergamino seco

> **Incompleta por tiempo.** El tiempo de la prueba se cumplió a las 00:28 y no
> alcancé a escribir la guía paso a paso. Abajo queda el esquema de cómo la
> resolvería (ver también `DECISIONES.md`, "Lo que faltó por tiempo").

## Esquema

Las humedades y el precio del café los define la gerencia comercial; no están
en el enunciado.

### Servidor (`backend/`)

1. **Parámetros por producto:** crear `src/config/productos.ts` con, por cada
   producto (`CACAO`, `CAFE`), humedad base, humedad máxima y sus precios
   publicados. Mover ahí lo que hoy está en `config/precios.ts` y en las
   constantes de `recepciones/liquidacion.ts`.
2. **Liquidación:** `liquidar()` recibe los parámetros del producto en lugar de
   usar constantes. Agregar casos de café en `liquidacion.spec.ts`.
3. **Base de datos:** agregar `producto String @db.VarChar(10) @default("CACAO")`
   a `Recepcion` en `prisma/schema.prisma`; `pnpm prisma:migrate --name producto`;
   en la migración, un CHECK `producto IN ('CACAO','CAFE')`.
4. **Contrato:** campo `producto` en el cuerpo del POST (por defecto `CACAO`,
   para no romper tablets existentes) validado en `validacion.ts`; `producto` en
   la respuesta (`recepcion.mapper.ts`) y en la comparación de idempotencia
   (`recepciones.service.ts`).
5. **Pruebas:** casos e2e de registro de café en `test/recepciones.e2e-spec.ts`.

### Cliente (`frontend/`)

1. `producto` en `recepcion.modelo.ts`.
2. Control `producto` en el `FormGroup` con un selector PrimeNG accesible
   (etiqueta visible); la ayuda de humedad muestra la máxima del producto.
3. Mostrar el producto en la liquidación y en el listado.
4. Actualizar `formulario-recepcion.component.spec.ts` y correr
   `accesibilidad.spec.ts`.

### Verificación

`powershell -ExecutionPolicy Bypass -File scripts/test.ps1` debe pasar completo.
