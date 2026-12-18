const shell = 'dos-reader-1.11.2';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(shell);
  await c.addAll(['/offline', '/offline.js?reader'].map(url => new Request(url, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('fetch', event => {
  const r = event.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin)
    return;
  if (u.pathname === '/offline' || u.pathname === '/offline.js' && u.search === '?reader') {
    event.respondWith(caches.open(shell).then(async (c) => await c.match(r, { ignoreSearch: true }) || fetch(r)));
    return;
  }
  if (r.mode === 'navigate' && ['/', '/index.html'].includes(u.pathname)) {
    event.respondWith((async () => {
      try {
        const res = await fetch(r);
        if (res.status < 500)
          return res;
      }
      catch { }
      return await (await caches.open(shell)).match('/offline') || Response.error();
    })());
  }
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const previous = (await caches.keys()).filter(key => key.startsWith('dos-reader-') && key !== shell);
  await Promise.all(previous.map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('push', e => {
  const { event, id, sender } = e.data.json();
  const love = sender || 'Tu pareja';
  const messages = {
    destiny: '🎡 El destino ha elegido una cita para ustedes.',
    wrapped: '🎁 ' + love + ' ha preparado una sorpresa para ti.',
    tomorrow: '💜 En 24 horas podrás abrir tu sorpresa.',
    ready: sender ? '🎉 ' + love + ' adelantó la sorpresa. ¡Ya puedes abrirla!' : '🎉 ¡Llegó el momento! Ya puedes abrir tu sorpresa.',
    opened: '💌 ' + love + ' acaba de abrir tu sorpresa.',
    moved: '🕰️ ' + love + ' cambió la hora de revelación de tu sorpresa.',
    canceled: love + ' canceló una sorpresa pendiente.',
    save: love + ' modificó uno de sus planes. 💜',
    photos: '📸 ' + love + ' añadió fotos nuevas al álbum. 💜',
    apk: 'Ya puedes descargar la versión ' + id + ' de Planes de Dos para Android.',
    create: love + ' soñó otra cita contigo 💜',
    complete: love + ' guardó otro momento juntos en el álbum 💜',
    memory: love + ' añadió un recuerdo de ustedes dos 💜'
  };
  const custom = event === 'signal' || event === 'together';
  const title = custom ? id.title : event === 'apk' ? '💜 Actualización disponible' : 'Planes de Dos';
  const body = custom ? id.body : messages[event] || 'Hay novedades.';
  const data = event === 'signal' ? { signal: id.key } : event === 'together' ? {} : event === 'apk' ? { apk: true } : { id };
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      data,
      silent: false,
      vibrate: [180, 90, 180],
      requireInteraction: true
    }),
    event === 'complete' ? Promise.resolve() : self.clients.matchAll({ type: 'window' }).then(list => {
      for (const c of list)
        if (c.visibilityState === 'visible')
          c.postMessage({ kind: 'dos-alert', title, body, apk: data.apk });
    })
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.notification.data?.apk) {
    e.waitUntil(self.clients.openWindow('/?actualizar=1'));
    return;
  }
  if (e.notification.data?.signal) {
    e.waitUntil(self.clients.openWindow('/#signal=' + e.notification.data.signal));
    return;
  }
  const id = e.notification.data?.id;
  e.waitUntil(self.clients.openWindow(id ? '/?cita=' + encodeURIComponent(id) : '/'));
});
