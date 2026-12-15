import { together } from './together.mjs';
const $ = id => document.getElementById(id);
const notes = [
  'Hoy pregúntale qué parte de su día le habría gustado compartir contigo.',
  'Una cita también puede ser caminar sin afán y volver de la mano.',
  'Mándale una canción y cuéntale en qué verso pensaste en los dos.',
  'Elijan una foto vieja y cuéntense qué recuerda cada uno de ese día.',
  'Deja el celular a un lado y regálale diez minutos de toda tu atención.',
  'Hoy dile gracias por algo pequeño que suele pasar desapercibido.',
  'Si hoy están lejos, miren la luna a la misma hora.',
  'Inventen un plan que puedan hacer sin gastar un peso.',
  'Recuérdale el momento exacto en que te hizo reír esta semana.',
  'Cocinen juntos algo que ninguno de los dos haya probado.',
  'Pregúntale qué lugar de su infancia le gustaría mostrarte.',
  'Guárdale una nota donde pueda encontrarla por sorpresa.',
  'A veces el mejor plan es repetir esa primera cita.',
  'Cuéntale un sueño en el que te imaginas a su lado.'
];
function dailyNote() {
  const day = Math.floor((Date.now() - 5 * 3600000) / 86400000);
  $('daily').textContent = notes[day % notes.length];
}
function clockTogether() {
  const { days, parts, phrase } = together(Date.now());
  $('elapsed').textContent = days + ' días juntos';
  $('special').hidden = !phrase;
  $('special').textContent = phrase || '';
  const units = ['año', 'mes', 'día', 'hora', 'minuto', 'segundo'];
  parts.forEach((n, i) => {
    const label = units[i] + (n === 1 ? '' : i === 1 ? 'es' : 's');
    const box = $('timer').children[i] || $('timer').appendChild(document.createElement('div'));
    const value = '<b>' + String(n).padStart(2, '0') + '</b>' + label;
    if (box.dataset.value !== value) {
      box.innerHTML = value;
      box.dataset.value = value;
    }
  });
}
export function startClock(active, countdown) {
  let timer, lastDay;
  function tick() {
    if (document.hidden || !active())
      return;
    const day = Math.floor((Date.now() - 18000000) / 86400000);
    if (lastDay !== day) {
      dailyNote();
      lastDay = day;
    }
    clockTogether();
    countdown();
  }
  function syncClock() {
    clearInterval(timer);
    if (!document.hidden && active()) {
      tick();
      timer = setInterval(tick, 1000);
    }
  }
  document.addEventListener('visibilitychange', syncClock);
  return syncClock;
}
