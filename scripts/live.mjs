import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
const WS = createRequire(import.meta.url)('ws');
const origin = 'http://127.0.0.1:8791';
async function call(route, body, cookie = '') {
  const res = await fetch(origin + '/api/' + route, {
    method: body ? 'POST' : 'GET',
    headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok)
    throw Error(route + ' ' + res.status + ' ' + (await res.text()).slice(0, 150));
  return res;
}
async function login(name, code) {
  const body = { name, code, password: 'testing-123' };
  const result = await call('login', body).catch(() => call('register', body));
  return result.headers.get('set-cookie').split(';')[0];
}
const a = await login('A', 'demo-one'), b = await login('B', 'demo-two');
const socket = new WS('ws://127.0.0.1:8791/api/live', { closeTimeout: 2000, headers: { Origin: origin, Cookie: b } });
const next = event => once(socket, event, { signal: AbortSignal.timeout(8000) });
try {
  await next('open');
  const title = 'Prueba en vivo ' + Date.now();
  const message = next('message');
  await call('save', { title }, a);
  assert.equal(String((await message)[0]), 'update');
  assert.equal((await (await call('state', null, b)).json()).plans[0].title, title);
  const closed = next('close');
  await call('logout', {}, b);
  assert.equal((await fetch(origin + '/api/state', { headers: { Cookie: b } })).status, 401);
  assert.equal((await closed)[0], 1008);
  console.log('Dos sesiones, actualización WebSocket, estado compartido y revocación OK');
}
finally {
  socket.terminate();
}
