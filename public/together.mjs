const start = Date.UTC(2026, 6, 16), day = 86400000;
const phrases = {
  100: 'Cien días juntos y todavía me emociona verte.',
  200: 'Doscientos días después, mi plan favorito sigue siendo verte.',
  300: 'Trescientos días de historias que solo tú y yo entendemos.',
  365: 'Hace un año empezó lo nuestro. Volvería a elegirte.',
  500: 'Quinientos días y aún me haces sonreír con un mensaje.',
  1000: 'Mil días contigo. ¿Te acuerdas de nuestra primera cita?'
};
export function together(now) {
  const t = Math.max(start, now - 5 * 3600000), d = new Date(t);
  const months = (d.getUTCFullYear() - 2026) * 12 + d.getUTCMonth() - 6 - Number(d.getUTCDate() < 16);
  const days = Math.floor((t - start) / day);
  return {
    days,
    phrase: phrases[days],
    parts: [Math.floor(months / 12), months % 12, Math.floor((t - Date.UTC(2026, 6 + months, 16)) / day), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
  };
}
export function stats(plans, members) {
  const total = plans.length, done = plans.filter(p => p.done).length;
  return {
    total,
    percent: total ? Math.round(done * 100 / total) : 0,
    authors: members.map(name => [name, plans.filter(p => p.author === name).length])
  };
}
