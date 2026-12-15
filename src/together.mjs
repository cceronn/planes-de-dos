import { origin } from './config.mjs';
import { together } from '../public/together.mjs';
import { notify } from './push.mjs';
export async function celebrate(db, time, send = notify) {
  const { days, phrase } = together(time);
  if (!phrase || new Date(time).getUTCHours() !== 18)
    return;
  const { results } = await db.prepare('SELECT DISTINCT room FROM accounts').all();
  for (const { room } of results) {
    const claim = await db.prepare('INSERT OR IGNORE INTO together_alerts(room,days) VALUES(?,?)').bind(room, days).run();
    if (!claim.meta.changes)
      continue;
    const result = await send(db, { room, slot: 0 }, origin, 'together', { title: days + ' días juntos 💜', body: phrase });
    if (!result.accepted && result.devices)
      await db.prepare('DELETE FROM together_alerts WHERE room=? AND days=?').bind(room, days).run();
  }
}
