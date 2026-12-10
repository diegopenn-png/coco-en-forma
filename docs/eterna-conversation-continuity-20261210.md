# Eterna: continuidad de conversación — 10 de diciembre de 2026

## Motivo

Después de publicar la conversación natural de PR169 se reprodujeron tres familias de fallos: una respuesta acompañada de «haceme otra» perdía la evaluación o la pregunta siguiente; «no sé, explicámelo» no seguía la ruta de ayuda; y responder una sola pregunta de un bloque podía cerrar las restantes. En el cliente, una petición antigua podía terminar después de Nueva actividad y reponer estado o limpiar el indicador de la petición nueva.

## Cambios

- Evaluar la respuesta pendiente y atender la petición siguiente dentro del mismo turno, conservando el texto original. El servidor admite también el hint del cliente anterior.
- Tratar una petición de ayuda tras «no sé» como ayuda contextual, sin inventar una respuesta del alumno que calificar.
- Conservar los números y las preguntas restantes de un bloque. Los índices identifican intentos; solo la evaluación semántica verificada permite completar una pregunta. Un índice vacío, una interrogación o «no sé» no avanzan.
- Evitar que el fallback de «otra pregunta» vuelva a insertar la pregunta anterior.
- Conservar los subtemas de una petición explícita de preguntas, también al empezar sin historial. El contrato exige una pregunta real cuando hay material para formularla; solo pide aclaración si falta tanto tema como contexto.
- Evaluar únicamente lo que pide la pregunta contestada: una identificación no exige una justificación no solicitada, y las preguntas todavía no respondidas no hacen incompleta la respuesta actual. Tutor y verificador reciben el mismo contexto reducido; las claves de un bloque solo se asignan si están numeradas explícitamente.
- Pedir al verificador su propia evaluación y feedback. Si discrepa del tutor, corregir la etiqueta, el texto y el feedback juntos y volver a verificarlos antes de avanzar el bloque.
- Construir primero una referencia interna de la información solicitada y de la respuesta mínima suficiente, antes de emitir la calificación. Esa referencia no se devuelve al cliente ni se conserva en registros pedagógicos.
- Conservar los enunciados cuando el modelo separa las preguntas con saltos HTML. Ante un conflicto de verificación, mantener la pregunta y el progreso previos, sin incorporar explicaciones no verificadas.
- Propagar la cancelación al POST y al polling y comprobar la generación de la petición antes de aplicar datos o cambiar la interfaz. Preservar la reanudación válida tras recarga para el mismo usuario, modo y sesión.

Los modelos, proveedores, presupuestos, autenticación, consentimiento, moderación, reglas por modo y almacenamiento de datos conservan su configuración. No hay migración de base de datos. El token técnico de comprobación de despliegue se renueva por el workflow existente.

## Verificación

Las nueve primeras pruebas de aceptación fallan contra PR169 y pasan con esta corrección. Recorren el handler HTTP, el contrato de estado y el procesamiento de respuestas, con tutor, verificador y base de datos simulados explícitamente. Otras seis pruebas verifican el alcance de la rúbrica en la entrada real del tutor y del verificador, las claves ambiguas y la reparación coherente de una evaluación contradictoria. Las pruebas DOM reproducen las respuestas y errores tardíos, y verifican también la recuperación válida después de recargar.

Comandos de validación:

```bash
(cd eterna-worker && npm run check)
node --test qa/eterna-conversation-acceptance-20261210.test.mjs qa/eterna-conversation-continuity-20261210.test.mjs
COCO_JSDOM_PATH=<jsdom26> node --test qa/eterna-conversation-client-20261210.test.mjs
```

La comprobación del modelo real usa el bridge sintético existente: explicación y pregunta, respuesta más petición de otra, petición de ayuda, bloque de tres preguntas y respuestas 1/2/3 en turnos separados. Detectó que se exigían detalles de otras preguntas y justificaciones no solicitadas; por ello se añadió el contexto de evaluación por ítem y la referencia previa a la calificación. En la repetición final, las tres respuestas del bloque fueron `correct/verified` y las preguntas pendientes avanzaron de 2/3 a 3 y finalmente a ninguna. Una conversación separada, sin historial, produjo tres preguntas concretas sobre los subtemas solicitados. Estas dos últimas comprobaciones utilizaron 12 llamadas reales a los modelos actuales y terminaron sin errores. El bridge simula perfil y base de datos y amplía únicamente el reloj de inferencia de la prueba; no mide latencia de producción.

## Publicación

Versión del motor: `160.100.4-conversation-continuity`. Cliente y experiencia: `160.100.133-conversation-continuity`. Identificador de conversación: `2026-12-10.2`.

Se utiliza el workflow existente de carga de candidato, verificación y asignación del tráfico, seguido de comprobaciones de la web y de la PWA publicadas. Versión de recuperación anterior: `021a3517-58a4-46a5-9dd4-64ed6b0828f9`.
