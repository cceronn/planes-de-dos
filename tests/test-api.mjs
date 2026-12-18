import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { maintain } from '../src/maintenance.mjs';
const origin = 'https://example.org';
const account = { name: 'Ana', password: 'Prueba-1234', code: 'demo-a' };
function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort())
    db.exec(readFileSync('migrations/' + f, 'utf8'));
  function prepare(q, args = []) {
    const stmt = db.prepare(q);
    return {
      bind: (...values) => prepare(q, values),
      first: () => stmt.get(...args),
      run: () => ({ meta: stmt.run(...args) }),
      all: () => ({ results: stmt.all(...args) }),
      execute: () => stmt.columns().length ? { results: stmt.all(...args) } : { meta: stmt.run(...args) }
    };
  }
  const DB = {
    prepare,
    batch(list) {
      db.exec('BEGIN');
      try {
        const r = list.map(x => x.execute());
        db.exec('COMMIT');
        return r;
      }
      catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
  };
  let cookie = '';
  async function call(path, body, status = 200, from = origin) {
    const tasks = [];
    const response = await worker.fetch(new Request(origin + '/api/' + path, {
      headers: { Origin: from, Cookie: cookie, 'Content-Type': 'application/json' },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined
    }), { DB, ACTIVACION_1: 'demo-a', ACTIVACION_2: 'demo-b' }, { waitUntil: p => tasks.push(p) });
    await Promise.all(tasks);
    assert.equal(response.status, status, path + ' ' + response.status);
    if (response.headers.has('Set-Cookie'))
      cookie = response.headers.get('Set-Cookie').split(';')[0];
    return response;
  }
  return { db, call, DB };
}
test('Registro, cookie, cambio de nombre y cierre', async () => {
  const { call } = fixture();
  await call('register', { ...account, password: 'corta' }, 400);
  await call('register', { ...account, name: 'X'.repeat(51) }, 400);
  const cookie = (await call('register', account)).headers.get('Set-Cookie');
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax'])
    assert(cookie.includes(flag));
  await call('rename', { current: account.password, next: 'Eva' });
  assert.equal((await (await call('state')).json()).name, 'Eva');
  await call('logout', {});
  await call('state', null, 401);
  await call('login', { name: 'Eva', password: account.password });
});
test('Recuperación invalida las sesiones y la contraseña anterior', async () => {
  const { call } = fixture();
  await call('register', account);
  await call('recover', { ...account, code: 'demo-b' }, 403);
  const updated = { ...account, password: 'Otro-secreto' };
  await call('recover', updated);
  await call('state', null, 401);
  await call('login', account, 401);
  await call('login', updated);
});
test('Cambiar contraseña requiere la actual y conserva solo la sesión de quien la cambia', async () => {
  const { call, db } = fixture();
  const next = 'Otro-secreto';
  await call('change-password', { current: account.password, next }, 401);
  await call('register', account);
  await call('login', account);
  await call('change-password', { current: 'No coincide', next }, 400);
  await call('change-password', { current: account.password, next: 'corta' }, 400);
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 2);
  await call('change-password', { current: account.password, next });
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 1);
  assert.equal((await (await call('state')).json()).name, account.name);
  await call('login', account, 401);
  await call('login', { ...account, password: next });
});
test('Fotos privadas y separación de salas', async () => {
  const { call, db } = fixture();
  await call('gallery/01', null, 401);
  await call('register', account);
  db.exec("INSERT INTO gallery_chunks VALUES('otra','01',0,X'00'),('pareja','01',1,X'03'),('pareja','01',0,X'0102')");
  const response = await call('gallery/01');
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
  await call('gallery/12', null, 404);
  await call('memory-photo?slot=4', null, 400);
});
test('Conflicto de versiones y archivo al volver a pendiente', async () => {
  const { call, db } = fixture();
  await call('register', account);
  await call('save', { title: 'Prueba', day: '2026-02-31' }, 400);
  await call('save', { title: 'Café' });
  const { id } = db.prepare('SELECT id FROM plans').get();
  await call('complete', {
    id,
    version: 1,
    realized: '2025-01-01',
    felt: 'Bien',
    liked: 'Todo',
    disliked: 'Nada',
    improve: 'Nada',
    photos: ['/9j/AAAA']
  });
  await call('toggle', { id, version: 1 }, 409);
  await call('toggle', { id, version: 2 });
  const plan = (await (await call('state')).json()).plans[0];
  assert.equal(plan.realized, null);
  assert.equal(plan.memories.length, 0);
  assert.equal(db.prepare('SELECT realized FROM archived_completions JOIN memories USING(completion_id)').get().realized, '2025-01-01');
});
test('Orígenes ajenos y solicitudes inválidas', async () => {
  const { call } = fixture();
  await call('register', account, 403, 'https://otro.example');
  await call('register', [], 400);
  await call('login', { name: 'x'.repeat(17000) }, 413);
});
test('Limpieza selectiva de sesiones e intentos', async () => {
  const { db, DB, call } = fixture();
  await call('register', account);
  db.exec("INSERT INTO sessions VALUES('caducada','Ana',0);INSERT INTO attempts VALUES('viejo',1);UPDATE attempt_expiry SET expires=1 WHERE key='viejo'");
  const time = new Date();
  time.setUTCHours(8, 0, 0, 0);
  // El registro usa el reloj real de SQLite. Fijamos el vencimiento respecto a las 08:00 UTC simuladas.
  db.prepare("UPDATE attempt_expiry SET expires=? WHERE key<>'viejo'").run(+time / 1000 + 1200);
  await maintain(DB, +time);
  for (const table of ['sessions', 'attempts', 'attempt_expiry'])
    assert.equal(db.prepare('SELECT COUNT(*) n FROM ' + table).get().n, 1, table);
  await call('state');
});
