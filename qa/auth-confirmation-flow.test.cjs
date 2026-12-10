const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const localeSource=fs.readFileSync(path.join(root,'i18n/coco.js'),'utf8');
function section(source,start,end){
  const first=source.indexOf(start);
  assert.notEqual(first,-1,'Missing code anchor: '+start);
  const last=source.indexOf(end,first+start.length);
  assert.notEqual(last,-1,'Missing end anchor: '+end);
  return source.slice(first,last);
}
const signup=section(html,'n.onclick=async function(){var a=t.querySelector("#rNom")','},c.appendChild(t)}():"jugador"').slice('n.onclick='.length)+'}';
const login=section(html,'o.onclick=async function(){var a=t.querySelector("#cMail")','};var s=y("<h2>Los retos</h2>")').slice('o.onclick='.length)+'}';
const classifier=section(html,'function C(a){','function w()');
const actualErrorMessage=section(html,'function A(a){','function M(a)');
function harness({age=30,signupResult={data:{user:{id:'test-user'},session:null},error:null},loginResult={data:null,error:{code:'email_not_confirmed',message:'Email not confirmed'}},nicknameFree=true}={}){
  const calls={signup:[],login:[],notice:[],enter:[]};
  const fields={
    '#rNom':{value:'sample_player'},'#rEdad':{value:String(age)},'#rMail':{value:'player@example.invalid'},
    '#rPas':{value:'local-test-password'},'#rPas2':{value:'local-test-password'},
    '#rAdulto':{classList:{contains:()=>true}},
    '#cMail':{value:'player@example.invalid'},'#cPas':{value:'local-test-password'}
  };
  const button={disabled:false,textContent:''};
  const context={
    t:{querySelector:key=>{assert.ok(fields[key],key);return fields[key];}},
    n:button,o:button,r:'',window:{CocoLocale:{tag:'es',accountReturn:()=> 'https://coco.test/?lang=es'}},
    location:{origin:'https://coco.test'},
    E:async value=>{try{return await value;}catch(error){return {data:null,error};}},
    j:(target,text,type)=>calls.notice.push({text,type}),
    _:async id=>calls.enter.push(id),
    d:{rpc:async()=>({data:nicknameFree,error:null}),auth:{
      signUp:async input=>{calls.signup.push(input);return signupResult;},
      signInWithPassword:async input=>{calls.login.push(input);return loginResult;}
    }}
  };
  vm.createContext(context);
  vm.runInContext(classifier+actualErrorMessage,context);
  return {calls,button,signup:vm.runInContext('('+signup+')',context),login:vm.runInContext('('+login+')',context)};
}
test('new adult account awaiting confirmation does not attempt password login',async()=>{
  const h=harness();await h.signup();
  assert.equal(h.calls.signup.length,1);
  assert.equal(h.calls.login.length,0);
  assert.equal(h.calls.enter.length,0);
  assert.match(h.calls.notice[0].text,/confirma tu correo/);
  assert.match(h.calls.notice[0].text,/spam/);
  assert.equal(h.calls.notice[0].type,'bien');
  assert.equal(h.button.disabled,false);
  assert.equal(h.calls.signup[0].options.emailRedirectTo,'https://coco.test/?lang=es');
  assert.equal(h.calls.signup[0].options.data.locale,'es');
});
test('child signup asks a parent or guardian to confirm the access email',async()=>{
  const h=harness({age:12});await h.signup();
  assert.match(h.calls.notice[0].text,/padre, madre o tutor/);
  assert.equal(h.calls.signup[0].options.data.es_menor,true);
  assert.equal(h.calls.signup[0].options.data.email_adulto,'player@example.invalid');
  assert.equal(h.calls.login.length,0);
});
test('signup returning an authenticated session still opens the player account',async()=>{
  const h=harness({signupResult:{data:{user:{id:'test-user'},session:{access_token:'mock-only'}},error:null}});
  await h.signup();
  assert.deepEqual(h.calls.enter,['test-user']);
  assert.equal(h.calls.notice.length,0);
  assert.equal(h.calls.login.length,0);
});
test('an occupied nickname still prevents signup',async()=>{
  const h=harness({nicknameFree:false});await h.signup();
  assert.equal(h.calls.signup.length,0);
  assert.match(h.calls.notice[0].text,/Ya hay un jugador/);
  assert.equal(h.button.disabled,false);
});
test('email send rate limits keep confirmation enabled and provide a recovery instruction',async()=>{
  const h=harness({signupResult:{data:null,error:{code:'over_email_send_rate_limit',message:'email rate limit exceeded'}}});
  await h.signup();
  assert.match(h.calls.notice[0].text,/Espera/);
  assert.doesNotMatch(h.calls.notice[0].text,/desactivar|apaga|Supabase|Confirm email/);
  assert.equal(h.calls.enter.length,0);
});
test('login awaiting email confirmation explains the required account step',async()=>{
  const h=harness();await h.login();
  assert.match(h.calls.notice[0].text,/todavía no está confirmado/);
  assert.match(h.calls.notice[0].text,/Confirmar mi cuenta/);
  assert.doesNotMatch(h.calls.notice[0].text,/contraseña no coinciden/);
  assert.equal(h.calls.enter.length,0);
  assert.equal(h.button.disabled,false);
});
test('login preserves invalid-credentials feedback and successful access',async()=>{
  const wrong=harness({loginResult:{data:null,error:{message:'Invalid login credentials'}}});
  await wrong.login();assert.equal(wrong.calls.notice[0].text,'Ese correo o esa contraseña no coinciden.');
  const good=harness({loginResult:{data:{user:{id:'test-user'}},error:null}});
  await good.login();assert.deepEqual(good.calls.enter,['test-user']);assert.equal(good.calls.notice.length,0);
});
test('confirmation messages resolve in all 15 languages without language-pack timing',()=>{
  const accountLiteral=section(localeSource,'  const accountMessages = ',';\n  const playerTitles').trim().slice('const accountMessages = '.length);
  const titlesLiteral=section(localeSource,'  const playerTitles = ',';\n  const playerMenuOrder').trim().slice('const playerTitles = '.length);
  const messageFn=section(localeSource,'  function message(source, args) {','  // Account confirmation guidance').trim();
  const messages=vm.runInNewContext('('+accountLiteral+')');
  const locales=['es','en','de','nl','fr','it','pl','uk','ru','zh-Hans','ar','sv','fi','nb','da'];
  assert.deepEqual(Object.keys(messages).sort(),locales.sort());
  for(const current of locales){
    assert.equal(messages[current].length,5);
    const context={accountMessages:messages,playerTitles:vm.runInNewContext('('+titlesLiteral+')'),current,properNames:new Set(['Coco en Forma']),document:{body:{hasAttribute:()=>false}},activePack:{strings:{'Example {n}':'Translated {n}'}}};
    const translate=vm.runInNewContext(messageFn+';message',context);
    for(const source of messages.es){
      const result=translate(source);
      assert.equal(typeof result,'string');
      assert.ok(result.trim().length>0);
      if(current!=='es')assert.notEqual(result,source,current+' unexpectedly fell back to Spanish');
    }
    assert.equal(translate('Coco en Forma'),'Coco en Forma');
    assert.equal(translate('Example {n}',{n:2}),'Translated 2');
    assert.equal(translate('Mis retos'),context.playerTitles[current][0]);
  }
});
test('the language script and release cache stay aligned across web and PWA',()=>{
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const workflow=fs.readFileSync(path.join(root,'.github/workflows/production-web-pwa-smoke.yml'),'utf8');
  const languageUrl=html.match(/src="(\/i18n\/coco\.js\?v=[^"]+)"/)[1];
  assert.ok(sw.includes(languageUrl));
  const cache=sw.match(/const CACHE_VERSION="([^"]+)"/)[1];
  assert.ok(workflow.includes('EXPECTED_PWA_CACHE: '+cache));
  assert.doesNotMatch(html,/desactiva <b>Confirm email|Falta desactivar la confirmación|Hay que desactivar la confirmación/);
});

