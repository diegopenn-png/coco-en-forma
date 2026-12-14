# Publicación de Coco en Forma


## Google-Extended · publicaciones públicas

Autorización permanente del propietario, 26 de noviembre de 2026: el contenido público publicado por QH Agencia Inmobiliaria, QH Match, Quality Home Spain y Coco en Forma, incluidas las publicaciones futuras, puede utilizarse mediante Google-Extended tanto para fundamentar respuestas de productos como Gemini como para entrenar modelos de Google. Esta autorización no necesita repetirse para cada nueva publicación pública.

- Mantener Google-Extended permitido para las páginas y los recursos públicos en robots.txt, las plantillas y los generadores. Evitar que actualizaciones, listas de bloqueo de IA o nuevos despliegues restablezcan un bloqueo general de este agente.
- Conservar la autenticación y las exclusiones de cuentas, administración, API privadas, datos personales e informes individuales. La autorización se refiere al contenido que se decide publicar, no a abrir contenido privado.
- Si se añade un grupo específico para Google-Extended, conservar en ese grupo las exclusiones y excepciones públicas aplicables del grupo general, porque los grupos específicos no heredan sus reglas.
- Comprobar el robots.txt servido en cada dominio después de publicar y registrar qué se verificó. Permiso de uso, rastreo, indexación y aparición en respuestas de IA son estados distintos; no garantizar posiciones ni citas.

Referencia oficial: https://developers.google.com/crawling/docs/google-extended

## Regla de comunicación Coco y ETERNA · 14 de diciembre de 2026

- Toda promoción, portada, landing, nota y publicación debe dejar **inequívoco que todos los juegos de Coco en Forma son gratuitos siempre**; no requieren comprar ETERNA ni activar una prueba o suscripción.
- **ETERNA es un servicio adicional de apoyo escolar de pago, completamente opcional.** Puede probarse gratis durante 7 días sin tarjeta; al terminar no se activa una suscripción automáticamente. La contratación, si se elige, corresponde a una persona adulta. Los planes actualmente mostrados son 7,99 €/mes o 79,99 €/año; verificar precios reales antes de reutilizarlos.
- Dar protagonismo visual a Coco y los juegos para disfrutar las vacaciones. ETERNA se presenta en segundo plano: «Si tienes alguna duda del cole, puedes consultarla con ETERNA».
- No atribuir a ETERNA lectura de fotografías de ejercicios: esta función no está confirmada como disponible. Verificar los modos efectivos en el código antes de anunciar su cantidad. El listado técnico validado el 14/12/2026 contiene seis modos, aunque el propietario menciona siete; no promocionar un séptimo no verificado.
- Prohibido realizar, programar o autorizar cargos de cualquier importe sin autorización expresa para ese cargo concreto; no utilizar TinyFish. Esta instrucción tampoco cancela renovaciones preexistentes.
- Para publicaciones ya emitidas, no atribuirse una edición sin comprobar que la plataforma permite editarla. Mantener coherencia entre imagen, texto, landing y destino de navegación.

## Supervisión permanente de los desarrollos presentes y futuros

Regla de Diego Pennise del 13 de diciembre de 2026. Aplicarla antes y después de cada cambio con alcance proporcional al riesgo. También al incorporar servicios, automatizaciones y nuevos proyectos.

- Identificar el entorno, la versión, las dependencias, el recorrido afectado, la fuente oficial del dato y quién puede consultarlo o modificarlo. Registrar el caso esperado, un error o reintento relevante y cómo volver a la versión anterior.
- Revisar permisos mínimos, separación de perfiles, información que llega al navegador y a terceros y protección de secretos. Utilizar casos sintéticos y evidencias sin datos personales. Si cambia un esquema o un permiso, verificar el retorno y las relaciones en un entorno aislado antes de publicar. No restaurar sobre producción en un ensayo.
- Usar IA para contrastar propuestas y generar pruebas. Contrastar la salida con reglas y hechos observables. Mantener límites de permisos, consumo y turnos, supervisión humana de decisiones sensibles y un camino manual si falla el proveedor. Sin cargos ni comunicaciones reales por el mero hecho de verificar.
- Antes de publicar y sobre la versión desplegada autorizada comprobar el recorrido afectado. Distinguir preparación, simulación y prueba real. Anotar fecha, versión, impacto, evidencia, pendientes y retorno en el registro propio del proyecto. Explicar a Diego el fundamento técnico cuando le permita supervisar mejor. Si algo falla, detener la ampliación y corregir o revertir de forma segura dentro de la autorización.
- Incorporar el nombre, entorno, fuente, acceso y caso crítico de cada alta a la supervisión ya programada. Mantener el calendario de Madrid sin duplicar tareas. Control diario de recorridos, los lunes de permisos, datos e IA, el día 2 de arquitectura y costes y los días 5 de enero, abril, julio y octubre de recuperación aislada. Separar un ensayo sintético de la verificación de una copia real.
- En Coco, Eterna y servicios asociados confirmar el entorno activo. Comprobar separación de perfiles, permisos de informes y clasificación, continuidad y progreso, recuperación de sesión y reintentos con datos sintéticos. Proteger especialmente los datos de menores. No reactivar versiones antiguas durante el control.


## Regla permanente: acceso directo de cuenta en cada landing pública de Coco

Indicación del propietario del 14/12/2026, aplicable a landings actuales y futuras de juegos, guías, campañas y ETERNA: colocar **por encima del contenido principal y de las tarjetas, siempre visible al abrir la página**, dos accesos inequívocos a los formularios existentes:
- «Crear usuario y contraseña», a `/?coco_registro=1` (añadir lang/UTM cuando corresponda).
- «Entrar con correo y contraseña», a `/?coco_acceso=1` (mostrar formulario de inicio de sesión).
El formulario oficial de registro solicita apodo, edad, correo y contraseña. El acceso utiliza correo y contraseña, no el apodo por sí solo. No incluir nunca credenciales reales, contraseñas preconfiguradas ni un sistema de alta alternativo dentro de la landing. Los menores se registran con padre, madre o tutor; los juegos son gratis siempre, la cuenta es gratuita y opcional, y ETERNA sigue siendo un servicio opcional independiente.
Mantener botón accesible en móvil, estilo consistente, traducción correcta en las páginas multilingües y no alterar las etiquetas canonical ni enlazar a dominios ajenos. El CSS común se encuentra en `/assets/styles/coco-account-access-v1.css`; `seo/localized.js` monta el acceso en landings traducidas. En nuevas landings HTML sin ese script, incluir directamente la barra y el CSS. Comprobar antes y después ambos recorridos reales desde la URL pública. Nunca enviar contraseñas a analítica ni almacenar datos de acceso en el HTML.
