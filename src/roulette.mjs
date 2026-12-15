import { notify } from './push.mjs';
export async function roulette(sql, me, b, fail, ctx, db, origin) {
  const room = me.room;
  const read = () => sql('SELECT * FROM roulette WHERE room=?', room).first();
  const r = await read() || { rev: 0, used: '[]', start: 0 };
  const { results: plans } = await sql('SELECT id,title FROM plans WHERE room=? AND done=0 AND surprise=0 ORDER BY id', room).all();
  const active = Date.now() < r.start + 1800000;
  const used = new Set(active ? JSON.parse(r.used) : []);
  const pool = plans.filter(p => !used.has(p.id));
  const winner = active ? plans.find(p => p.id === r.winner) : null;
  const view = () => ({
    plans,
    rev: r.rev,
    start: active ? r.start : 0,
    winner,
    left: pool.length,
    clock: Date.now()
  });
  if (!b)
    return view();
  if (b.rev !== r.rev)
    return roulette(sql, me, null);
  if (b.op === 'pick') {
    if (!winner || Date.now() < r.start + 5000)
      fail(409, 'El resultado ya no está disponible.');
    const result = await sql('UPDATE plans SET destiny=1 WHERE room=? AND id=? AND done=0 AND surprise=0 AND EXISTS(SELECT 1 FROM roulette WHERE room=? AND rev=?)', room, winner.id, room, r.rev).run();
    if (!result.meta.changes)
      fail(409, 'El plan cambió.');
    return { picked: winner.id };
  }
  if (Date.now() < r.start + 5000)
    return view();
  if (plans.length < 2)
    fail(409, 'Se necesitan dos planes normales pendientes.');
  const reset = b.op === 'reset';
  if (reset ? pool.length : b.op !== 'spin' || !pool.length)
    fail(409, 'Revisa los planes disponibles.');
  const id = reset ? null : pool[Math.floor(Math.random() * pool.length)].id;
  const start = reset ? 0 : Date.now() + 1400;
  const result = await sql(`INSERT INTO roulette(room,rev,used,winner,start) VALUES(?,?,?,?,?)
 ON CONFLICT(room) DO UPDATE SET rev=excluded.rev,used=excluded.used,winner=excluded.winner,start=excluded.start WHERE roulette.rev=?`, room, r.rev + 1, reset ? '[]' : JSON.stringify([...used, id]), id, start, r.rev).run();
  if (result.meta.changes && id)
    ctx.waitUntil((async () => {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, start + 5000 - Date.now())));
      await notify(db, me, origin, 'destiny', id);
    })().catch(() => console.warn('No se pudo enviar el resultado')));
  return roulette(sql, me, null);
}
