/* Coco en Forma · Service Worker · fresh content and offline fallback · 2026-12-09 */
const CACHE_VERSION="coco-en-forma-v160.100.130-cache-refresh-20261209";
const CACHE_PREFIX="coco-en-forma-";
const SCOPE_URL=new URL("./",self.registration.scope);
const INDEX_URL=new URL("index.html",SCOPE_URL).href;
const ETERNA_CORE_PATH="./eterna-v159.js";
const ETERNA_EXPERIENCE_PATH="./eterna-experience-v160.js";
const ETERNA_HOTFIX_PATH="./eterna-hotfix-v160902.js";
const ETERNA_DESKTOP_COMPACT_PATH="./eterna-desktop-compact-v160907.js";
const ETERNA_MIC_ONLY_PATH="./eterna-mic-only-v4.js";
const ETERNA_VOICE_AUTOCUT_PATH="./eterna-voice-autocut-v160907.js";
const PRODUCT_UX_PATH="./coco-release-v160903.js";
const RETO_2026_PATH="./coco-reto-2026-v160908.js";
const FAMILY_FRIENDLY_PATH="./coco-family-friendly-v160100.js";
const COCO_BOOTSTRAP_PATH="./coco-v153-fixes.js";
const CARD_THUMBNAILS=["./assets/tarjetas/coco-mini.webp","./assets/tarjetas/coco-en-racha-mini.webp","./assets/tarjetas/coco-campeon-mini.webp","./assets/tarjetas/coco-heroe-mini.webp","./assets/tarjetas/coco-astronauta-mini.webp","./assets/tarjetas/coco-leyenda-mini.webp"];
const ENEAGRAM_CORE=["./explora/localized-pdf.mjs","./explora/print-report.mjs","./explora/report.mjs","./explora/landing.mjs","./explora/navigation.mjs","./explora/coaching.mjs","./explora/coaching-view.mjs","./explora/entry.mjs","./explora/app.mjs","./explora/access.mjs","./explora/engine.mjs","./explora/types.mjs","./explora/cover.svg","./share/premium-v160126/eneagrama.jpg","./explora/style.css"];
const TRUCO_CORE=["./games/mesa-ranking.mjs?v=liga1","./games/ciudad/app.mjs?v=liga1","./games/ciudad/entry.mjs?v=liga1","./games/ciudad/online.mjs?v=liga1","./games/generala/app.mjs?v=liga1","./games/generala/entry.mjs?v=liga1","./games/generala/online.mjs?v=liga1","./games/naval/app.mjs?v=liga1","./games/naval/entry.mjs?v=liga1","./games/naval/online.mjs?v=liga1","./games/truco/", "./games/truco/index.html", "./games/truco/style.css?v=mesa-6", "./games/truco/entry.mjs?v=liga1", "./games/truco/app.mjs?v=mesa-8", "./games/truco/locale.mjs?v=mesa-5", "./games/truco/engine.mjs?v=mesa-4", "./games/truco/online.mjs", "./games/truco/sound.mjs?v=mesa-2", "./juego/truco/", "./juego/truco/index.html", "./share/premium-v160126/truco.jpg", "./share/premium-v160126/truco-720.webp", "./share/premium-v160126/art/truco.webp", "./games/truco/art/coco-jugando.webp", "./games/truco/art/coco-tirando.webp", "./games/truco/art/oros.svg", "./games/truco/art/copas.svg", "./games/truco/art/espadas.svg", "./games/truco/art/bastos.svg"];
const CORE=["./i18n/med.js","./i18n/word-games.js","./share/premium-v160127/hero-explorer-clean.webp","./assets/tarjetas/premium-v160127/coco-clean.webp","./share/premium-v160126/art/futbol.webp","./share/premium-v160126/art/sudoku.webp","./share/premium-v160126/art/generala.webp","./share/premium-v160126/art/palabras.webp","./share/premium-v160126/art/series.webp","./share/premium-v160126/art/cocomed.webp","./share/premium-v160126/art/ciudad.webp","./share/premium-v160126/art/ajedrez.webp","./share/premium-v160126/art/numeros.webp","./share/premium-v160126/art/calculo.webp","./share/premium-v160126/art/verdadero.webp","./share/premium-v160126/art/sopa.webp","./share/premium-v160126/art/naval.webp","./share/premium-v160126/art/tiempo.webp","./share/premium-v160126/art/eneagrama.webp","./share/premium-v160126/art/crucigrama.webp","./share/premium-v160126/art/bank.webp","./share/premium-v160126/art/memoria.webp","./share/premium-v160126/art/padel.webp","./share/premium-v160126/art/conecta.webp","./i18n/coco.js?v=20261126-truco","./i18n/reward-cards.js?v=1","./tarjetas/ver/","./i18n/coco.css?v=20261123-rounds-2","./assets/styles/coco-family-v160130.css","./games/naval/","./games/naval/index.html","./games/naval/app.mjs","./games/naval/engine.mjs","./games/naval/online.mjs","./games/naval/entry.mjs","./games/naval/style.css","./share/premium-v160126/naval.jpg","./share/premium-v160126/naval-720.webp","./share/premium-v160126/art/naval.webp","./juego/naval/","./juego/naval/index.html","./share/premium-v160126/art/generala.webp","./games/generala/index.html","./games/generala/style.css","./games/generala/engine.mjs","./games/generala/app.mjs","./games/generala/online.mjs","./games/generala/entry.mjs","./share/premium-v160126/generala.jpg","./share/premium-v160126/generala-720.webp","./juego/generala/index.html","./assets/styles/coco-bank-premium-v160127.css","./assets/styles/coco-unified-v160127.css","./assets/tarjetas/premium-v160127/coco-mini.webp","./assets/tarjetas/premium-v160127/coco-en-racha-mini.webp","./assets/tarjetas/premium-v160127/coco-campeon-mini.webp","./assets/tarjetas/premium-v160127/coco-heroe-mini.webp","./assets/tarjetas/premium-v160127/coco-astronauta-mini.webp","./assets/tarjetas/premium-v160127/coco-leyenda-mini.webp","./assets/brand/coco-premium-v160127/apple-touch-icon.png","./assets/brand/coco-premium-v160127/favicon.png","./assets/brand/coco-premium-v160127/icon-192.png","./assets/brand/coco-premium-v160127/icon-512.png","./assets/brand/coco-premium-v160127/icon-maskable-192.png","./assets/brand/coco-premium-v160127/icon-maskable-512.png","./assets/brand/coco-premium-v160127/shortcut-icon.png","./assets/fonts/Montserrat-Medium.ttf","./assets/fonts/Montserrat-Bold.ttf","./assets/fonts/Montserrat-Black.ttf","./share/premium-v160127/hero-explorer-v160129.jpg","./share/premium-v160127/hero-explorer-v160129-720.webp","./share/premium-v160127/ideas.jpg","./share/premium-v160127/ideas-720.webp","./share/premium-v160126/ajedrez-720.webp","./share/premium-v160126/numeros-720.webp","./share/premium-v160126/verdadero-720.webp","./share/premium-v160126/tiempo-720.webp","./share/premium-v160126/palabras-720.webp","./share/premium-v160126/bank-720.webp","./share/premium-v160126/memoria-720.webp","./share/premium-v160126/cocomed-720.webp","./share/premium-v160126/conecta-720.webp","./share/premium-v160126/ciudad-720.webp","./share/premium-v160126/padel-720.webp","./share/premium-v160126/sudoku-720.webp","./share/premium-v160126/futbol-720.webp","./share/premium-v160126/series-720.webp","./share/premium-v160126/eneagrama-720.webp","./share/premium-v160126/crucigrama-720.webp","./share/premium-v160126/sopa-720.webp","./share/premium-v160126/calculo-720.webp","./games/ciudad/index.html","./games/ciudad/style.css","./games/ciudad/app.mjs","./games/ciudad/content.mjs","./games/ciudad/engine.mjs","./games/ciudad/online.mjs","./games/ciudad/entry.mjs","./share/premium-v160126/ciudad.jpg","./games/ajedrez/online.mjs","./games/ajedrez/index.html","./games/ajedrez/style.css?v=piezas-turnos-1","./games/ajedrez/app.mjs?v=piezas-turnos-1","./games/ajedrez/content.mjs","./games/ajedrez/engine.mjs","./games/ajedrez/worker.mjs","./games/ajedrez/entry.mjs","./games/ajedrez/vendor/chess.mjs","./games/ajedrez/pieces/bb.webp","./games/ajedrez/pieces/bk.webp","./games/ajedrez/pieces/bn.webp","./games/ajedrez/pieces/bp.webp","./games/ajedrez/pieces/bq.webp","./games/ajedrez/pieces/br.webp","./games/ajedrez/pieces/wb.webp","./games/ajedrez/pieces/wk.webp","./games/ajedrez/pieces/wn.webp","./games/ajedrez/pieces/wp.webp","./games/ajedrez/pieces/wq.webp","./games/ajedrez/pieces/wr.webp","./share/premium-v160126/ajedrez.jpg","./coco-navigation-v1.js","./share/premium-v160126/bank.jpg","./share/premium-v160126/conecta.jpg", "./share/premium-v160126/numeros.jpg", "./share/premium-v160126/calculo.jpg", "./share/premium-v160126/palabras.jpg", "./share/premium-v160126/sopa.jpg", "./share/premium-v160126/sudoku.jpg", "./share/premium-v160126/memoria.jpg", "./share/premium-v160126/series.jpg", "./share/premium-v160126/crucigrama.jpg", "./share/premium-v160126/tiempo.jpg", "./share/premium-v160126/verdadero.jpg", "./share/premium-v160126/cocomed.jpg", "./share/premium-v160126/futbol.jpg", "./share/premium-v160126/padel.jpg"].concat(["./share/conecta.svg","./games/conecta/index.html","./games/conecta/game.js","./games/conecta/levels.js","./games/conecta/style.css","./coco-v2-official-icon-source.png","./coco-bank-private-v1.js","./index.html","./manifest.webmanifest","./manifest.json","./supabase-js-2.112.3.min.js","./coco-scoring-v160110.js","./coco-v142-content-extension.js","./coco-v142-runtime.js","./coco-variety-director-v160960.js","./coco-v142-unified.js","./coco-v144-content.js","./coco-v144-core.js","./coco-v152-pwa.js",COCO_BOOTSTRAP_PATH,"./coco-v155-identity.js",PRODUCT_UX_PATH,RETO_2026_PATH,FAMILY_FRIENDLY_PATH,"./coco-excellence-v160934.js","./eterna-state-contract-v3.js",ETERNA_CORE_PATH,"./eterna-v159.css",ETERNA_EXPERIENCE_PATH,ETERNA_HOTFIX_PATH,ETERNA_DESKTOP_COMPACT_PATH,ETERNA_MIC_ONLY_PATH,ETERNA_VOICE_AUTOCUT_PATH,"./eterna-marketing-attribution-v1.js","./coco-flex-eterna.jpg","./coco-v144-professional.css","./coco-v147-refinements.css","./coco-v149-refinements.css","./coco-v152-refinements.css","./coco-v153-release.css","./icon-192.png","./icon-512.png","./icon-maskable-192.png","./icon-maskable-512.png","./apple-touch-icon.png","./favicon.png"]).concat(CARD_THUMBNAILS,ENEAGRAM_CORE,TRUCO_CORE);
function absolute(p){return new URL(p,SCOPE_URL).href}
function releaseRequest(url){const fresh=new URL(url);fresh.searchParams.set("__coco_release",CACHE_VERSION);return new Request(fresh.href,{cache:"reload"})}
function bounded(promise,ms,onTimeout){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>{if(onTimeout)onTimeout();reject(new Error("COCO_NETWORK_TIMEOUT"))},ms)})]).finally(()=>clearTimeout(timer))}
function fetchTimed(request,ms=8000){const controller=new AbortController();return bounded(fetch(request,{signal:controller.signal,cache:"no-cache"}),ms,()=>controller.abort())}
// Older controllers serve the canonical tutor script even for versioned URLs.
async function refreshInstalledEterna(url,response){
  if(!/javascript/i.test(response.headers.get("Content-Type")||""))return;
  const source=await response.clone().text();
  if(!source.includes('var VERSION="160.99.26-explain-entry"'))return;
  const keys=await caches.keys();
  for(const key of keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_VERSION)){
    const previous=await caches.open(key);
    if(await previous.match(url))await previous.put(url,response.clone());
  }
}
async function cacheCore(){
  const c=await caches.open(CACHE_VERSION);
  // Keep offline assets, but avoid competing with the page with 100+ parallel fetches.
  const queue=Array.from(new Set(["./index.html",ETERNA_CORE_PATH,...CORE]));
  let next=0;
  async function download(){
    while(next<queue.length){
      const u=absolute(queue[next++]),controller=new AbortController();
      try{
        await bounded((async()=>{
          const r=await fetch(releaseRequest(u),{signal:controller.signal});
          if(!r||!r.ok)return;
          await c.put(u,r.clone());
          if(u===absolute(ETERNA_CORE_PATH))await refreshInstalledEterna(u,r);
        })(),15000,()=>controller.abort());
      }catch(_e){}
      // A connection loss during installation must not erase the existing offline core.
      if(!await c.match(u)){
        const previous=await caches.match(u,{ignoreSearch:false});
        if(previous)await c.put(u,previous.clone());
      }
    }
  }
  await Promise.all(Array.from({length:4},download));
}
// Activate refreshed resources without navigating or reloading an open game/form.
// The page keeps its explicit update button for refreshing its current screen.
self.addEventListener("install",e=>{e.waitUntil(cacheCore().then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_VERSION).map(k=>caches.delete(k)));if(self.registration.navigationPreload){try{await self.registration.navigationPreload.disable()}catch(_e){}}await self.clients.claim()})())});
self.addEventListener("message",e=>{if(e.data&&e.data.type==="SKIP_WAITING")self.skipWaiting()});
async function offlineFallback(request){const cached=(await caches.match(request,{ignoreSearch:false}))||(await caches.match(request,{ignoreSearch:true}));if(cached)return cached;if(request.mode!=="navigate"&&request.destination!=="document")return new Response("Recurso no disponible sin conexión",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});const u=new URL(request.url);if(u.origin===SCOPE_URL.origin){for(const path of ["./games/truco/","./juego/truco/"]){const canonical=new URL(path,SCOPE_URL);if(u.pathname.replace(/\/$/,"")===canonical.pathname.slice(0,-1)){const entry=await caches.match(new URL("index.html",canonical).href);if(entry)return entry;}}}const navalPath=new URL("./games/naval/",SCOPE_URL).pathname;if(u.origin===SCOPE_URL.origin&&(u.pathname===navalPath||u.pathname===navalPath.slice(0,-1))){const n=await caches.match(absolute("./games/naval/index.html"));if(n)return n}const generalaPath=new URL("./games/generala/",SCOPE_URL).pathname;if(u.origin===SCOPE_URL.origin&&(u.pathname===generalaPath||u.pathname===generalaPath.slice(0,-1))){const g=await caches.match(absolute("./games/generala/index.html"));if(g)return g}const cityPath=new URL("./games/ciudad/",SCOPE_URL).pathname;if(u.origin===SCOPE_URL.origin&&(u.pathname===cityPath||u.pathname===cityPath.slice(0,-1))){const city=await caches.match(absolute("./games/ciudad/index.html"));if(city)return city}const chessPath=new URL("./games/ajedrez/",SCOPE_URL).pathname;if(u.origin===SCOPE_URL.origin&&(u.pathname===chessPath||u.pathname===chessPath.slice(0,-1))){const chess=await caches.match(absolute("./games/ajedrez/index.html"));if(chess)return chess}return(await caches.match(INDEX_URL))||new Response("Sin conexión",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})}
async function networkFirst(e){
  try{
    const r=await fetchTimed(e.request);
    if(r&&r.ok&&!/(?:no-store|private)/i.test(r.headers.get("Cache-Control")||"")){
      const c=await caches.open(CACHE_VERSION);
      await c.put(e.request,r.clone());
      const u=new URL(e.request.url);
      if(u.pathname===SCOPE_URL.pathname||u.pathname===new URL("index.html",SCOPE_URL).pathname)await c.put(INDEX_URL,r.clone());
    }
    return r;
  }catch(_e){return offlineFallback(e.request)}
}
function stale(e){const cachePromise=caches.open(CACHE_VERSION);const cachedPromise=cachePromise.then(c=>c.match(e.request,{ignoreSearch:false}));const networkPromise=fetchTimed(e.request).then(async r=>{if(r&&r.ok){const c=await cachePromise;await c.put(e.request,r.clone())}return r}).catch(()=>null);e.waitUntil(networkPromise.then(()=>undefined).catch(()=>undefined));return cachedPromise.then(async cached=>{if(cached)return cached;const r=await networkPromise;if(r)return r;return offlineFallback(e.request)})}
async function cachedPatch(path){
  const url=absolute(path),c=await caches.open(CACHE_VERSION);
  try{
    const r=await fetchTimed(releaseRequest(url));
    if(r&&r.ok){await c.put(url,r.clone());return r}
    return(await c.match(url))||r;
  }catch(_e){return(await c.match(url))||null}
}
async function eternaCoreWithHotfix(e){const basePromise=cachedPatch(ETERNA_CORE_PATH);const patchPromise=cachedPatch(ETERNA_HOTFIX_PATH);const compactPromise=cachedPatch(ETERNA_DESKTOP_COMPACT_PATH);const[base,patch,compact]=await Promise.all([basePromise,patchPromise,compactPromise]);if(!base||!patch||!patch.ok)return base||offlineFallback(e.request);const[coreText,patchText,compactText]=await Promise.all([base.text(),patch.text(),compact&&compact.ok?compact.text():Promise.resolve("")]);const headers=new Headers(base.headers);headers.set("Content-Type","application/javascript; charset=utf-8");headers.set("Cache-Control","no-cache");["Content-Length","Content-Encoding","ETag","Last-Modified"].forEach(h=>headers.delete(h));return new Response(coreText+"\n\n/* --- ETERNA HF injected by SW --- */\n"+patchText+"\n\n/* --- ETERNA desktop compact injected by SW --- */\n"+compactText+"\n",{status:base.status,statusText:base.statusText,headers})}
async function eternaExperienceWithMicOnly(e){const basePromise=cachedPatch(ETERNA_EXPERIENCE_PATH);const micPromise=cachedPatch(ETERNA_MIC_ONLY_PATH);const[base,mic]=await Promise.all([basePromise,micPromise]);if(!base)return offlineFallback(e.request);const[baseText,micText]=await Promise.all([base.text(),mic&&mic.ok?mic.text():Promise.resolve("")]);const headers=new Headers(base.headers);headers.set("Content-Type","application/javascript; charset=utf-8");headers.set("Cache-Control","no-cache");["Content-Length","Content-Encoding","ETag","Last-Modified"].forEach(h=>headers.delete(h));return new Response("/* --- ETERNA MIC ONLY V4 PRE-CAPTURE --- */\n"+micText+"\n\n"+baseText,{status:base.status,statusText:base.statusText,headers})}
async function cocoBootstrapWithProductUx(e){const basePromise=networkFirst(e);const patchPromise=cachedPatch(PRODUCT_UX_PATH);const retoPromise=cachedPatch(RETO_2026_PATH);const[base,patch,reto]=await Promise.all([basePromise,patchPromise,retoPromise]);if(!base||!patch||!patch.ok)return base||offlineFallback(e.request);const[baseText,patchText,retoText]=await Promise.all([base.text(),patch.text(),reto&&reto.ok?reto.text():Promise.resolve("")]);const headers=new Headers(base.headers);headers.set("Content-Type","application/javascript; charset=utf-8");headers.set("Cache-Control","no-cache");["Content-Length","Content-Encoding","ETag","Last-Modified"].forEach(h=>headers.delete(h));return new Response(baseText+"\n\n/* --- COCO PRODUCT UX injected by SW --- */\n"+patchText+"\n\n/* --- RETO COCO 2026 disabled cleanup --- */\n"+retoText+"\n",{status:base.status,statusText:base.statusText,headers})}
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const u=new URL(e.request.url);if(u.origin!==self.location.origin)return;const bankBootstrap=[FAMILY_FRIENDLY_PATH,"./coco-navigation-v1.js","./games/conecta/game.js","./games/conecta/style.css","./coco-bank-private-v1.js","./coco-excellence-v160934.js",...ENEAGRAM_CORE].find(p=>u.pathname===new URL(p,SCOPE_URL).pathname);if(bankBootstrap){e.respondWith(cachedPatch(bankBootstrap).then(r=>r||offlineFallback(e.request)));return}const doc=e.request.mode==="navigate"||e.request.destination==="document";
// Retired game bookmarks return to the catalogue, including offline PWA visits.
const retiredGamePath=new URL("./games/piedra-papel-tijera/",SCOPE_URL).pathname;
if(doc&&[retiredGamePath.slice(0,-1),retiredGamePath,retiredGamePath+"index.html"].includes(u.pathname)){
  const catalogue=new URL(SCOPE_URL.href);
  if(u.searchParams.has("lang"))catalogue.searchParams.set("lang",u.searchParams.get("lang"));
  catalogue.hash="juegos";
  e.respondWith(Response.redirect(catalogue.href,302));
  return;
}
const shellDoc=doc&&(u.pathname===SCOPE_URL.pathname||u.pathname===new URL("index.html",SCOPE_URL).pathname);const eternaCore=u.pathname===new URL(ETERNA_CORE_PATH,SCOPE_URL).pathname;const eternaExperience=u.pathname===new URL(ETERNA_EXPERIENCE_PATH,SCOPE_URL).pathname;const cocoBootstrap=u.pathname===new URL(COCO_BOOTSTRAP_PATH,SCOPE_URL).pathname;const identity=u.pathname===new URL("./coco-v155-identity.js",SCOPE_URL).pathname;if(shellDoc){e.respondWith(networkFirst(e));return}if(doc){e.respondWith(networkFirst(e));return}if(u.pathname===new URL(ETERNA_VOICE_AUTOCUT_PATH,SCOPE_URL).pathname){e.respondWith(cachedPatch(ETERNA_VOICE_AUTOCUT_PATH).then(r=>r||offlineFallback(e.request)));return}if(eternaCore){e.respondWith(eternaCoreWithHotfix(e));return}if(eternaExperience){e.respondWith(eternaExperienceWithMicOnly(e));return}if(cocoBootstrap){e.respondWith(cocoBootstrapWithProductUx(e));return}if(identity){e.respondWith(cachedPatch("./coco-v155-identity.js").then(r=>r||offlineFallback(e.request)));return}if(["script","style"].includes(e.request.destination)||/\.(?:m?js|css|json|webmanifest|html?)$/i.test(u.pathname)){e.respondWith(networkFirst(e));return}e.respondWith(stale(e))});
