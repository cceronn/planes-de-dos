// Album, map and book share a limit on simultaneous image requests.
const waiting = [];
let active = 0;
const limit = 3;

function pump() {
  while (active < limit && waiting.length) {
    const { run, resolve, reject } = waiting.shift();
    active++;
    Promise.resolve().then(run).then(resolve, reject).finally(() => {
      active--;
      pump();
    });
  }
}

export function loadPhoto(src, target = new Image()) {
  return new Promise((resolve, reject) => {
    waiting.push({ resolve, reject, run: async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await new Promise((done, failed) => {
            const timer = setTimeout(() => {
              target.removeAttribute('src');
              failed(Error('Tiempo de carga agotado.'));
            }, 15000);
            target.onload = () => { clearTimeout(timer); done(); };
            target.onerror = () => { clearTimeout(timer); failed(Error('Error de imagen.')); };
            target.src = src;
          });
          target.onload = target.onerror = null;
          return target;
        }
        catch {
          target.removeAttribute('src');
          if (attempt < 2)
            await new Promise(done => setTimeout(done, 400 * 2 ** attempt + Math.random() * 200));
        }
      }
      target.onload = target.onerror = null;
      throw Error('No se pudo cargar la foto.');
    } });
    pump();
  });
}

export function watchPhotos() {
  const start = img => {
    if (!img.isConnected || !img.dataset.photoSrc)
      return;
    const src = img.dataset.photoSrc;
    delete img.dataset.photoSrc;
    loadPhoto(src, img).catch(() => {
      img.dataset.failed = 'true';
      img.title = 'No se pudo cargar la foto. Vuelve a abrir el recuerdo.';
    });
  };
  const visibility = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        visibility.unobserve(entry.target);
        start(entry.target);
      }
  }, { rootMargin: '200px' }) : null;
  const scan = root => {
    if (root.nodeType !== 1)
      return;
    for (const img of [ ...(root.matches('img[data-photo-src]') ? [root] : []), ...root.querySelectorAll('img[data-photo-src]') ])
      visibility ? visibility.observe(img) : start(img);
  };
  const changes = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (node.nodeType === 1) {
          if (node.matches('img[data-photo-src]'))
            visibility?.unobserve(node);
          node.querySelectorAll('img[data-photo-src]').forEach(img => visibility?.unobserve(img));
        }
      }
      record.addedNodes.forEach(scan);
    }
  });
  scan(document.documentElement);
  changes.observe(document.documentElement, { childList: true, subtree: true });
}
