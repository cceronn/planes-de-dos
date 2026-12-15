import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { manage, notify, announceAndroid } from '../src/push.mjs';
const db = new DatabaseSync(':memory:');
for (const name of ['0001', '0005', '0011'])
  db.exec(readFileSync('migrations/' + name + '.sql', 'utf8'));
db.exec("INSERT INTO accounts VALUES ('b','','','room',2); INSERT INTO sessions VALUES ('token','b',9999999999999)");
const d = { prepare: q => ({ bind: (...values) => bind(q, values), ...bind(q, []) }) };
function bind(q, args) {
  return {
    first: () => db.prepare(q).get(...args),
    all: () => ({ results: db.prepare(q).all(...args) }),
    run: () => db.prepare(q).run(...args)
  };
}
const origin = 'https://example.com';
const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/test',
  keys: {
    auth: Buffer.alloc(16, 2).toString('base64url'),
    p256dh: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')
  }
};
const call = action => manage(d, 'token', { action, subscription }, origin, () => assert.fail());
const send = () => notify(d, { name: 'a', room: 'room', slot: 1 }, origin, 'signal', { title: 'test', body: 'test' });
assert.equal((await send()).devices, 0);
await call('on');
assert.equal((await call('status')).active, true);
let http = 201, high = false;
globalThis.fetch = async (url, opts) => {
  high = opts.headers.Urgency === 'high';
  return new Response('', { status: http });
};
assert.equal((await send()).accepted, 1);
assert(high);
let deliveries = 0;
const transport = globalThis.fetch;
globalThis.fetch = (...args) => {
  deliveries++;
  return transport(...args);
};
const release = { code: 3, version: '1.0.2' };
await announceAndroid(d, origin, release);
assert.equal(deliveries, 0);
await manage(d, 'token', { action: 'status', subscription, android: 2 }, origin, () => assert.fail());
await announceAndroid(d, origin, release);
await announceAndroid(d, origin, release);
assert.equal(deliveries, 1);
http = 410;
assert.deepEqual((await send()).errors, [410]);
assert.equal((await call('status')).active, false);
console.log('OK registro, envío simulado y eliminación de suscripción vencida');
