import { origin } from './config.mjs';
import { notify, announceAndroid } from './push.mjs';
import release from '../public/descargas/version.json' with { type: 'json' };
async function both(db, room, key, title, body, send) {
  const claim = await db.prepare('INSERT OR IGNORE INTO special_alerts(room,k) VALUES(?,?)').bind(room, key).run();
  if (!claim.meta.changes)
    return;
  try {
    const r = await send(db, { room, slot: 0 }, origin, 'together', { title, body });
    if (r.devices && !r.accepted)
      throw Error('No se pudo enviar');
  }
  catch (error) {
    await db.prepare('DELETE FROM special_alerts WHERE room=? AND k=?').bind(room, key).run();
    throw error;
  }
}
export async function afterMemory(db, me, id, info, send = notify) {
  const tasks = [];
  if ([5, 10, 25, 50, 100].includes(info.count))
    tasks.push(both(db, me.room, 'dates-' + info.count, '💜 ¡Ya van ' + info.count + ' citas juntos!', 'Cada salida suma una historia. ¿Cuál volverían a vivir?', send));
  if (info.pair)
    tasks.push(both(db, me.room, 'pair-' + info.pair, '💌 Ya escribieron los dos', 'Abran el álbum y descubran cómo vivió cada uno esta cita.', send));
  if (info.photo)
    tasks.push(send(db, me, origin, 'photos', id));
  await Promise.all(tasks);
}
export async function specials(db, time, send = notify) {
  const local = new Date(time - 18000000);
  if (local.getUTCMinutes() % 5)
    return;
  const date = local.toISOString().slice(0, 10);
  const name = { '07-25': 'Valeria', '08-30': 'Carlos' }[date.slice(5)];
  if (name && local.getUTCHours() === 9) {
    const { results } = await db.prepare('SELECT DISTINCT room FROM accounts').all();
    for (const { room } of results)
      await both(db, room, date, '🎂 ¡Feliz cumpleaños, ' + name + '!', 'Que este nuevo año de vida les regale más aventuras, abrazos y recuerdos juntos. 💜', send);
  }
  await announceAndroid(db, origin, release);
}
