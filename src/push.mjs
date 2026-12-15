const c = crypto.subtle, utf = s => new TextEncoder().encode(s);
const encode = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const decode = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0));
const join = (...parts) => Uint8Array.from(parts.flatMap(p => Array.from(new Uint8Array(p))));
const curve = name => ({ name, namedCurve: 'P-256' });
async function keys(db) {
  const read = () => db.prepare('SELECT * FROM push_keys WHERE id=1').first();
  const current = await read();
  if (current)
    return current;
  const pair = await c.generateKey(curve('ECDSA'), true, ['sign', 'verify']);
  await db.prepare('INSERT OR IGNORE INTO push_keys VALUES(1,?,?)').bind(JSON.stringify(await c.exportKey('jwk', pair.privateKey)), encode(await c.exportKey('raw', pair.publicKey))).run();
  return read();
}
async function derive(secret, salt, info, bits) {
  const key = await c.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return c.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bits);
}
// RFC 8291, single aes128gcm record
async function encrypt(device, message) {
  const client = decode(device.p256dh), alg = curve('ECDH');
  const peer = await c.importKey('raw', client, alg, false, []);
  const pair = await c.generateKey(alg, true, ['deriveBits']);
  const pub = await c.exportKey('raw', pair.publicKey);
  const shared = await c.deriveBits({ name: 'ECDH', public: peer }, pair.privateKey, 256);
  const ikm = await derive(shared, decode(device.auth), join(utf('WebPush: info\0'), client, pub), 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const aes = await c.importKey('raw', await derive(ikm, salt, utf('Content-Encoding: aes128gcm\0'), 128), 'AES-GCM', false, ['encrypt']);
  const iv = await derive(ikm, salt, utf('Content-Encoding: nonce\0'), 96);
  const data = await c.encrypt({ name: 'AES-GCM', iv }, aes, join(utf(JSON.stringify(message)), [2]));
  return join(salt, [0, 0, 16, 0, 65], pub, data);
}
function valid(endpoint) {
  const u = new URL(endpoint);
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash &&
    (u.hostname === 'fcm.googleapis.com' || u.hostname === 'web.push.apple.com' || u.hostname.endsWith('.push.apple.com') || u.hostname === 'updates.push.services.mozilla.com');
}
async function send(db, d, k, origin, message) {
  let stage = 'destino';
  try {
    if (!valid(d.endpoint))
      throw Error();
    stage = 'firma VAPID';
    const jwt = [{ typ: 'JWT', alg: 'ES256' }, {
        aud: new URL(d.endpoint).origin,
        exp: Math.floor(Date.now() / 1000) + 3600,
        sub: origin + '/'
      }].map(v => encode(utf(JSON.stringify(v)))).join('.');
    const key = await c.importKey('jwk', JSON.parse(k.private_jwk), curve('ECDSA'), false, ['sign']);
    const sig = await c.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf(jwt));
    stage = 'cifrado';
    const body = await encrypt(d, message);
    stage = 'conexión';
    // Workers 2026-01-01 supports manual. Never follow a redirect with VAPID credentials.
    const res = await fetch(d.endpoint, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(9000),
      headers: {
        Authorization: 'vapid t=' + jwt + '.' + encode(sig) + ', k=' + k.public_key,
        Urgency: 'high',
        TTL: '86400',
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream'
      },
      body
    });
    stage = 'respuesta';
    if ([404, 410].includes(res.status))
      await db.prepare('DELETE FROM push_devices WHERE endpoint=? AND session_hash=?').bind(d.endpoint, d.session_hash).run();
    if (!res.ok)
      throw Object.assign(Error('Push ' + res.status), { http: res.status });
  }
  catch (e) {
    if (e.http)
      throw e;
    const kind = ['TimeoutError', 'AbortError', 'TypeError', 'OperationError', 'DataError', 'NotSupportedError'].includes(e.name) ? e.name : 'Error';
    throw Object.assign(Error(stage), { stage: stage + ' / ' + kind });
  }
}
export async function manage(db, token, b, origin, fail) {
  if (b.action === 'key')
    return { key: (await keys(db)).public_key };
  const { endpoint, keys: client } = b.subscription || {};
  try {
    if (typeof endpoint !== 'string' || endpoint.length > 2048 || !valid(endpoint) || decode(client.auth).length !== 16 || decode(client.p256dh).length !== 65)
      throw Error();
    await c.importKey('raw', decode(client.p256dh), curve('ECDH'), false, []);
  }
  catch {
    fail(400, 'Suscripción incompatible. Usa Safari en iPhone o Chrome en Android.');
  }
  const row = await db.prepare('SELECT * FROM push_devices WHERE endpoint=? AND session_hash=?').bind(endpoint, token).first();
  const android = Number.isSafeInteger(b.android) && b.android >= 0 ? b.android : null;
  const register = () => db.prepare('UPDATE push_devices SET android_code=? WHERE endpoint=? AND session_hash=?').bind(android, endpoint, token).run();
  if (row && b.action === 'status' && android !== null && row.android_code !== android)
    await register();
  if (b.action === 'on') {
    await db.prepare('INSERT OR REPLACE INTO push_devices(endpoint,session_hash,p256dh,auth) VALUES(?,?,?,?)').bind(endpoint, token, client.p256dh, client.auth).run();
    if (android !== null)
      await register();
    return { active: true };
  }
  if (b.action === 'off') {
    await db.prepare('DELETE FROM push_devices WHERE endpoint=? AND session_hash=?').bind(endpoint, token).run();
    return { active: false };
  }
  return { active: !!row && row.auth === client.auth && row.p256dh === client.p256dh };
}
export async function notify(db, me, origin, event, id) {
  const { results } = await db.prepare('SELECT d.* FROM push_devices d JOIN sessions s ON s.token=d.session_hash JOIN accounts a ON a.name=s.name WHERE a.room=? AND a.slot<>? AND s.expires>?').bind(me.room, me.slot, Date.now()).all();
  if (!results.length)
    return { devices: 0, accepted: 0, errors: [] };
  const k = await keys(db);
  const sent = await Promise.allSettled(results.map(d => send(db, d, k, origin, { event, id, sender: me.name })));
  const errors = sent.filter(r => r.status === 'rejected').map(r => r.reason?.http || r.reason?.stage || 'servidor');
  if (errors.length)
    console.warn('Falló Web Push', errors);
  return { devices: results.length, accepted: results.length - errors.length, errors };
}
export async function announceAndroid(db, origin, { code, version }) {
  if (!Number.isSafeInteger(code) || code <= 2)
    return;
  const { results } = await db.prepare('UPDATE push_devices SET announced_code=? WHERE android_code IS NOT NULL AND android_code<? AND announced_code<? AND session_hash IN (SELECT token FROM sessions WHERE expires>?) RETURNING *').bind(code, code, code, Date.now()).all();
  for (const d of results) {
    try {
      await send(db, d, await keys(db), origin, { event: 'apk', id: version });
    }
    catch {
      await db.prepare('UPDATE push_devices SET announced_code=? WHERE endpoint=? AND announced_code=?').bind(code - 1, d.endpoint, code).run();
    }
  }
}
