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
  const r = await worker.fetch(new Request(origin + '/api/' + 'roulette', {
    method: b ? 'POST' : 'GET',
    headers: { Origin: origin, Cookie: 'plan_session=' + i, 'Content-Type': 'application/json' },
    body: JSON.stringify(b)
  }), { DB }, { waitUntil: p => p.catch(console.error) });
  const data = await r.json();
  assert.equal(r.status, status, JSON.stringify(data));
  return data;
}
function add(id, done = 0, surprise = 0) {
  db.prepare("INSERT INTO plans(id,room,title,details,place,day,author,done,surprise) VALUES(?,'pareja',?,'','','','u1',?,?)").run(id, id, done, surprise);
}
add('a');
add('secret', 0, 1);
add('past', 1);
const spin = rev => ({ op: 'spin', rev });
await call(1, spin(0), 409);
add('b');
const [a, b] = await Promise.all([call(1, spin(0)), call(2, spin(0))]);
assert.equal(a.rev, 1);
assert.equal(a.winner.id, b.winner.id);
assert.equal(a.plans.length, 2);
assert.equal((await call(2, spin(1))).rev, 1);
const end = () => db.exec("UPDATE roulette SET start=start-7000");
end();
const second = await call(2, spin(1));
assert.notEqual(a.winner.id, second.winner.id);
assert.equal(second.left, 0);
end();
await call(1, spin(2), 409);
await call(2, { op: 'pick', rev: 2 });
assert.deepEqual({ ...db.prepare('SELECT id,done FROM plans WHERE destiny=1').get() }, { id: second.winner.id, done: 0 });
assert.equal((await call(1, { op: 'reset', rev: 2 })).left, 2);
console.log('Ruleta OK');
