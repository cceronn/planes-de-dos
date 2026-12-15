import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { celebrate } from '../src/together.mjs';
import { stats, together } from '../public/together.mjs';
const start = Date.parse('2026-07-16T05:00Z'), day = 86400000;
assert.deepEqual(together(start + 152 * day).parts, [0, 4, 29, 0, 0, 0]);
assert.deepEqual(together(start + 365 * day - 1).parts, [0, 11, 29, 23, 59, 59]);
assert.deepEqual(together(start + 365 * day).parts, [1, 0, 0, 0, 0, 0]);
assert.equal(stats([], []).percent, 0);
assert.deepEqual(stats([{ author: 'A', done: 1 }, { author: 'B', done: 0 }], ['A', 'B']), { percent: 50, total: 2, authors: [['A', 1], ['B', 1]] });
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync('migrations/0009.sql', 'utf8') + "CREATE TABLE accounts(room TEXT); INSERT INTO accounts VALUES('x'),('x')");
const db = { prepare(q) {
    const s = sql.prepare(q);
    return { all: () => ({ results: s.all() }), bind: (...a) => ({ run: () => ({ meta: s.run(...a) }) }) };
  } };
let sent = [];
for (let d = 0; d <= 1001; d++)
  for (const m of [-1, 0, 1, 59]) {
    await celebrate(db, start + d * day + 13 * 3600000 + m * 60000, async (_, me) => {
      assert.equal(me.slot, 0);
      sent.push([d, m]);
      return { accepted: 2 };
    });
  }
assert.deepEqual(sent, [100, 200, 300, 365, 500, 1000].map(d => [d, 0]));
console.log('OK', sent);
