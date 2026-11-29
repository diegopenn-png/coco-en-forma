import {copy,language} from './locale.mjs';
const path='/games/piedra-papel-tijera/';
function attach() {
  const lang=window.CocoLocale?.tag||language(),t=copy(lang);
  document.querySelectorAll('#cocoApp [data-coco-truco-entry]').forEach(anchor=>{
    let card=anchor.parentElement.querySelector('[data-coco-gestos-entry]');
    if(card?.dataset.lang===lang)return;
    if(card)card.remove();
    card=document.createElement('article');card.className=anchor.className;
    card.classList.remove('cocoDailyComplete','cocoSharedTarget');
    card.dataset.cocoGestosEntry='true';card.dataset.cocoExcellence='1';card.dataset.cocoKind='tool';card.dataset.lang=lang;
    const mini=card.classList.contains('cocoMiniJuego');
    const art=document.createElement(mini?'span':'div');art.className=(mini?'cocoMiniIcono':'emoji')+' cocoOfficialThumbBox';
    const image=new Image();image.src='/share/premium-v160126/piedra-papel-tijera.jpg';image.loading='lazy';image.alt='';image.className='cocoOfficialThumb';
    art.append(image);
    const title=document.createElement(mini?'b':'h3');title.textContent=t.title;card.append(art,title);
    const open=()=>location.assign(path+'?lang='+encodeURIComponent(lang)+'&v=capitan1');
    if(!mini) {
      // The catalogue checks this state before passing a play-button click to the card.
      card.dataset.cocoDailyState='tool';
      const button=document.createElement('button');button.type='button';button.className='btn cocoBotonJuego';button.textContent=t.choose;card.append(button);
    } else {card.tabIndex=0;card.setAttribute('role','link');card.addEventListener('keydown',e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();open();}});}
    card.addEventListener('click',e=>{e.stopPropagation();open();});anchor.after(card);
  });
}
let scheduled=false;
new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;attach();});}})
  .observe(document.documentElement,{childList:true,subtree:true});
window.addEventListener('coco:language',attach);attach();
