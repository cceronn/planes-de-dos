export function installUpdates() {
  if (!/Android/i.test(navigator.userAgent))
    return;
  const link = document.querySelector('#alerts .apkLink');
  if (!link)
    return;
  const panel = document.createElement('div'), note = document.createElement('p');
  link.after(panel);
  panel.append(note);
  const url = new URL(location.href), key = 'dos-android-code';
  const reported = Number(url.searchParams.get('androidBuild'));
  if (Number.isSafeInteger(reported) && reported > 0) {
    localStorage.setItem(key, String(reported));
    url.searchParams.delete('androidBuild');
    history.replaceState(null, '', url);
  }
  const banner = document.createElement('aside');
  banner.style.cssText = 'padding:12px;background:#eee5ff;color:#492370;text-align:center;border-radius:16px;margin:10px';
  banner.hidden = true;
  document.querySelector('#board').prepend(banner);
  function button(el, label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = fn;
    el.append(b);
  }
  let last = 0;
  async function check() {
    if (!navigator.onLine)
      return;
    try {
      const res = await fetch('/descargas/version.json', { cache: 'no-store' });
      if (!res.ok)
        throw Error();
      const { code, version, notes } = await res.json();
      if (!Number.isSafeInteger(code) || code < 1 || !/^\d+(\.\d+){1,3}$/.test(version))
        throw Error();
      last = Date.now();
      const installed = Number(localStorage.getItem(key)) || 0;
      document.querySelectorAll('.apkLink small').forEach(s => s.textContent = 'APK · v' + version);
      panel.replaceChildren(note);
      banner.hidden = true;
      note.textContent = installed >= code ? 'Tu versión registrada está al día.' : installed ? 'Disponible v' + version + ' · ' + notes : 'Disponible v' + version + '. Si ya la instalaste, confírmalo en este dispositivo.';
      if (installed < code) {
        button(panel, 'Ya instalé la v' + version, () => {
          localStorage.setItem(key, String(code));
          window.dispatchEvent(new Event('dos-installed'));
          check();
        });
        if (url.searchParams.has('actualizar') || installed && Date.now() > Number(localStorage.getItem('later-' + code))) {
          banner.textContent = 'Nueva versión para Android · ' + version + ' ';
          button(banner, 'Actualizar', () => link.click());
          button(banner, 'Más tarde', () => {
            localStorage.setItem('later-' + code, String(Date.now() + 86400000));
            banner.hidden = true;
          });
          banner.hidden = false;
        }
      }
    }
    catch {
      note.textContent = 'No se pudo consultar la versión.';
    }
  }
  button(link.parentElement, 'Buscar actualizaciones', check);
  check();
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - last > 3600000)
      check();
  });
  setInterval(() => {
    if (!document.hidden && Date.now() - last > 3600000)
      check();
  }, 3600000);
}
