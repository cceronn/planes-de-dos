import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { signals, SIGNAL_RETENTION } from '../src/signals.mjs';

function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const file of ['0008.sql', '0013.sql']) db.exec(readFileSync('migrations/' + file, 'utf8'));
  db.exec("CREATE TABLE accounts(room,slot,name); INSERT INTO accounts VALUES('a',1,'Ana'),('a',2,'Luis'),('b',1,'Eva'),('b',2,'Leo')");
  const adapter = { prepare: q => ({ bind: (...args) => ({
    first: () => db.prepare(q).get(...args),
    all: () => ({ results: q.includes('push_devices') ? [] : db.prepare(q).all(...args) })
  }) }) };
  const tasks = [];
  const ctx = { waitUntil: p => tasks.push(p) };
  const fail = code => { throw Error(String(code)); };
  const call = (room, slot, body = null, before = null) => signals(adapter,
    { room, slot, name: slot === 1 ? 'Ana' : 'Luis' }, body, fail, ctx, 'https://example.com', before);
  return { db, call, tasks };
}

test('Señales privadas, simultaneidad y espera de cinco segundos', async () => {
  const { db, call, tasks } = fixture();
  const both = await Promise.allSettled([call('a', 1, { index: 0 }), call('a', 1, { index: 1 })]);
  assert.equal(both[0].status, 'fulfilled');
  assert.equal(both[1].reason.message, '429');
  await call('a', 2, { index: 4 });
  await call('b', 1, { index: 15 });
  await assert.rejects(call('a', 1, { index: 16 }), /400/);
  const page = await call('a', 1);
  assert.deepEqual(page.events.map(e => [e.slot, e.kind, e.name]), [[1, 0, 'Ana'], [2, 4, 'Luis']]);
  assert(page.wait > 0 && page.wait <= 5000);
  assert.equal((await call('b', 2)).events.length, 1);
  db.exec('UPDATE signal_counts SET last1=last1-5000 WHERE room=\'a\'');
  await call('a', 1, { index: 15 });
  assert.equal(db.prepare("SELECT total FROM signal_counts WHERE room='a'").get().total, 3);
  await Promise.all(tasks);
});

test('Historial paginado y limitado a treinta días', async () => {
  const { db, call } = fixture();
  const insert = db.prepare('INSERT INTO signal_events(room,slot,kind,sent_at) VALUES(?,?,?,?)');
  const now = Date.now();
  insert.run('a', 1, 0, now - SIGNAL_RETENTION - 1);
  for (let i = 0; i < 105; i++) insert.run('a', 1 + i % 2, i % 16, now + i);
  const page = await call('a', 1);
  assert.equal(page.events.length, 100);
  assert.equal(page.events[0].id, page.before);
  const older = await call('a', 1, null, String(page.before));
  assert.equal(older.events.length, 5);
  assert.equal(older.before, null);
  await assert.rejects(call('a', 1, null, '0'), /400/);
});
