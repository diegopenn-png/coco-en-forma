# Eterna: corrección contextual y verificación — 10 de diciembre de 2026

## Motivo y alcance

Esta tercera entrega continúa la mejora de conversación publicada en PR170, sobre la base `fef5f8b2a34ed0eb72b1d81206aae109df1bb168`. La revisión se limitó a fallos reproducidos de continuidad, evaluación y recuperación. No constituye una revisión general del motor ni una garantía de que el modelo nunca se equivoque.

Versiones de esta entrega:

| Componente | Versión |
| --- | --- |
| Worker | `160.100.5-context-repair` |
| Cliente y experiencia | `160.100.134-context-repair` |
| Conversación | `2026-12-10.3` |

## Fallos reproducidos

1. **Autocorrección interpretada como cambio de tema.** Después de una respuesta parcial o incorrecta, una frase breve como «Perdón, quise decir Luis» podía borrar la pregunta pendiente, su identificador y su rúbrica. El alumno intentaba corregir su respuesta, pero el tutor recibía instrucciones de iniciar otro tema. El control complementario «Quise decir cómo funcionan los volcanes» sí debe iniciar la explicación nueva.
2. **Preguntas reintroducidas después de rechazarlas.** «No quiero preguntas, explícame más» establecía `check_policy=never`, pero los fallbacks de práctica y examen volvían a preguntar. Otros modos podían conservar una pregunta incrustada o perder la preferencia al continuar.
3. **Bloques mixtos sin progreso por ítem.** Una respuesta correcta a la pregunta 1 y parcial a la 2 recibía una nota global `partial`. Esa nota hacía reaparecer la pregunta 1 como pendiente. La nota global y los índices intentados no bastan para decidir qué ítems están resueltos.
4. **Confusión entre el error del alumno y un error del tutor.** En una sonda real sobre día y noche, el tutor corrigió correctamente una afirmación falsa del alumno, pero el verificador atribuyó ese error a la respuesta docente y la bloqueó. La siguiente respuesta correcta del alumno también terminó bloqueada.
5. **Veredicto contradictorio ante un error factual docente.** Una sonda negativa con el modelo de 70B detectó la explicación falsa del tutor y devolvió `verified=false`, `blocking=true`, `issues=["factual_error"]` y una corrección, pero mantuvo `verdict="verified"`. La normalización anterior daba prioridad al último campo y aprobaba el resultado.
6. **Reintento dependiente del texto visible.** El botón de recuperación del cliente se deducía de una frase concreta de la burbuja y reconstruía el intento desde el mensaje anterior. El idioma o un turno posterior podían volver esa acción inexistente o desactualizada.
7. **Pregunta cerrada después de una respuesta todavía incorrecta.** La primera ejecución del smoke final encontró que, en `ask` y `explain`, el filtro de preguntas automáticas eliminaba una pregunta que el tutor había devuelto para otro intento. El estado pasaba a cerrado y una autocorrección posterior recibía `409 NO_PENDING_QUESTION`.
8. **Continuación confundida con un tema nuevo por etiquetas desactualizadas.** En la siguiente ejecución, el turno 7 explicaba la historia de Italia sin preguntas, pero conservaba etiquetas de una materia anterior. Ante «Cuéntame un poco más», Scope respondió `continue` y actualizó la materia a historia. El cambio de etiqueta y una detección demasiado amplia de tema nuevo anulaban el opt-out y hacían aparecer otra pregunta.

## Cambios de comportamiento

### Continuidad y preferencias

Una autocorrección breve después de un resultado parcial o incorrecto se evalúa contra la misma pregunta activa. La detección conserva la ruta de un cambio explícito de tema; no decide si la respuesta es correcta ni compara palabras con la clave esperada.

En `ask` y `explain`, una respuesta parcial o incorrecta conserva la pregunta original, su identificador, tipo y clave para permitir ese nuevo intento, incluso si el tutor omite repetirla. Una respuesta correcta cierra la comprobación. La petición explícita de otra pregunta o el rechazo de preguntas mantienen su prioridad; las reglas propias de examen y práctica no cambian por esta guarda.

El rechazo de preguntas tiene prioridad sobre los fallbacks de los seis modos. Se mantiene al continuar la misma actividad hasta que el alumno pida preguntas expresamente. Una nueva actividad puede comenzar con sus valores iniciales. La preferencia impide también conservar una pregunta académica añadida al final de la explicación.

Una petición literal de continuación sin material nuevo, como «Cuéntame un poco más», conserva el hilo y el rechazo de preguntas aunque Scope actualice una etiqueta desfasada o proponga un subtema. Actualizar esas etiquetas no equivale a que el alumno haya ordenado empezar de nuevo. El reconocimiento se comparte con la detección de tema nuevo y la reconciliación final del turno, y requiere contexto previo para preservar un hilo: «Continúa» sin historial no crea una lección inexistente. Una petición que aporta otro tema y una solicitud expresa de preguntas conservan sus rutas propias.

La causa de las etiquetas antiguas también se corrige al componer una explicación verificada de un tema nuevo: la materia y el concepto actuales del tutor sustituyen los metadatos heredados. Se aplica igualmente a una petición de preguntas que lleva un indicador existente de cambio de tema. La materia sigue pasando por la normalización curricular; se excluyen imagen, consultas de idioma y glosario, y no se modifica la evaluación de una respuesta pendiente. Las regresiones reproducen el paso de ciencias a capitales europeas y después a historia, con etiquetas anteriores forzadas en Scope.

### Evaluación y progreso de bloques

Tutor y verificador devuelven `item_assessments` en las respuestas a un bloque de varias preguntas. Cada entrada contiene el número original del ítem y una evaluación semántica `correct`, `partial` o `incorrect`. Solo se incluyen los ítems realmente intentados.

El servidor retira un ítem únicamente cuando tutor y verificador coinciden en su resultado correcto. Conserva las preguntas parciales, incorrectas y no intentadas, con su numeración y sus claves alineadas. `answered_question_numbers`, una etiqueta numérica y una nota global correcta no sustituyen esa evidencia.

La nota global resume los resultados individuales. Una discrepancia por ítem provoca una reparación aunque ambas notas globales sean `partial`. La reparación actualiza conjuntamente el resultado por ítem, la nota global y el feedback, y pasa por la reverificación existente antes de avanzar. Si el conflicto persiste, se conserva el estado pendiente. No se añaden reglas de aprobación por coincidencia de palabras.

### Separación de responsabilidades del verificador

Los turnos que evalúan una respuesta reciben un contrato compacto: `student_answer_assessment` califica al alumno; `verdict`, `verified`, `blocking` e `issues` validan la respuesta propuesta del tutor. Un alumno equivocado y un tutor que lo corrige correctamente pueden producir `incorrect` para el primero y `verified` para el segundo.

La entrada conserva el contexto de evaluación limitado a los ítems contestados, la evidencia factual o matemática disponible, el contrato del modo y el contexto de edad y seguridad. El historial se utiliza para resolver referencias. La referencia interna del tutor y las claves de la siguiente pregunta quedan fuera de la rúbrica de evaluación actual. La ruta general de verificación conserva su contrato anterior.

La normalización reconoce un código explícito de error factual o matemático acompañado de indicadores de fallo, incluso si el veredicto textual lo contradice. Lo convierte en un conflicto reparable. Las mejoras pedagógicas y las dudas benignas sin esa señal de error mantienen su tratamiento; no se vuelven bloqueantes por una preferencia de redacción.

### Recuperación en el cliente

«Intentar de nuevo» se basa en metadatos de un conflicto recuperable, sin depender de una traducción concreta. El cliente conserva en memoria el intento original y vuelve a comprobar usuario, modo, sesión, generación de actividad, pregunta y último mensaje antes de reenviarlo. Una acción antigua deja de ser válida al avanzar la conversación o cambiar de contexto. Este mecanismo no añade almacenamiento persistente del texto del alumno.

## Modelos, coste y controles existentes

| Ruta | Modelo configurado en Cloudflare |
| --- | --- |
| Tutor | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| Verificación de una respuesta evaluada | El mismo `TUTOR_MODEL` configurado: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| Verificación general, sin evaluación de una respuesta pendiente | `VERIFIER_MODEL`: `@cf/meta/llama-3.1-8b-instruct-fast` |

La selección de 70B se limita a Cloudflare y a turnos con contexto de evaluación. Requiere un identificador de tutor compatible con esa plataforma. La ruta OpenAI conserva su verificador configurado. No se introducen servicios, bindings ni modelos nuevos; se reutiliza el modelo del tutor que ya estaba configurado.

**El coste de un turno evaluado puede subir respecto a la verificación con 8B.** No se añade otra fase de inferencia; se mantienen los límites de reintentos de formato y de reparación con reverificación existentes. La reserva y liquidación del presupuesto usan el modelo realmente enviado a `AI.run`, con las tarifas ya presentes en el código. Se mantiene el límite duro de **2 € por cuenta y mes**, sin excepción para propietario o tester. Una reserva denegada impide llamar al proveedor; este cambio no amplía el límite.

`/health` distingue el modelo general en `model_configuration.verifier.model` y el utilizado para evaluar respuestas en `model_configuration.verifier.answer_assessment_model`. Los controles de tiempo y los fallbacks existentes se mantienen; esta entrega no incorpora un timeout global ni promete una latencia nueva.

Autenticación, consentimiento, autorización parental, moderación, reglas de seguridad infantil, restricciones por modo y controles de acceso conservan sus barreras. No se modifica Stripe ni se introduce una migración de base de datos. La referencia interna de evaluación y los resultados por ítem no se incorporan al texto visible ni crean persistencia de conversaciones infantiles.

## Evidencia y límites de la validación

### Pruebas deterministas y DOM simulado

El archivo unitario `eterna-worker/test/conversation-actions.test.mjs` pasa **45/45** pruebas en el punto de congelación de estas correcciones. Entre ellas están los contratos de evaluación, la normalización de indicadores contradictorios, la selección de modelo por proveedor y la ejecución `verify → structured → AI.run` con proveedor simulado y wrapper presupuestario real. Esta última verifica reserva, liquidación por el modelo seleccionado y denegación al alcanzar el límite. Cuatro regresiones HTTP encadenan una respuesta parcial o incorrecta con una autocorrección breve en `ask` y `explain`, manteniendo el identificador y cerrando solo después del acierto; un control adicional preserva el rechazo explícito de preguntas. La regresión de continuación comprueba etiquetas distintas, conservación del hilo y del opt-out, ausencia de contexto previo y reactivación expresa de preguntas. Dos casos HTTP adicionales comprueban las etiquetas actuales de un bloque solicitado y de una explicación nueva pese a metadatos obsoletos.

Las pruebas HTTP de aceptación utilizan el handler y los contratos de estado reales, con servicios externos simulados y respuestas declaradas. La primera batería nueva de 12 casos producía 11 fallos y un acierto sobre la base publicada; pasó completa tras las correcciones de continuidad. Las pruebas adicionales de QA examinan las contradicciones del verificador y la reparación del contenido docente. Las suites previas de aceptación y continuidad mantienen sus comprobaciones con fixtures explícitos de resultados por ítem.

Las pruebas de cliente ejecutan el código en DOM simulado con respuestas de red controladas. Comprueban la vigencia de los reintentos, el idioma y la identidad de la sesión y de la pregunta. No demuestran por sí solas el acierto de una evaluación semántica ni el comportamiento de un dispositivo de producción.

Comandos de validación:

```bash
(cd eterna-worker && npm run check)
node --test qa/eterna-conversation-followup-20261210.test.mjs qa/eterna-conversation-continuity-20261210.test.mjs qa/eterna-conversation-acceptance-20261210.test.mjs
COCO_JSDOM_PATH=<jsdom26> node --test qa/eterna-conversation-client-20261210.test.mjs
```

### Sondas con modelos reales

Las sondas usan el bridge de prueba existente con contexto y cuentas sintéticos. Los resultados proceden de inferencias reales; no representan tráfico de alumnos ni una medición de latencia de producción.

| Sonda | Resultado observado y decisión |
| --- | --- |
| Verificador 8B y contrato compacto: alumno incorrecto, tutor lo corrige correctamente | Evaluación `incorrect` del alumno y aprobación del tutor. |
| Verificador 8B y contrato compacto: alumno correcto | Evaluación correcta y aprobación. |
| Control negativo con 8B: explicación adicional falsa del tutor | Aprobó la explicación falsa. Los positivos anteriores no bastaban para aceptar esta ruta. |
| Modelo 70B ya configurado, mismo contrato: alumno incorrecto correctamente corregido | `incorrect` para el alumno, `verified=true`, sin incidencias. |
| Modelo 70B ya configurado, mismo contrato: alumno correcto | `correct` y `verified=true`, sin incidencias. |
| Control negativo con 70B: tutor confunde rotación sobre el eje y órbita alrededor del Sol | Detectó el error, emitió indicadores de bloqueo y propuso una corrección, pero dejó un veredicto textual contradictorio. Esto motivó la guarda de normalización. |

Estos casos apoyan la selección acotada del modelo y la corrección de contrato. No garantizan ausencia de errores futuros: tanto el tutor como el verificador pueden equivocarse. La normalización resuelve contradicciones estructuradas explícitas; no sustituye una comprobación factual completa.

### Validación final de conversación

La cadena sintética de ocho turnos utilizó 25 inferencias reales. Los siete primeros verificaron la pregunta solicitada, la respuesta incorrecta, su autocorrección manteniendo el identificador, el cambio a tres capitales, la respuesta mixta, la corrección de un ítem y el rechazo de preguntas. El octavo descubrió que «Cuéntame un poco más» se trataba como tema nuevo y restablecía las preguntas; ese resultado no se contabiliza como aprobado.

La repetición específica sobre la fuente final partió del estado grabado anterior a ese octavo turno y realizó siete inferencias nuevas. «Cuéntame un poco más» devolvió HTTP 200, `verified`, `last_student_intent=continue`, `check_policy=never` y ninguna pregunta. Después, «Ahora hazme una pregunta sobre lo que acabas de explicar» devolvió una pregunta concreta, `request_check` y `check_policy=selective`. Ambos turnos terminaron sin errores. La revisión automática de una llamada interpretó inicialmente el perfil ficticio como datos de un menor real; se comprobó contra el código del harness y el escenario que todos los datos eran sintéticos, y la llamada fue autorizada y completada después de esa comprobación.

Las etiquetas de los dos cambios de tema se comprobaron además con un replay local de sus respuestas reales ya registradas: los turnos de capitales e historia de Italia resultaron en Ciencias Sociales y sus respectivos conceptos actuales, sin conservar Día y noche. Este replay consumió seis respuestas grabadas, verificando modelo, ordinal y esquema; no realizó inferencias nuevas. Su función es comprobar el procesamiento del servidor, no volver a evaluar la calidad del modelo.

Resultado consolidado sobre la fuente final:

- Worker completo: **1265/1265** pruebas.
- Aceptación de conversación: **67/67** (15 followup, 15 continuidad y 37 aceptación previa).
- Cliente con DOM simulado: **25/25**.
- Contratos de frontend/PWA/paridad: **58/58**; los cuatro contratos de versión pendientes: **25/25**.
- Baseline de la suite followup final contra `fef5f8b2`: **14 fallos y 1 control aprobado**; la fuente corregida aprueba los 15.
- Build de Wrangler **4.129.0** completado y diff sin errores de formato.

SHA-256 de la fuente validada: `c636dd1018ceb1e5c345a86f5cc50b1b184eabb1356796980c0323001f3f0cc7`.

SHA-256 del bundle: `e842ab03596032f73b8d858b847938c3b0582e555f6b90456bdb10c187d529dd`, **2.535.351 bytes**.

Los perfiles, la autenticación y la base de datos del harness son ficticios; las inferencias indicadas como reales sí utilizaron los modelos configurados. El reloj ampliado del bridge permite la intervención del operador y no mide la latencia de producción. Los gates remotos y la publicación se comprueban sobre el commit integrado, después de estas validaciones locales.

## Publicación y recuperación

La integración y publicación corresponden al workflow existente de candidato, verificación y asignación del tráfico, seguido de las comprobaciones de la web y de la PWA. Los resultados del despliegue, la comprobación de assets y la huella del Worker quedan registrados en los workflows del commit integrado y en la PR de esta entrega.

Versión anterior del Worker disponible para recuperación: `e063dba6-5386-446c-b04a-f9994f706013`. La referencia de código anterior es PR170, commit `fef5f8b2a34ed0eb72b1d81206aae109df1bb168`; cualquier recuperación del cliente debe mantener coherentes sus assets y referencias de versión con la entrega restaurada.
