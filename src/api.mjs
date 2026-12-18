import { afterMemory } from './special.mjs';
import { connect, invalidate } from './live.mjs';
import { roulette } from './roulette.mjs';
import { change } from './surprises.mjs';
import { manage, notify } from './push.mjs';
import { saveMemory } from './memories.mjs';
import { query } from './queries.mjs';
import { gallery, boundedText, validDate } from './http.mjs';
import { authenticate, renameAccount, changePassword, hash, random } from './accounts.mjs';
import { signals } from './signals.mjs';
import { uploadPhoto } from './photo-storage.mjs';
function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export async function api(req, env, ctx) {
  const path = new URL(req.url).pathname.slice(5), now = Date.now();
  const sql = (q, ...v) => env.DB.prepare(q).bind(...v);
  let onChange;
  const reply = (data, cookie) => {
    onChange?.();
    return Response.json(data, { headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
  };
  const post = req.method === 'POST';
  if (!post && req.method !== 'GET')
    fail(405, 'Método inválido.');
  if (post && (req.headers.get('Origin') !== new URL(req.url).origin ||
    (path === 'photo-upload' ? req.headers.get('Content-Type') !== 'image/jpeg' : !req.headers.get('Content-Type')?.startsWith('application/json'))))
    fail(403, 'Solicitud inválida.');
  let b = {};
  if (post && path !== 'photo-upload') {
    const limit = ['complete', 'memory'].includes(path) ? 2160000 : 16000;
    const raw = await boundedText(req, limit, fail);
    try {
      b = JSON.parse(raw);
    }
    catch {
      fail(400, 'Datos inválidos.');
    }
    if (!b || Array.isArray(b) || typeof b !== 'object')
      fail(400, 'Datos inválidos.');
  }
  if (post && ['login', 'register', 'recover'].includes(path))
    return authenticate({ path, req, env, sql, now, b, fail, reply });
  const token = await hash((req.headers.get('Cookie') || '').match(/(?:^|; )plan_session=([a-f0-9]+)/)?.[1] || '');
  const me = await sql('SELECT a.*,s.expires FROM sessions s JOIN accounts a ON a.name=s.name WHERE token=? AND expires>?', token, now).first();
  if (!me)
    fail(401, 'Ingresa a tu cuenta.');
  const { room, name } = me;
  if (post && path === 'photo-upload')
    return reply(await uploadPhoto(req, env.DB, env.PHOTOS, me, fail));
  if (!post && path.startsWith('gallery/'))
    return gallery(sql, room, path, fail);
  if (!post && path === 'live')
    return connect(req, env, me, token);
  let revoked = [];
  if (post && path !== 'push')
    onChange = () => ctx.waitUntil(invalidate(env, room, revoked).catch(() => console.warn('Live unavailable')));
  if (path === 'signals')
    return reply(await signals(env.DB, me, post ? b : null, fail, ctx, new URL(req.url).origin, new URL(req.url).searchParams.get('before')));
  if (path === 'roulette')
    return reply(await roulette(sql, me, post ? b : null, fail, ctx, env.DB, new URL(req.url).origin));
  if (!post && ['state', 'memory-photo'].includes(path))
    return query({ env, path, sql, me, reply, req, fail });
  if (!post)
    fail(405, 'Método inválido.');
  if (path === 'rename')
    return renameAccount({ me, sql, now, token, b, fail, reply });
  if (path === 'change-password') {
    revoked = await changePassword({ env, me, sql, now, token, b, fail });
    return reply({ ok: true });
  }
  if (path === 'logout') {
    await sql('DELETE FROM sessions WHERE token=?', token).run();
    revoked = [token];
    return reply({ ok: true }, 'plan_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  }
  if (path === 'gift-seen') {
    await sql('UPDATE accounts SET gift_seen=1 WHERE name=?', name).run();
    return reply({ ok: true });
  }
  if (path === 'surprise')
    return reply(await change(env.DB, sql, me, b, new URL(req.url).origin, fail, ctx));
  if (path === 'push')
    return reply(await manage(env.DB, token, b, new URL(req.url).origin, fail));
  const success = (id = b.id) => {
    const event = path === 'save' && !b.id ? 'create' : path;
    if (['create', 'complete', 'memory', 'save'].includes(event)) {
      ctx.waitUntil(notify(env.DB, me, new URL(req.url).origin, event, id).catch(() => console.warn('No se pudo notificar')));
    }
    return reply({ ok: true });
  };
  if (path === 'save') {
    const field = (k, max) => {
      const v = String(b[k] ?? '').trim();
      if (v.length > max)
        fail(400, 'Un campo supera el límite.');
      return v;
    };
    const title = field('title', 120), details = field('details', 4500), place = field('place', 200), day = field('day', 10);
    let { lat = null, lon = null } = b;
    if (!title || (day && !validDate(day)) || (lat !== null || lon !== null) && (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180))
      fail(400, 'Revisa el título, la fecha y las coordenadas.');
    const data = [title, details, place, lat, lon, day];
    if (!b.id) {
      const id = random();
      await sql('INSERT INTO plans(id,room,title,details,place,lat,lon,day,author) VALUES(?,?,?,?,?,?,?,?,?)', id, room, ...data, name).run();
      return success(id);
    }
    const unchanged = await sql('SELECT 1 FROM plans WHERE id=? AND room=? AND version=? AND title=? AND details=? AND place=? AND lat IS ? AND lon IS ? AND day=?', b.id, room, b.version, ...data).first();
    if (unchanged)
      return reply({ ok: true });
    const r = await sql('UPDATE plans SET title=?,details=?,place=?,lat=?,lon=?,day=?,version=version+1 WHERE id=? AND room=? AND version=?', ...data, b.id, room, b.version).run();
    if (r.meta.changes)
      return success();
  }
  else if (path === 'complete' || path === 'memory') {
    const info = {};
    if (await saveMemory(env.DB, room, name, b, path === 'complete', fail, info, env.PHOTOS)) {
      ctx.waitUntil(afterMemory(env.DB, me, b.id, info));
      return success();
    }
  }
  else if (path === 'delete' || path === 'toggle') {
    const q = path === 'delete' ? 'DELETE FROM plans' : 'UPDATE plans SET done=0,realized=NULL,destiny=0,completion_id=NULL,version=version+1';
    if (path === 'toggle') {
      const r = await sql(q + ' WHERE id=? AND room=? AND version=? AND done=1', b.id, room, b.version).run();
      if (r.meta.changes)
        return success();
      fail(409, 'El plan cambió. Cierra la ficha y vuelve a abrirla.');
    }
    const r = await sql(q + ' WHERE id=? AND room=? AND version=?', b.id, room, b.version).run();
    if (r.meta.changes)
      return success();
  }
  else
    fail(404, 'Ruta desconocida.');
  fail(409, 'El plan cambió. Cierra la ficha y vuelve a abrirla.');
}
