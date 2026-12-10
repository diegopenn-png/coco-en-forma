/* Coco en Forma · v160.88 LAUNCH CANDIDATE · V/F equilibrado + Family lifecycle + Safari optimizado */
(function(root){
  "use strict";
  var GENERAL=new Set(root.COCO_GENERAL_RANKING_IDS_V153||["numeros","calculo","palabras","series","memoria","sudoku","sopa","crucigrama","tiempo","verdadero","futbol"]);
  var RETIRED=new Set(["diferencias","cococorre"]);
  var queued=new Set(),raf=0,eternaPromise=null,replaying=false;
  var familyLifecycle={active:false,settled:false,marks:Object.create(null)};
  var longTaskObserver=null,longTasks=[];
  var trueFalseMixInstalled=false,gameOrderRuns=0,familyPolishRuns=0,suggestionPlacementRuns=0,gameReportRenderRuns=0,catalogFinalizeRuns=0,catalogNoopRuns=0,homeFreemiumRuns=0,legacyGamesHeaderRemovals=0,catalogDirty=true;
  var DESKTOP_SAFARI=/Safari\//.test(navigator.userAgent||"")&&!/(Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPR)\//.test(navigator.userAgent||"")&&/Macintosh/.test(navigator.userAgent||"")&&Number(navigator.maxTouchPoints||0)===0;
  try{performance.mark("coco_boot_start")}catch(e){}

  /* v160.77: intercept only the legacy scheduleUpgrade MutationObserver.
     The legacy observer watched every childList mutation in #cocoApp, including
     mutations created by upgradeAll() itself. That formed an endless feedback
     loop. Keep legitimate structural upgrades, ignore self-generated polish. */
  var legacyObserverGuardInstalled=false,legacyObserverInstances=0,legacyObserverDeliveries=0,legacyObserverIgnored=0;
  var LEGACY_STRUCTURAL_SELECTOR=".cocoGameCard,[data-coco-juego],.cocoMiniJuego,.cocoMiniLista,#nPas,#nPas2,[data-password-recovery],.barraVolver,#cocoMedContenido,#medSiguiente,#medExplicarMejor,.cocoMedAutoNext,.caja,.juego-contenedor,.cocoFamiliaBtn,.cocoFamilyV129,#eternaLauncherV159,#retosCard,.retosCard,.cocoRetosNota,.carnet,.avatarCarnet,.cocoRanking,[data-coco-ranking]";
  function legacyStructuralNode(node){
    if(!node||node.nodeType!==1)return false;
    try{
      if(node.matches&&node.matches(LEGACY_STRUCTURAL_SELECTOR))return true;
      return !!(node.querySelector&&node.querySelector(LEGACY_STRUCTURAL_SELECTOR))
    }catch(e){return false}
  }
  function installLegacyObserverGuard(){
    var Native=root.MutationObserver;
    if(legacyObserverGuardInstalled||typeof Native!=="function"||Native.__cocoRuntime16077)return legacyObserverGuardInstalled;
    function CocoMutationObserver(callback){
      var name=String(callback&&callback.name||""),source="";
      try{source=Function.prototype.toString.call(callback)}catch(e){}
      var isLegacy=name==="scheduleUpgrade"||/^function\s+scheduleUpgrade\b/.test(source);
      if(!isLegacy)return new Native(callback);
      legacyObserverInstances++;
      return new Native(function(records,observer){
        for(var i=0;i<records.length;i++){
          var added=records[i]&&records[i].addedNodes;
          if(!added)continue;
          for(var j=0;j<added.length;j++){
            if(legacyStructuralNode(added[j])){
              legacyObserverDeliveries++;
              callback(records,observer);
              return
            }
          }
        }
        legacyObserverIgnored++
      })
    }
    CocoMutationObserver.prototype=Native.prototype;
    try{Object.setPrototypeOf(CocoMutationObserver,Native)}catch(e){}
    try{Object.defineProperty(CocoMutationObserver,"__cocoRuntime16077",{value:true})}catch(e){CocoMutationObserver.__cocoRuntime16077=true}
    root.MutationObserver=CocoMutationObserver;
    legacyObserverGuardInstalled=true;
    return true
  }
  installLegacyObserverGuard();

  /* v160.77: fail-safe for daily availability. Distinct cards may ask at once;
     identical game/user/day reads are coalesced and cached briefly. The cache is
     invalidated on coco:daily-updated so the one-play-per-day rule stays fresh. */
  var dailyCanPlayCache=new Map(),dailyCanPlayInFlight=new Map(),dailyGuardInstalled=false,dailyGuardCalls=0,dailyGuardNativeCalls=0;
  function localDayKey(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function clearDailyGuardCache(){dailyCanPlayCache.clear();dailyCanPlayInFlight.clear()}
  function installDailyCanPlayGuard(){
    var daily=root.CocoDailyV134;
    if(!daily||typeof daily.canPlay!=="function")return false;
    if(daily.canPlay.__cocoRuntime16077){dailyGuardInstalled=true;return true}
    var nativeCanPlay=daily.canPlay;
    function guardedCanPlay(gameId,userId){
      dailyGuardCalls++;
      var key=String(userId||"visitante")+"|"+String(gameId||"")+"|"+localDayKey(),now=Date.now(),hit=dailyCanPlayCache.get(key);
      if(hit&&now-hit.at<5000)return Promise.resolve(hit.value);
      if(dailyCanPlayInFlight.has(key))return dailyCanPlayInFlight.get(key);
      dailyGuardNativeCalls++;
      var p=Promise.resolve().then(function(){return nativeCanPlay.call(daily,gameId,userId)}).then(function(value){
        dailyCanPlayCache.set(key,{value:value,at:Date.now()});return value
      }).finally(function(){dailyCanPlayInFlight.delete(key)});
      dailyCanPlayInFlight.set(key,p);return p
    }
    guardedCanPlay.__cocoRuntime16077=true;
    guardedCanPlay.__cocoNative=nativeCanPlay;
    try{daily.canPlay=guardedCanPlay}catch(e){return false}
    dailyGuardInstalled=daily.canPlay===guardedCanPlay;
    return dailyGuardInstalled
  }
  installDailyCanPlayGuard();
  root.addEventListener("coco:daily-updated",function(){clearDailyGuardCache();installDailyCanPlayGuard()},{passive:true});

  /* v160.76: compatibility bridge for the inline arcade runtime.
     The current index calls arcadeSession() from refreshCardScore(), but that
     helper was removed while arcadeUserId() remained. Keep one coalesced
     Supabase session read for all cards instead of creating per-card auth work. */
  var arcadeSessionCache=null,arcadeSessionCacheAt=0,arcadeSessionInFlight=null,arcadeAuthBound=false;
  function arcadeClient(){
    var cli=root.__COCO_SUPABASE_CLIENT||null;if(cli)return cli;
    var cfg=root.COCO_CONFIG||{};
    if(!root.supabase||!root.supabase.createClient||!cfg.url||!cfg.clave)return null;
    try{
      cli=root.supabase.createClient(String(cfg.url).replace(/\/+$/, ""),String(cfg.clave).trim(),{auth:{detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}});
      root.__COCO_SUPABASE_CLIENT=cli;return cli
    }catch(e){return null}
  }
  function bindArcadeAuth(cli){
    if(arcadeAuthBound||!cli||!cli.auth||typeof cli.auth.onAuthStateChange!=="function")return;
    arcadeAuthBound=true;
    try{cli.auth.onAuthStateChange(function(_event,session){arcadeSessionCache=session||null;arcadeSessionCacheAt=Date.now();clearDailyGuardCache()})}catch(e){}
  }
  if(typeof root.arcadeSession!=="function")root.arcadeSession=async function(){
    var now=Date.now();
    if(arcadeSessionCacheAt&&now-arcadeSessionCacheAt<5000)return arcadeSessionCache;
    if(arcadeSessionInFlight)return arcadeSessionInFlight;
    var cli=arcadeClient();
    if(!cli||!cli.auth||typeof cli.auth.getSession!=="function"){arcadeSessionCache=null;arcadeSessionCacheAt=now;return null}
    bindArcadeAuth(cli);
    arcadeSessionInFlight=Promise.resolve().then(function(){return cli.auth.getSession()}).then(function(read){
      arcadeSessionCache=read&&read.data?read.data.session:null;arcadeSessionCacheAt=Date.now();return arcadeSessionCache
    }).catch(function(){arcadeSessionCache=null;arcadeSessionCacheAt=Date.now();return null}).finally(function(){arcadeSessionInFlight=null});
    return arcadeSessionInFlight
  };

  /* v160.76: idempotent ranking badge writes remain as a second guard. */
  var nativeInnerHTML=(typeof Element!=="undefined"&&Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML"))||null;
  function stabilizeRankingBadge(badge){
    if(!badge||badge.dataset.cocoStableInnerHtml==="16076")return badge;
    if(nativeInnerHTML&&nativeInnerHTML.get&&nativeInnerHTML.set){
      try{Object.defineProperty(badge,"innerHTML",{configurable:true,get:function(){return nativeInnerHTML.get.call(this)},set:function(value){var next=String(value);if(nativeInnerHTML.get.call(this)===next)return;nativeInnerHTML.set.call(this,next)}})}catch(e){}
    }
    badge.dataset.cocoStableInnerHtml="16076";return badge
  }


  /* v160.83 · REPORT KIT ÚNICO
     DATOS -> MODELO -> COMPONENTES VISUALES.
     El mismo report model se usa en Zona Familiar, exportación e intercambio.
     No se añade ningún observer, polling, timer o listener persistente. */
  function escapeReportHtml(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"})[c]})}
  function retiredEnglishCopy(v){var s=String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();return /(^|[^a-z])ingles([^a-z]|$)/.test(s)}
  function reportValue(n){n=Number(n);return isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):0}
  function reportDate(){try{return new Intl.DateTimeFormat(window.CocoLocale?.tag || "es-ES",{day:"2-digit",month:"long",year:"numeric"}).format(new Date())}catch(e){return new Date().toLocaleDateString(window.CocoLocale?.tag || "es-ES")}}
  function modelSignature(model){try{return JSON.stringify(model)}catch(e){return String(Date.now())}}

  var familyReportState={games:null,learning:null,gamesStatus:"idle",learningStatus:"idle",learningPromise:null,renderQueued:false,lastSignature:"",generation:0};

  function reportBodyHtml(model){
    model=model||{};var theme=model.theme==="games"?"games":"learning",hero=model.hero||{},metrics=Array.isArray(model.metrics)?model.metrics:[],bars=Array.isArray(model.bars)?model.bars:[],panels=Array.isArray(model.panels)?model.panels:[],groups=Array.isArray(model.groups)?model.groups:[],next=model.nextStep||null;
    var heroPercent=hero.percent==null?null:reportValue(hero.percent);
    var subjects=groups.find(function(group){return group.title==="Materias trabajadas" && Array.isArray(group.items)});
    var subjectAttr=subjects?' data-coco-report-subjects="'+escapeReportHtml(JSON.stringify(subjects.items))+'"':"";
    var summaryHtml=model.summary?'<p class="cocoV160100PlainSummary"'+subjectAttr+'>'+escapeReportHtml(model.summary)+'</p>':"";
    var metricsHtml=metrics.length?'<div class="cocoV16083Metrics">'+metrics.map(function(x){return'<article><strong>'+escapeReportHtml(x.value)+'</strong><span>'+escapeReportHtml(x.label)+'</span>'+(x.detail?'<small>'+escapeReportHtml(x.detail)+'</small>':"")+'</article>'}).join("")+'</div>':"";
    var signalHtml=model.signalDefinition?'<section class="cocoV16083SignalNote"><b>¿Qué significa “señal observada”?</b><p>'+escapeReportHtml(model.signalDefinition)+'</p></section>':"";
    var barsHtml=bars.length?'<section class="cocoV16083Section cocoV16083Bars"><div class="cocoV16083SectionHead"><div><span>'+escapeReportHtml(model.barEyebrow||"MAPA VISUAL")+'</span><h3>'+escapeReportHtml(model.barTitle||"Progreso observado")+'</h3></div><small>'+escapeReportHtml(model.barScale||"0–100")+'</small></div><div class="cocoV16083BarList">'+bars.map(function(x){var value=reportValue(x.value);return'<article><div class="cocoV16083BarLabel"><b>'+escapeReportHtml(x.label)+'</b>'+(x.sublabel?'<span>'+escapeReportHtml(x.sublabel)+'</span>':"")+'</div><div class="cocoV16083Track"><i style="width:'+value+'%"></i></div><strong>'+value+'</strong>'+(x.detail?'<small>'+escapeReportHtml(x.detail)+'</small>':"")+'</article>'}).join("")+'</div></section>':"";
    var panelsHtml=panels.length?'<div class="cocoV16083PanelGrid">'+panels.map(function(p){var items=Array.isArray(p.items)?p.items:[];return'<section class="cocoV16083Panel '+escapeReportHtml(p.tone||"")+'"><div class="cocoV16083PanelTitle"><span aria-hidden="true">'+escapeReportHtml(p.icon||"✦")+'</span><div><small>'+escapeReportHtml(p.eyebrow||"")+'</small><h3>'+escapeReportHtml(p.title||"")+'</h3></div></div>'+(p.text?'<p>'+escapeReportHtml(p.text)+'</p>':"")+(items.length?'<div class="cocoV16083ItemList">'+items.map(function(i){var hasPct=i.percent!=null;return'<div class="cocoV16083Item"><div><b>'+escapeReportHtml(i.label||"")+'</b>'+(i.detail?'<span>'+escapeReportHtml(i.detail)+'</span>':"")+'</div>'+(hasPct?'<div class="cocoV16083Mini"><i style="width:'+reportValue(i.percent)+'%"></i></div><strong>'+reportValue(i.percent)+'%</strong>':i.value!=null?'<strong>'+escapeReportHtml(i.value)+'</strong>':"")+'</div>'}).join("")+'</div>':"")+'</section>'}).join("")+'</div>':"";
    var groupsHtml=groups.length?'<section class="cocoV16083Section"><div class="cocoV16083SectionHead"><div><span>'+escapeReportHtml(model.groupEyebrow||"VINCULACIÓN")+'</span><h3>'+escapeReportHtml(model.groupTitle||"Qué contribuye a cada área")+'</h3></div></div><div class="cocoV16083GroupGrid">'+groups.map(function(g){return'<article><b>'+escapeReportHtml(g.title)+'</b><div>'+((g.items||[]).map(function(item){return'<span>'+escapeReportHtml(item)+'</span>'}).join(""))+'</div></article>'}).join("")+'</div></section>':"";
    var nextHtml=next?'<section class="cocoV16083Next"><span>'+escapeReportHtml(next.eyebrow||"PRÓXIMO PASO")+'</span><div><h3>'+escapeReportHtml(next.title||"")+'</h3><p>'+escapeReportHtml(next.text||"")+'</p></div></section>':"";
    return '<div class="cocoV16083ReportBody '+theme+'">'+
      summaryHtml+'<section class="cocoV16083Hero"><div class="cocoV16083HeroOrb"><span>'+escapeReportHtml(theme==="games"?"🧠":"✦")+'</span>'+(heroPercent!=null?'<b>'+heroPercent+'%</b>':"")+'</div><div><span>'+escapeReportHtml(hero.eyebrow||"FORTALEZA DESTACADA")+'</span><h3>'+escapeReportHtml(hero.title||"El mapa crecerá con la actividad")+'</h3><p>'+escapeReportHtml(hero.text||"")+'</p></div>'+(heroPercent!=null?'<div class="cocoV16083HeroGauge"><i style="width:'+heroPercent+'%"></i><small>Señal observada · '+heroPercent+'/100</small></div>':"")+'</section>'+
      metricsHtml+signalHtml+barsHtml+panelsHtml+groupsHtml+nextHtml+
      '<p class="cocoV16083ReportNote">'+escapeReportHtml(model.note||"Este mapa resume señales observadas en la actividad y puede cambiar con nuevas experiencias. No clasifica al alumno ni sustituye el criterio educativo de la familia o del profesorado.")+'</p></div>'
  }

  function canonicalFamilyCardForReport(modal,card){
    if(!modal)return null;
    var resolved=card&&modal.contains(card)?card:modal.querySelector(".eternaV159FamilyCard[data-et-family-canonical='1'],.eternaV159FamilyCard");
    if(!resolved||resolved.dataset.etFamilyState!=="ready"||resolved.getAttribute("aria-busy")==="true")return null;
    return resolved
  }

  function queueFamilyIntegralRender(){
    if(familyReportState.renderQueued)return;
    familyReportState.renderQueued=true;
    queueMicrotask(function(){
      familyReportState.renderQueued=false;
      var modal=document.querySelector("#cocoApp .cocoFamilyV129,.cocoFamilyV129"),card=canonicalFamilyCardForReport(modal,null);
      if(modal&&card)renderFamilyIntegral(modal,card)
    })
  }

  /* Compatibilidad: los renderers legacy pueden seguir llamando coreHtml(), pero
     el modelo Family ya NO depende de capturar ese efecto visual. */
  function captureLearningReportModel(model){return !!(model&&model.theme==="learning")}

  function reportCoreHtml(model,options){
    model=model||{};options=options||{};
    var showPerson=options.showPerson===true,theme=model.theme==="games"?"games":"learning",personHtml=showPerson?'<div class="cocoV16083Person"><b>'+escapeReportHtml(model.personName||"Alumno Coco")+'</b><span>'+escapeReportHtml(model.personMeta||"")+'</span></div>':"";
    return '<div class="cocoV16083ReportCore '+theme+'"><header class="cocoV16083ReportHeader"><div class="cocoV16085HeaderCopy"><span>'+escapeReportHtml(model.eyebrow||"")+'</span><h2>'+escapeReportHtml(model.title||"")+'</h2><p>'+escapeReportHtml(model.subtitle||"")+'</p></div><div class="cocoV16085HeaderAside">'+personHtml+'</div></header>'+reportBodyHtml(model)+'</div>'
  }

  function reportDocumentHtml(model){
    return reportDocumentShell(model.title||"Informe Coco en Forma",familyStudentHtml({name:model.personName,age:model.personMeta}),reportCoreHtml(model,{showPerson:false,capture:false}),"Informe orientativo. Las fortalezas y áreas para reforzar describen señales de la actividad realizada hasta ahora y no etiquetas permanentes del alumno.")
  }

  /* Shared screen/print document. Absolute asset URLs also work in srcdoc and saved HTML. */
  function reportDocumentShell(title,identity,content,note){
    var base=new URL("./",document.baseURI).href,current=new URL(location.href||base),back=new URL(current.pathname,current.origin);
    for(var key of ["source","juego","lang"]){if(current.searchParams.has(key))back.searchParams.set(key,current.searchParams.get(key))}
    var returnUrl=window.CocoLocale?.shareUrl(back.href) ?? back.href,homeUrl=window.CocoLocale?.shareUrl(base) ?? base;
    var actions='<nav class="cocoReportNavigation" aria-label="Navegación del informe"><button type="button" onclick="cocoReportNavigate(\'back\')">← Volver</button><button type="button" class="is-home" onclick="cocoReportNavigate(\'home\')">Menú principal</button></nav>';
    var html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>'+escapeReportHtml(title)+' · Coco en Forma</title><style>'+reportKitCss(true)+'</style><link rel="stylesheet" href="'+escapeReportHtml(base)+'assets/styles/coco-unified-v160127.css?v=160128"><link rel="stylesheet" href="'+escapeReportHtml(base)+'assets/styles/coco-family-v160130.css?v=160131"></head><body class="cocoReportDocument" data-coco-return-url="'+escapeReportHtml(returnUrl)+'" data-coco-home-url="'+escapeReportHtml(homeUrl)+'">'+actions+'<main class="cocoV16083Document"><header class="cocoV16083DocTop"><div class="cocoReportBrand"><img src="'+escapeReportHtml(base)+'assets/brand/coco-premium-v160127/icon-192.png" width="72" height="72" alt="Coco en Forma"><div><b>ZONA FAMILIAR</b><h1 class="cocoV16086DocumentTitle">'+escapeReportHtml(title)+'</h1><span>'+escapeReportHtml(reportDate())+'</span></div></div>'+identity+'<div class="cocoV16085DocActions"><button type="button" class="is-print" onclick="window.print()">Imprimir o guardar como PDF</button></div></header>'+content+'<footer>'+escapeReportHtml(note)+'</footer></main><script>('+reportDocumentNavigation.toString()+')();<\/script></body></html>';
    return window.CocoLocale?.reportDocument(html) ?? html;
  }

  function reportDocumentNavigation(){
    window.cocoReportNavigate=function(destination){
      var host=window.parent!==window?window.parent:window.opener;
      try{
        if(host&&!host.closed&&host.CocoFamilyReportPreview){host.CocoFamilyReportPreview.close(destination);return}
        if(host&&!host.closed){if(destination==="home"){var close=host.document.querySelector("[data-family-close]");if(close)close.click()}host.focus();window.close();if(window.closed)return}
      }catch(e){}
      location.href=document.body.getAttribute(destination==="home"?"data-coco-home-url":"data-coco-return-url")||"/"
    };
    document.addEventListener("keydown",function(event){if(event.key==="Escape"){event.preventDefault();window.cocoReportNavigate("back")}})
  }

  function reportKitCss(documentMode){return [
    '.cocoV16083Document,.cocoV16083ReportCore{font-family:Fredoka,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#173f59}.cocoV16083Document *,.cocoV16083ReportCore *{box-sizing:border-box}',
    '.cocoV16083Document{max-width:980px;margin:26px auto;padding:24px;background:#fff;border-radius:28px;box-shadow:0 18px 50px rgba(23,63,89,.12)}.cocoV16083DocTop{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 18px;padding:0 2px 15px;border-bottom:1px solid #dceaf0}.cocoV16083DocTop b{display:block;color:#0f5677;font-size:12px;letter-spacing:.08em}.cocoV16083DocTop span{display:block;margin-top:4px;color:#718590;font-size:11px}.cocoV16085DocActions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}.cocoV16083DocTop button{border:0;border-radius:12px;background:#173f59;color:#fff;padding:10px 14px;font-weight:900;cursor:pointer;white-space:nowrap}.cocoV16083DocTop button.is-back{border:1px solid #cfe3ec;background:#fff;color:#245b77;box-shadow:0 2px 0 rgba(190,217,229,.42)}',
    '.cocoV16083ReportCore{--accent:#1784b1;--accent2:#2fa9dc;--soft:#edf9fd;display:grid;gap:15px;color:#173f59}.cocoV16083ReportCore.games{--accent:#ef6c05;--accent2:#2fa9dc;--soft:#fff7ed}.cocoV16083ReportHeader{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:19px;border:1px solid #d7e8ef;border-radius:22px;background:linear-gradient(145deg,#fbfdff,#f4fbfe 58%,var(--soft));box-shadow:0 8px 22px rgba(23,63,89,.07)}.cocoV16083ReportHeader>div>span{display:inline-flex;padding:6px 10px;border-radius:999px;background:var(--accent);color:#fff;font-size:9px;font-weight:950;letter-spacing:.07em}.cocoV16083ReportHeader h2{margin:9px 0 5px;font-size:27px;line-height:1.05}.cocoV16083ReportHeader p{margin:0;max-width:650px;color:#607985;font-size:12px;font-weight:700;line-height:1.45}.cocoV16085HeaderCopy{min-width:0;flex:1}.cocoV16085HeaderAside{display:grid;justify-items:end;align-content:start;min-width:145px}.cocoV16083Person{text-align:right;min-width:145px}.cocoV16083Person b{display:block;font-size:16px}.cocoV16083Person span{display:block;margin-top:4px;color:#748995;font-size:10px}',
    '.cocoV160100PlainSummary{margin:0;padding:14px 16px;border:1px solid #cfe3ec;border-radius:17px;background:#f6fbfd;color:#365f73;font-size:11px;font-weight:750;line-height:1.55}.cocoV16083Hero{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(150px,.38fr);align-items:center;gap:16px;padding:18px;border:1px solid #d9e9f0;border-radius:22px;background:#fff}.cocoV16083HeroOrb{width:92px;height:92px;border-radius:28px;display:grid;place-items:center;align-content:center;background:radial-gradient(circle at 35% 28%,#fff,var(--soft));border:1px solid #d8eaf1;box-shadow:0 5px 14px rgba(23,63,89,.08)}.cocoV16083HeroOrb span{font-size:29px}.cocoV16083HeroOrb b{margin-top:2px;color:var(--accent);font-size:19px}.cocoV16083Hero>div:nth-child(2)>span,.cocoV16083Next>span,.cocoV16083SectionHead span,.cocoV16083PanelTitle small{color:var(--accent);font-size:9px;font-weight:950;letter-spacing:.07em}.cocoV16083Hero h3{margin:4px 0;font-size:20px}.cocoV16083Hero p{margin:0;color:#657c88;font-size:11px;font-weight:700;line-height:1.45}.cocoV16083HeroGauge{display:grid;gap:7px}.cocoV16083HeroGauge:before{content:"";height:10px;border-radius:999px;background:#e4eff4}.cocoV16083HeroGauge i{height:10px;border-radius:999px;background:linear-gradient(90deg,var(--accent2),var(--accent));margin-top:-17px}.cocoV16083HeroGauge small{color:#718793;font-size:9px;font-weight:800}',
    '.cocoV16083Metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.cocoV16083Metrics article{padding:14px;border:1px solid #dceaf0;border-radius:17px;background:#fff;text-align:center}.cocoV16083Metrics strong{display:block;color:var(--accent);font-size:24px}.cocoV16083Metrics span{display:block;margin-top:3px;font-size:10px;font-weight:900}.cocoV16083Metrics small{display:block;margin-top:3px;color:#7a8d96;font-size:9px}.cocoV16083SignalNote{padding:14px 16px;border:1px solid #cfe3ec;border-radius:17px;background:#f6fbfd}.cocoV16083SignalNote b{display:block;margin-bottom:4px;color:#173f59;font-size:11px}.cocoV16083SignalNote p{margin:0;color:#617985;font-size:10px;line-height:1.5}',
    '.cocoV16083Section{padding:17px;border:1px solid #d9e9f0;border-radius:22px;background:#fff}.cocoV16083SectionHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:13px}.cocoV16083SectionHead h3{margin:3px 0 0;font-size:18px}.cocoV16083SectionHead small{color:#788c96;font-size:9px;font-weight:800}.cocoV16083BarList{display:grid;gap:10px}.cocoV16083BarList article{display:grid;grid-template-columns:minmax(145px,.7fr) minmax(140px,1fr) 40px;align-items:center;gap:10px}.cocoV16083BarLabel b{display:block;font-size:11px}.cocoV16083BarLabel span,.cocoV16083BarList article>small{display:block;color:#788b95;font-size:9px}.cocoV16083Track{height:11px;border-radius:999px;background:#e8f0f4;overflow:hidden}.cocoV16083Track i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--accent2),var(--accent))}.cocoV16083BarList article>strong{color:var(--accent);font-size:14px;text-align:right}',
    '.cocoV16083PanelGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.cocoV16083Panel{padding:16px;border:1px solid #dceaf0;border-radius:20px;background:#fff}.cocoV16083Panel.reinforce{background:#fff9f1;border-color:#f4ddbd}.cocoV16083Panel.strategy{background:#f2fbf7;border-color:#cfeadd}.cocoV16083PanelTitle{display:flex;align-items:center;gap:9px;margin-bottom:10px}.cocoV16083PanelTitle>span{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;background:var(--soft)}.cocoV16083PanelTitle h3{margin:2px 0 0;font-size:15px}.cocoV16083Panel p{margin:0;color:#657c88;font-size:10px;line-height:1.45}.cocoV16083ItemList{display:grid;gap:8px}.cocoV16083Item{display:grid;grid-template-columns:minmax(0,1fr) minmax(70px,.5fr) auto;align-items:center;gap:8px;padding-top:8px;border-top:1px solid #edf2f5}.cocoV16083Item:first-child{padding-top:0;border-top:0}.cocoV16083Item b{display:block;font-size:10px}.cocoV16083Item span{display:block;color:#7a8d96;font-size:8.5px}.cocoV16083Item>strong{color:var(--accent);font-size:11px}.cocoV16083Mini{height:7px;border-radius:999px;background:#e7f0f4;overflow:hidden}.cocoV16083Mini i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--accent2),var(--accent))}',
    '.cocoV16083GroupGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.cocoV16083GroupGrid article{padding:12px;border:1px solid #e0ebef;border-radius:15px;background:#f9fcfd}.cocoV16083GroupGrid b{display:block;margin-bottom:7px;font-size:10px}.cocoV16083GroupGrid article div{display:flex;gap:5px;flex-wrap:wrap}.cocoV16083GroupGrid span{display:inline-flex;padding:4px 7px;border-radius:999px;background:#fff;border:1px solid #dce9ef;color:#56717f;font-size:8.5px;font-weight:800}',
    '.cocoV16083Next{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center;padding:16px;border:1px solid #f1d4aa;border-radius:20px;background:linear-gradient(145deg,#fffaf2,#fff5e6)}.cocoV16083Next>span{padding:6px 9px;border-radius:999px;background:#ef6c05;color:#fff}.cocoV16083Next h3{margin:0 0 3px;font-size:15px}.cocoV16083Next p{margin:0;color:#765f4f;font-size:10px;line-height:1.45}.cocoV16083ReportNote{margin:0;padding:0 4px;color:#718692;font-size:9px;line-height:1.45}',
    '.cocoV16083InlineActions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.cocoV16083InlineActions button{min-height:40px;padding:9px 13px;border-radius:12px;border:1px solid #cfe3ec;background:#fff;color:#245b77;font:900 10px inherit;cursor:pointer;box-shadow:0 2px 0 rgba(190,217,229,.42)}.cocoV16083InlineActions button[data-report-share]{background:#effaf4;border-color:#bfe4cf;color:#1f7149}',
    '.cocoV16085HeaderActions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}.cocoV16085HeaderActions button{min-height:38px;padding:8px 12px;border:1px solid #cfe3ec;border-radius:11px;background:#173f59;color:#fff;font:900 9.5px inherit;cursor:pointer;box-shadow:0 2px 0 rgba(15,55,78,.18);white-space:nowrap}.cocoV16085HeaderActions button:disabled{opacity:.65;cursor:wait}',
    '.cocoV16086FamilyIntegral{display:grid;gap:16px;margin:18px 0 4px}.cocoV16086FamilyHeader{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:20px;border:1px solid #d7e8ef;border-radius:23px;background:linear-gradient(145deg,#fbfdff,#f3fbfe 58%,#fff7ed);box-shadow:0 9px 24px rgba(23,63,89,.075)}.cocoV16086FamilyHeaderCopy{min-width:0;flex:1}.cocoV16086FamilyHeaderCopy>span,.cocoV16086ChapterHead>span{display:inline-flex;padding:6px 10px;border-radius:999px;background:#173f59;color:#fff;font-size:9px;font-weight:950;letter-spacing:.075em}.cocoV16086FamilyHeader h2{margin:9px 0 5px;font-size:28px;line-height:1.05}.cocoV16086FamilyHeader p{margin:0;max-width:690px;color:#607985;font-size:12px;font-weight:700;line-height:1.48}.cocoV16086ScreenExport{flex:0 0 auto;min-height:42px;padding:9px 14px;border:0;border-radius:12px;background:#173f59;color:#fff;font:900 10px inherit;cursor:pointer;box-shadow:0 3px 0 #0e2b3e;white-space:nowrap}.cocoV16086ScreenExport:disabled{opacity:.58;cursor:wait}.cocoV16086Chapter{--accent:#1784b1;--accent2:#2fa9dc;--soft:#edf9fd;display:grid;gap:14px;padding:18px;border:1px solid #d9e9f0;border-radius:23px;background:#fff}.cocoV16086Chapter.games{--accent:#ef6c05;--accent2:#2fa9dc;--soft:#fff7ed}.cocoV16086ChapterHead{padding-bottom:13px;border-bottom:1px solid #e2edf2}.cocoV16086ChapterHead>span{background:var(--accent)}.cocoV16086ChapterHead h3{margin:8px 0 4px;color:#173f59;font-size:22px;line-height:1.08}.cocoV16086ChapterHead p{margin:0;color:#647d89;font-size:11px;font-weight:700;line-height:1.45}.cocoV16086Chapter .cocoV16083ReportBody{display:grid;gap:14px;min-width:0}.cocoV16086Pending{padding:18px;border:1px dashed #bddae6;border-radius:18px;background:#f7fbfd;color:#617985;font-size:11px;font-weight:800;line-height:1.45}.cocoV16087LoadError{display:grid;gap:7px;padding:16px;border:1px solid #efc9bd;border-radius:17px;background:#fff8f5;color:#6f5349}.cocoV16087LoadError b{color:#7f3f31;font-size:12px}.cocoV16087LoadError span{font-size:10px;font-weight:700}.cocoV16087LoadError button{width:max-content;min-height:38px;padding:8px 12px;border:0;border-radius:10px;background:#173f59;color:#fff;font:900 10px inherit;cursor:pointer}.cocoV16086DataSource[hidden]{display:none!important}.cocoV16086ExportIdentity{display:grid;justify-items:end;gap:3px;min-width:160px}.cocoV16086ExportIdentity b{color:#173f59;font-size:15px}.cocoV16086ExportIdentity span{color:#708590;font-size:10px;font-weight:750}.cocoV16086DocumentTitle{display:block;margin-top:4px;color:#173f59;font-size:20px;font-weight:950;line-height:1.1}',
    '.cocoParticipationV16084{grid-column:1/-1!important;display:grid!important;grid-template-columns:auto minmax(0,1fr) auto!important;align-items:center!important;gap:14px!important;width:min(900px,calc(100% - 28px))!important;max-width:900px!important;margin:18px auto 0!important;padding:14px 16px!important;min-height:0!important;border:1.5px dashed #9fd8e9!important;border-radius:20px!important;background:linear-gradient(135deg,#f2fbff,#fff8ee)!important;box-shadow:none!important}.cocoParticipationV16084 img,.cocoParticipationV16084 .miniatura,.cocoParticipationV16084 .cocoGameThumb{max-width:72px!important;max-height:72px!important;object-fit:contain!important}.cocoParticipationV16084 .cocoParticipationEyebrow{display:inline-flex!important;width:max-content!important;padding:5px 9px!important;border-radius:999px!important;background:#173f59!important;color:#fff!important;font-size:8.5px!important;font-weight:950!important;letter-spacing:.07em!important}.cocoParticipationV16084 h3{margin:3px 0!important;font-size:clamp(16px,2vw,20px)!important}.cocoParticipationV16084 .cocoDescripcion{margin:0!important;font-size:11px!important}.cocoParticipationV16084 .cocoSuggestionPromise{display:none!important}.cocoParticipationV16084 .cocoBotonJuego,.cocoParticipationV16084>.btn{width:auto!important;min-width:170px!important;max-width:220px!important;justify-self:end!important;margin:0!important;padding:10px 18px!important}',
    '@media(max-width:700px){.cocoV16083Document{margin:0;border-radius:0;padding:16px}.cocoV16083DocTop{align-items:flex-start;flex-wrap:wrap}.cocoV16085DocActions{width:100%;justify-content:flex-start}.cocoV16083DocTop button{width:100%;max-width:280px}.cocoV16083ReportHeader{display:grid}.cocoV16085HeaderAside{justify-items:start;min-width:0}.cocoV16083Person{text-align:left;min-width:0}.cocoV16085HeaderActions{justify-content:flex-start}.cocoV16085HeaderActions button{width:100%;max-width:260px;white-space:normal}.cocoV16083Hero{grid-template-columns:auto 1fr}.cocoV16083HeroGauge{grid-column:1/-1}.cocoV16083Metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.cocoV16083PanelGrid,.cocoV16083GroupGrid{grid-template-columns:1fr}.cocoV16083BarList article{grid-template-columns:1fr 45px}.cocoV16083Track{grid-column:1/-1;grid-row:2}.cocoV16083BarList article>strong{grid-column:2;grid-row:1}.cocoParticipationV16084{grid-template-columns:auto minmax(0,1fr)!important;width:calc(100% - 20px)!important;padding:13px!important}.cocoParticipationV16084 .cocoBotonJuego,.cocoParticipationV16084>.btn{grid-column:1/-1!important;width:min(100%,240px)!important;min-width:0!important;justify-self:center!important}.cocoFreemiumV16084{grid-template-columns:1fr!important}.cocoV16086FamilyHeader{display:grid;gap:12px;padding:16px}.cocoV16086ScreenExport{width:100%;max-width:280px;white-space:normal}.cocoV16086Chapter{padding:14px}.cocoV16086ChapterHead h3{font-size:20px}.cocoV16086ExportIdentity{justify-items:start;min-width:0}}',
    '@media print{body{background:#fff}.cocoV16083Document{box-shadow:none;margin:0;max-width:none;padding:0}.cocoV16083DocTop button,.cocoV16083InlineActions,.cocoV16085HeaderActions,.cocoV16086ScreenExport{display:none!important}.cocoV16083ReportCore{break-inside:auto}.cocoV16083ReportHeader,.cocoV16083Section,.cocoV16083Panel,.cocoV16083Hero,.cocoV16083Metrics,.cocoV16083Metrics article,.cocoV16083BarList article,.cocoV16083GroupGrid article,.cocoV16083Next,.cocoV16086FamilyHeader,.cocoV16086ChapterHead{break-inside:avoid}.cocoV16086Chapter{break-inside:auto;page-break-before:auto}.cocoV16086Chapter+.cocoV16086Chapter{margin-top:8mm}}'
  ].join("")}

  function injectV16084Styles(){
    if(!document.getElementById("coco-family-theme-v160130")){
      var theme=document.createElement("link");theme.id="coco-family-theme-v160130";theme.rel="stylesheet";theme.href=new URL("assets/styles/coco-family-v160130.css?v=160131",document.baseURI).href;document.head.appendChild(theme)
    }
    if(document.getElementById("coco-v16084-report-kit-css"))return;
    var style=document.createElement("style");style.id="coco-v16084-report-kit-css";style.textContent=reportKitCss(false)+
      "#cocoApp .eternaV159FamilyCard>.eternaV159Buttons{display:none!important}"+
      "#cocoApp .cocoMiniJuego[role='button']:focus-visible{outline:3px solid #2FA9DC!important;outline-offset:3px!important}"+
      "#cocoApp [data-coco-canonical-game-source='16084'][hidden]{display:none!important}"+
      "#cocoApp .eternaV160ProgressPanel[data-et-premium-report='16083']{padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important}"+
      "#cocoApp .cocoV16083GamesReport{margin-top:18px}"+
      "#cocoApp .cocoFreemiumV16084{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 16px}"+
      "#cocoApp .cocoFreemiumV16084 article{display:grid;gap:4px;padding:12px 14px;border:1px solid #d8e9f1;border-radius:16px;background:#f8fcfe;box-shadow:0 3px 0 rgba(190,217,229,.28)}"+
      "#cocoApp .cocoFreemiumV16084 article.et{background:#fff8ef;border-color:#f1d6ae}"+
      "#cocoApp .cocoFreemiumV16084 span{font-size:9px;font-weight:950;letter-spacing:.055em;color:#36718c}"+
      "#cocoApp .cocoFreemiumV16084 b{font-size:14px;color:#173f59}"+
      "#cocoApp .cocoFreemiumV16084 strong{font-size:11px;color:#148052}"+
      "#cocoApp .cocoFreemiumV16084 article.et strong{color:#e66308}"+
      "#cocoApp .cocoFreemiumV16084 small{font-size:9px;color:#718793;font-weight:700}";document.head.appendChild(style)
  }

  function reportFile(model){var html=reportDocumentHtml(model),name=(model.theme==="games"?"informe-juegos-coco-":"informe-aprendizaje-eterna-")+new Date().toISOString().slice(0,10)+".html",blob=new Blob([html],{type:"text/html;charset=utf-8"}),file=null;try{file=new File([blob],name,{type:"text/html"})}catch(e){}return{html:html,name:name,blob:blob,file:file}}
  function triggerReportDownload(bundle){var url=URL.createObjectURL(bundle.blob),a=document.createElement("a");a.href=url;a.download=bundle.name;document.body.appendChild(a);a.click();a.remove();queueMicrotask(function(){try{URL.revokeObjectURL(url)}catch(e){}})}
  var activeReportPreview=null;
  function closeReportPreview(destination){
    var current=activeReportPreview;if(!current)return false;activeReportPreview=null;
    current.overlay.remove();current.siblings.forEach(function(item){item.node.inert=item.inert});document.body.style.overflow=current.overflow;
    if(destination==="home"){var close=document.querySelector("#cocoApp [data-family-close]");if(close)close.click();var familyButton=document.querySelector("#cocoApp .cocoFamiliaBtn");if(familyButton)familyButton.focus({preventScroll:true})}
    else if(current.trigger&&current.trigger.isConnected)current.trigger.focus({preventScroll:true});
    return true
  }
  function reportMessage(source, values){
    if(window.CocoLocale)return window.CocoLocale.t(source,values);
    return values ? source.replace(/\{(\w+)\}/g,function(match,key){return Object.hasOwn(values,key)?String(values[key]):match}) : source
  }
  function openReportPreview(html,trigger){
    closeReportPreview("back");
    var overlay=document.createElement("section"),frame=document.createElement("iframe"),siblings=Array.prototype.map.call(document.body.children,function(node){return{node:node,inert:node.inert}});
    overlay.className="cocoReportPreview";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",reportMessage("Informe de progreso de Coco"));
    frame.title=reportMessage("Informe familiar · Vista para imprimir o guardar");frame.srcdoc=html;overlay.appendChild(frame);
    activeReportPreview={overlay:overlay,trigger:trigger||document.activeElement,siblings:siblings,overflow:document.body.style.overflow};
    siblings.forEach(function(item){item.node.inert=true});document.body.style.overflow="hidden";document.body.appendChild(overlay);
    frame.addEventListener("load",function(){try{frame.contentDocument.querySelector(".cocoReportNavigation button").focus({preventScroll:true})}catch(e){}},{once:true});
    return true
  }
  root.CocoFamilyReportPreview=Object.freeze({close:closeReportPreview});
  document.addEventListener("keydown",function(event){if(activeReportPreview&&event.key==="Escape"){event.preventDefault();event.stopImmediatePropagation();closeReportPreview("back")}},{capture:true});
  async function exportReportModel(model,button){var original=button&&button.textContent||"Exportar PDF",modal=document.querySelector("#cocoApp .cocoFamilyV129,.cocoFamilyV129"),card=modal&&modal.querySelector(".eternaV159FamilyCard"),family=model&&model.kind==="family"?model:buildFamilyReportModel(modal,card,model),html=family&&family.learning&&family.games?familyReportDocumentHtml(family):"";if(!html){alert(reportMessage("El informe integral todavía se está preparando. Inténtalo de nuevo en unos segundos."));return false}if(button){button.disabled=true;button.textContent=reportMessage("Preparando…")}try{openReportPreview(html,button);return true}catch(e){closeReportPreview("back");alert(reportMessage("No se pudo preparar la vista de impresión."));return false}finally{if(button){button.disabled=false;button.textContent=original}}}
  async function shareReportModel(model,button){var original=button&&button.textContent||"Compartir por WhatsApp",bundle=reportFile(model),title=reportMessage(model.title),message=reportMessage("Te comparto el informe de progreso de Coco en Forma: {title}.",{title:title});if(button){button.disabled=true;button.textContent=reportMessage("Preparando…")}try{if(bundle.file&&navigator.share&&(!navigator.canShare||navigator.canShare({files:[bundle.file]}))){await navigator.share({title:title,text:message,files:[bundle.file]})}else{triggerReportDownload(bundle);var url="https://wa.me/?text="+encodeURIComponent(message+" "+reportMessage("El informe visual se ha descargado para que puedas adjuntarlo en este chat."));try{window.open(url,"_blank","noopener,noreferrer")}catch(e){location.href=url}}}catch(e){if(!e||e.name!=="AbortError")alert(reportMessage("No se pudo compartir el informe."))}finally{if(button){button.disabled=false;button.textContent=original}}}

  function placeReportExportAction(scope,button){if(!scope)return false;button=button||scope.querySelector("[data-report-export],[data-et-export]");var header=scope.querySelector(".cocoV16083ReportHeader"),aside=header&&header.querySelector(".cocoV16085HeaderAside");if(!button||!header)return false;if(!aside){aside=document.createElement("div");aside.className="cocoV16085HeaderAside";header.appendChild(aside)}if(reportSourceText(button)!=="Exportar PDF"){button.textContent="Exportar PDF";window.CocoLocale?.refresh(button)}if(!button.classList.contains("cocoV16085HeaderExport"))button.classList.add("cocoV16085HeaderExport");var actions=aside.querySelector(".cocoV16085HeaderActions");if(!actions){actions=document.createElement("div");actions.className="cocoV16085HeaderActions";aside.appendChild(actions)}if(button.parentElement!==actions)actions.appendChild(button);var inline=scope.querySelector(".cocoV16083InlineActions");if(inline&&!inline.children.length)inline.remove();return true}

  var reportKitV16084=Object.freeze({version:"160.100-family-profile-reports",coreHtml:reportCoreHtml,documentHtml:reportDocumentHtml,signature:modelSignature,export:exportReportModel,share:shareReportModel,placeExport:placeReportExportAction,captureLearning:captureLearningReportModel,familyDocumentHtml:familyReportDocumentHtml,familyHtml:familyReportHtml});root.CocoFamilyReportKitV16084=reportKitV16084;root.CocoFamilyReportKitV16083=reportKitV16084;

  function numberFromText(v){var m=String(v||"").replace(/\./g,"").replace(",",".").match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):0}
  function cocoSkillCopy(label){
    var key=normalizeText(label);
    if(key.indexOf("cuantitativo")>=0)return{label:"Cálculo y patrones",detail:"Números, cálculo y series"};
    if(key==="memoria")return{label:"Memoria",detail:"Recordar y mantener información"};
    if(key.indexOf("atencion")>=0||key.indexOf("ejecutivo")>=0)return{label:"Atención y estrategia",detail:"Concentrarse, decidir y cambiar de estrategia"};
    if(key.indexOf("velocidad")>=0)return{label:"Rapidez con precisión",detail:"Responder con agilidad y cuidado"};
    if(key.indexOf("lenguaje")>=0)return{label:"Lenguaje",detail:"Comprender palabras y aprender"};
    if(key.indexOf("percepcion")>=0||key.indexOf("visomotora")>=0)return{label:"Percepción y coordinación",detail:"Coordinar la vista y la respuesta"};
    return{label:String(label||"Habilidad"),detail:"Habilidad practicada en Coco"}
  }
  function spanishList(values){
    values=(values||[]).filter(Boolean);if(values.length<2)return values[0]||"";if(values.length===2)return values[0]+" y "+values[1];return values.slice(0,-1).join(", ")+" y "+values[values.length-1]
  }
  function reportSourceText(el){
    return el ? String(window.CocoLocale?.sourceText(el) ?? el.textContent ?? "").trim() : "";
  }
  function buildGamesReportModel(modal,card){
    if(!modal)return null;var hero=modal.querySelector(".cocoFamilyHero"),stats=modal.querySelector(".cocoFamilyStats"),barRoot=modal.querySelector(".cocoFamilyBars");if(!hero||!barRoot)return null;
    var profileText=reportSourceText(hero.querySelector("span")),profileMatch=profileText.match(/PERFIL DE\s+(.+?)(?:\s+·\s+(\d+)\s+AÑOS)?$/i),name=hero.dataset.familyPlayerName || (profileMatch?profileMatch[1].trim():"Jugador Coco"),age=profileMatch&&profileMatch[2]?profileMatch[2]+" años":"";
    var metrics=stats?Array.prototype.slice.call(stats.children).map(function(x){var b=x.querySelector("b,strong"),sp=x.querySelector("span,small");return{value:b?(b.dataset.familyValue ?? reportSourceText(b)):"0",label:sp?reportSourceText(sp):"Actividad"}}):[];
    var bars=Array.prototype.slice.call(barRoot.querySelectorAll(":scope > article,article")).map(function(x){var b=x.querySelector("b"),strong=x.querySelector("strong"),copy=cocoSkillCopy(b?reportSourceText(b):"Habilidad"),evidence=Math.max(0,Number(x.dataset.cocoEvidence||0));return{label:copy.label,sublabel:copy.detail,value:strong?numberFromText(reportSourceText(strong)):0,evidence:evidence}}).filter(function(x){return x.evidence>0&&!retiredEnglishCopy(x.label)});
    var assessable=bars.filter(function(x){return x.evidence>=2}),ordered=assessable.slice().sort(function(a,b){return b.value-a.value}),best=ordered[0]||null,lowest=ordered.length>1?ordered[ordered.length-1]:null,names=bars.map(function(x){return x.label.toLowerCase()}),summary=bars.length?"Con Coco ha entrenado "+spanishList(names)+".":"Todavía no hay partidas registradas para explicar qué habilidades ha entrenado.";
    summary+=best?" Las comparaciones solo usan habilidades practicadas al menos dos veces.":bars.length?" Aún hace falta repetir alguna habilidad antes de destacar fortalezas o aspectos para practicar.":"";
    var panels=[];
    if(best)panels.push({tone:"strength",icon:"★",eyebrow:"LO QUE MEJOR LE HA IDO",title:"Habilidad más asentada",items:[{label:best.label,detail:best.sublabel,percent:best.value}],text:"Es el mejor resultado entre las habilidades que ha practicado al menos dos veces."});
    if(lowest)panels.push({tone:"reinforce",icon:"↗",eyebrow:"PARA SEGUIR PRACTICANDO",title:"Habilidad todavía en proceso",items:[{label:lowest.label,detail:lowest.sublabel,percent:lowest.value}],text:"No es una etiqueta: el resultado puede cambiar con nuevas partidas."});
    var nextStep=lowest?{eyebrow:"QUÉ RECOMENDAMOS AHORA",title:"Seguir variando los juegos",text:"Puede alternar "+best.label.toLowerCase()+" con "+lowest.label.toLowerCase()+" en días distintos."}:bars.length?{eyebrow:"QUÉ RECOMENDAMOS AHORA",title:"Repetir con calma",text:"Conviene practicar estas habilidades en varios días antes de comparar resultados."}:null;
    var heroText="";
    if(best)heroText="Esta lectura se basa en práctica repetida y puede cambiar con nuevas partidas.";
    else if(bars.length)heroText="Una sola partida no basta para decir qué habilidad se le da mejor o cuál necesita reforzar.";
    return{theme:"games",eyebrow:"JUEGOS · COCO",title:"Habilidades entrenadas con Coco",subtitle:"Un resumen sencillo de lo que realmente ha practicado en los juegos.",summary:summary,personName:name,personMeta:age,hero:{eyebrow:best?"MEJOR RESULTADO OBSERVADO":"SIN VALORACIÓN TODAVÍA",title:best?"Se desenvuelve mejor en "+best.label:"Necesitamos un poco más de práctica",text:heroText,percent:best?best.value:null},metrics:metrics,bars:bars,barEyebrow:"HABILIDADES PRACTICADAS",barTitle:"Lo que ha entrenado",barScale:"Resultado orientativo · 0–100",panels:panels,groups:[],nextStep:nextStep,note:"Informe orientativo. Resume únicamente la actividad registrada en los juegos de Coco; no mide inteligencia, no es una prueba clínica y no establece diagnósticos."}
  }

  function splitPersonMeta(meta){
    var parts=String(meta||"").split("·").map(function(x){return x.trim()}).filter(Boolean);
    var year=parts.shift()||"";
    if(year==="Infantil" && /^(?:0–2|[345]) años$/.test(parts[0]))year+=" · "+parts.shift();
    return{schoolYear:year,ccaa:parts.join(" · ")}
  }
  function genericStudentName(v){var t=normalizeText(v);return !t||t==="alumno coco"||t==="jugador coco"}

  function buildFamilyReportModel(modal,card,incoming){
    if(incoming&&incoming.theme==="learning")familyReportState.learning=incoming;
    if(incoming&&incoming.theme==="games")familyReportState.games=incoming;
    var games=familyReportState.games||(modal?buildGamesReportModel(modal,card):null),learning=familyReportState.learning||null;
    if(games)familyReportState.games=games;
    var gameName=games&&games.personName||"",learningName=learning&&learning.personName||"";
    if(learning&&!genericStudentName(gameName)&&!genericStudentName(learningName)&&normalizeText(gameName)!==normalizeText(learningName)){learning=null}
    var learningMeta=splitPersonMeta(learning&&learning.personMeta),name=!genericStudentName(gameName)?gameName:(!genericStudentName(learningName)?learningName:(gameName||learningName||"Alumno Coco"));
    return{kind:"family",title:"Así está avanzando",subtitle:"Lo que ha trabajado con Eterna y las habilidades que ha entrenado con Coco, explicado de forma sencilla.",generatedAt:new Date().toISOString(),student:{name:name,age:games&&games.personMeta||"",schoolYear:learningMeta.schoolYear,ccaa:learningMeta.ccaa},learning:learning,games:games,learningStatus:familyReportState.learningStatus,gamesStatus:familyReportState.gamesStatus}
  }

  function familyChapterHtml(model,kind,status){
    var learning=kind==="learning",eyebrow=learning?"APRENDIZAJE · ETERNA":"JUEGOS · COCO",title=learning?"Aprendizaje con Eterna":"Habilidades entrenadas con Coco",subtitle=model&&model.subtitle||(learning?"Solo aparecen las materias y los conceptos que realmente ha trabajado.":"Solo aparecen las habilidades que realmente ha practicado en los juegos.");
    if(!model&&status==="error")return '<section class="cocoV16086Chapter '+kind+'" data-family-integral-chapter="'+kind+'"><div class="cocoV16086ChapterHead"><span>'+eyebrow+'</span><h3>'+title+'</h3><p>'+escapeReportHtml(subtitle)+'</p></div><div class="cocoV16087LoadError"><b>No se pudo actualizar esta sección.</b><span>Los demás datos de Zona Familiar siguen disponibles.</span><button type="button" data-family-integral-retry="'+kind+'">Reintentar</button></div></section>';
    if(!model)return '<section class="cocoV16086Chapter '+kind+'" data-family-integral-chapter="'+kind+'"><div class="cocoV16086ChapterHead"><span>'+eyebrow+'</span><h3>'+title+'</h3><p>'+escapeReportHtml(subtitle)+'</p></div><div class="cocoV16086Pending">Preparando las señales de '+(learning?"aprendizaje de Eterna":"los juegos de Coco")+'…</div></section>';
    return '<section class="cocoV16086Chapter '+kind+'" data-family-integral-chapter="'+kind+'"><div class="cocoV16086ChapterHead"><span>'+eyebrow+'</span><h3>'+title+'</h3><p>'+escapeReportHtml(subtitle)+'</p></div>'+reportBodyHtml(model)+'</section>'
  }

  function familyReportHtml(family,screenMode){
    family=family||{};var ready=!!(family.learning&&family.games),button=screenMode?'<button type="button" class="cocoV16086ScreenExport" data-family-integral-export'+(ready?"":" disabled")+'>'+(ready?"Exportar PDF":"Preparando informe…")+'</button>':"",header=screenMode?'<header class="cocoV16086FamilyHeader"><div class="cocoV16086FamilyHeaderCopy"><span>ZONA FAMILIAR · PROGRESO</span><h2>Así está avanzando</h2><p>Un resumen claro de lo que ha trabajado con Eterna y de las habilidades que ha entrenado con Coco.</p></div>'+button+'</header>':"";
    return '<section class="cocoV16086FamilyIntegral" data-family-integral-report="1">'+header+familyChapterHtml(family.learning,"learning",family.learningStatus)+familyChapterHtml(family.games,"games",family.gamesStatus)+'</section>'
  }

  function familyStudentHtml(student){
    student=student||{};
    var age=student.age,years=String(age||"").match(/^(\d+) años?$/i),language=window.CocoLocale?.tag;
    if(years&&language&&language!=="es"){
      age=new Intl.NumberFormat(language,{style:"unit",unit:"year",unitDisplay:"long"}).format(Number(years[1]));
    }
    var year=window.CocoLocale?.schoolYear?.(student.schoolYear) ?? student.schoolYear;
    var line1=[student.name,age].filter(Boolean).join(" · "),line2=[year,student.ccaa].filter(Boolean).join(" · ");
    return '<div class="cocoV16086ExportIdentity">'+(line1?'<b>'+escapeReportHtml(line1)+'</b>':"")+(line2?'<span>'+escapeReportHtml(line2)+'</span>':"")+'</div>'
  }

  function familyReportDocumentHtml(family){
    return reportDocumentShell("Así está avanzando",familyStudentHtml(family.student),familyReportHtml(family,false),"Informe orientativo. Aprendizaje escolar y entrenamiento cognitivo se muestran por separado y no se combinan en una nota única.")
  }

  function gamesDataBucket(modal,card){
    if(!modal||!card)return null;var bucket=card.querySelector(":scope > [data-coco-family-data-source='games']");
    if(!bucket){bucket=document.createElement("div");bucket.className="cocoV16086DataSource";bucket.hidden=true;bucket.setAttribute("aria-hidden","true");bucket.dataset.cocoFamilyDataSource="games";card.appendChild(bucket)}
    return bucket
  }

  function separateGamesDataFromPresentation(modal,card){
    if(!modal||!card)return 0;var nodes=gameSourceNodes(modal),bucket=gamesDataBucket(modal,card);if(!bucket)return 0;nodes.forEach(function(n){if(n&&n.parentElement!==bucket)bucket.appendChild(n);if(n){n.hidden=true;n.setAttribute("aria-hidden","true");n.dataset.cocoCanonicalGameSource="16087"}});return nodes.length
  }

  function removeLegacyGamesPresentation(modal,card){
    if(!modal)return 0;var removed=0,body=modal.querySelector(".cocoFamilyV129Body,.cocoFamilyBody,[class*='Family'][class*='Body']")||modal;
    function gone(n){if(!n||n===modal||n===body||(n.closest&&n.closest("[data-family-integral-report='1'],[data-coco-family-data-source='games']")))return false;n.remove();removed++;return true}
    Array.prototype.slice.call(modal.querySelectorAll(".cocoV16083GamesReport,.eternaV16081MapIdentity.is-games,[data-et-v16081-map='map-games']")).forEach(gone);
    Array.prototype.slice.call(modal.querySelectorAll("p,small")).forEach(function(copy){
      if(normalizeText(reportSourceText(copy)).indexOf("este apartado se calcula a partir")!==0)return;
      var node=copy,steps=0;while(node.parentElement&&node.parentElement!==body&&node.parentElement!==modal&&steps<6){node=node.parentElement;steps++}gone(node)
    });
    Array.prototype.slice.call(body.children||[]).forEach(function(n){
      if(!n||n===card||n.matches&&n.matches("[data-family-integral-report='1'],[data-coco-family-data-source='games']"))return;
      var t=normalizeText(reportSourceText(n));if(t.indexOf("juegos para la mente")>=0&&t.indexOf("mapa de fortalezas")>=0&&t.length<2200)gone(n)
    });
    return removed
  }

  function suppressLearningPresentation(card){
    if(!card)return false;var panel=card.querySelector(".eternaV160ProgressPanel");if(!panel)return false;panel.hidden=true;panel.setAttribute("aria-hidden","true");panel.dataset.cocoFamilyDataSource="learning";panel.classList.add("cocoV16086DataSource");Array.prototype.slice.call(panel.querySelectorAll(".cocoV16083InlineActions,[data-et-export],[data-et-learning-whatsapp]")).forEach(function(n){n.remove()});return true
  }

  function normalizeFamilyModalChrome(modal){
    ensureFamilyNavigation(modal);
    if(!modal)return;var header=modal.querySelector(":scope > header,.cocoFamilyV129>header");if(!header)return;
    Array.prototype.slice.call(header.querySelectorAll("p,small")).forEach(function(n){var t=normalizeText(reportSourceText(n));if(t.indexOf("dos lecturas")>=0||t.indexOf("eterna resume")>=0||t.indexOf("dos miradas complementarias")>=0||t.indexOf("dos mapas complementarios")>=0)n.remove()});
    Array.prototype.slice.call(header.querySelectorAll("span,b,strong,h1,h2,h3,h4")).forEach(function(n){if(n.closest&&n.closest("button"))return;var t=normalizeText(reportSourceText(n));if(t==="zona familiar progreso"||t==="zona familiar · progreso")n.remove()})
  }

  function ensureSingleFamilyIntegralReport(modal,card){
    if(!modal||!card)return null;var all=Array.prototype.slice.call(modal.querySelectorAll("[data-family-integral-report='1']")),canonical=all.find(function(n){return n.parentElement===card})||all.find(function(n){return card.contains(n)})||null;
    if(!canonical&&all.length){canonical=all[0];placeFamilyIntegralBlock(card,canonical)}
    all.forEach(function(n){if(n!==canonical)n.remove()});
    if(canonical&&canonical.parentElement!==card)placeFamilyIntegralBlock(card,canonical);
    return canonical
  }

  function bindFamilyIntegralActions(block,family,modal,card){
    if(!block)return false;var button=block.querySelector("[data-family-integral-export]");
    if(button&&!button.disabled)button.onclick=function(){exportReportModel(family,button)};
    Array.prototype.slice.call(block.querySelectorAll("[data-family-integral-retry]")).forEach(function(retry){
      retry.onclick=function(){var kind=retry.dataset.familyIntegralRetry;if(kind==="learning"){retry.disabled=true;retry.textContent="Actualizando…";loadFamilyLearning(modal,card,true)}else if(kind==="games"){familyReportState.games=null;familyReportState.gamesStatus="idle";renderFamilyIntegral(modal,card,{skipLearningLoad:true})}}
    });
    return true
  }

  function placeFamilyIntegralBlock(card,block){
    if(!card||!block)return false;
    var profile=card.querySelector(":scope > .cocoFamilyProfileV160100");
    if(profile){var afterProfile=profile.nextSibling;if(afterProfile!==block)card.insertBefore(block,afterProfile);return true}
    var subscription=card.querySelector(":scope > .eternaV16061SubscriptionTop"),reference=subscription?subscription.nextSibling:null;
    if(subscription){if(reference!==block)card.insertBefore(block,reference);return true}
    var firstContent=Array.prototype.slice.call(card.children||[]).find(function(n){return n!==block&&!(n.matches&&n.matches(".eternaV159FamilyStatus,.eternaV160FamilyPromo,.eternaV160ProgressPanel,.eternaV159ParentSettings,.eternaLegalV16058,.cocoFamilyProfileV160100,[data-coco-family-data-source='games']"))});
    if(firstContent)card.insertBefore(block,firstContent);else{var legal=card.querySelector(":scope > .eternaLegalV16058[data-et-family-legal-end='1'],:scope > .eternaLegalV16058[data-et-legal-canonical='1']"),first=card.firstElementChild||(card.children&&card.children[0])||null;if(legal)card.insertBefore(block,legal);else if(first!==block)card.insertBefore(block,first)}
    return true
  }

  function learningDataApi(){var api=root.CocoEternaFamilyReportDataV16087;return api&&typeof api.getLearningModel==="function"?api:null}
  function loadFamilyLearning(modal,card,force){
    card=canonicalFamilyCardForReport(modal,card);if(!modal||!card)return Promise.resolve(null);var generation=familyReportState.generation,api=learningDataApi();
    if(!api){familyReportState.learning=null;familyReportState.learningStatus="error";renderFamilyIntegral(modal,card,{skipLearningLoad:true});return Promise.resolve(null)}
    if(familyReportState.learningPromise&&!force)return familyReportState.learningPromise;
    familyReportState.learningStatus="loading";
    var task=Promise.resolve().then(function(){return api.getLearningModel(!!force)}).then(function(model){
      if(generation!==familyReportState.generation)return model||null;
      if(model&&model.theme==="learning"){familyReportState.learning=model;familyReportState.learningStatus="ready"}else{familyReportState.learning=null;familyReportState.learningStatus="error"}
      var liveCard=canonicalFamilyCardForReport(modal,card);if(liveCard&&document.body.contains(liveCard))renderFamilyIntegral(modal,liveCard,{skipLearningLoad:true});return model||null
    }).catch(function(){
      if(generation!==familyReportState.generation)return null;familyReportState.learning=null;familyReportState.learningStatus="error";var liveCard=canonicalFamilyCardForReport(modal,card);if(liveCard&&document.body.contains(liveCard))renderFamilyIntegral(modal,liveCard,{skipLearningLoad:true});return null
    }).finally(function(){if(familyReportState.learningPromise===task)familyReportState.learningPromise=null});
    familyReportState.learningPromise=task;return task
  }

  function renderFamilyIntegral(modal,card,options){
    options=options||{};card=canonicalFamilyCardForReport(modal,card);if(!modal||!card)return false;injectV16084Styles();
    var baseReady=modal.querySelector(".cocoFamilyHero")&&modal.querySelector(".cocoFamilyBars");if(!baseReady)return false;
    var freshGames=buildGamesReportModel(modal,card);if(freshGames){familyReportState.games=freshGames;familyReportState.gamesStatus="ready"}else if(familyReportState.gamesStatus!=="ready")familyReportState.gamesStatus="error";
    separateGamesDataFromPresentation(modal,card);removeLegacyGamesPresentation(modal,card);normalizeFamilyModalChrome(modal);suppressLearningPresentation(card);
    var existing=ensureSingleFamilyIntegralReport(modal,card),family=buildFamilyReportModel(modal,card),signature=modelSignature({student:family.student,learning:family.learning,games:family.games,learningStatus:family.learningStatus,gamesStatus:family.gamesStatus}),html=familyReportHtml(family,true);
    if(existing&&existing.dataset.signature===signature){placeFamilyIntegralBlock(card,existing);bindFamilyIntegralActions(existing,family,modal,card)}else{
      var wrap=document.createElement("div");wrap.innerHTML=html;var block=wrap.firstElementChild;block.dataset.signature=signature;
      if(existing)existing.replaceWith(block);else placeFamilyIntegralBlock(card,block);existing=block;bindFamilyIntegralActions(block,family,modal,card);gameReportRenderRuns++
    }
    ensureSingleFamilyIntegralReport(modal,card);suppressLearningPresentation(card);familyReportState.lastSignature=signature;
    if(!options.skipLearningLoad&&(familyReportState.learningStatus==="idle"||familyReportState.learningStatus==="error"&&!familyReportState.learning))loadFamilyLearning(modal,card,false);
    return true
  }

  function refreshFamilyAfterProfileChange(event){
    var card=event&&event.detail&&event.detail.card||familyCardNode(),modal=card&&card.closest?card.closest(".cocoFamilyV129"):familyModalNode();
    if(!modal||!card)return;
    familyReportState.games=null;familyReportState.gamesStatus="idle";
    renderFamilyIntegral(modal,card,{skipLearningLoad:true})
  }
  root.addEventListener("coco:family-profile-ready",refreshFamilyAfterProfileChange,{passive:true});
  root.addEventListener("coco:family-profile-updated",refreshFamilyAfterProfileChange,{passive:true});

  function gameSourceNodes(modal){return Array.prototype.slice.call(modal.querySelectorAll(".cocoFamilyHero,.cocoFamilyStats,.cocoFamilyBars,.cocoFamilyDomains,.cocoFamilyCoverage,.cocoFamilyInsight,.cocoFamilyEvidence"))}
  function hideCanonicalGameSources(nodes){(nodes||[]).forEach(function(n){if(!n)return;n.hidden=true;n.setAttribute("aria-hidden","true");n.dataset.cocoCanonicalGameSource="16084"})}

  function legacyGamesTitleText(value){var t=normalizeText(value);return t==="mapa de fortalezas"||t==="mapa de fortalezas de juegos para la mente"||t==="juegos para la mente mapa de fortalezas"}
  function removeLegacyGamesHeader(modal){var card=modal&&modal.querySelector(".eternaV159FamilyCard");separateGamesDataFromPresentation(modal,card);return removeLegacyGamesPresentation(modal,card)}
  function renderGamesPremium(modal,card){return renderFamilyIntegral(modal,card)}
  function polishLearningFallback(card){if(!card)return;suppressLearningPresentation(card);var modal=card.closest&&card.closest(".cocoFamilyV129");if(modal)renderFamilyIntegral(modal,card)}

  function normalizeFamilyCommercialBits(card){
    if(!card)return;Array.prototype.slice.call(card.children||[]).forEach(function(child){if(child.classList&&child.classList.contains("eternaV159Buttons"))child.remove()});
    var status=card.querySelector(".eternaV159FamilyStatus");if(status&&/^beta\s+de\s+prueba$/i.test(String(status.textContent||"").trim()))status.textContent="Versión beta"
  }

  function ensureFamilyNavigation(modal){
    if(!modal||modal.querySelector(":scope > .cocoFamilyNavigation"))return;
    var nav=document.createElement("nav");nav.className="cocoFamilyNavigation";nav.setAttribute("aria-label","Navegación de la Zona Familiar");
    nav.innerHTML='<button type="button" data-family-back>← Volver</button><button type="button" data-family-home>Menú principal</button>';
    nav.querySelectorAll("button").forEach(function(button){button.onclick=function(){var close=modal.querySelector("[data-family-close]");if(close)close.click()}});modal.prepend(nav)
  }

  function polishFamilyRuntime(node){
    var modal=null,card=null;
    if(node&&node.matches&&node.matches(".cocoFamilyV129"))modal=node;
    if(node&&node.matches&&node.matches(".eternaV159FamilyCard"))card=node;
    if(!card&&node&&node.closest)card=node.closest(".eternaV159FamilyCard");
    if(!modal&&node&&node.closest)modal=node.closest(".cocoFamilyV129");
    if(!card&&node&&node.querySelector)card=node.querySelector(".eternaV159FamilyCard");
    if(!modal&&node&&node.querySelector)modal=node.querySelector(".cocoFamilyV129");
    if(!modal&&card)modal=card.closest(".cocoFamilyV129");
    if(!card&&modal)card=modal.querySelector(".eternaV159FamilyCard");
    if(!card&&!modal)return false;
    familyPolishRuns++;injectV16084Styles();
    ensureFamilyNavigation(modal);
    if(card)normalizeFamilyCommercialBits(card);
    if(modal)renderFamilyIntegral(modal,card);
    return true
  }

  function ensurePublicFreemiumMessage(app){
    app=app||document.getElementById("cocoApp");if(!app)return false;var launcher=app.querySelector("#eternaLauncherV159");if(!launcher||app.querySelector(".cocoFreemiumV16084"))return false;
    var block=document.createElement("section");block.className="cocoFreemiumV16084";block.setAttribute("aria-label","Qué es gratis en Coco en Forma y prueba de Eterna");block.innerHTML='<article><span>🧠 COCO EN FORMA</span><b>Todos los juegos son gratuitos</b><strong>Cuenta gratuita · sin publicidad</strong><small>Juega sin tarjeta ni suscripción.</small></article><article class="et"><span>✨ ETERNA · APOYO ESCOLAR</span><b>Apoyo escolar opcional con IA</b><strong>7 días gratis · sin tarjeta</strong><small>Servicio independiente. Después de la prueba, suscripción opcional.</small></article>';
    launcher.parentElement.insertBefore(block,launcher);homeFreemiumRuns++;return true
  }

  function finalizeSuggestionPlacement(app){
    app=app||document.getElementById("cocoApp");if(!app)return false;var changed=false,card=app.querySelector(".cocoSuggestionCard"),games=Array.prototype.slice.call(app.querySelectorAll(".cocoGameCard[data-coco-juego]"));
    if(card&&games.length){var lastGame=games[games.length-1],parent=lastGame.parentElement;if(parent&&(card.parentElement!==parent||parent.lastElementChild!==card)){parent.appendChild(card);changed=true}}
    if(card){
      if(card.classList.contains("cocoParticipationV16083")){card.classList.remove("cocoParticipationV16083");changed=true}if(!card.classList.contains("cocoParticipationV16084")){card.classList.add("cocoParticipationV16084");changed=true}
      var eyebrow=card.querySelector(".cocoParticipationEyebrow");if(!eyebrow){eyebrow=document.createElement("span");eyebrow.className="cocoParticipationEyebrow";var h=card.querySelector("h3");card.insertBefore(eyebrow,h||card.firstChild);changed=true}if(eyebrow.textContent!=="PARTICIPA EN COCO"){eyebrow.textContent="PARTICIPA EN COCO";changed=true}
      var h3=card.querySelector("h3"),p=card.querySelector(".cocoDescripcion,p"),btn=card.querySelector(".cocoBotonJuego,.btn,button");if(h3&&h3.textContent!=="¿Tienes una idea para un nuevo juego?"){h3.textContent="¿Tienes una idea para un nuevo juego?";changed=true}if(p&&p.textContent!=="Cuéntanosla y ayúdanos a seguir mejorando Coco en Forma."){p.textContent="Cuéntanosla y ayúdanos a seguir mejorando Coco en Forma.";changed=true}if(btn&&btn.textContent!=="Danos una idea"){btn.textContent="Danos una idea";changed=true}
    }
    var mini=app.querySelector(".cocoMiniSuggestion");if(mini){var miniParent=mini.parentElement;if(miniParent&&miniParent.lastElementChild!==mini){miniParent.appendChild(mini);changed=true}}
    if(changed)suggestionPlacementRuns++;return changed
  }

  function truthItemValue(item){
    return Array.isArray(item)&&typeof item[1]==="boolean"?item[1]:null
  }

  function truthItemKey(item,index){
    if(item&&item.cocoId!=null&&String(item.cocoId).trim())return String(item.cocoId);
    if(Array.isArray(item)&&item[0]!=null)return String(item[0])+"|"+String(item[1]);
    return String(index==null?"":index)+"|"+String(item)
  }

  function truthRng(key){
    var seed="v16088|"+String(key||"");
    if(root.CocoV134&&typeof root.CocoV134.rngFrom==="function")return root.CocoV134.rngFrom(seed);
    var h=2166136261;for(var i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619)}h>>>=0;
    return function(){h+=0x6d2b79f5;var t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
  }

  function truthShuffle(list,rng){
    var a=(list||[]).slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(rng()*(i+1)),tmp=a[i];a[i]=a[j];a[j]=tmp}return a
  }

  function truthOrderValid(a){
    if(!Array.isArray(a)||a.length<2)return true;
    var last=null,run=0,strict=a.length>=4;
    for(var i=0;i<a.length;i++){
      var v=truthItemValue(a[i]);
      if(v===null)continue;
      if(i&&v===truthItemValue(a[i-1]))strict=false;
      if(v===last)run++;else{last=v;run=1}
      if(run>2)return false
    }
    return !strict
  }

  function mixedTruthFalseOrder(items,key){
    items=Array.isArray(items)?items.slice():[];
    var typed=items.filter(function(item){return truthItemValue(item)!==null}),other=items.filter(function(item){return truthItemValue(item)===null});
    var yes=typed.filter(function(x){return truthItemValue(x)===true}),no=typed.filter(function(x){return truthItemValue(x)===false});
    if(!yes.length||!no.length)return items;
    var rng=truthRng(String(key||"")+"|"+typed.map(function(x,i){return truthItemKey(x,i)}).join("|"));
    yes=truthShuffle(yes,rng);no=truthShuffle(no,rng);
    var needRepeat=typed.length>=4,memo=Object.create(null);
    function build(t,f,last,run,repeated){
      if(t+f===0)return(!needRepeat||repeated)?[]:null;
      var mk=t+"|"+f+"|"+String(last)+"|"+run+"|"+(repeated?1:0);if(memo[mk])return null;
      var choices=[];if(t)choices.push(true);if(f)choices.push(false);
      choices.sort(function(a,b){var da=a?t:f,db=b?t:f;if(db!==da)return db-da;return rng()<.5?-1:1});
      for(var i=0;i<choices.length;i++){
        var c=choices[i],same=c===last;if(same&&run>=2)continue;
        var next=build(t-(c?1:0),f-(c?0:1),c,same?run+1:1,repeated||same);
        if(next)return[c].concat(next)
      }
      memo[mk]=1;return null
    }
    var seq=build(yes.length,no.length,null,0,false),out=[];
    if(seq){var yi=0,ni=0;seq.forEach(function(v){out.push(v?yes[yi++]:no[ni++])});return out.concat(other)}
    /* Solo puede ocurrir con una proporción imposible de ordenar sin rachas >2.
       El caller de V/F puede reconstruir una muestra equilibrada desde el banco fuente. */
    return typed.concat(other)
  }

  function balancedTruthFalseSample(selected,source,count,key){
    selected=Array.isArray(selected)?selected.slice():[];source=Array.isArray(source)?source.slice():[];
    var n=Math.max(0,Math.min(Number(count)||selected.length||1,source.length||selected.length)),typedSource=source.filter(function(x){return truthItemValue(x)!==null});
    var sourceTrue=typedSource.filter(function(x){return truthItemValue(x)===true}),sourceFalse=typedSource.filter(function(x){return truthItemValue(x)===false});
    if(!n||!sourceTrue.length||!sourceFalse.length)return mixedTruthFalseOrder(selected,key);
    var rng=truthRng(String(key||"")+"|balance|"+source.length+"|"+selected.map(function(x,i){return truthItemKey(x,i)}).join("|")),wantTrue=Math.floor(n/2)+(n%2&&rng()<.5?1:0),wantFalse=n-wantTrue;
    if(wantTrue>sourceTrue.length){wantFalse+=wantTrue-sourceTrue.length;wantTrue=sourceTrue.length}
    if(wantFalse>sourceFalse.length){wantTrue+=wantFalse-sourceFalse.length;wantFalse=sourceFalse.length}
    wantTrue=Math.min(wantTrue,sourceTrue.length);wantFalse=Math.min(wantFalse,sourceFalse.length);
    var chosen=truthShuffle(sourceTrue,rng).slice(0,wantTrue).concat(truthShuffle(sourceFalse,rng).slice(0,wantFalse)),seen=Object.create(null);
    chosen.forEach(function(x,i){seen[truthItemKey(x,i)]=true});
    var filler=selected.concat(source).filter(function(x,i){var k=truthItemKey(x,i);if(seen[k])return false;seen[k]=true;return true});
    while(chosen.length<n&&filler.length)chosen.push(filler.shift());
    return mixedTruthFalseOrder(chosen.slice(0,n),key)
  }

  function installTrueFalseMixGuard(){
    var staticApi=root.CocoV134,rotationApi=root.CocoRotationV134,staticReady=false,rotationReady=false;
    if(staticApi&&typeof staticApi.selectStatic==="function"){
      if(staticApi.selectStatic.__cocoV16088TruthMix)staticReady=true;
      else{
        var nativeSelect=staticApi.selectStatic.__cocoNative||staticApi.selectStatic;
        function wrappedSelect(game,mode,difficulty,items,count,options){
          var result=nativeSelect.apply(staticApi,arguments);
          if(normalizeText(game)==="verdadero"&&Array.isArray(result))return balancedTruthFalseSample(result,items,count,String(mode||"")+"|"+String(difficulty||""));
          return result
        }
        wrappedSelect.__cocoV16088TruthMix=true;wrappedSelect.__cocoNative=nativeSelect;
        try{staticApi.selectStatic=wrappedSelect}catch(e){}
        staticReady=staticApi.selectStatic===wrappedSelect
      }
    }
    if(rotationApi&&typeof rotationApi.choose==="function"){
      if(rotationApi.choose.__cocoV16088TruthMix)rotationReady=true;
      else{
        var nativeChoose=rotationApi.choose.__cocoNative||rotationApi.choose;
        function wrappedChoose(config){
          var cfg=config||{},isTruth=normalizeText(cfg.game)==="verdadero";
          if(!isTruth)return nativeChoose.apply(rotationApi,arguments);
          var next=Object.assign({},cfg),oldAnswer=cfg.getAnswer;
          next.getAnswer=function(item,index){var v=truthItemValue(item);return v===null?(typeof oldAnswer==="function"?oldAnswer(item,index):""):(v?"V":"F")};
          var result=nativeChoose.call(rotationApi,next),key=String(next.mode||"")+"|"+String(next.level==null?"":next.level),typed=result.filter(function(x){return truthItemValue(x)!==null}),t=typed.filter(function(x){return truthItemValue(x)===true}).length,f=typed.length-t;
          if(!t||!f||Math.max(t,f)>2*(Math.min(t,f)+1))return balancedTruthFalseSample(result,next.items,next.count,key+"|legacy-bag");
          return mixedTruthFalseOrder(result,key)
        }
        wrappedChoose.__cocoV16088TruthMix=true;wrappedChoose.__cocoNative=nativeChoose;
        try{rotationApi.choose=wrappedChoose}catch(e){}
        rotationReady=rotationApi.choose===wrappedChoose
      }
    }
    trueFalseMixInstalled=staticReady&&rotationReady;
    return staticReady||rotationReady
  }

  function directGameCards(parent){
    return Array.prototype.filter.call(parent&&parent.children||[],function(node){
      return node&&node.matches&&node.matches(".cocoGameCard[data-coco-juego]")
    })
  }

  function sortGameParent(parent){
    var cards=directGameCards(parent);if(cards.length<2)return false;
    var seenNon=false,mixed=false;
    cards.forEach(function(card){
      var scoring=GENERAL.has(idOf(card));
      if(!scoring)seenNon=true;else if(seenNon)mixed=true
    });
    if(!mixed)return false;
    cards.filter(function(card){return GENERAL.has(idOf(card))}).concat(
      cards.filter(function(card){return !GENERAL.has(idOf(card))})
    ).forEach(function(card){parent.appendChild(card)});
    gameOrderRuns++;
    return true
  }

  function sortAllGameCards(rootNode){
    var scope=rootNode&&rootNode.querySelectorAll?rootNode:document;
    var parents=new Set();
    Array.prototype.slice.call(scope.querySelectorAll(".cocoGameCard[data-coco-juego]")).forEach(function(card){
      if(card.parentElement)parents.add(card.parentElement)
    });
    parents.forEach(sortGameParent)
  }

  function finalizeCatalog(app){
    app=app||document.getElementById("cocoApp");if(!app)return false;catalogFinalizeRuns++;var beforeOrders=gameOrderRuns,beforeSuggestions=suggestionPlacementRuns;sortAllGameCards(app);finalizeSuggestionPlacement(app);catalogDirty=false;if(beforeOrders===gameOrderRuns&&beforeSuggestions===suggestionPlacementRuns)catalogNoopRuns++;return true
  }

  function catalogStructuralNode(node){
    if(!node||node.nodeType!==1)return false;var selector="[data-coco-juego],.cocoGameCard,.cocoMiniJuego,.cocoSuggestionCard,.cocoMiniSuggestion";return !!((node.matches&&node.matches(selector))||(node.querySelector&&node.querySelector(selector)))
  }

  function familySourceNode(node){
    if(!node||node.nodeType!==1)return false;var selector=".cocoFamilyHero,.cocoFamilyStats,.cocoFamilyBars,.cocoFamilyDomains,.cocoFamilyCoverage,.cocoFamilyInsight,.cocoFamilyEvidence";if(node.matches&&node.matches(selector))return true;if(node.querySelector&&node.querySelector(selector))return true;return !!(node.closest&&node.closest(selector))
  }


  function normalizeText(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()}
  function idOf(node){if(node&&node.hasAttribute){if(node.hasAttribute("data-coco-truco-entry"))return "truco";if(node.hasAttribute("data-coco-naval-entry"))return "naval";if(node.hasAttribute("data-coco-generala-entry"))return "generala";if(node.hasAttribute("data-coco-city-entry"))return "ciudad";if(node.hasAttribute("data-coco-chess-entry"))return "ajedrez"}return String(node&&node.dataset&&node.dataset.cocoJuego||"").toLowerCase()}
  function cleanScoreNoise(card){card.querySelectorAll(".cocoArcadeCardScore,.cocoScoreCopy").forEach(function(n){n.remove()});card.querySelectorAll("p.pequeno").forEach(function(n){var t=normalizeText(reportSourceText(n));if(/\b(puntos?|pts?)\b/.test(t)&&!/partida|reto|dia/.test(t))n.remove()});card.querySelectorAll(".pesas").forEach(function(n){var next=n.nextElementSibling;if(next&&/puntos?|pts?/i.test(next.textContent||""))next.remove();n.remove()})}
  function dailyTableGame(id){return ["ajedrez","truco","ciudad","generala","naval"].includes(id)}
  function scoreStatus(card,id){var badge=card.querySelector(".cocoLigaBadge");if(!badge){badge=document.createElement(card.classList.contains("cocoMiniJuego")?"span":"div");var btn=card.querySelector(".btn,.cocoBotonJuego");card.insertBefore(badge,btn||null)}var general=GENERAL.has(id)||dailyTableGame(id),html='<span aria-hidden="true">'+(general?"🏆":"•")+'</span><b>'+(general?"Puntúa para la clasificación general":"No puntúa para la clasificación general")+'</b>'+(dailyTableGame(id)?'<small class="cocoScoringScope">Solo la partida del día</small>':'');stabilizeRankingBadge(badge);badge.className="cocoLigaBadge c153ScoreStatus";badge.dataset.general=general?"yes":"no";badge.setAttribute("role","status");badge.setAttribute("aria-disabled","true");badge.removeAttribute("tabindex");badge.removeAttribute("aria-label");badge.style.cursor="default";if(badge.innerHTML!==html)badge.innerHTML=html}
  function fixPadel(card,id){if(id!=="padel")return;card.classList.remove("cocoConstruccion","proximo");card.querySelectorAll(".cocoEstadoObra,.cintaObras").forEach(function(n){n.remove()});var btn=card.querySelector(".cocoBotonJuego,.btn");if(btn){if(/construcci|pr[oó]xim/i.test(btn.textContent||""))btn.textContent="Abrir Coco Pádel";btn.disabled=false;btn.removeAttribute("aria-disabled")}}
  function applyCard(card){var id=idOf(card);if(!id)return;if(RETIRED.has(id)){card.remove();return}card.dataset.cocoScoringV16084=(GENERAL.has(id)||dailyTableGame(id))?"yes":"no";cleanScoreNoise(card);scoreStatus(card,id);fixPadel(card,id)}
  function makePublicMiniAccessible(card){
    if(!card||!card.matches||!card.matches(".cocoMiniJuego[data-coco-juego]"))return false;
    if(card.tagName==="BUTTON")return true;
    var title=card.querySelector("b"),name=String(title&&(window.CocoLocale?.sourceText(title) ?? title.textContent)||"este juego").trim();
    card.setAttribute("role","button");card.setAttribute("tabindex","0");
    var sourceLabel="Inicia sesión para abrir "+name;
    card.setAttribute("data-coco-source-aria-label",sourceLabel);
    var locale=window.CocoLocale, label=locale?locale.t("Inicia sesión para abrir {game}",{game:locale.t(name)}):sourceLabel;
    if(card.getAttribute("aria-label")!==label)card.setAttribute("aria-label",label);
    if(card.dataset.cocoKeyboardAccess!=="1"){card.dataset.cocoKeyboardAccess="1";card.addEventListener("keydown",function(event){if(event.key!=="Enter"&&event.key!==" ")return;event.preventDefault();card.click()})}
    return true
  }
  function processNode(node){
    if(!node)return;if(node.nodeType===3)node=node.parentElement;if(!node||node.nodeType!==1)return;
    var familyShell=node.matches(".cocoFamilyV129")?node:node.closest(".cocoFamilyV129")||node.querySelector(".cocoFamilyV129");
    if(familyShell)ensureFamilyNavigation(familyShell);
    var hasCatalog=catalogStructuralNode(node);if(hasCatalog)catalogDirty=true;
    if(node.matches&&node.matches("[data-coco-juego]")&&RETIRED.has(idOf(node))){node.remove();return}
    if(node.matches&&node.matches(".cocoMiniJuego[data-coco-juego]"))makePublicMiniAccessible(node);
    if(node.matches&&node.matches(".cocoGameCard,.cocoMiniJuego"))applyCard(node);
    if(node.querySelectorAll&&hasCatalog){node.querySelectorAll("[data-coco-juego]").forEach(function(n){if(RETIRED.has(idOf(n)))n.remove()});node.querySelectorAll(".cocoMiniJuego[data-coco-juego]").forEach(makePublicMiniAccessible);node.querySelectorAll(".cocoGameCard,.cocoMiniJuego").forEach(applyCard)}
    if((node.matches&&node.matches("#eternaLauncherV159,#cocoHomeFinal3"))||(node.querySelector&&node.querySelector("#eternaLauncherV159")))ensurePublicFreemiumMessage(document.getElementById("cocoApp"));
    if(node.matches&&node.matches(".eternaV159Buttons")){var owner=node.closest&&node.closest(".eternaV159FamilyCard");if(owner&&!node.closest(".eternaV16061SubscriptionTop"))node.remove();return}
    if(node.matches&&node.matches(".eternaV159FamilyStatus")){if(/^beta\s+de\s+prueba$/i.test(String(node.textContent||"").trim()))node.textContent="Versión beta";return}
    if(node.matches&&node.matches(".eternaV160ProgressPanel")){var lc=node.closest&&node.closest(".eternaV159FamilyCard");if(lc){suppressLearningPresentation(lc);var lm=lc.closest&&lc.closest(".cocoFamilyV129");if(lm)renderFamilyIntegral(lm,lc)}return}
    if(node.matches&&node.matches(".eternaV16081MapIdentity.is-games,[data-et-v16081-map='map-games']")){var gm=node.closest&&node.closest(".cocoFamilyV129");if(gm)renderFamilyIntegral(gm,gm.querySelector(".eternaV159FamilyCard"));return}
    if(familySourceNode(node)){var fm=node.closest&&node.closest(".cocoFamilyV129");if(fm)renderFamilyIntegral(fm,fm.querySelector(".eternaV159FamilyCard"));return}
    if((node.matches&&node.matches(".cocoFamilyV129,.eternaV159FamilyCard"))||(node.querySelector&&node.querySelector(".cocoFamilyV129,.eternaV159FamilyCard")))polishFamilyRuntime(node)
  }

  function relevantNode(node){
    if(!node||node.nodeType!==1)return false;var selector="[data-coco-juego],.cocoGameCard,.cocoMiniJuego,.cocoSuggestionCard,.cocoMiniSuggestion,#retosCard,.retosCard,#eternaLauncherV159,#cocoHomeFinal3,.cocoFamilyV129,.eternaV159FamilyCard,.eternaV159FamilyStatus,.eternaV159Buttons,.eternaV160ProgressPanel,.eternaV16081MapIdentity.is-games,[data-et-v16081-map='map-games'],.cocoFamilyHero,.cocoFamilyStats,.cocoFamilyBars,.cocoFamilyDomains,.cocoFamilyCoverage,.cocoFamilyInsight,.cocoFamilyEvidence,.cocoV16083ReportCore,.cocoV16083InlineActions,[data-et-export],[data-report-export],[data-family-integral-report],[data-coco-family-data-source]";
    if(node.matches&&node.matches(selector))return true;if(node.querySelector&&node.querySelector(selector))return true;return familySourceNode(node)
  }

  function activateEternaModule(intent){
    root.__COCO_ETERNA_LOAD_INTENT__=intent||"eterna";
    try{
      if(root.ETERNA_EXPERIENCE_V16049&&typeof root.ETERNA_EXPERIENCE_V16049.activate==="function")root.ETERNA_EXPERIENCE_V16049.activate()
    }catch(e){}
    return true
  }

  function loadEternaExperience(intent){
    intent=intent||"eterna";
    if(root.ETERNA_EXPERIENCE_V16049||root.ETERNA_LAUNCH_STATE_V16070||root.ETERNA_LAUNCH_STATE_V16069){
      activateEternaModule(intent);
      return Promise.resolve(true)
    }
    if(eternaPromise)return eternaPromise.then(function(){activateEternaModule(intent);return true});
    root.__COCO_ETERNA_LOAD_INTENT__=intent;
    eternaPromise=new Promise(function(resolve,reject){
      var s=document.createElement("script");
      s.src="./eterna-experience-v160.js?v=160109&locale=1&dialogue=20261210.3";
      s.async=true;
      s.dataset.cocoModule="eterna-experience-v160100";
      s.onload=function(){
        try{performance.mark("eterna_core_ready")}catch(e){}
        activateEternaModule(intent);
        resolve(true)
      };
      s.onerror=function(){eternaPromise=null;reject(new Error("ETERNA_LOAD_FAILED"))};
      document.head.appendChild(s)
    });
    return eternaPromise
  }

  function scheduleEternaIdle(){
    if(DESKTOP_SAFARI)return;
    var run=function(){loadEternaExperience("idle").catch(function(){})};
    if("requestIdleCallback" in root)root.requestIdleCallback(run,{timeout:1200});
    else setTimeout(run,700)
  }

  function perfMarkOnce(name){
    if(familyLifecycle.marks[name])return false;
    familyLifecycle.marks[name]=true;
    try{performance.mark(name)}catch(e){}
    return true
  }

  function emitFamily(name,detail){
    try{root.dispatchEvent(new CustomEvent(name,{detail:detail||{}}))}catch(e){}
  }

  function familyCardNode(){return document.querySelector("#cocoApp .eternaV159FamilyCard")}
  function familyModalNode(){return document.querySelector("#cocoApp .cocoFamilyV129")}
  function canonicalLegalNode(card){return card&&card.querySelector(".eternaLegalV16058[data-et-legal-canonical='1']")}

  function finishFamilyUi(card,legal){
    if(!familyLifecycle.active||familyLifecycle.settled)return;
    var subscription=card&&card.querySelector(".eternaV16061SubscriptionTop");
    if(!card||!legal||!subscription)return;
    perfMarkOnce("family_ui_ready");
    familyLifecycle.settled=true;
    try{performance.measure("family_click_to_ui","family_open_click","family_ui_ready")}catch(e){}
  }

  function syncFamilyLifecycle(){
    if(!familyLifecycle.active||familyLifecycle.settled)return;
    var modal=familyModalNode(),body=modal&&modal.querySelector(".cocoFamilyV129Body,.cocoFamilyBody,[class*='Family'][class*='Body']");
    var baseReady=body&&body.querySelector(".cocoFamilyHero,.cocoFamilyStats,.cocoFamilyDomains,.cocoFamilyCoverage,.cocoFamilyInsight");
    if(baseReady&&perfMarkOnce("family_base_ready"))emitFamily("coco:family-base-ready",{modal:modal,body:body});

    var card=familyCardNode();
    if(!card||card.dataset.etFamilyState!=="ready"||card.getAttribute("aria-busy")==="true")return;
    perfMarkOnce("family_data_ready");
    renderFamilyIntegral(modal,card);

    var legal=canonicalLegalNode(card);
    if(legal)perfMarkOnce("family_legal_ready");
    finishFamilyUi(card,legal)
  }

  function beginFamilyLifecycle(){
    familyLifecycle.active=true;
    familyLifecycle.settled=false;
    familyLifecycle.marks=Object.create(null);
    familyReportState.generation++;familyReportState.games=null;familyReportState.learning=null;familyReportState.gamesStatus="idle";familyReportState.learningStatus="idle";familyReportState.learningPromise=null;familyReportState.lastSignature="";
    try{performance.mark("family_open_click")}catch(e){}
    queueMicrotask(syncFamilyLifecycle)
  }

  function endFamilyLifecycle(){
    familyLifecycle.active=false;
    familyLifecycle.settled=false;
    familyReportState.generation++
  }

  function installEternaDemandLoader(){
    root.addEventListener("coco:family-legal-ready",function(){if(familyLifecycle.active){perfMarkOnce("family_legal_ready");syncFamilyLifecycle()}},{passive:true});
    root.addEventListener("coco:family-ui-ready",function(event){
      if(!familyLifecycle.active)return;
      var card=event&&event.detail&&event.detail.card||familyCardNode(),legal=canonicalLegalNode(card);
      finishFamilyUi(card,legal)
    },{passive:true});

    document.addEventListener("click",function(event){
      var closeTarget=event.target&&event.target.closest?event.target.closest("#cocoApp .cocoFamilyV129 [data-family-close],#cocoApp .cocoFamilyV129>header button"):null;
      if(closeTarget&&familyLifecycle.active)queueMicrotask(endFamilyLifecycle);

      var target=event.target&&event.target.closest?event.target.closest("#eternaLauncherV159 .eternaLauncherCtaFinal3,#eternaLauncherV159 .eternaLauncherCardV159,#cocoApp .cocoFamiliaBtn,.cocoFamiliaBtn"):null;
      if(!target)return;

      var family=!!(target.matches&&target.matches("#cocoApp .cocoFamiliaBtn,.cocoFamiliaBtn"));
      if(family)beginFamilyLifecycle();
      else try{performance.mark("eterna_open_click")}catch(e){}

      if(replaying||root.ETERNA_EXPERIENCE_V16049||root.ETERNA_LAUNCH_STATE_V16070||root.ETERNA_LAUNCH_STATE_V16069){
        activateEternaModule(family?"family":"eterna");
        if(family){perfMarkOnce("family_module_ready");queueMicrotask(syncFamilyLifecycle)}
        return
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      loadEternaExperience(family?"family":"eterna").then(function(){
        if(family){
          perfMarkOnce("family_module_ready");
          try{performance.measure("family_click_to_module","family_open_click","family_module_ready")}catch(e){}
        }
        replaying=true;
        try{target.click()}
        finally{
          queueMicrotask(function(){
            replaying=false;
            if(family)syncFamilyLifecycle()
          })
        }
      }).catch(function(){
        replaying=false;
        if(family)endFamilyLifecycle()
      })
    },true)
  }

  function flush(){
    raf=0;var nodes=Array.from(queued);queued.clear();nodes.forEach(processNode);if(!trueFalseMixInstalled)installTrueFalseMixGuard();if(catalogDirty)finalizeCatalog(document.getElementById("cocoApp"));root.COCO_VERSION="2026-09-05-v160.94.2-audit-1-3"
  }

  function queue(node){if(node)queued.add(node);if(!raf)raf=requestAnimationFrame(flush)}

  function initial(){
    var app=document.getElementById("cocoApp");try{performance.mark("coco_home_visible");performance.measure("coco_boot_to_home","coco_boot_start","coco_home_visible")}catch(e){}
    injectV16084Styles();installTrueFalseMixGuard();installDailyCanPlayGuard();
    if(app){Array.prototype.slice.call(app.querySelectorAll(".cocoMiniJuego[data-coco-juego]")).forEach(makePublicMiniAccessible);Array.prototype.slice.call(app.querySelectorAll(".cocoGameCard,.cocoMiniJuego")).forEach(applyCard);ensurePublicFreemiumMessage(app);finalizeCatalog(app);var openFamily=app.querySelector(".cocoFamilyV129");if(openFamily)polishFamilyRuntime(openFamily)}
    scheduleEternaIdle();root.COCO_VERSION="2026-09-05-v160.94.2-audit-1-3"
  }

  function observe(){
    var app=document.getElementById("cocoApp");if(!app)return;
    new MutationObserver(function(records){
      var familyStructural=false;
      records.forEach(function(r){r.addedNodes.forEach(function(n){if(relevantNode(n))queue(n);if(n&&n.nodeType===1&&((n.matches&&n.matches(".cocoFamilyV129,.eternaV159FamilyCard"))||(n.querySelector&&n.querySelector(".cocoFamilyV129,.eternaV159FamilyCard"))))familyStructural=true})});
      if(familyLifecycle.active&&!familyLifecycle.settled&&familyStructural)syncFamilyLifecycle()
    }).observe(app,{childList:true,subtree:true})
  }

  function startLongTaskDiagnostics(){
    if(longTaskObserver||typeof PerformanceObserver!=="function")return false;
    try{
      longTasks=[];
      longTaskObserver=new PerformanceObserver(function(list){
        list.getEntries().forEach(function(e){
          longTasks.push({startTime:Math.round(e.startTime),duration:Math.round(e.duration),name:e.name||"longtask"});
          if(longTasks.length>100)longTasks.shift()
        })
      });
      longTaskObserver.observe({entryTypes:["longtask"]});
      return true
    }catch(e){longTaskObserver=null;return false}
  }

  function stopLongTaskDiagnostics(){
    if(longTaskObserver){try{longTaskObserver.disconnect()}catch(e){}longTaskObserver=null}
  }

  function diagnostics(){
    var nav=(performance.getEntriesByType&&performance.getEntriesByType("navigation")[0])||null;
    var resources=(performance.getEntriesByType&&performance.getEntriesByType("resource")||[]).map(function(r){
      return{name:r.name.split("/").pop()||r.name,duration:Math.round(r.duration),transferKB:Math.round(Number(r.transferSize||0)/1024)}
    }).sort(function(a,b){return b.duration-a.duration});
    var marks=(performance.getEntriesByType&&performance.getEntriesByType("mark")||[]).filter(function(e){return /^(coco_|eterna_|family_)/.test(e.name)}).map(function(e){return{name:e.name,startTime:Math.round(e.startTime)}});
    var measures=(performance.getEntriesByType&&performance.getEntriesByType("measure")||[]).filter(function(e){return /^(coco_|eterna_|family_)/.test(e.name)}).map(function(e){return{name:e.name,duration:Math.round(e.duration)}});
    var card=familyCardNode(),legalCount=card?card.querySelectorAll(".eternaLegalV16058").length:0;
    return{
      version:"160.77-runtime-loop-guard",
      desktopSafari:DESKTOP_SAFARI,
      navigation:nav?{domInteractive:Math.round(nav.domInteractive),domComplete:Math.round(nav.domComplete),loadEventEnd:Math.round(nav.loadEventEnd),type:nav.type}:null,
      resources:{count:resources.length,slowest:resources.slice(0,12)},
      family:{active:familyLifecycle.active,settled:familyLifecycle.settled,legalNodes:legalCount,canonicalLegal:!!canonicalLegalNode(card)},
      knownRuntime:{bootstrapMutationObservers:1,legacyObserverGuard:legacyObserverGuardInstalled,eternaChatObserver:root.ETERNA_EXPERIENCE_V16049?1:0,familyLegalPolling:0,familyLayoutPolling:0,nameRetryChain:0,progressRetryChain:0,externalTelemetry:false},
      marks:marks,
      measures:measures,
      longTasks:longTasks.slice()
    }
  }

  var perfApi=Object.freeze({startDiagnostics:startLongTaskDiagnostics,stopDiagnostics:stopLongTaskDiagnostics,diagnostics:diagnostics});
  root.CocoPerformanceV16077=perfApi;
  root.CocoPerformanceV16076=perfApi;
  root.CocoPerformanceV16074=perfApi;
  root.CocoPerformanceV16072=perfApi;
  root.CocoRuntimeStabilityV16077=Object.freeze({
    version:"160.77-runtime-loop-guard",
    arcadeSessionBridge:typeof root.arcadeSession==="function",
    rankingBadgeGuard:true,
    legacyObserverGuard:true,
    dailyCanPlayGuard:true,
    audit:function(){
      installDailyCanPlayGuard();
      return{
        arcadeSessionBridge:typeof root.arcadeSession==="function",
        stabilizedBadges:document.querySelectorAll("#cocoApp .cocoLigaBadge[data-coco-stable-inner-html='16076']").length,
        legacyObserverGuardInstalled:legacyObserverGuardInstalled,
        legacyObserverInstances:legacyObserverInstances,
        legacyObserverDeliveries:legacyObserverDeliveries,
        legacyObserverIgnored:legacyObserverIgnored,
        dailyGuardInstalled:dailyGuardInstalled,
        dailyGuardCalls:dailyGuardCalls,
        dailyGuardNativeCalls:dailyGuardNativeCalls,
        dailyCacheEntries:dailyCanPlayCache.size,
        dailyInflight:dailyCanPlayInFlight.size,
        trueFalseMixInstalled:trueFalseMixInstalled,
        gameOrderRuns:gameOrderRuns,
        familyPolishRuns:familyPolishRuns,
        suggestionPlacementRuns:suggestionPlacementRuns,
        gameReportRenderRuns:gameReportRenderRuns,
        catalogFinalizeRuns:catalogFinalizeRuns,
        catalogNoopRuns:catalogNoopRuns,
        homeFreemiumRuns:homeFreemiumRuns,
        legacyGamesHeaderRemovals:legacyGamesHeaderRemovals,
        reportKit:!!root.CocoFamilyReportKitV16084
      }
    }
  });
  root.CocoRuntimeStabilityV16076=root.CocoRuntimeStabilityV16076||root.CocoRuntimeStabilityV16077;

  installEternaDemandLoader();
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){installDailyCanPlayGuard();initial();observe()},{once:true});
  else{installDailyCanPlayGuard();initial();observe()}
})(window);
