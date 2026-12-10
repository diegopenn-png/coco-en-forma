# Eterna: continuidad de conversación — 10 de diciembre de 2026

## Motivo

Después de publicar la conversación natural de PR169 se reprodujeron tres familias de fallos: una respuesta acompañada de «haceme otra» perdía la evaluación o la pregunta siguiente; «no sé, explicámelo» no seguía la ruta de ayuda; y responder una sola pregunta de un bloque podía cerrar las restantes. En el cliente, una petición antigua podía terminar después de Nueva actividad y reponer estado o limpiar el indicador de la petición nueva.

## Cambios

- Evaluar la respuesta pendiente y atender la petición siguiente dentro del mismo turno, conservando el texto original. El servidor admite también el hint del cliente anterior.
- Tratar una petición de ayuda tras «no sé» como ayuda contextual, sin inventar una respuesta del alumno que calificar.
- Conservar los números y las preguntas restantes de un bloque. Los índices identifican intentos; solo la evaluación semántica verificada permite completar una pregunta. Un índice vacío, una interrogación o «no sé» no avanzan.
- Evitar que el fallback de «otra pregunta» vuelva a insertar la pregunta anterior.
- Propagar la cancelación al POST y al polling y comprobar la generación de la petición antes de aplicar datos o cambiar la interfaz. Preservar la reanudación válida tras recarga para el mismo usuario, modo y sesión.

Los modelos, proveedores, presupuestos, autenticación, consentimiento, moderación, reglas por modo y almacenamiento de datos conservan su configuración. No hay migración de base de datos. El token técnico de comprobación de despliegue se renueva por el workflow existente.

## Verificación

Las nueve nuevas pruebas de aceptación fallan contra PR169 y pasan con esta corrección. Recorren el handler HTTP, el contrato de estado y el procesamiento de respuestas, con tutor, verificador y base de datos simulados explícitamente. Las pruebas DOM reproducen las respuestas y errores tardíos, y verifican también la recuperación válida después de recargar.

Comandos de validación:

```bash
(cd eterna-worker && npm run check)
node --test qa/eterna-conversation-acceptance-20261210.test.mjs qa/eterna-conversation-continuity-20261210.test.mjs
COCO_JSDOM_PATH=<jsdom26> node --test qa/eterna-conversation-client-20261210.test.mjs
```

La comprobación del modelo real usa el bridge sintético existente: explicación y pregunta, respuesta más petición de otra, petición de ayuda, bloque de tres preguntas y respuestas 1/2/3 en turnos separados. Ese bridge simula perfil y base de datos y amplía únicamente el reloj de inferencia de la prueba; no mide latencia de producción.

## Publicación

Versión del motor: `160.100.4-conversation-continuity`. Cliente y experiencia: `160.100.133-conversation-continuity`. Identificador de conversación: `2026-12-10.2`.

Se utiliza el workflow existente de carga de candidato, verificación y asignación del tráfico, seguido de comprobaciones de la web y de la PWA publicadas. Versión de recuperación anterior: `021a3517-58a4-46a5-9dd4-64ed6b0828f9`.
