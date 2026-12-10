# Eterna: conversación natural — 10 de diciembre de 2026

## Problema y resultado esperado

Eterna podía continuar explicando después de una petición explícita de preguntas, eliminar una pregunta válida al componer la respuesta, aprobar respuestas con una sola palabra clave y conservar una pregunta o concepto de un tema anterior. El cliente también dejaba visibles prefijos de protocolo y no incluía la pregunta en la copia o la voz.

La conversación debe seguir la intención del turno actual dentro del ámbito educativo y de las protecciones de Coco. Una petición de comprobación produce la pregunta en ese turno. Una respuesta recibe una evaluación honesta y útil; una oferta de continuar no es una pregunta de evaluación. Un cambio de tema limpia la actividad pendiente y conserva el historial visible como contexto.

## Comportamiento

- Una pregunta por defecto; un bloque numerado si el alumno pide varias. Las peticiones compuestas conservan la explicación solicitada.
- Distinguir correcto, parcialmente correcto e incorrecto. En explicar/preguntar, completar y corregir directamente con una explicación. En deberes, revisión, práctica y examen, conservar los contratos de ayuda e integridad académica del modo.
- No certificar la respuesta por compartir una palabra con la solución. Conjuntos de ideas, contradicciones y respuestas abiertas requieren evaluación semántica.
- Las referencias «eso», «más fácil», «por qué» continúan el hilo. «Quise decir…» y temas nuevos sustituyen el contexto operativo anterior.
- Las peticiones citadas para analizar y las peticiones negadas no activan un cuestionario. Los hints del cliente no sustituyen el análisis y las protecciones del servidor.
- Mostrar las preguntas en la conversación, conservar sus saltos de línea y copiarlas/leerlas una sola vez. Retirar etiquetas internas y prefijos de protocolo.
- No reescribir el texto enviado por el alumno en el contrato v3; el contexto y la intención viajan por campos separados.

## Protección y alcance

Se conservan los modelos y proveedores configurados, los límites de uso y presupuesto, la autenticación, el consentimiento, los seis modos y los quince idiomas. No hay migración de base de datos ni persistencia nueva de conversaciones de menores. Los cambios de tema y las instrucciones conversacionales siguen sujetos a las protecciones existentes.

## Verificación reproducible

- `npm run check` desde `eterna-worker`.
- `node --test qa/eterna-conversation-acceptance-20261210.test.mjs`.
- `COCO_JSDOM_PATH=<jsdom26> node --test qa/eterna-conversation-client-20261210.test.mjs`.
- Matriz de regresión de Eterna en GitHub Actions antes de integrar.
- `qa/eterna-conversation-ai-bridge-20261210.mjs` permite comprobar los modelos reales mediante el conector de la cuenta con entradas sintéticas y base de datos simulada. Tiene límite de llamadas, deadline y cancelación. Amplía solo el temporizador de inferencia del entorno de prueba para absorber la espera del operador; no mide la latencia de producción.

## Publicación y recuperación

Base verificada: commit `5b402b092008c28cef8681e2f9b4fd6cd6525e50`; el bundle reconstruido coincide byte a byte con el Worker activo (SHA-256 `80323becd104b1508f4ca7af950d0ad842f509e091417d3b674000f8d0c36c9d`). Versión de recuperación de Cloudflare: `fa4c0705-9277-49a2-aaf6-a1e5c1f3d4f8`.

La ruta de publicación existente `eterna-tutor-languages.yml` carga una versión candidata preservando variables y secretos, verifica salud y rechazo de solicitudes sin autenticación, y después asigna el tráfico. El cliente se publica con el nuevo identificador de conversación y caché PWA. La mejora previa de instrucciones de confirmación de cuenta se conserva.
