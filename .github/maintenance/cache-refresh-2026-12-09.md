# Actualización de caché web/PWA · Coco en Forma

Fecha: 9 de diciembre de 2026 (Europe/Madrid).
Solicitud: limpiar las cachés de las webs/PWA para que al entrar se vean los cambios publicados.

## Fuente y alcance

- Repositorio: `diegopenn-png/coco-en-forma`, rama `main`.
- Base contrastada: `2f2712174c74f9b43fcd0293ae324f55968560c6`.
- Commit de implementación: `6ec15ae6a05760617c0fc10c0216caed4165f787`.
- Web vigente: https://cocoenforma.com/; `www` redirige al dominio principal.
- Política anterior: portada y scripts críticos servidos desde CacheStorage sin revalidación; SW nuevo pendiente del botón o del cierre de clientes.
- Versión anterior: `coco-en-forma-v160.100.129-catalogo`.
- Versión nueva: `coco-en-forma-v160.100.130-cache-refresh-20261209`.

## Cambios realizados

1. HTML, scripts, estilos y manifiestos consultan primero la red con revalidación HTTP. Las imágenes conservan su carga rápida y actualización en segundo plano.
2. El contenido guardado queda como respaldo offline. Si se pierde la conexión durante la instalación, se conserva en la nueva caché el núcleo offline previamente disponible.
3. Se eliminan exclusivamente las cachés anteriores con prefijo `coco-en-forma-`.
4. El SW nuevo se activa al instalar sin navegar ni recargar una partida o un formulario abiertos. El botón de actualización mantiene la decisión de refrescar la pantalla actual.
5. Los dos registros existentes de PWA comprueban versiones al abrir, volver a primer plano y recuperar conexión, con límite de una comprobación cada 30 segundos.
6. Se actualiza la versión esperada en el control de producción y se incorpora la prueba focalizada de caché.

No se modificaron bases de datos, cuentas, autenticación, pagos, backends, contenido ni reglas de juegos. No se borran cookies, localStorage ni IndexedDB.

## Comprobaciones

- Sintaxis de `sw.js` y `coco-v152-pwa.js`: correcta.
- `node --test qa/pwa-cache-freshness.test.mjs`: 8 pruebas correctas.
- Las pruebas ejercitan instalación/activación, eliminación restringida, red antes de caché, pérdida de conexión durante instalación, fallback offline, imágenes y ausencia de recarga forzada en ambos registros.
- Se verificaron los hashes de los cinco blobs publicados contra los archivos locales probados antes de mover `main`.
- Actualización de `main` con `expected_sha` y sin forzar; preserva cambios concurrentes.

## Producción

- GitHub Pages: [compilación y publicación 48386888937](https://github.com/diegopenn-png/coco-en-forma/actions/runs/48386888937), resultado `success` para el commit de implementación.
- GitHub: Naval y Generala, resultado `success` para ese mismo commit.
- Comprobación HTTP del 9 de diciembre, 20:34:43 Europe/Madrid: portada, `/sw.js`, `/coco-v152-pwa.js` y `/sw.js` vía `www`, todos HTTP 200. Las URL normales (sin parámetro de actualización) sirven los bytes de la nueva versión.
- SHA-256 público del SW: `d4ff621a50b3839986992862b234e88436d20915be1d82bff16ed01755939b17`.
- SHA-256 público de la portada: `ddb132336f46f10baae813e9b37a631e3fc8a1bc8cf0df45d6675c6930d9b604`.
- SHA-256 público del gestor PWA: `521921552bd614c0b74e7ed58821c3a2d5b362d019aa674c2b653669494404cd`.
- Los tres hashes coinciden exactamente con los archivos locales probados.
- Control completo [Verify production web and PWA 48386893460](https://github.com/diegopenn-png/coco-en-forma/actions/runs/48386893460): `success`, finalizado a las 20:36:53 Europe/Madrid. Incluye versión pública, Worker vigente, eliminación de caché, las 8 pruebas ejecutadas con el SW descargado de producción y las comprobaciones existentes de imágenes e idiomas.

## Límites

La verificación de la política se realiza mediante un entorno de Service Worker simulado y comprobación HTTP de los archivos publicados; no equivale a probar una PWA ya instalada en un iPhone o Android real. Una pantalla ya abierta mantiene su estado hasta actualizarla de forma voluntaria o abrir una navegación nueva. No se puede borrar remotamente la caché de un dispositivo desconectado.

GitHub Pages mantiene su cabecera HTTP de alojamiento (`max-age=600`). El SW revalida expresamente los recursos mutables y tiene una nueva versión de caché; no se atribuye a este cambio una modificación de cabeceras que el alojamiento no permite configurar desde los archivos estáticos.

Referencias técnicas: [caché de Request](https://developer.mozilla.org/en-US/docs/Web/API/Request/cache) y [activación de Service Worker](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/skipWaiting).
