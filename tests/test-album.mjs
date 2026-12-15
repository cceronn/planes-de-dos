import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { saveMemory } from '../src/memories.mjs';
const sql = new DatabaseSync(':memory:');
for (const f of readdirSync('migrations').filter(f => f.endsWith('.sql')).sort())
  sql.exec(readFileSync('migrations/' + f, 'utf8'));
sql.exec("INSERT INTO accounts(name,salt,digest,room,slot) VALUES ('Ana','','','r',1),('Leo','','','r',2); INSERT INTO plans(id,room,title,details,place,day,author) VALUES ('p','r','Cafe','','','','Ana')");
const db = {
  prepare: q => ({ bind: (...args) => ({ run: () => q.startsWith("SELECT") ? { results: sql.prepare(q).all(...args) } : { meta: sql.prepare(q).run(...args) } }) }),
  batch: list => list.map(q => q.run())
};
const photos = Array(3).fill('/9j/' + 'A'.repeat(599996));
const save = (author, version, patch = {}) => saveMemory(db, 'r', author, {
  id: 'p',
  version,
  realized: '2025-01-01',
  felt: 'Bien',
  liked: 'Todo',
  disliked: 'Nada',
  improve: 'Nada',
  photos,
  ...patch
}, version === 1, (_, msg) => {
  throw Error(msg);
});
assert(await save('Ana', 1));
assert(await save('Leo', 2));
assert.equal(sql.prepare('SELECT sum((photo IS NOT NULL)+(photo2 IS NOT NULL)+(photo3 IS NOT NULL)) n FROM memories').get().n, 6);
assert(await save('Ana', 2, { revision: 0, photos: [], felt: 'Feliz' }));
assert.equal(await save('Ana', 2, { revision: 0 }), false);
assert.equal(sql.prepare("SELECT felt FROM memories WHERE author='Ana' AND photo IS NULL AND photo2 IS NULL AND photo3 IS NULL").get().felt, 'Feliz');
assert.equal(sql.prepare("SELECT length(photo3) n FROM memories WHERE author='Leo'").get().n, 600000);
await assert.rejects(save('Leo', 2, { photos: [...photos, photos[0]] }), /Máximo/);
