# Prueba técnica — Desarrollador de Software (full-stack) — DS-FS-20261119-k5vj

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: más de un corte vertical; diseño visual propio de alta fidelidad; despliegue en la nube; integración con proveedores reales de autenticación; más endpoints, pantallas o entidades de los indicados.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

Cacaos del Carare S. A. S. compra cacao en grano seco a unos 3.400 pequeños productores de Santander a través de 9 centros de acopio rurales. En cada centro, un operario pesa la entrega, mide la humedad del grano y la registra en una tablet. Con ese registro, tesorería paga al productor por transferencia al día siguiente.

Las tablets de cada centro las comparten los operarios de los dos turnos y se conectan por un enlace satelital de 2 Mbps compartido. La aplicación actual (v1) falla en cosecha; el registro se reconstruirá como un corte vertical nuevo, empezando por el centro de San Vicente de Chucurí (SVC).

## 3. Objetivo

Construir el corte vertical (API, persistencia y pantalla de la tablet) que registra y liquida cada entrega y muestra las recepciones del día del centro; analizar un incidente de la v1, registrar los riesgos y dejar el corte listo para que otra persona lo extienda.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Productores (datos iniciales; todos sintéticos):

| Código | Nombre | Cédula | Cuenta bancaria | Municipio |
|---|---|---|---|---|
| PR-0101 | Ana Lucía Rueda Pinzón | 1098765432 | Ahorros 4521-889-2310 | San Vicente de Chucurí |
| PR-0102 | Ernesto Gómez Ardila | 91234518 | Ahorros 0388-112-4518 | San Vicente de Chucurí |
| PR-0103 | Rosa Elvira Vargas Díaz | 63450937 | Corriente 7710-045-9921 | El Carmen de Chucurí |
| PR-0104 | Jhon Fredy Quintero Mora | 1101203344 | Ahorros 2290-631-0075 | Betulia |
| PR-0105 | María del Carmen Sanabria | 37820116 | Ahorros 5103-208-6644 | San Vicente de Chucurí |
| PR-0106 | Luis Alberto Cárdenas Ríos | 13567202 | Corriente 3349-770-1810 | Landázuri |

Precios de referencia publicados por la gerencia comercial (COP por kg):

| Publicación | Precio |
|---|---|
| 2026-11-17 06:00 | 14800 |
| 2026-11-18 06:00 | 15150 |
| 2026-11-19 06:00 | 15020 |
| 2026-11-20 06:00 | 14950 |

Entregas de ejemplo en el centro SVC, registradas el 2026-11-19 a las 10:00 (hora de Colombia):

| Cédula | Peso bruto (kg) | Humedad (%) | Pesaje |
|---|---|---|---|
| 1098765432 | 63.40 | 6.8 | 2026-11-19 08:12 |
| 91234518 | 120.00 | 9.5 | 2026-11-19 09:40 |
| 63450937 | 45.00 | 13.1 | 2026-11-19 09:55 |
| 1101203344 | 80.00 | 7.0 | 2026-11-19 05:40 |
| 37820116 | 250.50 | 12.0 | 2026-11-18 16:30 |

Operación del centro SVC: 6 tablets; turno de la mañana de 5:00 a 13:00 y de la tarde de 13:00 a 21:00. Entregas por día: alrededor de 120 en temporada baja y hasta 1.800 en la cosecha principal.

Funcionamiento de la v1: cada tablet consulta cada 20 segundos el listado de recepciones del día del centro; las peticiones tienen un tiempo de espera de 8 segundos y un envío fallido se reintenta automáticamente hasta 2 veces.

Registros de la v1 del 14 de noviembre de 2026 en el centro SVC (servidor «api», base de datos «bd» y tablets «tab-0N»):

```text
06:58:02 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=38ms items=0 bytes=0.2KB cli=tab-01
07:31:15 api    POST /v1/recepciones 201 dur=91ms id=R-884102 cli=tab-02
07:31:20 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=41ms items=96 bytes=134KB cli=tab-03
07:31:21 tab-03 GET  /v1/recepciones ok total=0.9s
08:45:40 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=47ms items=512 bytes=716KB cli=tab-05
08:45:44 tab-05 GET  /v1/recepciones ok total=4.6s
09:30:00 api    METRICAS cpu=22% mem=41% pool_bd=4/20 p95_post=97ms p95_get=52ms
09:52:10 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=50ms items=1011 bytes=1.41MB cli=tab-02
09:52:19 tab-02 GET  /v1/recepciones ok total=9.4s
10:05:03 bd     WARN consulta lenta reporte_consolidado_regional dur=3.2s filas=4180233 origen=tarea_programada_sede
10:14:07 api    POST /v1/recepciones 201 dur=88ms id=R-885391 cli=tab-04 cedula=XXXX4518 peso=118.50
10:14:15 tab-04 WARN POST /v1/recepciones sin respuesta tras 8000ms; reintento 1/2
10:14:16 api    POST /v1/recepciones 201 dur=93ms id=R-885397 cli=tab-04 cedula=XXXX4518 peso=118.50
10:14:19 tab-04 POST /v1/recepciones 201 total=3.1s id=R-885397
10:21:40 api    POST /v1/recepciones 201 dur=95ms id=R-885460 cli=tab-06 cedula=XXXX0937 peso=64.00
10:21:48 tab-06 WARN POST /v1/recepciones sin respuesta tras 8000ms; reintento 1/2
10:21:49 api    POST /v1/recepciones 201 dur=90ms id=R-885466 cli=tab-06 cedula=XXXX0937 peso=64.00
10:21:57 tab-06 WARN POST /v1/recepciones sin respuesta tras 8000ms; reintento 2/2
10:21:58 api    POST /v1/recepciones 201 dur=97ms id=R-885471 cli=tab-06 cedula=XXXX0937 peso=64.00
10:22:06 tab-06 ERROR POST /v1/recepciones fallo tras 2 reintentos; mensaje "No se pudo guardar. Intente de nuevo."
10:22:31 api    POST /v1/recepciones 201 dur=89ms id=R-885480 cli=tab-06 cedula=XXXX0937 peso=64.00
10:22:40 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=55ms items=1163 bytes=1.62MB cli=tab-01
10:22:52 tab-01 GET  /v1/recepciones ok total=12.1s
10:30:00 api    METRICAS cpu=24% mem=43% pool_bd=5/20 p95_post=99ms p95_get=58ms
10:30:00 api    DEBUG RecepcionListadoDTO campos=id,estado,peso,valor,productor.nombre,productor.cedula,productor.cuenta_bancaria,productor.telefono
11:48:12 api    GET  /v1/recepciones?centro=SVC&fecha=2026-11-14 200 dur=61ms items=1540 bytes=2.15MB cli=tab-03
11:48:20 tab-03 ERROR GET /v1/recepciones sin respuesta tras 8000ms; nuevo intento en 20s
13:05:00 api    INFO cambio de turno: sesiones cerradas en tab-01 a tab-06; turno de la tarde con tab-01 y tab-02
14:10:03 api    POST /v1/recepciones 201 dur=86ms id=R-886702 cli=tab-02 cedula=XXXX7202 peso=92.00
14:10:05 tab-02 POST /v1/recepciones 201 total=2.4s id=R-886702
```

### 4.2 Contrato de API o sistema bajo prueba

Cada petición lleva el token de sesión del operario (Authorization: Bearer). El token identifica al operario y a su centro de acopio.

```text
POST /api/v1/recepciones
Cuerpo:
{
  "cedula_productor": "91234518",                    6 a 10 dígitos
  "peso_bruto_kg": 120.00,                           mayor que 0 y hasta 2000, máximo 2 decimales
  "humedad_pct": 9.5,                                de 0 a 100, máximo 1 decimal
  "fecha_hora_pesaje": "2026-11-19T09:40:00-05:00"   no futura y como máximo 24 h antes del registro
}
201: Recepcion
400: { "errores": [ { "campo": "peso_bruto_kg", "mensaje": "..." } ] }
404: el productor no existe

GET /api/v1/recepciones?fecha=2026-11-19&pagina=1&tamano=50    tamano máximo 50
200: { "items": [ Recepcion ], "pagina": 1, "tamano": 50, "total": 1163 }

Recepcion:
{
  "id": "...",
  "productor": { "codigo": "PR-0102", "nombre": "Ernesto Gómez Ardila", "cedula_enmascarada": "XXXX4518" },
  "peso_bruto_kg": 120.00,
  "humedad_pct": 9.5,
  "peso_liquidable_kg": ...,
  "precio_referencia_cop_kg": ...,
  "valor_a_pagar_cop": ...,
  "estado": "ACEPTADA | RECHAZADA",
  "fecha_hora_pesaje": "...",
  "fecha_hora_registro": "..."
}
```

### 4.3 Glosario del dominio

- Cacao en grano seco: grano fermentado y secado por el productor; es lo único que compran los centros.
- Entrega o recepción: un lote de cacao que un productor lleva al centro y que se pesa y se mide una sola vez.
- Peso bruto: lo que marca la báscula, en kilogramos.
- Humedad base: 7 %. Es la humedad a la que se negocia el precio de referencia.
- Peso liquidable: el peso con el que se paga la entrega. Si la humedad medida es igual o menor a la humedad base, es el peso bruto. Si es mayor, es el peso bruto multiplicado por (100 − humedad medida) / (100 − humedad base).
- Humedad máxima de recibo: 12 %. Una entrega con humedad mayor queda en estado RECHAZADA, con peso liquidable y valor a pagar en 0, y el productor se la lleva para secarla de nuevo.
- Precio de referencia: pesos colombianos por kg de cacao a humedad base. Se publica a las 6:00 a. m. y rige hasta la siguiente publicación. A cada entrega se le aplica el precio vigente en el momento del pesaje.
- Valor a pagar: peso liquidable × precio de referencia, en pesos colombianos enteros.
- Centro de acopio: punto rural de compra; cada operario pertenece a uno.
- Cuenta bancaria: cuenta del productor a la que tesorería transfiere el pago; el centro no la necesita.
- Cosecha principal: de octubre a diciembre, cuando el volumen de entregas se multiplica.


## 5. Lo que debes resolver

### 5.1 Parte 1: Corte vertical: API y persistencia (30 min)

Construir desde cero los 2 endpoints y las 2 entidades descritos, con sus reglas de negocio y pruebas.

La API registra cada entrega pesada en el centro y liquida su valor a pagar con el precio de referencia. Los datos iniciales son los productores y precios de la sección 4.1 (los precios pueden ir como configuración). El listado devuelve, paginadas, las recepciones del día del centro del operario. Las pruebas deben cubrir las entregas de ejemplo de la sección 4.1 y los casos de borde que identifiques.

Entregables de esta parte: código del servidor, pruebas del servidor, README.md.

### 5.2 Parte 2: Corte vertical: interfaz (25 min)

Construir la pantalla y el formulario que consumen tu API, con validación coherente en cliente y servidor, accesibilidad WCAG 2.2 AA y protección de los datos sensibles en ambas capas.

Es la pantalla del operario en la tablet: arriba, el formulario de la entrega (cédula del productor, peso bruto, humedad y fecha y hora de pesaje, por defecto la actual); debajo, las recepciones del día del centro, paginadas, con productor, estado y valor a pagar. Al registrar, muestra de inmediato la liquidación para comunicarla al productor. Si la conexión falla durante el envío, debe poder reintentar sin volver a digitar y sin que la entrega quede registrada dos veces. Los errores indican qué campo corregir.

Entregables de esta parte: código del cliente, pruebas del cliente.

### 5.3 Parte 3: Incidente, riesgos y extensión (20 min)

Analizar el incidente descrito, que cruza cliente y servidor, registrar los riesgos técnicos y dejar una guía para que un desarrollador junior extienda el corte.

El 14 de noviembre, en la v1, el centro SVC pagó dos o más veces 37 entregas. Según los operarios, Guardar se quedaba cargando, salía un error y volvían a guardar. Infraestructura afirma que el servidor estuvo estable todo el día. La v1 y sus registros se describen en la sección 4.1.

En INCIDENTE.md documenta tus hipótesis, la evidencia con que descartaste cada una, la causa raíz, su capa y cómo tu corte evita que se repita. En RIESGOS.md registra los riesgos técnicos del corte con probabilidad, impacto y mitigación. Pronto se comprará también café pergamino seco, con humedades y precio propios: GUIA-EXTENSION.md debe permitir que un desarrollador recién llegado lo agregue al corte, en ambas capas, sin ayuda.

Entregables de esta parte: INCIDENTE.md, RIESGOS.md, GUIA-EXTENSION.md.


## 6. Requisitos no funcionales y restricciones

- Rendimiento: POST /recepciones con p95 ≤ 300 ms con 20 solicitudes concurrentes; GET /recepciones con p95 ≤ 200 ms por página con 2.000 recepciones del día, y páginas de máximo 30 KB.
- Conectividad: el enlace se cae varias veces al día durante segundos.
- Datos personales (Ley 1581 de 2012): nombre, cédula y cuenta bancaria del productor. La cuenta bancaria es solo para tesorería y nunca sale de la API. Ningún dato personal puede quedar guardado en la tablet, tampoco en el navegador ni en su caché.
- Acceso: cada operario solo registra y consulta recepciones de su centro. Simula la sesión y explica en DECISIONES.md cómo se integraría la identidad corporativa.
- Trazabilidad: una recepción, aceptada o rechazada, no se modifica ni se elimina.
- Cliente: tablet de 10 pulgadas (1280 × 800, táctil); Chrome, Edge y Firefox recientes; WCAG 2.2 AA.
- Tecnología: a tu elección entre las aprobadas por IAS, ejecutable localmente.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: una medición de rendimiento del endpoint más exigido y una revisión automática de accesibilidad de la pantalla. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — DS-FS-20261119-k5vj
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: Los endpoints responden según las reglas de negocio y sus pruebas pasan con un solo comando.
- Parte 2: La pantalla y el formulario funcionan contra tu API, la validación es coherente en ambas capas y las pruebas pasan.
- Parte 3: INCIDENTE.md ubica la causa raíz en la capa correcta con evidencia y GUIA-EXTENSION.md permite extender el corte sin ayuda.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `INCIDENTE.md`
- `RIESGOS.md`
- `GUIA-EXTENSION.md`
