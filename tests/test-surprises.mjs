import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../src/worker.mjs';
import { tick } from '../src/surprises.mjs';
const db = new DatabaseSync(':memory:');
for (const f of fs.readdirSync('migrations').sort())
  db.exec(fs.readFileSync('migrations/' + f, 'utf8'));
const DB = {
  prepare(q) {
    const st = db.prepare(q);
    return { bind(...a) {
        return {
          first: () => st.get(...a),
          run: () => ({ meta: st.run(...a) }),
          all: () => ({ results: st.all(...a) })
        };
      } };
  },
  batch: a => a.map(s => s.all())
};
for (const i of [1, 2]) {
  db.prepare("INSERT INTO accounts(name,salt,digest,room,slot) VALUES(?,'','','pareja',?)").run('u' + i, i);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(String(i)).digest('hex'), 'u' + i, Date.now() + 1e8);
}
const origin = 'https://example.org';
async function call(i, b, status = 200) {
  const r = await worker.fetch(new Request(origin + '/api/' + (b ? 'surprise' : 'state'), {
    method: b ? 'POST' : 'GET',
    headers: { Origin: origin, Cookie: 'plan_session=' + i, 'Content-Type': 'application/json' },
    body: JSON.stringify(b)
  }), { DB }, { waitUntil: p => p.catch(console.error) });
  const data = await r.json();
  assert.equal(r.status, status, JSON.stringify(data));
  return data;
}
const reveal = Date.now() + 90000000;
const payload = {
  op: 'create',
  title: 'hidden1',
  details: 'hidden2',
  place: 'hidden3',
  letter: 'hidden4',
  dress: 'casual',
  lat: 5.123,
  lon: -75.123,
  reveal
};
const { id } = await call(1, payload);
await call(1, payload, 409);
const other = await call(2);
assert(!/hidden|5\.123/.test(JSON.stringify(other)));
assert.equal(other.surprises[0].dress, 'casual');
assert.equal((await call(1)).surprises[0].title, payload.title);
await call(2, { op: 'early', id }, 409);
await call(2, { op: 'open', id }, 409);
await call(1, { op: 'move', id, reveal: reveal + 1000 });
const events = [], send = async (d, m, o, e) => {
  events.push(e);
  return {};
};
for (const t of [reveal - 86399000, reveal - 86000000, reveal + 1000, reveal + 2000])
  await tick(DB, t, send);
assert.deepEqual(events, ['tomorrow', 'ready']);
await call(1, { op: 'early', id });
await call(1, { op: 'open', id }, 409);
await call(2, { op: 'open', id });
await call(2, { op: 'open', id }, 409);
const s = await call(2);
assert.equal(s.plans[0].letter, 'hidden4');
assert.equal(s.plans[0].day, '');
assert.equal(s.plans[0].surprise, 1);
assert.equal(s.surprises.length, 0);
await call(1, { op: 'cancel', id: (await call(1, payload)).id });
console.log('OK');
