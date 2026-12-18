const enc = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
export const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export async function hash(s) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}
async function password(p, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256));
}
function validateName(name, fail) {
  if (!name || name.length > 50 || /[\x00-\x1f\x7f]/.test(name))
    fail(400, 'Elige un usuario de hasta 50 caracteres sin controles.');
}
function validatePassword(p, fail) {
  if (p.trim().length < 8 || p.length > 128)
    fail(400, 'Usa entre 8 y 128 caracteres.');
}
export async function authenticate({ path, req, env, sql, now, b, fail, reply }) {
  const name = (typeof b.name === 'string' ? b.name : '').trim().normalize('NFC'), p = typeof b.password === 'string' ? b.password : '';
  if (!name || !p)
    fail(400, 'Escribe tu usuario y contraseña.');
  const key = await hash((req.headers.get('CF-Connecting-IP') || 'local') + ':' + Math.floor(now / 600000));
  const tries = await sql('INSERT INTO attempts(key,n) VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n', key).first();
  if (tries.n > 45)
    fail(429, 'Espera diez minutos antes de intentar de nuevo.');
  const acct = await sql('SELECT * FROM accounts WHERE name=?', name).first();
  if (path === 'recover') {
    validatePassword(p, fail);
    const codes = [env.ACTIVACION_1, env.ACTIVACION_2];
    if (!acct || !codes[acct.slot - 1] || codes[0] === codes[1] || typeof b.code !== 'string' || b.code.trim() !== codes[acct.slot - 1])
      fail(403, 'Revisa el usuario y su código privado de activación.');
    const salt = random(), digest = await password(p, salt);
    const [updated] = await env.DB.batch([
      sql('UPDATE accounts SET salt=?,digest=? WHERE name=? AND slot=? AND digest=?', salt, digest, name, acct.slot, acct.digest),
      sql('DELETE FROM sessions WHERE name=? AND EXISTS(SELECT 1 FROM accounts WHERE name=? AND digest=?)', name, name, digest)
    ]);
    if (!updated.meta.changes)
      fail(409, 'La cuenta cambió. Inténtalo de nuevo.');
    return reply({ ok: true });
  }
  let verifiedDigest;
  if (path === 'register') {
    validateName(name, fail);
    validatePassword(p, fail);
    const codes = [env.ACTIVACION_1, env.ACTIVACION_2];
    if (codes.some(code => !code) || codes[0] === codes[1])
      fail(503, 'Falta configurar los dos códigos privados.');
    const slot = codes.indexOf(b.code) + 1;
    if (!slot)
      fail(403, 'Código de activación inválido.');
    const salt = random(), digest = await password(p, salt);
    const created = await sql('INSERT OR IGNORE INTO accounts(name,salt,digest,room,slot) VALUES(?,?,?,?,?)', name, salt, digest, 'pareja', slot).run();
    if (!created.meta.changes)
      fail(409, 'El usuario ya existe o ese código ya fue usado.');
    verifiedDigest = digest;
  }
  else {
    if (!acct || await password(p, acct.salt) !== acct.digest)
      fail(401, 'Revisa tu usuario y contraseña.');
    verifiedDigest = acct.digest;
  }
  const token = random();
  const signedIn = await sql('INSERT INTO sessions SELECT ?,name,? FROM accounts WHERE name=? AND digest=?', await hash(token), now + 2592000000, name, verifiedDigest).run();
  if (!signedIn.meta.changes)
    fail(409, 'La cuenta cambió. Inténtalo de nuevo.');
  const response = reply({ ok: true }, 'plan_session=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
  return response;
}
async function verifyCurrentPassword({ me, sql, now, current, fail }) {
  if (typeof current !== 'string' || !current || current.length > 128)
    fail(400, 'Escribe tu contraseña actual.');
  const tries = await sql('INSERT INTO attempts(key,n) VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n', 'change:' + me.slot + ':' + Math.floor(now / 600000)).first();
  if (tries.n > 10)
    fail(429, 'Espera diez minutos para volver a intentarlo.');
  if (await password(current, me.salt) !== me.digest)
    fail(400, 'Contraseña actual incorrecta.');
}
export async function renameAccount({ me, sql, now, token, b, fail, reply }) {
  const { name } = me;
  const { current, next } = b;
  const username = typeof next === 'string' ? next.trim().normalize('NFC') : '';
  validateName(username, fail);
  if (username === name)
    fail(400, 'Elige otro usuario de hasta 50 caracteres.');
  await verifyCurrentPassword({ me, sql, now, current, fail });
  const updated = await sql(`UPDATE accounts SET name=? WHERE name=? AND digest=?
    AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?)
    AND NOT EXISTS(SELECT 1 FROM accounts WHERE name=?)`, username, name, me.digest, token, now, username).run();
  if (!updated.meta.changes)
    fail(409, 'Ese usuario ya existe o la cuenta cambió.');
  return reply({ ok: true, name: username });
}
export async function changePassword({ env, me, sql, now, token, b, fail }) {
  const { current, next } = b;
  if (typeof next !== 'string')
    fail(400, 'Escribe una contraseña nueva.');
  validatePassword(next, fail);
  if (next === current)
    fail(400, 'Elige una contraseña diferente a la actual.');
  await verifyCurrentPassword({ me, sql, now, current, fail });
  const { name, digest: previous } = me;
  const salt = random(), digest = await password(next, salt);
  const otherSessions = `FROM sessions WHERE name=? AND token<>?
    AND EXISTS(SELECT 1 FROM accounts WHERE name=? AND digest=?)`;
  const [updated, revoked] = await env.DB.batch([
    sql(`UPDATE accounts SET salt=?,digest=? WHERE name=? AND digest=?
      AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?)`, salt, digest, name, previous, token, now),
    sql('SELECT token ' + otherSessions, name, token, name, digest),
    sql('DELETE ' + otherSessions, name, token, name, digest)
  ]);
  if (!updated.meta.changes)
    fail(409, 'La cuenta cambió. Inténtalo de nuevo.');
  return revoked.results.map(session => session.token);
}
