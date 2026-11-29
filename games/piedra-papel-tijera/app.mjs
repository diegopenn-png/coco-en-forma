import {copy,language,languages} from './locale.mjs';
import {onsets} from './audio/cues.mjs';

const el=id=>document.getElementById(id);
const audio=el('chant'), arm=el('arm'), select=el('language');
const hands=['✊','✋','✌️'];
const scores=[0,0];
let lang=language(), t=copy(lang), round=null, frame=0;
let last=null, muted=false;
try { muted=localStorage.getItem('coco.gestos.muted')==='1'; } catch {}
audio.muted=muted;
for(const [code,name] of Object.entries(languages)) select.add(new Option(name,code));
const buttons=hands.map((hand,index)=>{
  const button=document.createElement('button'),icon=document.createElement('span'),label=document.createElement('b');
  button.type='button';icon.textContent=hand;icon.setAttribute('aria-hidden','true');
  button.append(icon,label);button.addEventListener('click',()=>play(index));
  el('choices').append(button);return button;
});

function score() {
  el('cScore').textContent=scores[0];el('pScore').textContent=scores[1];
  const over=Math.max(...scores)>=3;
  el('again').hidden=!over;el('choices').hidden=over;
}
function pose(move,raised) {
  if(raised) Array.from(arm.children).forEach((image,i)=>{
    if(image.hidden!==(i!==move)) image.hidden=i!==move;
  });
  arm.classList.toggle('up',raised);
}
function neutral() {
  pose(0,false);el('cocoMove').hidden=true;
  el('playerHand').textContent='?';el('playerHand').classList.remove('revealed');
  el('playerMove').textContent='';el('stage').setAttribute('aria-label','Coco');
  el('caption').textContent=t.choose;el('result').textContent='';
}
function showResult(result) {
  const {player,coco,winner}=result;
  pose(coco,true);el('cocoMove').hidden=false;el('cocoMove').textContent=t.hands[coco];
  el('stage').setAttribute('aria-label','Coco · '+t.hands[coco]);
  el('playerHand').textContent=hands[player];el('playerHand').classList.add('revealed');
  el('playerMove').textContent=t.hands[player];el('caption').textContent=t.count[2];
  el('result').textContent=winner===0?t.tie:winner===1?t.win:t.lose;
}
function paintLocale() {
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.title=t.title+' · Coco en Forma';document.querySelector('h1').textContent=t.title;
  select.value=lang;el('back').href='/?lang='+encodeURIComponent(lang)+'#juegos';
  for(const [id,key] of [['backText','back'],['goal','goal'],['you','you'],['again','again']]) el(id).textContent=t[key];
  el('sound').setAttribute('aria-label',t.sound);el('sound').title=t.sound;
  el('sound').setAttribute('aria-pressed',String(!muted));
  buttons.forEach((b,i)=>b.lastChild.textContent=t.hands[i]);
  if(last) showResult(last);else neutral();score();
}
function finish() {
  if(!round)return;
  const {player,coco}=round,winner=(player-coco+3)%3;
  if(winner)scores[winner===1?1:0]++;
  last={player,coco,winner};round=null;showResult(last);score();
  buttons.forEach(b=>b.disabled=false);select.disabled=false;
}
function fallback(r) {
  if(round!==r||r.silent)return;
  r.silent=true;r.anchor=performance.now()-r.elapsed*1000;audio.pause();
}
function tick(now) {
  const r=round;if(!r)return;
  if(!r.silent) {
    if(audio.currentTime>r.elapsed+.001) r.progress=now;
    if(now-r.progress>1500)fallback(r);
  }
  const time=r.silent?(now-r.anchor)/1000:audio.currentTime;
  r.elapsed=time;
  const i=onsets.findLastIndex(at=>at<=time);
  if(i===6){finish();return;}
  if(i>=0) {
    const words=[...t.hands,t.invitation,...t.count];
    if(el('caption').textContent!==words[i]) el('caption').textContent=words[i];
    // The forearm swings back down before the next beat. During the invitation it rests.
    const raised=i!==3 && time<(i===2?onsets[2]+.58:onsets[i+1]-.22);
    pose(i<3?i:0,raised);
  }
  frame=requestAnimationFrame(tick);
}
function play(player) {
  if(round||Math.max(...scores)>=3)return;
  audio.pause();audio.currentTime=0;last=null;neutral();
  buttons.forEach(b=>b.disabled=true);select.disabled=true;
  const now=performance.now();
  const r={player,coco:Math.floor(Math.random()*3),elapsed:0,silent:muted,progress:now,anchor:now};
  round=r;
  if(!muted)audio.play().catch(()=>fallback(r));
  frame=requestAnimationFrame(tick);
}
function cancelRound() {
  audio.pause();cancelAnimationFrame(frame);
  if(round){round=null;neutral();select.disabled=false;buttons.forEach(b=>b.disabled=false);}
}
el('again').addEventListener('click',()=>{cancelRound();scores.fill(0);last=null;neutral();score();});
el('sound').addEventListener('click',()=>{
  muted=!muted;audio.muted=muted;
  try {localStorage.setItem('coco.gestos.muted',muted?'1':'0');}catch{}
  el('sound').setAttribute('aria-pressed',String(!muted));
});
select.addEventListener('change',()=>{
  lang=select.value;t=copy(lang);
  try { localStorage.setItem('coco.language.v1',lang); } catch {}
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
  paintLocale();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelRound();});
window.addEventListener('pagehide',cancelRound);
paintLocale();
