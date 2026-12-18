let started = false;
const el = id => document.getElementById(id);
const registration = 'serviceWorker' in navigator ? navigator.serviceWorker.register('/sw.js').catch(() => null) : null;
export async function setupPush(request) {
  if (started)
    return;
  started = true;
  const btn = el('enablePush'), status = el('pushStatus');
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || document.referrer.startsWith('android-app://') || navigator.standalone;
  if (standalone)
    el('how').hidden = true;
  if (!registration || !('PushManager' in window) || !('Notification' in window)) {
    status.textContent = 'Abre la app desde la pantalla de inicio. En iPhone necesitas iOS 16.4 o posterior.';
    return;
  }
  let sub, active = false;
  const call = action => request('push', {
    action,
    subscription: sub,
    android: /Android/i.test(navigator.userAgent) ? Number(localStorage.getItem("dos-android-code") || 0) : null
  });
  window.addEventListener('dos-installed', () => {
    if (active)
      call('status').catch(e => console.warn('Avisos', e.name));
  });
  function display(on) {
    active = on;
    btn.disabled = false;
    btn.textContent = on ? 'Desactivar avisos' : 'Activar avisos';
    status.textContent = on ? 'Este dispositivo está registrado para recibir avisos.' :
      Notification.permission === 'denied' ? 'Los avisos están bloqueados. Revisa el permiso del sitio y de la app.' : 'Activa los avisos para vincular este dispositivo.';
  }
  try {
    if (!await registration)
      throw Error('Recarga la página para instalar los avisos.');
    const manager = (await navigator.serviceWorker.ready).pushManager;
    sub = await manager.getSubscription();
    const enabled = sub && Notification.permission === 'granted' && (await call('status')).active &&
      btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') === (await call('key')).key;
    display(enabled);
    if (sub && !enabled && Notification.permission === 'granted')
      status.textContent = 'Vuelve a activar los avisos para esta sesión.';
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        if (active) {
          await call('off');
          display(false);
          await sub.unsubscribe();
          sub = null;
          return;
        }
        if (await Notification.requestPermission() !== 'granted')
          throw Error('Permite las notificaciones de Planes de Dos en los ajustes del dispositivo.');
        const { key } = await call('key');
        const applicationServerKey = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
        if (sub && String(new Uint8Array(sub.options.applicationServerKey)) !== String(applicationServerKey)) {
          await sub.unsubscribe();
          sub = null;
        }
        sub = sub || await manager.subscribe({ userVisibleOnly: true, applicationServerKey });
        await call('on');
        if (!(await call('status')).active)
          throw Error('El servidor no confirmó el registro. Vuelve a activar los avisos.');
        display(true);
      }
      catch (e) {
        status.textContent = e.message;
      }
      finally {
        btn.disabled = false;
      }
    };
  }
  catch (e) {
    status.textContent = e.message;
    started = false;
  }
}
if ('serviceWorker' in navigator)
  navigator.serviceWorker.addEventListener('message', ({ data }) => {
    if (data?.kind !== 'dos-alert' || document.hidden || document.querySelector('#board')?.hidden !== false)
      return;
    let box = document.getElementById('dos-floating');
    if (!box) {
      box = document.createElement('section');
      box.id = 'dos-floating';
      box.style.cssText = 'position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(92vw,420px);z-index:2147483647;pointer-events:none';
      document.body.append(box);
    }
    const item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('role', 'alert');
    item.style.cssText = 'display:block;width:100%;padding:15px;margin-bottom:7px;border-radius:20px;background:#45216b;color:white;text-align:left;box-shadow:0 5px 24px #24103540;pointer-events:auto;white-space:pre-line;font:500 15px/1.45 system-ui';
    item.textContent = data.title + '\n' + data.body;
    item.onclick = () => {
      item.remove();
      if (data.apk)
        document.querySelector('#settingsInstall .apkLink')?.click();
    };
    box.append(item);
    setTimeout(() => item.remove(), 6500);
  });
