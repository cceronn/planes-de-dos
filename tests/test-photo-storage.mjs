import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadPhoto, photoResponse } from '../src/photo-storage.mjs';
import { saveMemory } from '../src/memories.mjs';

test('R2 privado: subida, propiedad, edición y lectura compatible', async () => {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').filter(f => f.endsWith('.sql')).sort())
    sqlite.exec(readFileSync('migrations/' + file, 'utf8'));
  sqlite.exec("INSERT INTO accounts(name,salt,digest,room,slot) VALUES('Ana','','','r',1),('Leo','','','r',2); INSERT INTO plans(id,room,title,details,place,day,author) VALUES('p','r','Café','','','','Ana')");
  function prepare(sql, args = []) {
    const stmt = sqlite.prepare(sql);
    return { bind: (...v) => prepare(sql, v), first: () => stmt.get(...args),
      run: () => ({ meta: stmt.run(...args) }),
      execute: () => stmt.columns().length ? { results: stmt.all(...args) } : { meta: stmt.run(...args) } };
  }
  const db = { prepare, batch: list => list.map(q => q.execute()) };
  const objects = new Map();
  const bucket = { put: (key, bytes) => objects.set(key, bytes), get: key => objects.has(key) ? { body: objects.get(key) } : null };
  const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
  const bytes = Uint8Array.of(255, 216, 255, 0);
  const request = () => new Request('https://example.org', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: bytes });
  const upload = await uploadPhoto(request(), db, bucket, { room: 'r', name: 'Ana' }, fail);
  const body = { id: 'p', version: 1, realized: '2025-01-01', felt: 'Bien', photos: [upload] };
  await assert.rejects(saveMemory(db, 'r', 'Leo', body, true, fail, {}, bucket), /no está disponible/);
  assert(await saveMemory(db, 'r', 'Ana', body, true, fail, {}, bucket));
  const ref = sqlite.prepare('SELECT photo FROM memories').get().photo;
  assert.match(ref, /^r2:/);
  assert.deepEqual(new Uint8Array(await (await photoResponse(bucket, ref, fail)).arrayBuffer()), bytes);
  assert(await saveMemory(db, 'r', 'Ana', { ...body, version: 2, revision: 0, photos: [{ existingSlot: 0 }] }, false, fail, {}, bucket));
  assert.equal(sqlite.prepare('SELECT photo FROM memories').get().photo, ref);
  await assert.rejects(saveMemory(db, 'r', 'Ana', { ...body, version: 2, revision: 0, photos: [{ existingSlot: 0 }] }, false, fail, {}, bucket), /cambió/);
  assert.deepEqual(new Uint8Array(await (await photoResponse(null, '/9j/AA==', fail)).arrayBuffer()), bytes);
  await assert.rejects(photoResponse(null, ref, fail), /no está disponible/);
  sqlite.close();
});
