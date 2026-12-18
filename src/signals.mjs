import { notify } from './push.mjs';
import { options } from '../public/gestures.js';

export const SIGNAL_WAIT = 5000;
export const SIGNAL_RETENTION = 30 * 24 * 60 * 60 * 1000;

export async function signals(db, me, b, fail, ctx, origin, before = null) {
  const last = me.slot === 1 ? 'last1' : 'last2', now = Date.now();
  const query = (q, ...args) => db.prepare(q).bind(...args);
  const wait = row => Math.max(0, (row?.[last] || 0) + SIGNAL_WAIT - Date.now());
  const summary = row => ({ total: row?.total || 0, counts: JSON.parse(row?.counts || '{}'), wait: wait(row) });
  if (!b) {
    if (before !== null && (!/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before))))
      fail(400, 'Página inválida.');
    const row = await query('SELECT * FROM signal_counts WHERE room=?', me.room).first();
    const cutoff = now - SIGNAL_RETENTION;
    const { results } = await query(`SELECT e.id,e.slot,e.kind,e.sent_at,a.name FROM signal_events e
      LEFT JOIN accounts a ON a.room=e.room AND a.slot=e.slot
      WHERE e.room=? AND e.sent_at>? AND e.id<? ORDER BY e.id DESC LIMIT 101`,
    me.room, cutoff, before === null ? Number.MAX_SAFE_INTEGER : Number(before)).all();
    const more = results.length > 100, events = results.slice(0, 100);
    return { ...summary(row), events: events.reverse(), before: more ? events[0].id : null, cutoff };
  }
  const i = b.index;
  if (!Number.isInteger(i) || !options[i])
    fail(400, 'Señal inválida.');
  const partner = await query('SELECT slot FROM accounts WHERE room=? AND slot<>?', me.room, me.slot).first();
  if (!partner)
    fail(409, 'Tu pareja aún no ha activado su cuenta.');
  // The condition and the insert run in one statement, including concurrent requests.
  const event = await query(`INSERT INTO signal_events(room,slot,kind,sent_at)
    SELECT ?,?,?,? WHERE coalesce((SELECT ${last} FROM signal_counts WHERE room=?),0)<=?
    RETURNING id`, me.room, me.slot, i, now, me.room, now - SIGNAL_WAIT).first();
  if (!event)
    fail(429, 'Espera 5 segundos entre señales.');
  const [, , verb, body] = options[i];
  const notification = notify(db, me, origin, 'signal', {
    title: '💜 ' + me.name + ' ' + verb, body, key: i + '-' + now + '-' + partner.slot
  }).catch(() => console.warn('No se pudo notificar la señal'));
  ctx.waitUntil(notification);
  const row = await query('SELECT * FROM signal_counts WHERE room=?', me.room).first();
  return { ...summary(row), id: event.id, accepted: true };
}
