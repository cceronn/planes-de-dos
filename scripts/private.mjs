import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { gallery } from '../src/http.mjs';
const folder = process.argv[2];
const source = path => execFileSync('git', ['show', '51d02ee:' + path], { maxBuffer: 8 * 1024 * 1024 });
function readHome() {
  if (folder)
    return JSON.parse(readFileSync(resolve(folder, 'casa.json'), 'utf8'));
  const [, lat, lon] = source('api.mjs').toString().match(/Carlos',lat:([-\d.]+),lon:([-\d.]+)/);
  return { lat: +lat, lon: +lon };
}
const { lat, lon } = readHome();
assert(Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180);
const sql = ["INSERT OR IGNORE INTO home_places VALUES('pareja','Casa de Carlos'," + lat + "," + lon + ");"];
const images = new Map();
for (let i = 1; i <= 11; i++) {
  const id = String(i).padStart(2, '0');
  const bytes = folder ? readFileSync(resolve(folder, 'fotos', id + '.jpeg')) : source('public/fotos/' + id + '.jpeg');
  assert.equal(bytes.readUInt16BE(0), 65496);
  images.set(id, bytes);
  for (let pos = 0; pos < bytes.length; pos += 32000) {
    const hex = bytes.subarray(pos, pos + 32000).toString('hex');
    sql.push("INSERT OR IGNORE INTO gallery_chunks VALUES('pareja','" + id + "'," + pos / 32000 + ",X'" + hex + "');");
  }
}
const db = new DatabaseSync(':memory:');
for (let i = 1; i <= 12; i++)
  db.exec(readFileSync('migrations/' + String(i).padStart(4, '0') + '.sql', 'utf8'));
const script = sql.join('\n');
db.exec(script);
db.exec(script);
for (const [id, bytes] of images) {
  const result = await gallery((q, ...args) => ({ all: () => ({ results: db.prepare(q).all(...args) }) }), 'pareja', 'gallery/' + id, assert.fail);
  assert(bytes.equals(Buffer.from(await result.arrayBuffer())));
}
db.close();
mkdirSync('.wrangler', { recursive: true });
writeFileSync('.wrangler/private.sql', script);
console.log('11 fotos reconstruidas y verificadas byte por byte. SQL privado listo en .wrangler.');
