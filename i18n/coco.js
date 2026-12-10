(function () {
  'use strict';
  const languages = {
    es: 'Español', en: 'English', de: 'Deutsch', nl: 'Nederlands', fr: 'Français',
    it: 'Italiano', pl: 'Polski', uk: 'Українська', ru: 'Русский',
    'zh-Hans': '简体中文', ar: 'العربية', sv: 'Svenska', fi: 'Suomi',
    nb: 'Norsk bokmål', da: 'Dansk'
  };
  const label = { es:'Idioma', en:'Language', de:'Sprache', nl:'Taal', fr:'Langue',
    it:'Lingua', pl:'Język', uk:'Мова', ru:'Язык', 'zh-Hans':'语言', ar:'اللغة',
    sv:'Språk', fi:'Kieli', nb:'Språk', da:'Sprog' };
  const storageKey = 'coco.language.v1';
  const base = new URL('./', document.currentScript.src);
  const packs = new Map([['es', Promise.resolve({strings:{}})]]);
  const select = document.createElement('select');
  const bar = document.createElement('div');
  const sources = new WeakMap();
  let current = 'es', activePack = {strings:{}}, generation = 0;

  function supported(value) {
    const code = String(value || '').toLowerCase().split('-')[0];
    if (code === 'zh') return 'zh-Hans';
    if (code === 'no') return 'nb';
    return Object.hasOwn(languages, code) ? code : null;
  }
  function pinDigits(value) {
    // Use the same four digits for input from Arabic, Persian and full-width keyboards.
    return String(value || '').replace(/[٠-٩۰-۹０-９]/g, digit => {
      const point = digit.charCodeAt(0);
      const zero = point >= 0xff10 ? 0xff10 : point >= 0x06f0 ? 0x06f0 : 0x0660;
      return String(point - zero);
    }).replace(/\D/g, '');
  }
  function stored() {
    try { return supported(localStorage.getItem(storageKey)); } catch { return null; }
  }
  const properNames = new Set(['Coco en Forma','Eterna','Stripe','GitHub','Supabase','OpenAI','Cloudflare','iPhone','iPad','Android','3. Coco en Forma','4. Eterna','© 2026 Coco en Forma · Diego Hernán Pennise ·']);
  function message(source, args) {
    const accountIndex=accountMessages.es.indexOf(source);
    if(accountIndex!==-1)return accountMessages[current][accountIndex];
    const menuIndex=playerTitles.es.indexOf(source);
    if(menuIndex!==-1)return playerTitles[current][menuIndex];
    if (properNames.has(source)) return source;
    if (document.body?.hasAttribute('data-coco-shop-terms') && Object.hasOwn(activePack.strings,'3D · '+source)) return activePack.strings['3D · '+source];
    const chess = document.body?.hasAttribute('data-coco-chess') && activePack.chess;
    const template = chess && Object.hasOwn(chess,source) ? chess[source]
      : Object.hasOwn(activePack.strings,source) ? activePack.strings[source] : source;
    return args ? template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(args, key) ? String(args[key]) : match) : template;
  }
  // Account confirmation guidance uses the active locale without relying on downloaded message text.
  const accountMessages = {
    "es": [
      "Cuenta creada. Antes de entrar, confirma tu correo con el enlace del mensaje de Coco en Forma. Revisa también la carpeta de spam.",
      "Cuenta creada. Antes de entrar, el padre, madre o tutor debe confirmar su correo con el enlace del mensaje de Coco en Forma. Revisa también la carpeta de spam.",
      "Tu correo todavía no está confirmado. Abre el mensaje de Coco en Forma y pulsa «Confirmar mi cuenta». Revisa también la carpeta de spam.",
      "Espera antes de solicitar otro correo",
      "Por ahora no se puede enviar otro correo. Espera antes de volver a intentarlo. Si sigue ocurriendo, contacta con info@cocoenforma.com."
    ],
    "en": [
      "Account created. Before signing in, confirm your email using the link in the message from Coco en Forma. Check your spam folder too.",
      "Account created. Before signing in, a parent or guardian needs to confirm their email using the link in the message from Coco en Forma. Check the spam folder too.",
      "Your email has not been confirmed yet. Open the message from Coco en Forma and select “Confirm my account”. Check your spam folder too.",
      "Wait before requesting another email",
      "Another email cannot be sent right now. Wait before trying again. If this keeps happening, contact info@cocoenforma.com."
    ],
    "de": [
      "Konto erstellt. Bestätige vor der Anmeldung deine E-Mail-Adresse über den Link in der Nachricht von Coco en Forma. Schau auch im Spamordner nach.",
      "Konto erstellt. Vor der Anmeldung muss ein Elternteil oder eine erziehungsberechtigte Person die eigene E-Mail-Adresse über den Link in der Nachricht von Coco en Forma bestätigen. Schaut auch im Spamordner nach.",
      "Deine E-Mail-Adresse ist noch nicht bestätigt. Öffne die Nachricht von Coco en Forma und wähle „Mein Konto bestätigen“. Schau auch im Spamordner nach.",
      "Warte, bevor du eine weitere E-Mail anforderst",
      "Im Moment kann keine weitere E-Mail gesendet werden. Warte, bevor du es erneut versuchst. Wenn das Problem weiterhin auftritt, kontaktiere info@cocoenforma.com."
    ],
    "nl": [
      "Account aangemaakt. Bevestig voordat je inlogt je e-mailadres via de link in het bericht van Coco en Forma. Kijk ook in je spammap.",
      "Account aangemaakt. Voordat je kunt inloggen, moet een ouder of voogd het eigen e-mailadres bevestigen via de link in het bericht van Coco en Forma. Kijk ook in de spammap.",
      "Je e-mailadres is nog niet bevestigd. Open het bericht van Coco en Forma en kies ‘Mijn account bevestigen’. Kijk ook in je spammap.",
      "Wacht voordat je nog een e-mail aanvraagt",
      "Er kan nu geen nieuwe e-mail worden verzonden. Wacht voordat je het opnieuw probeert. Blijft dit gebeuren, neem dan contact op via info@cocoenforma.com."
    ],
    "fr": [
      "Compte créé. Avant de te connecter, confirme ton adresse e-mail avec le lien du message de Coco en Forma. Vérifie aussi le dossier des courriers indésirables.",
      "Compte créé. Avant la connexion, un parent ou tuteur doit confirmer son adresse e-mail avec le lien du message de Coco en Forma. Vérifiez aussi le dossier des courriers indésirables.",
      "Ton adresse e-mail n’est pas encore confirmée. Ouvre le message de Coco en Forma et sélectionne « Confirmer mon compte ». Vérifie aussi le dossier des courriers indésirables.",
      "Patiente avant de demander un autre e-mail",
      "Aucun autre e-mail ne peut être envoyé pour le moment. Patiente avant de réessayer. Si le problème persiste, contacte info@cocoenforma.com."
    ],
    "it": [
      "Account creato. Prima di accedere, conferma la tua email tramite il link nel messaggio di Coco en Forma. Controlla anche la cartella spam.",
      "Account creato. Prima di accedere, un genitore o tutore deve confermare la propria email tramite il link nel messaggio di Coco en Forma. Controllate anche la cartella spam.",
      "La tua email non è ancora confermata. Apri il messaggio di Coco en Forma e seleziona «Conferma il mio account». Controlla anche la cartella spam.",
      "Attendi prima di richiedere un’altra email",
      "Al momento non è possibile inviare un’altra email. Attendi prima di riprovare. Se il problema persiste, contatta info@cocoenforma.com."
    ],
    "pl": [
      "Konto zostało utworzone. Przed zalogowaniem potwierdź adres e-mail za pomocą linku w wiadomości od Coco en Forma. Sprawdź też folder spam.",
      "Konto zostało utworzone. Przed zalogowaniem rodzic lub opiekun musi potwierdzić swój adres e-mail za pomocą linku w wiadomości od Coco en Forma. Sprawdźcie też folder spam.",
      "Twój adres e-mail nie został jeszcze potwierdzony. Otwórz wiadomość od Coco en Forma i wybierz „Potwierdź moje konto”. Sprawdź też folder spam.",
      "Poczekaj, zanim poprosisz o kolejną wiadomość",
      "Nie można teraz wysłać kolejnej wiadomości e-mail. Poczekaj przed ponowną próbą. Jeśli problem się powtarza, napisz na info@cocoenforma.com."
    ],
    "uk": [
      "Обліковий запис створено. Перед входом підтвердь свою електронну адресу за посиланням у листі від Coco en Forma. Перевір також папку зі спамом.",
      "Обліковий запис створено. Перед входом один із батьків або опікун має підтвердити свою електронну адресу за посиланням у листі від Coco en Forma. Перевірте також папку зі спамом.",
      "Твою електронну адресу ще не підтверджено. Відкрий лист від Coco en Forma і натисни «Підтвердити обліковий запис». Перевір також папку зі спамом.",
      "Зачекай, перш ніж запитувати ще один лист",
      "Зараз неможливо надіслати ще один лист. Зачекай перед повторною спробою. Якщо проблема повторюється, напиши на info@cocoenforma.com."
    ],
    "ru": [
      "Учётная запись создана. Перед входом подтверди свою электронную почту по ссылке в письме от Coco en Forma. Проверь также папку со спамом.",
      "Учётная запись создана. Перед входом родитель или опекун должен подтвердить свою электронную почту по ссылке в письме от Coco en Forma. Проверьте также папку со спамом.",
      "Твоя электронная почта ещё не подтверждена. Открой письмо от Coco en Forma и нажми «Подтвердить учётную запись». Проверь также папку со спамом.",
      "Подожди, прежде чем запрашивать ещё одно письмо",
      "Сейчас невозможно отправить ещё одно письмо. Подожди перед повторной попыткой. Если проблема повторяется, напиши на info@cocoenforma.com."
    ],
    "zh-Hans": [
      "账号已创建。登录前，请通过 Coco en Forma 邮件中的链接验证你的邮箱。也请检查垃圾邮件文件夹。",
      "账号已创建。登录前，父母或监护人需要通过 Coco en Forma 邮件中的链接验证自己的邮箱。也请检查垃圾邮件文件夹。",
      "你的邮箱尚未验证。请打开 Coco en Forma 的邮件，点击“验证我的账号”。也请检查垃圾邮件文件夹。",
      "请稍候再申请发送邮件",
      "目前无法再发送邮件。请稍候重试。如果问题仍然存在，请联系 info@cocoenforma.com。"
    ],
    "ar": [
      "تم إنشاء الحساب. قبل تسجيل الدخول، أكّد بريدك الإلكتروني عبر الرابط في رسالة Coco en Forma. تحقق أيضًا من مجلد الرسائل غير المرغوب فيها.",
      "تم إنشاء الحساب. قبل تسجيل الدخول، يجب على أحد الوالدين أو الوصي تأكيد بريده الإلكتروني عبر الرابط في رسالة Coco en Forma. تحققوا أيضًا من مجلد الرسائل غير المرغوب فيها.",
      "لم يتم تأكيد بريدك الإلكتروني بعد. افتح رسالة Coco en Forma واضغط على «تأكيد حسابي». تحقق أيضًا من مجلد الرسائل غير المرغوب فيها.",
      "انتظر قبل طلب رسالة بريد إلكتروني أخرى",
      "لا يمكن إرسال رسالة بريد إلكتروني أخرى حاليًا. انتظر قبل المحاولة مجددًا. إذا استمرت المشكلة، تواصل عبر info@cocoenforma.com."
    ],
    "sv": [
      "Kontot har skapats. Bekräfta din e-postadress via länken i meddelandet från Coco en Forma innan du loggar in. Kontrollera även skräpposten.",
      "Kontot har skapats. Innan du loggar in behöver en förälder eller vårdnadshavare bekräfta sin e-postadress via länken i meddelandet från Coco en Forma. Kontrollera även skräpposten.",
      "Din e-postadress har inte bekräftats än. Öppna meddelandet från Coco en Forma och välj ”Bekräfta mitt konto”. Kontrollera även skräpposten.",
      "Vänta innan du begär ett nytt mejl",
      "Det går inte att skicka ett nytt mejl just nu. Vänta innan du försöker igen. Om problemet kvarstår, kontakta info@cocoenforma.com."
    ],
    "fi": [
      "Tili on luotu. Vahvista sähköpostiosoitteesi Coco en Forman viestissä olevasta linkistä ennen kirjautumista. Tarkista myös roskapostikansio.",
      "Tili on luotu. Ennen kirjautumista vanhemman tai huoltajan on vahvistettava oma sähköpostiosoitteensa Coco en Forman viestissä olevasta linkistä. Tarkistakaa myös roskapostikansio.",
      "Sähköpostiosoitettasi ei ole vielä vahvistettu. Avaa Coco en Forman viesti ja valitse ”Vahvista tilini”. Tarkista myös roskapostikansio.",
      "Odota ennen uuden sähköpostin pyytämistä",
      "Uutta sähköpostia ei voi lähettää juuri nyt. Odota ennen uutta yritystä. Jos ongelma jatkuu, ota yhteyttä osoitteeseen info@cocoenforma.com."
    ],
    "nb": [
      "Kontoen er opprettet. Bekreft e-postadressen din via lenken i meldingen fra Coco en Forma før du logger inn. Sjekk også søppelposten.",
      "Kontoen er opprettet. Før du logger inn, må en forelder eller foresatt bekrefte sin e-postadresse via lenken i meldingen fra Coco en Forma. Sjekk også søppelposten.",
      "E-postadressen din er ikke bekreftet ennå. Åpne meldingen fra Coco en Forma og velg «Bekreft kontoen min». Sjekk også søppelposten.",
      "Vent før du ber om en ny e-post",
      "Det er ikke mulig å sende en ny e-post akkurat nå. Vent før du prøver igjen. Hvis problemet fortsetter, kontakt info@cocoenforma.com."
    ],
    "da": [
      "Kontoen er oprettet. Bekræft din e-mailadresse via linket i beskeden fra Coco en Forma, før du logger ind. Tjek også spam-mappen.",
      "Kontoen er oprettet. Før du logger ind, skal en forælder eller værge bekræfte sin e-mailadresse via linket i beskeden fra Coco en Forma. Tjek også spam-mappen.",
      "Din e-mailadresse er endnu ikke bekræftet. Åbn beskeden fra Coco en Forma, og vælg »Bekræft min konto«. Tjek også spam-mappen.",
      "Vent, før du beder om en ny e-mail",
      "Der kan ikke sendes en ny e-mail lige nu. Vent, før du prøver igen. Hvis problemet fortsætter, så kontakt info@cocoenforma.com."
    ]
  };
  const playerTitles = {
    es:['Mis retos','Mis tarjetas','Mi clasificación','Impresiones 3D'],
    en:['My challenges','My cards','My ranking','3D prints'],
    de:['Meine Herausforderungen','Meine Karten','Meine Platzierung','3D-Drucke'],
    nl:['Mijn uitdagingen','Mijn kaarten','Mijn positie','3D-prints'],
    fr:['Mes défis','Mes cartes','Mon classement','Impressions 3D'],
    it:['Le mie sfide','Le mie carte','La mia classifica','Stampe 3D'],
    pl:['Moje wyzwania','Moje karty','Moje miejsce w rankingu','Wydruki 3D'],
    uk:['Мої виклики','Мої картки','Мій рейтинг','3D-друк'],
    ru:['Мои испытания','Мои карточки','Мой рейтинг','3D-печать'],
    'zh-Hans':['我的挑战','我的卡片','我的排名','3D 打印作品'],
    ar:['تحدياتي','بطاقاتي','ترتيبي','مطبوعات ثلاثية الأبعاد'],
    sv:['Mina utmaningar','Mina kort','Min placering','3D-utskrifter'],
    fi:['Omat haasteet','Omat kortit','Oma sijoitus','3D-tulosteet'],
    nb:['Mine utfordringer','Mine kort','Min plassering','3D-utskrifter'],
    da:['Mine udfordringer','Mine kort','Min placering','3D-print']
  };
  const playerMenuOrder = ['challenges','cards','ranking','prints'];
  function schoolYear(value) {
    // Translate the configured Spanish stages, preserving custom school descriptions.
    const standard = /^(?:Infantil · (?:0–2|[345]) años|[1-6]º de Primaria|[1-4]º de ESO|[12]º de Bachillerato|Curso no indicado)$/u;
    return standard.test(value) ? message(value) : value;
  }
  const reportScope = '[data-family-integral-report],.cocoV16083ReportBody,.cocoReportDocument';
  const reportSkills = ['Cálculo y patrones','Memoria','Atención y estrategia','Rapidez con precisión','Lenguaje','Percepción y coordinación'];
  // Historical academic records keep their original labels. Only look up recognised
  // curriculum terms, so custom subjects and student names retain their spelling.
  const reportAliases = {
    'multiplicacion':'multiplicaciones','divisiones':'division','sumas':'suma','restas':'resta',
    'suma de fracciones con denominadores distintos':'suma de fracciones con distinto denominador',
    'suma de fracciones con diferentes denominadores':'suma de fracciones con distinto denominador',
    'resta de fracciones con denominadores distintos':'resta de fracciones con distinto denominador',
    'resta de fracciones con diferentes denominadores':'resta de fracciones con distinto denominador',
    'capitales europeas':'capitales de europa'
  };
  function reportTerm(source,subject=false) {
    const terms=activePack.reportTerms;
    if(!terms)return message(source);
    const key=source.trim().toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ');
    const table=key.match(/^tabla (?:de multiplicar )?(?:del? |de el )?(\d+)$/u);
    if(table && terms['tabla del {n}'])return terms['tabla del {n}'].replace('{n}',Number(table[1]).toLocaleString(current));
    const course=subject && key.match(/^(.+) (i{1,3}|iv)$/u);
    if(course && Object.hasOwn(terms,course[1]))return terms[course[1]]+' '+course[2].toUpperCase();
    const label=subject && key==='volumen'?'volumen (asignatura)':Object.hasOwn(reportAliases,key)?reportAliases[key]:key;
    return Object.hasOwn(terms,label)?terms[label]:message(source);
  }
  function reportStatistic(key) {
    const number = value => Number(value).toLocaleString(current);
    const count = key.match(/^(?:(.+?) · )?(\d+) (interacción|interacciones|observación|observaciones)$/u);
    if (count) {
      const label = message(count[3].startsWith('inter') ? 'Interacciones' : 'Observaciones');
      return (count[1] ? reportTerm(count[1],true)+' · ' : '') + label + ': '+number(count[2]);
    }
    const ratio = key.match(/^(\d+)\/(\d+)$/);
    if (ratio) return number(ratio[1])+'/'+number(ratio[2]);
    if (/^\d+%$/.test(key)) return new Intl.NumberFormat(current,{style:'percent'}).format(Number(key.slice(0,-1))/100);
    if (/^\d+$/.test(key)) return number(key);
    return null;
  }
  function reportSkill(value) {
    return message(reportSkills.find(s => s.toLowerCase() === value) || value);
  }
  function reportPhrase(key, element) {
    const templates = [
      ['Más avance en: ', 'Más avance en: {topic}'],
      ['Practicar: ', 'Practicar: {topic}'],
      ['Se desenvuelve mejor en ', 'Se desenvuelve mejor en {topic}']
    ];
    for (const [prefix, template] of templates) {
      if (key.startsWith(prefix)) return message(template,{topic:reportTerm(key.slice(prefix.length))});
    }
    const score = key.match(/^Señal observada · (\d+)\/100$/);
    if (score) return message('Señal observada · {score}/100',{score:Number(score[1]).toLocaleString(current)});
    const training = key.match(/^Con Coco ha entrenado (.+?)\.(?: (.*))?$/);
    if (training) {
      // Some skill names contain “y”, so recognise the full names before reading separators.
      let remaining = training[1];
      const skills = [];
      while (remaining) {
        const skill = reportSkills.find(name => remaining.startsWith(name.toLowerCase()));
        if (!skill) break;
        skills.push(message(skill));
        remaining = remaining.slice(skill.length).replace(/^(?:, | y )/,'');
      }
      if (!remaining && skills.length) {
        const sentence = message('Habilidades practicadas: {skills}.',{skills:new Intl.ListFormat(current).format(skills)});
        return training[2] ? sentence+' '+message(training[2]) : sentence;
      }
    }
    const alternate = key.match(/^Puede alternar (.+?) con (.+?) en días distintos\.$/);
    if (alternate) return message('Practicar en días distintos: {a} / {b}.',{a:reportSkill(alternate[1]),b:reportSkill(alternate[2])});
    const summary = key.match(/^Ha trabajado (.+?)(\. Solo valoramos los conceptos con al menos dos interacciones; el resto se muestra como actividad, sin inventar conclusiones\.|, pero todavía necesitamos más de una interacción sobre un mismo concepto antes de sacar conclusiones\.)$/);
    if (summary) {
      const recorded = element?.getAttribute('data-coco-report-subjects');
      const topics = recorded ? JSON.parse(recorded) : summary[1].split(', ');
      const list = new Intl.ListFormat(current).format(topics.map(topic => reportTerm(topic,true)));
      const guidance = summary[2].startsWith(',')
        ? 'Todavía hace falta repetir un mismo concepto para valorar el progreso.'
        : 'Solo se valoran conceptos con al menos dos interacciones. El resto figura como actividad.';
      return message('Se ha practicado: {topics}.',{topics:list})+' '+message(guidance);
    }
    return key;
  }
  function gamePhrase(key, element) {
    const number = value => Number(value).toLocaleString(current);
    const difficulty = key.match(/^(Fácil|Medio|Difícil) · (\d+)(?:×(\d+)| parejas)$/u);
    if (difficulty) {
      const size=difficulty[3] ? number(difficulty[2])+'×'+number(difficulty[3]) : message('{n} parejas',{n:number(difficulty[2])});
      return message(difficulty[1])+' · '+size;
    }
    if (element?.closest('.enunciado')) {
      if (key.endsWith(':')) {
        const label = key.slice(0,-1);
        const complete = label.match(/^Completa hasta (\d+)$/u);
        return (complete ? message('Completa hasta')+' '+number(complete[1]) : message(label))+':';
      }
      if (/^\d+ (?:millares|centenas|decenas|unidades)(?: \+ \d+ (?:millares|centenas|decenas|unidades))*$/u.test(key)) {
        return key.split(' + ').map(part=>{
          const [n,unit]=part.split(' ');
          return number(n)+' × '+number({millares:1000,centenas:100,decenas:10,unidades:1}[unit]);
        }).join(' + ');
      }
    }
    const bead = key.match(/^Cuenta inferior (\d+): vale uno$/u);
    if (bead) return message('Cuenta inferior {n}: vale uno',{n:number(bead[1])});
    const step = key.match(/^(PASO|ACTIVIDAD|RETO DE MEMORIA|MICRODESAFÍO) (\d+) DE (\d+)$/iu);
    if (step) {
      const n=number(step[2]),total=number(step[3]);
      const label={'ACTIVIDAD':'Actividad','RETO DE MEMORIA':'Reto de memoria','MICRODESAFÍO':'Microdesafío'}[step[1].toUpperCase()];
      return label ? message(label)+' · '+n+'/'+total : message('Paso {n} de {total}',{n,total});
    }
    const scene = key.match(/^ESCENARIO: (.+)$/u);
    if (scene) return message('Escenario')+': '+message(scene[1][0]+scene[1].slice(1).toLocaleLowerCase('es').replace(/\bcoco\b/gu,'Coco'));
    const differences = key.match(/^Encuentra (\d+) diferencias$/u);
    if (differences) return message('Encuentra {n} diferencias',{n:number(differences[1])});
    const variant=key.match(/^· combinación (\d+)\/(\d+) · (\d+) segundos\.$/iu);
    if (variant) return '· '+message('Combinación')+' '+number(variant[1])+'/'+number(variant[2])+' · '+new Intl.NumberFormat(current,{style:'unit',unit:'second',unitDisplay:'long'}).format(Number(variant[3]))+'.';
    const calculation=key.match(/^Comprueba esta operación: ([\d\s+×÷−=.,-]+)\.$/u);
    if (calculation) return message('Comprueba esta operación: {formula}.',{formula:calculation[1]});
    const result=key.match(/^El resultado correcto es (-?\d+)\.$/u);
    if(result)return message('El resultado correcto es {n}.',{n:number(result[1])});
    const monthNames='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
    const month=name=>new Intl.DateTimeFormat(current,{month:'long',timeZone:'UTC'}).format(Date.UTC(2024,monthNames.indexOf(name),15));
    if (element?.closest('[data-coco-playing="tiempo"]')) {
      if (monthNames.includes(key)) return month(key);
      const gap=key.match(/^¿Qué mes va entre (\w+) y (\w+)\?$/u);
      if (gap && monthNames.includes(gap[1]) && monthNames.includes(gap[2])) return message('¿Qué mes va entre {a} y {b}?',{a:month(gap[1]),b:month(gap[2])});
      const mid=key.match(/^El mes intermedio es (\w+)\.$/u);
      if (mid && monthNames.includes(mid[1])) return message('El mes intermedio es {month}.',{month:month(mid[1])});
    }
    const streak=key.match(/^(Básico|Intermedio|Avanzado) · RACHA (\d+)$/u);
    if(streak)return message(streak[1])+' · '+message('Racha')+' '+number(streak[2]);
    const fraction=key.match(/^(Verdadero o falso) · (\d+)\/(\d+)$/u);
    if(fraction)return message(fraction[1])+' · '+number(fraction[2])+'/'+number(fraction[3]);
    const tier = key.match(/^Nivel (\d+) · (\d+) tipos de reto$/u);
    if (tier) return message('Nivel')+' '+number(tier[1])+' · '+message('{n} tipos de reto',{n:number(tier[2])});
    const place = key.match(/^Coloca (portaaviones|crucero|fragata|submarino|patrullero): toca su primera casilla\.$/u);
    if (place) return message('Coloca {ship}: toca su primera casilla.',{ship:message(place[1][0].toUpperCase()+place[1].slice(1))});
    const count = key.match(/^(\d+) (casillas|disparos)$/u);
    if (count) return message('{n} '+count[2],{n:number(count[1])});
    const target = key.match(/^(Objetivo:|Disparar a) ([A-J](?:10|[1-9]))$/u);
    if (target) return target[1]==='Objetivo:' ? message('Objetivo')+': '+target[2] : message('Disparar a {cell}',{cell:target[2]});
    const face = ['unos','doses','treses','cuatros','cincos','seises'].indexOf(key.replace(/^Suma de los /u,''));
    if (face >= 0) return message('Suma de los {face}',{face:number(face+1)});
    const filled = key.match(/^(\d+) de (\d+) casillas$/u);
    if (filled) return message('{n} casillas',{n:number(filled[1])+'/'+number(filled[2])});
    const points = key.match(/^(\d+) (?:pts|puntos)( · (\d+)\/(\d+))?$/u);
    if (points) return message('Puntos')+': '+number(points[1])+(points[2]?' · '+number(points[3])+'/'+number(points[4]):'');
    const dieValue = key.match(/^Dado: (—|\d+)$/u);
    if (dieValue) return message('Dado')+': '+(dieValue[1]==='—'?'—':number(dieValue[1]));
    const log = key.match(/^(.+) · tirada (\d+): ([1-6](?: · [1-6]){4})$/u);
    if (log) return log[1]+' · '+message('Tirada')+' '+number(log[2])+': '+log[3].split(' · ').map(number).join(' · ');
    const draw = key.match(/^(.+) saca (\d+) en el sorteo\.$/u);
    if (draw) return message('{name} saca {n} en el sorteo.',{name:draw[1],n:number(draw[2])});
    if (element?.matches('#turn,#turnTitle,#scoreTitle')) {
      const mine = key.match(/^(.+), te toca$/u);
      if (mine) return message('{name}, te toca',{name:mine[1]});
      if (key.startsWith('Turno de ')) return message('Turno de {name}',{name:key.slice(9).replace(/\.$/u,'')});
      if (key.startsWith('Planilla de ')) return message('Planilla de {name}',{name:key.slice(11)});
    }
    const question = key.match(/^Frase (\d+) de (\d+)$/);
    if (question) return message('Frase {n} de {total}',{n:number(question[1]),total:number(question[2])});
    const answered = key.match(/^(\d+) respondidas$/);
    if (answered) return message('Respuestas: {n}',{n:number(answered[1])});
    const die = key.match(/^Dado (\d+)(?:: (\d+))?(, guardado)?$/);
    if (die) return [message('Dado {n}',{n:number(die[1])}),die[2] && number(die[2]),die[3] && message('Dado guardado')].filter(Boolean).join(' · ');
    const round = key.match(/^(Ronda|Tirada) (\d+) de (\d+)$/i);
    if (round) return message(round[1].toLowerCase() === 'ronda' ? 'Ronda {n} de {total}' : 'Tirada {n} de {total}',{n:number(round[2]),total:number(round[3])});
    const roll = key.match(/^Volver a tirar (\d+) dados?$/);
    if (roll) return message('Dados que volver a tirar: {n}',{n:number(roll[1])});
    const lobby = key.match(/^(\d+) de (\d+) jugadores · Mínimo (\d+)$/);
    if (lobby) return message('Jugadores: {n}/{total} · Mínimo {min}',{n:number(lobby[1]),total:number(lobby[2]),min:number(lobby[3])});
    return key;
  }
  function compileAssessmentTemplates(templates) {
    return Object.entries(templates||{}).map(([source,translation])=>{
      const keys=[];
      const parts=source.split(/(\{\w+\})/u).map(part=>{
        if(!part.startsWith('{'))return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        keys.push(part.slice(1,-1));
        return '(.+?)';
      });
      return {expression:new RegExp('^'+parts.join('')+'$','u'),keys,translation};
    });
  }
  // These templates apply only to authored report text. Participant names and
  // notes are outside the translation scope, even if they resemble a type name.
  function assessmentPhrase(source) {
    function value(text) {
      if(/^\d+(?:,\d+)?$/.test(text)) {
        const places=text.includes(',')?text.split(',')[1].length:0;
        return Number(text.replace(',','.')).toLocaleString(current,{minimumFractionDigits:places,maximumFractionDigits:places});
      }
      const numbered=text.match(/^(\d+) · (.+)$/u);
      if(numbered)return value(numbered[1])+' · '+message(numbered[2]);
      const score=text.match(/^(.+?) \((\d+,\d+)\/5\)$/u);
      if(score)return message(score[1])+' ('+value(score[2])+'/5)';
      return message(text);
    }
    for(const {expression,keys,translation} of activePack.assessmentTemplates||[]){
      const match=expression.exec(source);
      if(!match)continue;
      const fields={};
      keys.forEach((key,index)=>{
        const captured=match[index+1];
        fields[key]=key==='names'||key==='scores'
          ? new Intl.ListFormat(current).format(captured.split(', ').map(value)) : value(captured);
      });
      return translation.replace(/\{(\w+)\}/g,(_,key)=>fields[key]);
    }
    const numbered=source.match(/^(\d+) · (.+)$/u);
    if(numbered)return value(source);
    return source;
  }
  function localize(value, report = false, game = false, element) {
    const key = value.trim().replace(/\s+/g, ' ');
    if (element?.closest('#cocoMedOverlay,#cocoMedRankingModal')) {
      const field=key==='Media' && element.matches('.cocoMedTag')?'Dificultad media':key;
      const localized = window.CocoMedLanguage?.text(field,current);
      if (localized && localized !== key) return value.replace(key,()=>localized);
    }
    if (element?.matches('select[data-stage] > option') && element.value) {
      return message('Etapa escolar: '+key);
    }
    if (element?.hasAttribute('data-coco-calculated-age')) {
      const age = key.match(/^(\d+) años?$/u);
      if (age) return new Intl.NumberFormat(current,{style:'unit',unit:'year',unitDisplay:'long'}).format(Number(age[1]));
    }
    if (element?.matches('.carnet .quien .pequeno')) {
      const games = key.match(/^(\d+) partidas? jugadas?$/u);
      if (games) return message('Partidas jugadas: {n}',{n:Number(games[1]).toLocaleString(current)});
    }
    const menu = element?.matches('b') && element.closest('[data-player-menu]');
    if (menu) return playerTitles[current][playerMenuOrder.indexOf(menu.dataset.playerMenu)] || value;
    if (element?.closest('#eternaOverlayV159')) {
      const mode = key.match(/^Modo: (.+)$/u);
      if (mode) return message('Modo')+' · '+message(mode[1]);
      const status = key.split(' · ');
      if (status.length > 1) return status.map(part => message(part)).join(' · ');
    }
    if (element?.closest('.product-card,.detail-layout,.cart-item,#cart-dialog,#toast,#result-count')) {
      const product = key.match(/^Ver (.+)$/u);
      if (product && element.matches('[data-detail]')) return message('Ver {item}',{item:message(product[1])});
      const add = key.match(/^Añadir (.+) a la bolsa$/u);
      if (add) return message('Añadir {item} a la bolsa',{item:message(add[1])});
      const pay = key.match(/^Pagar (.+) →$/u);
      if (pay && element.id==='submit-order') {
        const cents=Number(element.dataset.totalCents);
        const price=Number.isFinite(cents)?new Intl.NumberFormat(current,{style:'currency',currency:'EUR',maximumFractionDigits:cents%100?2:0}).format(cents/100):pay[1];
        return message('Pagar {price} →',{price});
      }
      const quantity = key.match(/^(\d+) (diseño|diseños)$/u);
      if (quantity) return Number(quantity[1]).toLocaleString(current)+' '+message(quantity[2]);
      const added=key.match(/^(.+) añadido a tu bolsa$/u);
      if (added) return message(added[1])+' · '+message('añadido a tu bolsa');
      if (key.endsWith(' · fotografía completa')) return message(key.split(' · ')[0])+' · '+message('Fotografía completa de la pieza.');
    }
    if (activePack.assessmentTemplates && element?.closest('.report')) {
      const phrase=assessmentPhrase(key);
      if(phrase!==key)return value.replace(/\S[\s\S]*\S|\S/,()=>phrase);
    }
    const isSubject = report && element?.matches('.cocoV16083BarLabel span,.cocoV16083Item span,.cocoV16083GroupGrid span');
    let translated = report ? reportStatistic(key) || reportTerm(key,isSubject) : message(key);
    if (translated === key && key.startsWith('Tabla independiente dedicada exclusivamente a ') && key.endsWith('.')) {
      const gameName = key.slice('Tabla independiente dedicada exclusivamente a '.length,-1);
      translated = message('Clasificación')+' · '+message(gameName);
    }
    if (report && translated === key) translated = reportPhrase(key,element);
    if (game && translated === key) translated=gamePhrase(key,element);
    if (translated === key) {
      for (const prefix of ['Inicia sesión con tu cuenta gratuita para abrir ','Inicia sesión para abrir ','Copiar enlace de ']) {
        if (key.startsWith(prefix)) {
          translated = message(prefix+'{game}',{game:message(key.slice(prefix.length))});
          break;
        }
      }
    }
    if (translated === key) {
      const decoration = key.match(/^((?:\p{Extended_Pictographic}|✦)\uFE0F?\s+)(.+)$/u);
      if (decoration) translated = decoration[1]+message(decoration[2]);
    }
    if (translated === key) return value;
    return value.replace(/\S[\s\S]*\S|\S/, () => translated);
  }
  function render(node, slot, read, write) {
    const value = read();
    if (!value || !value.trim()) return;
    let bindings = sources.get(node);
    if (!bindings) { bindings = new Map(); sources.set(node, bindings); }
    const previous = bindings.get(slot);
    const owner = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    const canonical = slot === 'text'
      ? owner?.childNodes.length === 1 && owner.getAttribute('data-coco-source-text')
      : node.getAttribute('data-coco-source-'+slot);
    const source = canonical || (previous && previous.output === value ? previous.source : value);
    const output = current === 'es' ? source : localize(source,Boolean(owner.closest(reportScope)),document.body.dataset.cocoLanguagePage === 'game' || Boolean(owner.closest('[data-coco-playing],.cocoV144Modal')),owner);
    if (value !== output) write(output);
    bindings.set(slot,{source,output});
  }
  function sourceText(node) {
    if (!node) return '';
    if (current === 'es') return node.textContent || '';
    if (node.nodeType === Node.TEXT_NODE) {
      const saved = sources.get(node)?.get('text');
      return saved && node.data === saved.output ? saved.source : node.data;
    }
    return Array.from(node.childNodes).map(sourceText).join('');
  }
  const authored = '.coco-cargando,#rConsentText,#rConsentText a,.cocoLegalResumenRegistro,head title,.cocoFamilyError,[data-family-recover-msg],[data-coco-calculated-age],[data-coco-copy],[data-coco-attrs],.cocoRankingEmpty b,.cocoRankingEmpty span,.cocoRankingSummary span:not([data-coco-number]),[data-ranking-description],.cocoGameRankingShell header span';
  const spanishGames = new Set();
  const staticControls = 'button,label,option[value],legend,summary,nav a,th,h1,h2,h3,h4,[placeholder],[aria-label]';
  // Public editorial pages contain no profile data. In the application only
  // explicitly authored messages and control labels are eligible.
  const privateAreas = '.carnet .quien strong,.cocoV16086ExportIdentity,.cocoV16083Person,[data-player-name],#lobbyPlayers,#winner,#topName,#bottomName,#playingAs,#roomCode,#notes,.chat-message,.eterna-thread,[data-et-name],[data-et-chat],textarea,[contenteditable]:not([contenteditable=false]),[data-coco-verbatim],[data-coco-language-menu],script,style,svg,code,pre,kbd,canvas';
  const publicElements = 'time,div,section,header,aside,caption,article,td,h6,nav,main,figure,.resumen,.alerta,.card,.lead,.note,article.report caption,article.report td,[role=note],[role=status],#notice,#toast,#lastResult,#modalBody,#gameMeta,#levelLabel,a,b,strong,em,i,li,dt,dd,small,span,p,figcaption,footer,title,button,label,option,legend,summary,th,h1,h2,h3,h4,h5,ol,ul,details,img,[aria-label],[placeholder],meta[name="description"],meta[property="og:description"],meta[property="og:title"],meta[property="og:image:alt"],meta[name="twitter:description"],meta[name="twitter:title"]';
  const shellCopy = '.loginCard p,.loginCard .cocoEyebrow,.loginDecorTitle,.retosCard .cocoEyebrow,.cocoDescripcion,.cocoFreemiumV16084 p,.cocoFreemiumV16084 strong,.cocoFamilyHero small,.cocoReportNavigation button,.cocoArcadeProgressMeta span,.cocoFamilyV129 header span,.cocoFamiliaBtn,.cocoFamiliaBtn span,.carnet .quien .pequeno,.carnet .tanteo .pequeno,.coco160904FamilyLoadingCard b,.coco160904FamilyLoadingCard span,.cocoFamilyLoading,#coco-startup-status p';
  const publicHome = ':is(#cocoHomeFinal3,.loginCard,.retosCard,.cocoInstallEntryCard,.cocoFreemiumV16084,#eternaLauncherV159,.cocoGameCard,.cocoMiniJuego,#coco-game-guides)';
  const homeCopy = publicHome+' :is(b,h2,h3,strong,small,p,span,button,a,[aria-label],[alt])';
  const reportCopy = ':is(.cocoFamilyV129,[data-family-integral-report],.cocoV16083ReportBody,.cocoV16083Section,.cocoReportDocument,.rankingTitulo,.rankingNota,.navegacionJugador) :is(h2,h3,h4,b,strong,small,p,span,li,th,button,a)';
  const moduleCopy = ':is(.cocoV144Modal,.cocoArcadeShell) :is(div,p,b,strong,small,span,button,label,legend,select,option[value],h1,h2,h3,h4,h5,figcaption,summary,dt,dd,[aria-label],[title],[placeholder])';
  const gameplayCopy = moduleCopy+',.selloRecomendado,[data-coco-playing] :is(p,small,button,label,legend,h1,h2,h3,h4,strong,b,.instruccion,.pregunta,.textoReto,.aviso,.titulo,.cocoArcadeQuestionTag,.cocoArcadeProgressMeta span,.dato,.tipoSerie,.peso,.comoVa span,.enunciado,[data-col][aria-label])';
  const familySections = ':is(.eternaV16061SubscriptionTop,.cocoFamilyProfileV160100,.eternaV159ParentSettings,.eternaV160FamilyPromo,.eternaV160ExpiredGate) :is(h5,h6,p,div,small,span,b,strong,summary,button,label,[title],[aria-label])';
  const familyAccessCopy = '.eternaLaunchV16068 :is(p,label,button,h2,strong,.eternaLaunchV16068Info,.eternaLaunchV16068Msg)';
  const authBoxes = '.caja:has(#oMail),.caja:has(#rNom),.caja:has(#nPas),.loginCard';
  const authCopy = ['p','label','b','.aviso','small'].map(t => ':is('+authBoxes+') '+t).join(',');
  let watching;
  function each(root,query,callback) {
    if (root.matches?.(query)) callback(root);
    root.querySelectorAll?.(query).forEach(callback);
  }
  function shareUrl(value) {
    const url = new URL(value,location.origin);
    if (current !== 'es' || url.searchParams.has('lang')) url.searchParams.set('lang',current);
    return url.href;
  }
  async function readPack(tag) {
    const isAssessment = document.documentElement.hasAttribute('data-coco-assessment');
    const folders = ['packs'];
    const gameCatalogue = document.documentElement.hasAttribute('data-coco-extra-languages') && ['/', '/index.html'].includes(location.pathname);
    if (gameCatalogue || /^\/(?:games|juego)\/(?:ciudad|generala|naval)\//.test(location.pathname)) folders.push('mesa');
    if (gameCatalogue || ['/juegos/', '/juego/truco/'].includes(location.pathname)) folders.push('truco');
    if (document.documentElement.hasAttribute('data-coco-extra-languages')) folders.push('extra');
    if (isAssessment) folders.push('assessment');
    const loaded = await Promise.all(folders.map(folder=>readLanguageFile(tag,folder)));
    const assessment=loaded.find(pack=>pack.templates);
    return {...loaded[0],strings:Object.assign({},...loaded.map(pack=>pack.strings)),
      assessmentTemplates:assessment && compileAssessmentTemplates(assessment.templates)};
  }
  async function readLanguageFile(tag,folder) {
    const url = new URL(folder+'/'+tag+'.json',base);
    url.searchParams.set('v',folder==='packs'?'20261123-family-report-1':folder==='assessment'?'20261122-2':folder==='mesa'?'20261127-game-guides':'20261126-home-preview');
    // Also works on the first visit before the service worker controls this page.
    let cache;
    try { cache = await window.caches?.open('coco-language-files-v1'); } catch {}
    function validate(pack) {
      if (pack?.locale !== tag || !pack.strings || typeof pack.strings !== 'object') throw Error('invalid locale');
      return pack;
    }
    try {
      const exact = await cache?.match(url);
      if (exact) return validate(await exact.json());
    } catch { /* Invalid or evicted entry: load it again. */ }
    try {
      const response = await fetch(url);
      if (!response.ok) throw Error('locale unavailable');
      const cached = cache && response.clone();
      const pack = validate(await response.json());
      if (cache) try { await cache.put(url,cached); } catch {}
      return pack;
    } catch (error) {
      const response = await cache?.match(url,{ignoreSearch:true});
      if (!response) throw error;
      return validate(await response.json());
    }
  }
  function accountReturn(recovery=false) {
    const url = new URL('/',location.origin);
    if (recovery) url.searchParams.set('coco_recuperar','1');
    url.searchParams.set('lang',current);
    return url.href;
  }
  function gameId(card) {
    if (card.dataset.cocoJuego) return card.dataset.cocoJuego;
    const href = card.querySelector('a[href*="/juego/"]')?.getAttribute('href') || '';
    return href.match(/\/juego\/([^/?#]+)/)?.[1] || '';
  }
  function markGame(card, id) {
    let badge = Array.from(card.children).find(el => el.hasAttribute('data-game-language'));
    if (current === 'es' || !spanishGames.has(id)) { badge?.remove(); return; }
    if (!badge) { badge = document.createElement('small'); badge.setAttribute('data-game-language','es'); card.append(badge); }
    const text = message('Juego en español');
    if (badge.textContent !== text) badge.textContent = text;
  }
  function bannerText(tag, source) {
    const el = document.createElement(tag);
    el.setAttribute('data-coco-copy','');
    // The home renderer clones its decoration. Preserve the authored source in
    // the clone as well, rather than treating its current translation as source.
    el.setAttribute('data-coco-source-text',source);
    el.textContent = source;
    return el;
  }
  function localizeHomeArtwork(root) {
    each(root,'#cocoApp .eternaLauncherVisualFinal3',visual => {
      let art = visual.querySelector(':scope > .cocoLocalizedHero');
      if (current === 'es') {
        if (visual.hasAttribute('data-coco-banner-background')) {
          const value = visual.getAttribute('data-coco-banner-background');
          if (value) visual.style.setProperty('background-image',value,visual.getAttribute('data-coco-banner-background-priority') || '');
          else visual.style.removeProperty('background-image');
          visual.removeAttribute('data-coco-banner-background');
          visual.removeAttribute('data-coco-banner-background-priority');
        }
        art?.remove(); visual.removeAttribute('data-coco-localized-banner');
        return;
      }
      if (!art) {
        art = document.createElement('div'); art.className = 'cocoLocalizedHero';
        const img = document.createElement('img'); img.className = 'cocoLocalizedHeroArt';
        img.src = new URL('../share/premium-v160127/hero-explorer-clean.webp',base);
        img.width = 1200; img.height = 630; img.alt = ''; img.decoding = 'async';
        const caption = document.createElement('div'); caption.setAttribute('data-coco-banner-caption','eterna');
        caption.append(bannerText('b','Juegos para la mente y apoyo escolar'),bannerText('span','Con Coco y Eterna.'));
        art.append(img,caption); visual.append(art);
      }
      if (!visual.hasAttribute('data-coco-banner-background')) {
        visual.setAttribute('data-coco-banner-background',visual.style.getPropertyValue('background-image'));
        visual.setAttribute('data-coco-banner-background-priority',visual.style.getPropertyPriority('background-image'));
      }
      // The late identity stylesheet also declares its Spanish artwork with
      // !important. The inline override keeps that decoration out of every locale.
      visual.style.setProperty('background-image','none','important');
      visual.setAttribute('data-coco-localized-banner','eterna');
    });
    each(root,'#cocoApp .loginDecorStage',stage => {
      // Only the fixed decoration on the access page and its home clone.
      // The actual achievement collection, unlock levels and downloads stay intact.
      if (!stage.querySelector(':scope > .loginPoster')) return;
      let art = stage.querySelector(':scope > .cocoLocalizedPoster');
      if (current === 'es') {
        art?.remove(); stage.removeAttribute('data-coco-localized-banner');
        return;
      }
      if (!art) {
        art = document.createElement('div'); art.className = 'cocoLocalizedPoster';
        const img = document.createElement('img'); img.className = 'cocoLocalizedPosterArt';
        img.src = new URL('../assets/tarjetas/premium-v160127/coco-clean.webp',base);
        img.width = 456; img.height = 608; img.decoding = 'async';
        img.alt = 'Tarjeta Coco: Tu primer gran paso';
        img.setAttribute('data-coco-source-alt',img.alt);
        const caption = document.createElement('div'); caption.setAttribute('data-coco-banner-caption','coco');
        caption.append(bannerText('b','Coco'),bannerText('span','Tu primer gran paso'));
        const header = document.createElement('strong'); header.className = 'cocoRewardHeader';
        art.append(img,header,caption); stage.append(art);
      }
      const header = art.querySelector('.cocoRewardHeader');
      const heading = window.CocoRewardCards?.describe('coco',current)?.header || 'Coco';
      if (header.textContent !== heading) header.textContent = heading;
      // The Spanish image retains its src/srcset/error fallback while hidden;
      // an image error cannot bring its embedded Spanish text back into view.
      stage.setAttribute('data-coco-localized-banner','coco');
    });
  }
  // Keep the original image node and src intact: the identity renderer uses
  // them to recognise cards. Rewriting src would trigger a replacement loop.
  const thumbnailCopy = {"truco":["Truco argentino","Repartir cartas"],"conecta": ["Conecta colores", "Une los colores"], "numeros": ["Une los números", "Traza tu camino"], "calculo": ["Cálculo veloz", "Haz la cuenta"], "palabras": ["Descifra la palabra", "Ordena las letras"], "sopa": ["Sopa de letras", "Encuentra palabras"], "sudoku": ["Sudoku", "Completa el tablero"], "memoria": ["Memoria", "Descubre las parejas"], "series": ["Series lógicas", "Sigue el patrón"], "crucigrama": ["Crucigrama", "Resuelve las pistas"], "tiempo": ["Reto tiempo", "Activa el reloj"], "verdadero": ["Verdadero o falso", "Elige tu respuesta"], "cocomed": ["Coco Med", "Explora la salud"], "futbol": ["Fútbol", "Marca el gol"], "padel": ["Pádel", "Organiza tu partido"], "ajedrez": ["Ajedrez", "Haz tu jugada"], "bank": ["Coco Bank", "Gestiona tu dinero"], "ciudad": ["Coco Ciudad", "Tira el dado"], "generala": ["Coco Generala", "Tira tus dados"], "naval": ["Coco Batalla Naval", "Encuentra la flota"], "eneagrama": ["Coco Eneagrama", "Explora tus tendencias"], "ideas": ["Tu idea cuenta", "Danos una idea"], "hero-explorer-v160129": ["Juegos para la mente y apoyo escolar", "Con Coco y Eterna."]};
  async function thumbnailJpeg(id,tag) {
    const copy=thumbnailCopy[id];
    if(tag!==current || !copy)throw Error('thumbnail unavailable');
    const [title,caption]=copy.map(source=>message(source));
    const art=new Image();
    art.src=new URL('../share/premium-v160126/art/'+id+'.webp',base);
    await art.decode();
    const canvas=document.createElement('canvas');
    canvas.width=1200;canvas.height=630;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(art,0,0,1200,630);
    const shade=ctx.createLinearGradient(0,300,0,630);
    shade.addColorStop(0,'rgba(5,19,40,0)');shade.addColorStop(1,'rgba(5,19,40,.98)');
    ctx.fillStyle=shade;ctx.fillRect(0,300,1200,330);
    ctx.direction=tag==='ar'?'rtl':'ltr';ctx.textAlign='center';ctx.textBaseline='middle';
    function line(text,y,size,color,weight) {
      ctx.font=weight+' '+size+'px system-ui,sans-serif';
      const width=ctx.measureText(text).width;
      if(width>1088)ctx.font=weight+' '+Math.floor(size*1088/width)+'px system-ui,sans-serif';
      ctx.fillStyle=color;ctx.fillText(text,600,y);
    }
    line(title,494,72,'#ffffff','bold');line(caption,573,41,'#ffdb88','600');
    const jpeg=canvas.toDataURL('image/jpeg',.9);
    if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('JPEG export failed');
    return jpeg;
  }
  function localizeThumbnails(root) {
    each(root,'img[src*="/share/premium-v"]',original => {
      if (original.closest('.cocoLocalizedThumbnail')) return;
      const path = new URL(original.getAttribute('src'),document.baseURI).pathname;
      const id = path.split('/').pop().replace(/(?:-720)?\.(?:jpg|webp|png)$/,'');
      const copy = thumbnailCopy[id];
      if (!copy || path.includes('/art/')) return;
      let art = original.nextElementSibling;
      if (!art?.classList.contains('cocoLocalizedThumbnail')) art = null;
      if (current === 'es') {
        if (original.hasAttribute('data-coco-original-thumbnail')) {
          original.style.setProperty('display',original.getAttribute('data-coco-thumbnail-display') || '',original.getAttribute('data-coco-thumbnail-priority') || '');
          original.removeAttribute('data-coco-original-thumbnail');
        }
        art?.remove(); return;
      }
      if (!art) {
        art = document.createElement('span'); art.className = 'cocoLocalizedThumbnail';
        art.setAttribute('data-coco-thumbnail',id);
        const img = document.createElement('img');
        img.src = new URL('../share/premium-v160126/art/'+(id === 'ideas' || id.startsWith('hero-') ? 'conecta' : id)+'.webp',base);
        img.alt = ''; img.width = 1200; img.height = 630;
        img.loading = original.loading || 'lazy'; img.decoding = 'async';
        const caption = document.createElement('span');caption.className='cocoLocalizedThumbnailCopy';
        caption.append(bannerText('strong',copy[0]),bannerText('small',copy[1]));
        art.append(img,caption); original.after(art);
      }
      if (!original.hasAttribute('data-coco-original-thumbnail')) {
        original.setAttribute('data-coco-thumbnail-display',original.style.getPropertyValue('display'));
        original.setAttribute('data-coco-thumbnail-priority',original.style.getPropertyPriority('display'));
      }
      original.style.setProperty('display','none','important');
      original.setAttribute('data-coco-original-thumbnail','');
      // Also translate synchronously when processing only an inserted img;
      // its newly created sibling is outside that refresh subtree.
      art.querySelectorAll('[data-coco-source-text]').forEach(el=>{
        const translated=message(el.getAttribute('data-coco-source-text'));
        if(el.textContent!==translated)el.textContent=translated;
      });
    });
  }
  function refreshTutor(root) {
    const dialog = '#eternaOverlayV159';
    const protectedText = '[data-et-name],.eternaV159Bubble,.eternaV159Check p,.eternaV159Mission p,[data-coco-verbatim],[contenteditable=true]';
    each(root,dialog+' :is(button,label,strong,b,em,p,h2,h3,h4,option,small,span,section,div,textarea,[aria-label]),'+dialog,el => {
      if (el.closest('[data-coco-language-menu],svg,script,style') || el.closest(protectedText)) return;
      if (el.tagName !== 'TEXTAREA' && (el.tagName !== 'OPTION' || el.hasAttribute('value'))) {
        for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) render(n,'text',()=>n.data,v=>{n.data=v;});
      }
      for (const a of ['aria-label','placeholder','title']) if (el.hasAttribute(a)) render(el,a,()=>el.getAttribute(a),v=>el.setAttribute(a,v));
    });
  }
  function refresh(root = document) {
    if (!document.body) return;
    localizeHomeArtwork(root);
    localizeThumbnails(root);
    refreshTutor(root);
    const page = document.body.dataset.cocoLanguagePage;
    const medicalFields = '#cocoMedOverlay :is(h1,h2,h3,h4,p,div,b,button,span,small,summary,label,[aria-label]),#cocoMedRankingModal :is(h3,p,span,button)';
    const query = page === 'public' || page === 'game' ? publicElements : [authored,staticControls,shellCopy,authCopy,familySections,familyAccessCopy,gameplayCopy,homeCopy,reportCopy,medicalFields,'.cocoV16086Pending,.rankingNota'].join(',');
    each(root,query,el => {
      if (el.tagName === 'CANVAS' && el.hasAttribute('aria-label')) render(el,'aria-label',()=>el.getAttribute('aria-label'),v=>el.setAttribute('aria-label',v));
      if (el.closest('#eternaOverlayV159') || el.closest(privateAreas+',.loginDecorTitle') || el.hasAttribute('data-game-language')) return;
      // Card titles and some legacy controls are used for DOM-based identification.
      // Their translation is handled by the owning renderer once a stable id exists.
      if (!page && el.closest('.cocoGameCard,.cocoMiniJuego') && !el.closest('[data-coco-juego],[data-coco-chess-entry],[data-coco-city-entry],[data-coco-truco-entry],[data-coco-naval-entry],[data-coco-generala-entry],[data-coco-suggestion],.cocoMiniSuggestion')) return;
      // Nicknames, room codes, board cells and questionnaire answers are model values.
      const protectedGame = el.closest('[role=grid],.cocoCrossBoard,#board,#lobbyPlayers,.player,#history');
      const authoredGame = el.matches('[data-coco-copy],#history:is(button),.player > small,.player > span:not(.playerName,.avatar)') || el.closest('.boardCenter');
      if ((protectedGame && !authoredGame) || el.matches('[data-answer],#turnTitle:not([data-coco-copy]),#turn:not([data-coco-copy]),#winner,#playingAs,#playingName')) {
        if (el.hasAttribute('aria-label') && el.matches('#history,#board,[role=grid]')) render(el,'aria-label',()=>el.getAttribute('aria-label'),v=>el.setAttribute('aria-label',v));
        return;
      }
      if (el.tagName !== 'OPTION' || el.hasAttribute('value')) {
        for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) render(n,'text',() => n.data,v => {n.data=v;});
      }
      const attrs = el.tagName === 'META' ? ['content'] : ['placeholder','aria-label','alt','title'];
      for (const a of attrs) if (el.hasAttribute(a)) render(el,a,() => el.getAttribute(a),v => el.setAttribute(a,v));
    });
    each(root,'a[data-player-menu="prints"]',link => {
      const url = new URL(link.href);
      if (url.searchParams.get('lang') !== current) {
        url.searchParams.set('lang',current);link.href=url.pathname+url.search+url.hash;
      }
    });
    const pageLinks = document.querySelector('[data-coco-original-document]')
      ? 'nav a[href],main a[href],.site-header a[href]'
       : 'nav a[href],.actions a[href],.closing a.button[href],#order-form a[href],.site-header a[href],.shop-footer a[href]';
    if (page === 'public' || page === 'game') each(root,pageLinks,link => {
      const raw = link.getAttribute('href');
      if (!raw || raw.startsWith('#') || link.hasAttribute('download') || link.hasAttribute('data-coco-original-document')) return;
      const url = new URL(raw,document.baseURI);
      if (url.origin !== location.origin || !/\/(?:[^.]*|[^/]*\.html)$/.test(url.pathname)) return;
      if (current === 'es' && !url.searchParams.has('lang')) return;
      if (url.searchParams.get('lang') !== current) {
        url.searchParams.set('lang',current);
        link.setAttribute('href',url.pathname+url.search+url.hash);
      }
    });
    each(root,'time[data-coco-date]',el => {
      const date = new Date(Number(el.dataset.cocoDate));
      if (Number.isFinite(date.getTime())) {
        const value = date.toLocaleDateString(current, el.hasAttribute('data-long-date') ? {day:'2-digit',month:'long',year:'numeric'} : undefined);
        if (el.textContent !== value) el.textContent = value;
      }
    });
    each(root,'[data-ranking-stat]',el => {
      const label = message(el.dataset.rankingStat === 'plays' ? 'Partidas jugadas' : 'Mejor puntuación');
      if (el.textContent !== label) el.textContent = label;
    });
    each(root,'[data-coco-number]',el => {
      const n=Number(el.dataset.cocoNumber);
      if (Number.isFinite(n)) {
        const value=n.toLocaleString(current);
        if (el.textContent!==value) el.textContent=value;
      }
    });
    each(root,'[data-coco-current-course][data-school-year]',el => {
      const {schoolYear:year,region} = el.dataset;
      const text = year ? message('Curso actual:')+' '+schoolYear(year)+(region?' · '+region:'')
                        : message('Curso actual: pendiente de configurar en Eterna');
      if (el.textContent !== text) el.textContent = text;
    });
    each(root,'.cocoMedOverlay',el=>{el.lang=current;el.dir=current==='ar'?'rtl':'ltr';});
    each(root,'select[data-med-locale]',el=>{el.value=current;});
    each(root,'[data-coco-juego],[data-game-card]',card => markGame(card,gameId(card)));
    each(root,'[data-coco-original-document]',el => {el.hidden = current === 'es';});
    each(root,'.loginDecorTitle',el => {
      const text = current === 'es' ? '¡Activa tu supercerebro!' : message('Activa tu supercerebro');
      if (el.textContent !== text) {
        if (current === 'es') {
          const strong = document.createElement('b'); strong.textContent = 'supercerebro';
          el.replaceChildren(document.createTextNode('¡Activa tu '),strong,document.createTextNode('!'));
        } else { el.textContent = text; }
      }
    });
    window.CocoRewardCards?.apply(root,current);
    const game = location.pathname.match(/\/juego\/([^/]+)/)?.[1];
    if (game && root === document) { const cta = document.querySelector('.hero .actions,.hero-copy,.hero h1')?.parentElement; if (cta) markGame(cta,game); }
  }
  function observe() {
    if (watching || !document.body || current === 'es') return;
    watching = new MutationObserver(changes => {
      const roots = new Set();
      for (const change of changes) {
        if (change.target.closest?.('[data-coco-language-menu],[data-game-language]')) continue;
        for (const node of change.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) roots.add(node);
          else if (node.nodeType === Node.TEXT_NODE && node.parentElement) roots.add(node.parentElement);
        }
      }
      for (const node of roots) if (node.isConnected && !roots.has(node.parentElement)) refresh(node);
    });
    watching.observe(document.body,{childList:true,subtree:true});
  }
  function reportDocument(html) {
    if (current === 'es') return html;
    const doc = new DOMParser().parseFromString(html,'text/html');
    doc.documentElement.lang = current; doc.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
    const brandSuffix = ' · Coco en Forma';
    if (doc.title.endsWith(brandSuffix)) doc.title = message(doc.title.slice(0, -brandSuffix.length)) + brandSuffix;
    for (const el of doc.querySelectorAll(publicElements)) {
      if (el.closest(privateAreas)) continue;
      for (const node of el.childNodes) if (node.nodeType === Node.TEXT_NODE) node.data = localize(node.data,true,false,el);
      for (const attr of ['title','aria-label','alt']) if (el.hasAttribute(attr)) el.setAttribute(attr,localize(el.getAttribute(attr)));
    }
    return '<!doctype html>'+doc.documentElement.outerHTML;
  }
  const params = new URLSearchParams(location.search);
  const explicitLanguage = supported(params.get('lang'));
  const installLanguage = supported(params.get('pwa_lang'));
  const rememberedLanguage = stored();
  const originalDocument = params.get('document_original') === 'es' && Boolean(document.querySelector('[data-coco-original-document]'));
  const guideLanguage = document.body?.dataset.gameGuideLocale;
  const requested = originalDocument ? 'es' : (explicitLanguage || guideLanguage || rememberedLanguage || installLanguage || 'es');

  async function setLanguage(tag, persist = true) {
    tag = supported(tag);
    if (!tag) return false;
    if (guideLanguage && tag !== guideLanguage) {
      const alternate = document.querySelector('link[rel="alternate"][hreflang="'+tag+'"]');
      if (alternate) {
        const path = new URL(alternate.href).pathname;
        if (explicitLanguage === tag) location.replace(path);
        else location.assign(path);
        return true;
      }
    }
    const attempt = ++generation;
    if (!packs.has(tag)) {
      packs.set(tag, readPack(tag).catch(error => { packs.delete(tag); throw error; }));
    }
    let pack;
    try {
      [pack] = await Promise.all([packs.get(tag),document.querySelector('#cocoMedOverlay.abierto') && window.CocoMedLanguage?.load(tag)]);
    }
    catch {
      if (attempt === generation) {
        select.value = current;
        bar.querySelector('[role=status]').textContent = '⚠ ' + languages[tag] + ' · ' + message('Idioma no disponible sin conexión.');
      }
      return false;
    }
    if (attempt !== generation) return false;
    current = tag; activePack = pack;
    if (persist) {
      try { localStorage.setItem(storageKey,tag); } catch {}
    }
    // A change from another tab must also survive reloading an explicit language URL.
    const url = new URL(location.href);
    const keepOriginal = !persist && originalDocument && url.searchParams.get('document_original') === 'es';
    if (!keepOriginal && (url.searchParams.has('lang') || url.searchParams.has('document_original'))) {
      url.searchParams.delete('document_original'); url.searchParams.set('lang',tag);
      window.history.replaceState(window.history.state,'',url);
    }
    document.documentElement.lang = tag;
    document.documentElement.dir = tag === 'ar' ? 'rtl' : 'ltr';
    select.value = tag; select.setAttribute('aria-label',label[tag]); status.textContent = '';
    accountCaption.textContent = label[tag];
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) manifest.href = tag === 'es' ? new URL('../manifest.webmanifest',base) : new URL('manifests/'+tag+'.webmanifest',base);
    if (tag === 'es') { watching?.disconnect(); watching = null; } else observe();
    refresh();
    window.dispatchEvent(new CustomEvent('coco:language',{detail:{locale:tag}}));
    return true;
  }
  bar.className = 'coco-language-bar';
  const status = document.createElement('span'); status.setAttribute('role','status');
  Object.entries(languages).forEach(([id,name]) => { const option = new Option(name,id); option.lang = id; select.add(option); });
  select.setAttribute('aria-label',label.es);
  select.addEventListener('change',() => { status.textContent = ''; void setLanguage(select.value); });
  bar.append(status,select);
  const accountSlot = document.createElement('div');
  accountSlot.setAttribute('data-coco-language-menu','');
  accountSlot.setAttribute('data-coco-language-account','');
  const accountCaption = document.createElement('span');
  accountCaption.className = 'coco-language-caption';
  accountCaption.textContent = label.es;
  accountSlot.append(accountCaption);
  let menuObserver;
  function mount() {
    const publicSlot = document.querySelector('[data-coco-language-menu]:not([data-coco-language-account])');
    const app = document.getElementById('cocoApp');
    function placeLanguageMenu() {
      const header = app?.querySelector(':scope > [data-coco-account-header]');
      if (header && accountSlot.parentElement !== header) header.append(accountSlot);
      const tutorSlot = document.querySelector('#eternaOverlayV159.is-open [data-eterna-picker]');
      const familySlot = app?.querySelector('.cocoFamilyV129 [data-coco-family-picker]');
      const gameSlot = document.querySelector('.cocoV144Modal.visible [data-coco-game-picker],.cocoArcadeOverlay.visible [data-coco-game-picker]');
      const target = tutorSlot || familySlot || gameSlot || (header ? accountSlot : publicSlot);
      if (target && bar.parentElement !== target) target.append(bar);
      if (!header && accountSlot.isConnected) accountSlot.remove();
      if (publicSlot) publicSlot.hidden = Boolean(header);
    }
    placeLanguageMenu();
    window.addEventListener('coco:eterna-visibility',placeLanguageMenu);
    window.addEventListener('coco:game-visibility',placeLanguageMenu);
    if (app && !menuObserver) {
      // The router replaces the top-level header on login, navigation and logout.
      menuObserver = new MutationObserver(placeLanguageMenu);
      menuObserver.observe(app,{childList:true});
    }
    observe();
    refresh();
  }
  document.addEventListener('DOMContentLoaded',mount,{once:true});
  window.addEventListener('storage',event => {
    const next = supported(event.newValue);
    if (new URLSearchParams(location.search).get('document_original') === 'es' && originalDocument) return;
    if (event.key === storageKey && next && next !== current) void setLanguage(next,false);
  });
  window.CocoLocale = {get tag(){return current;},
    t:message, schoolYear, pinDigits, thumbnailJpeg, shareUrl, accountReturn, spanishGame:id=>spanishGames.has(id), sourceText, reportDocument, refresh, setLanguage, languages:Object.freeze(languages)};
  if (requested !== 'es') window.CocoFirstPaint?.hold('language');
  window.CocoLocale.ready = setLanguage(requested,!originalDocument && Boolean(explicitLanguage || guideLanguage || (!rememberedLanguage && installLanguage))).finally(() => {
    if (requested !== 'es') window.CocoFirstPaint?.settled('language');
  });
})();
