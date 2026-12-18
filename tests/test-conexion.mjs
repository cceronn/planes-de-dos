import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const interval = globalThis.setInterval;
globalThis.setInterval = (...a) => interval(...a).unref();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const storage = new Map(), cache = new Map(), events = {};
const el = () => ({
  style: {},
  setAttribute() { },
  append(...args) {
    this.items = args;
  },
  replaceChildren() { },
  prepend(a) {
    this.banner = a;
  },
  after(p) {
    this.panel = p;
  },
  parentElement: { append() { } },
  click() { }
});
const opt = {}, status = {}, board = el(), link = el();
globalThis.document = {
  hidden: false,
  createElement: el,
  body: el(),
  getElementById: id => id === 'localOpt' ? opt : status,
  querySelector: s => s === '#board' ? board : s.includes('apkLink') ? link : null,
  querySelectorAll: () => [],
  addEventListener: (k, f) => events[k] = f
};
globalThis.window = globalThis;
const windowEvents = new EventTarget();
globalThis.dispatchEvent = event => windowEvents.dispatchEvent(event);
globalThis.location = new URL('https://example.org/');
globalThis.addEventListener = (k, f) => events[k] = f;
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Android', onLine: true, serviceWorker: {} } });
globalThis.localStorage = {
  getItem: k => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
  removeItem: k => storage.delete(k)
};
globalThis.caches = {
  open: async () => ({
    put: (k, v) => cache.set(k, v),
    match: k => cache.get(k),
    keys: () => [...cache.keys()].map(k => ({ url: new URL(k, location).href })),
    delete: k => cache.delete(k)
  }),
  delete: () => cache.clear()
};
test('Copia voluntaria, límite de fotos y borrado', async () => {
  const { snapshot, clearLocal } = await import('../public/offline.js');
  globalThis.fetch = async () => new Response('photo', { headers: { 'Content-Type': 'image/jpeg' } });
  const s = {
    name: 'a',
    clock: Date.now(),
    sessionExpires: Date.now() + 360000,
    secret: 'privado',
    plans: [{
        title: 'Café',
        memories: Array.from({ length: 14 }, (_, sequence) => ({ sequence, has_photo: true }))
      }]
  };
  snapshot(s);
  assert.equal(cache.size, 0);
  opt.checked = true;
  opt.onchange();
  await sleep(80);
  assert.equal(cache.size, 13);
  assert.ok(!(await cache.get('/__lectura').text()).includes('privado'));
  await clearLocal();
  assert.equal(cache.size, 0);
  assert.equal(storage.size, 0);
});
test('Aviso solo para una versión superior y aplazamiento', async () => {
  const { installUpdates } = await import('../public/android-update.js');
  globalThis.location = new URL('https://example.org/?androidBuild=4&androidVersion=1.8.0&cita=1');
  globalThis.history = {
    replaceState: (_state, _title, url) => {
      assert.equal(url.search, '?cita=1');
      globalThis.location = url;
    }
  };
  let code = 4;
  globalThis.fetch = async () => Response.json({ code, version: code === 4 ? '1.8.0' : '1.8.1', notes: 'Prueba' });
  installUpdates();
  await sleep(10);
  assert.equal(link.panel.items[0].textContent, 'APK registrado · v1.8.0');
  assert.ok(board.banner.hidden);
  code = 5;
  await events.online();
  assert.equal(board.banner.hidden, false);
  board.banner.items[0].onclick();
  await events.online();
  assert.ok(board.banner.hidden);
});
test('WebSocket agrupa eventos y reconecta al volver internet', async () => {
  let ws, n = 0;
  globalThis.WebSocket = class {
    constructor() {
      ws = this;
    }
    close() { }
  };
  const { liveSync } = await import('../public/live.js');
  const done = liveSync(async () => {
    n++;
  }, () => true);
  done();
  const prev = ws;
  ws.onopen();
  ws.onmessage({ data: 'update' });
  await sleep(200);
  assert.equal(n, 1);
  navigator.onLine = false;
  events.offline();
  navigator.onLine = true;
  events.online();
  assert.notEqual(ws, prev);
  events.pagehide();
});
test('Sin red se sirve el lector y las API quedan fuera', async () => {
  const handlers = {};
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), {
    self: { location, addEventListener: (k, f) => handlers[k] = f },
    URL,
    caches,
    fetch: async () => {
      throw Error();
    }
  });
  cache.set('/offline', 'lector');
  let out;
  const send = p => handlers.fetch({
    request: { url: new URL(p, location), method: 'GET', mode: 'navigate' },
    respondWith: r => out = r
  });
  send('/api/state');
  assert.equal(out, undefined);
  send('/?cita=1');
  assert.equal(await out, 'lector');
});
