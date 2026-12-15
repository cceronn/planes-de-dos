import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { signals } from '../src/signals.mjs';
const db = new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0008.sql', 'utf8'));
db.exec("create table accounts(room,slot);insert into accounts values('a',1),('a',2)");
let targets = [];
const adapter = { prepare: q => ({ bind: (...args) => ({
      first: () => db.prepare(q).get(...args),
      all: () => {
        targets.push(args[1]);
        return { results: [] };
      }
    }) }) };
const send = (slot, index) => signals(adapter, { room: 'a', slot, name: 'Test' }, { index }, code => {
  throw Error(String(code));
}, { waitUntil() { } }, 'https://example.com');
const both = await Promise.allSettled([send(1, 0), send(1, 1)]);
assert.equal(both[0].value.total, 1);
assert.equal(both[1].reason.message, '429');
assert.equal((await send(2, 4)).counts.s4, 1);
await assert.rejects(send(2, 16), /400/);
db.exec('update signal_counts set total=99,last1=last1-30000');
targets = [];
assert.equal((await send(1, 15)).total, 100);
assert.deepEqual(targets.sort(), [1]);
console.log('Señales OK');
