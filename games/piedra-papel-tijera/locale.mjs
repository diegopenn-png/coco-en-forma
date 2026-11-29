const rows = {
  es:['Español','Piedra, papel o tijera','Piedra|Papel|Tijera','Saca lo que quieras','Uno|Dos y|¡Tres!','Elige tu jugada','Tú','Empate','¡Ganaste!','¡Gana Coco!','Otra partida','El primero en llegar a 3 puntos gana','Volver a Coco','Sonido'],
  en:['English','Rock, paper, scissors','Rock|Paper|Scissors','Choose what you like','One|Two and|Three!','Choose your move','You','A tie','You win!','Coco wins!','Play again','First to 3 points','Back to Coco','Sound'],
  de:['Deutsch','Schere, Stein, Papier','Stein|Papier|Schere','Wähle, was du willst','Eins|Zwei und|Drei!','Wähle dein Zeichen','Du','Unentschieden','Du gewinnst!','Coco gewinnt!','Noch einmal','Wer zuerst 3 Punkte hat, gewinnt','Zurück zu Coco','Ton'],
  nl:['Nederlands','Steen, papier, schaar','Steen|Papier|Schaar','Kies wat je wilt','Eén|Twee en|Drie!','Kies je gebaar','Jij','Gelijkspel','Jij wint!','Coco wint!','Nog een keer','Wie het eerst 3 punten heeft, wint','Terug naar Coco','Geluid'],
  fr:['Français','Pierre, feuille, ciseaux','Pierre|Feuille|Ciseaux','Choisis ce que tu veux','Un|Deux et|Trois !','Choisis ton geste','Toi','Égalité','Tu gagnes !','Coco gagne !','Rejouer','Le premier à 3 points gagne','Retour à Coco','Son'],
  it:['Italiano','Sasso, carta, forbici','Sasso|Carta|Forbici','Scegli quello che vuoi','Uno|Due e|Tre!','Scegli la tua mossa','Tu','Pareggio','Hai vinto!','Vince Coco!','Gioca ancora','Vince chi arriva a 3 punti','Torna a Coco','Suono'],
  pl:['Polski','Kamień, papier, nożyce','Kamień|Papier|Nożyce','Wybierz, co chcesz','Raz|Dwa i|Trzy!','Wybierz swój ruch','Ty','Remis','Wygrywasz!','Coco wygrywa!','Zagraj ponownie','Do 3 punktów','Wróć do Coco','Dźwięk'],
  uk:['Українська','Камінь, ножиці, папір','Камінь|Папір|Ножиці','Обирай що хочеш','Раз|Два і|Три!','Обери свій хід','Ти','Нічия','Ти виграєш!','Коко виграє!','Грати знову','До 3 очок','Назад до Коко','Звук'],
  ru:['Русский','Камень, ножницы, бумага','Камень|Бумага|Ножницы','Выбирай что хочешь','Раз|Два и|Три!','Выбери свой ход','Ты','Ничья','Ты побеждаешь!','Коко побеждает!','Играть снова','До 3 очков','Вернуться к Коко','Звук'],
  'zh-Hans':['简体中文','石头剪刀布','石头|布|剪刀','选你喜欢的','一|二|三！','请选择你的手势','你','平局','你赢了！','Coco 赢了！','再玩一次','先得 3 分获胜','返回 Coco','声音'],
  ar:['العربية','حجر، ورقة، مقص','حجر|ورقة|مقص','اختر ما تشاء','واحد|اثنان و|ثلاثة!','اختر حركتك','أنت','تعادل','لقد فزت!','فاز كوكو!','العب مجددًا','أول من يحصل على ٣ نقاط يفوز','العودة إلى كوكو','الصوت'],
  sv:['Svenska','Sten, sax, påse','Sten|Påse|Sax','Välj vad du vill','Ett|Två och|Tre!','Välj ditt drag','Du','Oavgjort','Du vinner!','Coco vinner!','Spela igen','Först till 3 poäng','Tillbaka till Coco','Ljud'],
  fi:['Suomi','Kivi, paperi, sakset','Kivi|Paperi|Sakset','Valitse mitä haluat','Yksi|Kaksi ja|Kolme!','Valitse siirtosi','Sinä','Tasapeli','Sinä voitat!','Coco voittaa!','Pelaa uudelleen','Ensimmäisenä 3 pistettä','Takaisin Cocoon','Ääni'],
  nb:['Norsk bokmål','Stein, saks, papir','Stein|Papir|Saks','Velg hva du vil','Én|To og|Tre!','Velg ditt trekk','Du','Uavgjort','Du vinner!','Coco vinner!','Spill igjen','Først til 3 poeng','Tilbake til Coco','Lyd'],
  da:['Dansk','Sten, saks, papir','Sten|Papir|Saks','Vælg hvad du vil','En|To og|Tre!','Vælg dit træk','Dig','Uafgjort','Du vinder!','Coco vinder!','Spil igen','Først til 3 point','Tilbage til Coco','Lyd']
};
export const languages=Object.fromEntries(Object.entries(rows).map(([key,row])=>[key,row[0]]));
export function language() {
  let stored;
  try { stored=localStorage.getItem('coco.language.v1'); } catch {}
  const requested=new URL(location.href).searchParams.get('lang') || stored || 'es';
  const key=requested.toLowerCase().split('-')[0];
  return key==='zh'?'zh-Hans':key==='no'?'nb':Object.hasOwn(rows,key)?key:'es';
}
export function copy(lang) {
  const [,title,hands,invitation,count,choose,you,tie,win,lose,again,goal,back,sound]=rows[lang];
  return {title,hands:hands.split('|'),invitation,count:count.split('|'),choose,you,tie,win,lose,again,goal,back,sound};
}
