const key = 'dos-local-v1', path = '/__lectura', flag = 'dos-lectura';
let latest, serial = Promise.resolve(), generation = 0;
const enqueue = fn => serial = serial.catch(() => { }).then(fn);
const status = t => {
  const el = document.getElementById('localStatus');
  if (el)
    el.textContent = t;
};
export async function clearLocal() {
  generation++;
  latest = null;
  try {
    localStorage.removeItem(flag);
  }
  catch { }
  const box = document.getElementById('localOpt');
  if (box)
    box.checked = false;
  status('');
  return enqueue(() => caches.delete(key)).catch(() => status('Borra los datos del sitio para eliminar la copia.'));
}
export function snapshot(data) {
  latest = data;
  const box = document.getElementById('localOpt');
  if (!box)
    return;
  try {
    if (!('caches' in window && 'serviceWorker' in navigator)) {
      box.disabled = true;
      return;
    }
    const owner = localStorage.getItem(flag);
    if (owner && owner !== data.name) {
      clearLocal();
      latest = data;
      return;
    }
    box.checked = !!owner;
    box.onchange = () => {
      if (!box.checked) {
        const old = latest;
        clearLocal();
        latest = old;
        return;
      }
      localStorage.setItem(flag, latest.name);
      snapshot(latest);
    };
    if (!owner)
      return;
    const run = ++generation;
    enqueue(async () => {
      if (run !== generation)
        return;
      const cache = await caches.open(key);
      const plans = data.plans.map(({ title, place, details, done, memories, id, completion_id }) => ({
        title,
        place,
        details,
        done,
        memories: memories.map(({ author, felt, liked, disliked, improve, has_photo, revision, sequence }) => ({
          author,
          felt,
          liked,
          disliked,
          improve,
          sequence,
          id,
          photo: has_photo ? '/__foto/' + encodeURIComponent(completion_id) + '/' + sequence + '-' + revision : null
        }))
      }));
      const photos = plans.flatMap(p => p.memories).filter(m => m.photo).sort((a, b) => b.sequence - a.sequence).slice(0, 12);
      const keep = new Set(photos.map(m => m.photo));
      await cache.put(path, Response.json({
        plans,
        time: Date.now(),
        expires: Math.min(data.sessionExpires, data.clock + 7 * 86400000) - data.clock + Date.now()
      }));
      for (const r of await cache.keys())
        if (new URL(r.url).pathname !== path && !keep.has(new URL(r.url).pathname))
          await cache.delete(r);
      status('Planes y textos guardados. Preparando fotos…');
      let count = 0;
      for (const m of photos) {
        if (run !== generation)
          return;
        if (!await cache.match(m.photo)) {
          try {
            const res = await fetch('/api/memory-photo?' + new URLSearchParams({ plan: m.id, author: m.author }), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
            if (res.status === 401) {
              clearLocal();
              return;
            }
            if (!res.ok || !res.headers.get('content-type')?.startsWith('image/'))
              continue;
            if (run !== generation)
              return;
            await cache.put(m.photo, new Response(await res.blob()));
          }
          catch {
            continue;
          }
        }
        count++;
      }
      if (run === generation)
        status('Copia local lista · ' + plans.length + ' planes · ' + count + ' fotos recientes');
    }).catch(() => status('No se pudo completar la copia. Revisa el espacio disponible.'));
  }
  catch {
    box.disabled = true;
    status('Almacenamiento local no disponible.');
  }
}
export async function readLocal() {
  const root = document.querySelector('main'), info = document.querySelector('#info');
  try {
    const cache = await caches.open(key), res = await cache.match(path);
    if (!res || !localStorage.getItem(flag))
      return;
    const data = await res.json();
    if (!(data.expires > Date.now())) {
      await clearLocal();
      info.textContent = 'Copia vencida. Conéctate para renovarla.';
      return;
    }
    info.textContent = 'Solo lectura · ' + new Date(data.time).toLocaleString('es-CO');
    const add = (parent, tag, t) => {
      const el = document.createElement(tag);
      el.textContent = t;
      parent.append(el);
      return el;
    };
    for (const done of [false, true]) {
      const list = data.plans.filter(p => !!p.done === done);
      add(root, 'h2', (done ? 'Álbum' : 'Pendientes') + ' · ' + list.length);
      for (const p of list) {
        const d = add(root, 'details', '');
        add(d, 'summary', p.title);
        for (const s of [p.place, p.details])
          if (s)
            add(d, 'p', s);
        for (const m of p.memories) {
          add(d, 'h3', m.author);
          if (m.photo) {
            const pic = await cache.match(m.photo);
            if (pic) {
              const img = add(d, 'img', '');
              img.alt = 'Nuestro recuerdo';
              img.src = URL.createObjectURL(await pic.blob());
            }
          }
          for (const [k, label] of Object.entries({
            felt: 'Cómo me sentí',
            liked: 'Lo que me gustó',
            disliked: 'Lo que no me gustó',
            improve: 'Qué mejoraría'
          }))
            if (m[k])
              add(d, 'p', label + ' · ' + m[k]);
        }
      }
    }
    document.querySelector('#erase').hidden = false;
  }
  catch {
    info.textContent = 'No se pudo leer la copia local.';
  }
}
