'use strict';
const filters = document.querySelector('.filters');
if (filters) {
  const tiles = document.querySelectorAll('.tile');
  const buttons = filters.querySelectorAll('button');
  filters.hidden = false;
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    let count = 0;
    for (const tile of tiles) {
      tile.hidden = button.dataset.filter !== 'todos' && tile.dataset.cat !== button.dataset.filter;
      if (!tile.hidden) count++;
    }
    filters.querySelector('output').textContent = count + ' retos';
  }));
}
const quiz = document.querySelector('.quiz');
if (quiz) {
  const answer = document.querySelector('.solution');
  const feedback = quiz.querySelector('.feedback');
  const buttons = quiz.querySelectorAll('button');
  const hints = [
    'Busca la casilla desde la que el caballo llega a e5 en forma de L.',
    'Si has quitado más de lo necesario, piensa cómo devolver la diferencia.',
    'Mira el punto que tiene un vecino de otro color a cada lado.',
    'Comprueba cuál de los dos números que faltan ya está en la segunda columna.',
    'Reparte los minutos a partes iguales entre las tres personas.',
    'Recuerda qué carta apareció con el primer sol y qué dibujo queda sin pareja.',
    'Solo retiras dos sillas en total. Empieza por las cuatro mesas completas.',
    'Las dos copas suman veinte por el palo. ¿Cuánto vale el rey para el envido?',
    'Vuelve a contar las pistas que pidió Leo en cada partida.',
    'Busca una frase del cuento que puedas señalar con el dedo.',
    'Si cambia el tamaño de la tira, también cambia lo que representa el entero.',
    'Piensa qué puedes hacer en un parque y qué puedes encontrar en el mar.',
    'Prueba a quitar los cromos nuevos del total que tiene ahora Julia.',
    'Las cajas azul y roja dicen lo mismo. ¿Pueden decir las dos la verdad?'
  ];
  quiz.hidden = false;
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    const ok = i === Number(quiz.dataset.right);
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    quiz.dataset.ok = String(ok);
    feedback.textContent = ok ? '¡Lo tienes! Aquí puedes ver cómo se resuelve.' : hints[Number(quiz.dataset.id) - 1] + ' Prueba otra vez.';
    answer.open = ok;
  }));
}
