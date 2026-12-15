import { notify } from './push.mjs';
const day = 86400000;
export async function cards(sql, me) {
  const { results } = await sql(`SELECT s.id,a.name,s.slot=? AS mine,dress,bring,message,reveal,
 CASE WHEN s.slot=? THEN title END title,CASE WHEN s.slot=? THEN details END details,
 CASE WHEN s.slot=? THEN place END place,CASE WHEN s.slot=? THEN letter END letter,
 CASE WHEN s.slot=? THEN lat END lat,CASE WHEN s.slot=? THEN lon END lon
 FROM surprises s JOIN accounts a ON a.slot=s.slot AND a.room=s.room WHERE s.room=?`, ...Array(7).fill(me.slot), me.room).all();
  return results;
}
export async function change(db, sql, me, b, origin, fail, ctx) {
  const { room, slot } = me, now = Date.now(), { op, reveal } = b;
  const id = op === 'create' ? crypto.randomUUID() : String(b.id);
  if (['create', 'move'].includes(op) && (!Number.isSafeInteger(reveal) || reveal <= now || reveal > 253402300799999))
    fail(400, 'Elige una hora futura de revelación en Colombia.');
  let q, event;
  if (op === 'create') {
    const str = (key, max) => {
      const value = String(b[key] ?? '').trim();
      if (value.length > max)
        fail(400, 'Revisa la longitud de los campos.');
      return value;
    };
    const title = str('title', 120), place = str('place', 200), { lat = null, lon = null } = b;
    if (!title || (!place && lat === null) || (lat !== null || lon !== null) &&
      (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180))
      fail(400, 'Indica el nombre y el destino secreto.');
    q = sql(`INSERT OR IGNORE INTO surprises(id,room,slot,title,details,place,lat,lon,dress,bring,message,letter,reveal,origin,reminded)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, room, slot, title, str('details', 3000), place, lat, lon, str('dress', 300), str('bring', 300), str('message', 600), str('letter', 3000), reveal, origin, Number(reveal - now < day));
    event = 'wrapped';
  }
  else if (op === 'open') {
    q = sql('UPDATE surprises SET opened=1 WHERE id=? AND room=? AND slot<>? AND reveal<=?', id, room, slot, now);
    event = 'opened';
  }
  else {
    const where = ' WHERE id=? AND room=? AND slot=? AND reveal>?';
    const args = [id, room, slot, now];
    if (op === 'move') {
      q = sql('UPDATE surprises SET reveal=?,reminded=?' + where + ' AND reveal<>?', reveal, Number(reveal - now < day), ...args, reveal);
      event = 'moved';
    }
    else if (op === 'early') {
      q = sql('UPDATE surprises SET reveal=?,announced=1' + where, now, ...args);
      event = 'ready';
    }
    else if (op === 'cancel') {
      q = sql('DELETE FROM surprises' + where, ...args);
      event = 'canceled';
    }
    else
      fail(400, 'Acción desconocida.');
  }
  if (!(await q.run()).meta.changes)
    fail(409, op === 'create' ? 'Ya tienes una sorpresa sin abrir.' : 'Acción no disponible. Revisa la hora y actualiza Inicio.');
  ctx.waitUntil(notify(db, me, origin, event, op === 'opened' ? id : null));
  return { ok: true, id };
}
export async function tick(db, now = Date.now(), send = notify) {
  for (const [flag, test, event] of [['announced', 'reveal<=?', 'ready'], ['reminded', 'reveal>? AND reveal<=?', 'tomorrow']]) {
    const { results } = await db.prepare(`UPDATE surprises SET ${flag}=1 WHERE ${flag}=0 AND ${test} RETURNING room,slot,origin,id,reveal`)
      .bind(...(event === 'ready' ? [now] : [now, now + day])).all();
    for (const row of results) {
      try {
        const result = await send(db, row, row.origin, event, null);
        if (result.devices && !result.accepted)
          throw Error('push');
      }
      catch {
        await db.prepare(`UPDATE surprises SET ${flag}=0 WHERE id=? AND reveal=?`).bind(row.id, row.reveal).run();
      }
    }
  }
}
