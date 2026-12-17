# Incidente del 14 de noviembre de 2026 — pagos duplicados en SVC

## Resumen

El centro SVC pagó dos o más veces 37 entregas. Los operarios reportan que
"Guardar se quedaba cargando, salía un error y volvían a guardar".
Infraestructura afirma que el servidor estuvo estable todo el día. **Ambas cosas
son ciertas**: el servidor registró cada intento en menos de 100 ms, pero la
respuesta no llegaba a la tablet a tiempo.

**Causa raíz (capa cliente / protocolo cliente-servidor):** la tablet reintenta
`POST /v1/recepciones` automáticamente cuando no recibe respuesta en 8 s, y
luego le pide al operario "Intente de nuevo", **sin ninguna forma de decirle al
servidor que es el mismo envío**. El servidor, correctamente según su contrato,
crea una recepción nueva por cada POST. La respuesta no llegaba porque el
enlace satelital de 2 Mbps estaba saturado por **las mismas tablets**, que
descargaban el listado completo del día cada 20 s.

No es una falla del servidor ni de la base de datos; es del diseño del cliente
y del contrato (POST no idempotente + reintentos + sondeo pesado).

## Línea de tiempo y evidencia

| Hora                | Evento                                                                                         | Lectura                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 06:58:02            | GET, 0 ítems, 0,2 KB, 38 ms                                                                    | Día vacío.                                                                            |
| 07:31:20            | GET, 96 ítems, 134 KB; tab-03 total 0,9 s                                                      | ~1,4 KB por recepción: el listado trae datos del productor.                           |
| 08:45:40            | GET, 512 ítems, 716 KB, 47 ms en servidor; tab-05 total **4,6 s**                              | El servidor sigue igual de rápido; el tiempo está en la red.                          |
| 09:30:00            | `cpu=22% mem=41% pool_bd=4/20 p95_post=97ms p95_get=52ms`                                      | Servidor y base holgados.                                                             |
| 09:52:10            | GET, 1.011 ítems, 1,41 MB, 50 ms; tab-02 total **9,4 s**                                       | Transferir 1,41 MB por 2 Mbps toma ≥ 5,6 s aunque el enlace fuera exclusivo.          |
| 10:05:03            | BD: `reporte_consolidado_regional` 3,2 s, 4,18 M filas, tarea de sede                          | Consulta pesada ajena al centro (ver H2).                                             |
| 10:14:07            | POST 201 en **88 ms**, R-885391 (XXXX4518, 118,50 kg)                                          | El servidor **registró**.                                                             |
| 10:14:15            | tab-04: sin respuesta tras 8000 ms; reintento 1/2                                              | La respuesta de 10:14:07 no llegó en 8 s.                                             |
| 10:14:16            | POST 201 en 93 ms, **R-885397**, misma cédula y peso                                           | **Duplicado 1.**                                                                      |
| 10:21:40            | POST 201 en 95 ms, R-885460 (XXXX0937, 64,00 kg)                                               | Registrada.                                                                           |
| 10:21:48 / 10:21:49 | timeout → reintento 1/2 → POST 201, **R-885466**                                               | **Duplicado.**                                                                        |
| 10:21:57 / 10:21:58 | timeout → reintento 2/2 → POST 201, **R-885471**                                               | **Duplicado.**                                                                        |
| 10:22:06            | tab-06: "No se pudo guardar. Intente de nuevo."                                                | **Mensaje falso**: ya había 3 registros.                                              |
| 10:22:31            | POST 201, **R-885480**, misma entrega                                                          | El operario obedece el mensaje: **4 recepciones de una entrega**.                     |
| 10:22:40            | GET, 1.163 ítems, 1,62 MB; tab-01 total **12,1 s**                                             | Enlace saturado.                                                                      |
| 10:30:00            | `cpu=24% pool_bd=5/20 p95_post=99ms p95_get=58ms`                                              | Servidor estable en el peor momento.                                                  |
| 10:30:00            | `RecepcionListadoDTO campos=… productor.cedula, productor.cuenta_bancaria, productor.telefono` | El listado envía datos que el centro no necesita (y que la Ley 1581 prohíbe exponer). |
| 11:48:12            | GET, 1.540 ítems, **2,15 MB**; tab-03 sin respuesta tras 8000 ms                               | El listado ya no cabe en el tiempo de espera.                                         |
| 13:05:00            | Cambio de turno: la tarde trabaja solo con tab-01 y tab-02                                     | Baja la carga en el enlace.                                                           |
| 14:10:03            | POST 201 en 86 ms; tab-02 total **2,4 s**, sin reintentos                                      | Con 2 tablets el problema desaparece.                                                 |

### Cálculo de la saturación

Cada tablet descarga el listado completo cada 20 s; las 6 tablets de la mañana
comparten 2 Mbps (≈ 250 KB/s teóricos).

| Hora                     | Tamaño del listado | Demanda (6 tablets / 20 s) | ¿Cabe en 2 Mbps?                         |
| ------------------------ | ------------------ | -------------------------- | ---------------------------------------- |
| 07:31                    | 134 KB             | 40 KB/s ≈ 0,3 Mbps         | Sí (tab total 0,9 s)                     |
| 08:45                    | 716 KB             | 215 KB/s ≈ 1,7 Mbps        | Al límite (4,6 s)                        |
| 09:52                    | 1,41 MB            | 423 KB/s ≈ 3,4 Mbps        | **No** (9,4 s)                           |
| 10:22                    | 1,62 MB            | 486 KB/s ≈ 3,9 Mbps        | **No** (12,1 s)                          |
| 11:48                    | 2,15 MB            | 645 KB/s ≈ 5,2 Mbps        | **No** (timeout)                         |
| 14:10 (tarde, 2 tablets) | ~2,2 MB            | 220 KB/s ≈ 1,8 Mbps        | Al límite: POST en 2,4 s, sin reintentos |

A partir de ~1.000 recepciones del día (alrededor de las 9:30 en cosecha) el
sondeo pide más ancho de banda del que existe: la cola del enlace crece y
cualquier POST espera detrás de megabytes de listados. El servidor responde en
90 ms, pero la respuesta tarda más de 8 s en llegar → reintento → duplicado.

## Hipótesis y cómo se descartaron

| #   | Hipótesis                                                                                                              | Evidencia                                                                                                                                                                                                                                                                                              | Veredicto                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| H1  | El servidor (API) estuvo lento o caído.                                                                                | Todos los POST responden 201 en 86–97 ms, **incluidos los duplicados**; métricas 09:30 y 10:30: CPU 22–24 %, p95 POST 97–99 ms.                                                                                                                                                                        | **Descartada.**                                                                    |
| H2  | La consulta `reporte_consolidado_regional` (10:05, 3,2 s) bloqueó la base.                                             | Los POST de 10:14 y 10:21 duran 88–95 ms; pool 5/20 a las 10:30. Los tiempos altos empiezan antes (08:45, 09:52) y crecen con el tamaño del listado, no con la consulta.                                                                                                                               | **Descartada como causa.** Queda como riesgo (R-07).                               |
| H3  | Errores de los operarios (doble clic, guardar dos veces).                                                              | Los duplicados de 10:14:16, 10:21:49 y 10:21:58 los creó el **reintento automático** de la tablet, sin intervención humana. El de 10:22:31 sí lo hizo el operario, pero **porque la pantalla le dijo** "No se pudo guardar. Intente de nuevo." cuando ya estaba guardada 3 veces.                      | **Descartada como causa**; el operario siguió una instrucción errónea del sistema. |
| H4  | Un error del servidor crea dos registros por petición.                                                                 | Cada `POST 201` del servidor corresponde, segundo a segundo, a un intento de la tablet (8 s de espera + 1 s). Hay tantos registros como intentos.                                                                                                                                                      | **Descartada.**                                                                    |
| H5  | Caídas del enlace satelital (cortes de segundos).                                                                      | Los cortes existen (requisito de conectividad), pero aquí el servidor **recibió** todas las peticiones y respondió; lo que falla es la entrega de la respuesta dentro de 8 s, y empeora de forma continua con el tamaño del listado, no en ráfagas. Con 2 tablets en la tarde, mismo enlace, funciona. | **Contribuye**, no es la causa principal.                                          |
| H6  | Saturación del enlace por el sondeo del listado completo + tiempo de espera de 8 s + reintento de POST no idempotente. | Toda la tabla anterior: los tiempos de la tablet crecen con los bytes del listado; los duplicados coinciden con esperas > 8 s; el servidor siempre registró; al bajar a 2 tablets se resuelve.                                                                                                         | **Causa raíz.**                                                                    |

## Causa raíz y capa

- **Capa:** cliente (tablet) y su contrato con la API. El servidor cumplió su
  contrato; el contrato no ofrecía forma de reintentar sin duplicar.
- **Mecanismo:**
  1. El cliente sondea cada 20 s el listado **completo** del día, sin paginar
     y con datos del productor que no necesita (incluida la cuenta bancaria):
     ~1,4 KB por recepción.
  2. Con 6 tablets y > 1.000 recepciones, el sondeo supera los 2 Mbps del enlace.
  3. El POST, que el servidor atiende en 90 ms, tarda > 8 s en devolver la respuesta.
  4. El cliente reintenta hasta 2 veces **sin identificador del envío** y luego
     muestra un mensaje que dice que no se guardó.
  5. El servidor crea una recepción por intento; tesorería paga cada una.

## Cómo lo evita el corte nuevo

| Problema de la v1                                   | Corte nuevo                                                                                                                                                                                                                             | Dónde                                                                     |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| POST no idempotente                                 | Encabezado `Idempotency-Key` (UUID) **obligatorio**, generado una vez por entrega; índice único en la base; un reintento devuelve la misma recepción; envíos simultáneos con la misma clave crean una sola (probado con 5 en paralelo). | `recepciones.service.ts`, `schema.prisma`, `test/recepciones.e2e-spec.ts` |
| Reintentos que duplican                             | Reintentos automáticos (2, con espera de 1 s y 2 s) y manual, **siempre con la misma clave**.                                                                                                                                           | `envio-recepcion.service.ts` y su prueba                                  |
| Mensaje falso "No se pudo guardar"                  | Si no hay respuesta, el mensaje dice que **no se sabe** si quedó registrada y que reintentar es seguro; el formulario queda bloqueado con lo digitado y solo permite reintentar esa misma entrega.                                      | `formulario-recepcion.component.html`                                     |
| Listado completo cada 20 s                          | Listado paginado en el servidor (máx. 50), la pantalla pide 10 filas (~4 KB) cada **60 s** y solo con la pestaña visible. Demanda: 6 × 4 KB / 60 s ≈ **0,003 Mbps** frente a 3,9 Mbps de la v1 a las 10:22.                             | `listado-recepciones.component.ts`, `GET /recepciones`                    |
| Datos personales en el listado                      | Selección explícita de columnas: sin cuenta bancaria ni teléfono, cédula enmascarada. Página de 50 = 19,2 KB medidos.                                                                                                                   | `recepcion.mapper.ts`, `backend/perf/resultado.md`                        |
| Espera de 8 s menor que la latencia real del enlace | 15 s por intento.                                                                                                                                                                                                                       | `envio-recepcion.service.ts`                                              |

## Acciones recomendadas fuera del corte

1. **Recuperar los pagos duplicados del 14 de noviembre:** con tesorería,
   buscar en la v1 recepciones del mismo centro, misma cédula y mismo peso
   registradas con menos de 2 minutos de diferencia (patrón de los registros:
   reintentos cada 8–9 s y reintento manual a los 25 s).
2. Mover `reporte_consolidado_regional` a una réplica de lectura o fuera del
   horario de operación (R-07).
3. Retirar el `DEBUG RecepcionListadoDTO` de producción y revisar qué otros
   endpoints de la v1 exponen la cuenta bancaria.
