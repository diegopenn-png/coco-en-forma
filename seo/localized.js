// Each language URL is complete HTML; JavaScript only improves the language menu.
(() => {
  'use strict';
  const language = document.body.dataset.cocoLandingLocale;
  if (language) {
    try { localStorage.setItem('coco.language.v1', language); } catch {}
  }
  const copy = document.querySelector('[data-copy-game]');
  if (copy) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      const url = document.querySelector('link[rel=canonical]').href;
      const status = document.querySelector('[data-copy-status]');
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = copy.dataset.copied;
      } catch {
        let field = status.querySelector('input');
        if (!field) {
          field = document.createElement('input');
          field.className = 'copy-fallback';
          field.readOnly = true;
          field.setAttribute('aria-label',copy.textContent);
          status.append(field);
        }
        field.value = url; field.focus(); field.select();
      }
    });
  }
  const menu = document.querySelector('#landing-language');
  menu?.addEventListener('change', () => {
    const destination = new URL(menu.value, location.origin);
    if (destination.origin === location.origin) location.assign(destination.href);
  });
})();


// Public localized landings: top account access, translated and without credentials in HTML.
// The account is optional; the games remain free. Reuses Coco's verified auth UI.
(function(){
  "use strict";
  var labels={
    es:["Tu cuenta Coco","Los juegos son gratis. La cuenta es opcional; menores con un adulto.","Crear usuario y contraseña","Entrar con correo y contraseña"],
    en:["Your Coco account","Games are always free. An account is optional; children with an adult.","Create account and password","Sign in with email and password"],
    de:["Dein Coco-Konto","Alle Spiele sind kostenlos. Ein Konto ist optional; Kinder mit Begleitung.","Konto und Passwort erstellen","Mit E-Mail und Passwort anmelden"],
    nl:["Je Coco-account","Alle spellen blijven gratis. Een account is optioneel; kinderen met een volwassene.","Account en wachtwoord aanmaken","Inloggen met e-mail en wachtwoord"],
    fr:["Votre compte Coco","Tous les jeux sont gratuits. Le compte est facultatif; mineurs accompagnés.","Créer un compte et un mot de passe","Connexion par e-mail et mot de passe"],
    it:["Il tuo account Coco","Tutti i giochi sono gratuiti. L'account è facoltativo; minori con un adulto.","Crea account e password","Accedi con e-mail e password"],
    pl:["Twoje konto Coco","Wszystkie gry są bezpłatne. Konto jest opcjonalne; dzieci z opiekunem.","Utwórz konto i hasło","Zaloguj się e-mailem i hasłem"],
    uk:["Ваш обліковий запис Coco","Усі ігри безкоштовні. Обліковий запис необов'язковий; дітям потрібен дорослий.","Створити обліковий запис і пароль","Увійти з електронною поштою і паролем"],
    ru:["Ваш аккаунт Coco","Все игры бесплатны. Аккаунт необязателен; детям нужен взрослый.","Создать аккаунт и пароль","Войти по почте и паролю"],
    "zh-hans":["你的 Coco 账户","所有游戏始终免费。注册为自愿选择，未成年人须由成年人陪同。","创建账户和密码","使用邮箱和密码登录"],
    ar:["حسابك في Coco","جميع الألعاب مجانية. إنشاء الحساب اختياري، ويجب أن يرافق القاصرين شخص بالغ.","إنشاء حساب وكلمة مرور","الدخول بالبريد وكلمة المرور"],
    sv:["Ditt Coco-konto","Alla spel är gratis. Ett konto är valfritt; barn med en vuxen.","Skapa konto och lösenord","Logga in med e-post och lösenord"],
    fi:["Oma Coco-tilisi","Kaikki pelit ovat ilmaisia. Tili on vapaaehtoinen; lapsille aikuisen tuki.","Luo tili ja salasana","Kirjaudu sähköpostilla ja salasanalla"],
    nb:["Din Coco-konto","Alle spill er gratis. Konto er valgfritt; barn med en voksen.","Opprett konto og passord","Logg inn med e-post og passord"],
    da:["Din Coco-konto","Alle spil er gratis. Konto er frivilligt; børn med en voksen.","Opret konto og adgangskode","Log ind med e-mail og adgangskode"]
  };
  function add(){
    if(!document.body||document.querySelector("[data-coco-account-access]"))return;
    var lang=String(document.body.dataset.cocoLandingLocale||document.documentElement.lang||"es").toLowerCase();
    var t=labels[lang]||labels[lang.split("-")[0]]||labels.es;
    var css="/assets/styles/coco-account-access-v1.css";
    if(!document.querySelector('link[href="'+css+'"]')){
      var link=document.createElement("link");link.rel="stylesheet";link.href=css;document.head.appendChild(link);
    }
    var bar=document.createElement("section");bar.className="coco-account-access";bar.setAttribute("data-coco-account-access","");
    bar.setAttribute("aria-label",t[0]);
    var inner=document.createElement("div");inner.className="coco-account-access__inner";
    var desc=document.createElement("div");desc.className="coco-account-access__description";
    var strong=document.createElement("strong");strong.textContent=t[0];
    var detail=document.createElement("span");detail.textContent=t[1];
    desc.appendChild(strong);desc.appendChild(detail);
    var actions=document.createElement("nav");actions.className="coco-account-access__actions";actions.setAttribute("aria-label",t[0]);
    var common="&lang="+encodeURIComponent(lang)+"&utm_source=coco_landing_"+encodeURIComponent(lang)+"&utm_medium=organic";
    [[t[2],"/?coco_registro=1"+common],[t[3],"/?coco_acceso=1"+common]].forEach(function(pair){
      var a=document.createElement("a");a.href=pair[1];a.textContent=pair[0];actions.appendChild(a);
    });
    inner.appendChild(desc);inner.appendChild(actions);bar.appendChild(inner);
    document.body.insertBefore(bar,document.body.firstChild);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add,{once:true});else add();
})();
