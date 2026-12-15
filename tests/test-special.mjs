import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { afterMemory, specials } from '../src/special.mjs';
import { saveMemory } from '../src/memories.mjs';
const sql = new DatabaseSync(':memory:');
for (const f of readdirSync('migrations').sort())
  sql.exec(readFileSync('migrations/' + f, 'utf8'));
sql.exec("INSERT INTO accounts(name,salt,digest,room,slot) VALUES ('Ana','','','r',1),('Leo','','','r',2); INSERT INTO plans(id,room,title,details,place,day,author) VALUES ('p','r','Cafe','','','','Ana')");
function stmt(q, args = []) {
  return {
    bind: (...args) => stmt(q, args),
    all: () => ({ results: sql.prepare(q).all(...args) }),
    run: () => ({ meta: sql.prepare(q).run(...args) })
  };
}
const db = { batch: list => list.map(x => x.run()) };
db.prepare = q => ({
  ...stmt(q),
  bind: (...args) => ({
    ...stmt(q, args),
    run: () => q.startsWith('SELECT') ? stmt(q, args).all() : stmt(q, args).run()
  })
});
const sent = [], send = async (db, who, url, event, data) => {
  sent.push([who.slot, event, data]);
  return { accepted: 1 };
};
for (const month of [6, 7])
  for (const min of [0, 5])
    await specials(db, Date.UTC(2027, month, month === 6 ? 25 : 30, 14, min), send);
assert.equal(sent.length, 2);
assert.match(sent[0][2].title, /Valeria/);
assert.match(sent[1][2].title, /Carlos/);
for (const count of [4, 5, 5, 10, 25, 50, 100])
  await afterMemory(db, { room: 'r' }, 'p', { count }, send);
assert.equal(sent.length, 7);
const photos = ['/9j/AAAA', '/9j/BBBB'];
async function save(name, revision, photos) {
  const info = {};
  assert(await saveMemory(db, 'r', name, {
    id: 'p',
    version: name === 'Ana' ? 1 : 2,
    realized: '2025-01-01',
    felt: 'Bien',
    liked: 'Todo',
    disliked: 'Nada',
    improve: 'Nada',
    revision,
    photos
  }, name === 'Ana', null, info));
  await afterMemory(db, { room: 'r', slot: 2 }, 'p', info, send);
}
await save('Ana', -1, photos);
await save('Leo', -1, photos);
assert.equal(sent.length, 9);
await save('Leo', 0, photos.reverse());
await save('Leo', 1, []);
assert.equal(sent.length, 9);
await save('Leo', 2, ['/9j/CCCC']);
assert.equal(sent.length, 10);
assert.equal(sent.at(-1)[1], 'photos');
