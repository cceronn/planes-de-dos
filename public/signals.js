import { options } from './gestures.js';
export function setupSignals(request) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/signals.css?v=violeta8';
  document.head.append(link);
  const heart = document.createElement('button'), box = document.createElement('dialog');
  heart.id = 'sendLove';
  heart.textContent = '♥';
  heart.setAttribute('aria-label', 'Señales de amor');
  box.id = 'loveBox';
  box.setAttribute('aria-label', 'Señales de amor');
  document.body.append(heart, box);
  box.innerHTML = `<button class="dismiss" aria-label="Cerrar">×</button><h2>Señales de amor</h2><section></section><p role="status"></p>`;
  const area = box.querySelector('section'), status = box.querySelector('p');
  let end = 0, timer, busy = false, state, version = 0;
  box.firstChild.onclick = () => box.close();
  box.onclose = () => {
    clearInterval(timer);
    version++;
    area.replaceChildren();
  };
  function draw() {
    const left = Math.ceil((end - Date.now()) / 1000);
    area.querySelectorAll('.gesture').forEach(b => b.disabled = busy || left > 0);
    const clock = area.querySelector('small');
    if (clock)
      clock.textContent = left > 0 ? 'Podrás enviar otra en ' + left + ' s' : 'Elige lo que quieres decirle';
  }
  async function menu(data, message = '') {
    const v = ++version;
    status.textContent = message;
    area.textContent = 'Cargando…';
    try {
      data = data || await request('signals');
      if (v !== version)
        return;
      end = Date.now() + data.wait;
      area.innerHTML = '<small></small><div class="gestures"></div><details><summary>💜 ' + data.total + ' señales entre los dos</summary></details>';
      options.forEach(([icon, label], i) => {
        const btn = document.createElement('button');
        btn.className = 'gesture';
        btn.innerHTML = '<span>' + icon + '</span>' + label;
        btn.onclick = () => confirmSignal(i);
        area.querySelector('div').append(btn);
        const row = document.createElement('div');
        row.textContent = icon + ' ' + label + ' · ' + (data.counts['s' + i] || 0);
        area.querySelector('details').append(row);
      });
      draw();
      clearInterval(timer);
      timer = setInterval(draw, 500);
    }
    catch (e) {
      if (v === version)
        area.textContent = e.message;
    }
  }
  function confirmSignal(i) {
    const [icon, label, , body] = options[i];
    status.textContent = '';
    area.innerHTML = '<article><div>' + icon + '</div><h3>¿Enviar «' + label + '»?</h3><p>' + body + '</p><button>Cancelar</button> <button>Enviar</button></article>';
    const [cancel, send] = area.querySelectorAll('button');
    cancel.onclick = () => menu();
    send.onclick = async () => {
      if (busy)
        return;
      busy = send.disabled = cancel.disabled = true;
      const v = version;
      status.textContent = 'Enviando…';
      try {
        const data = await request('signals', { index: i });
        const reasons = {
          unregistered: 'Tu pareja no tiene un dispositivo registrado con sesión vigente. Debe entrar en Cuenta y avisos y activar los avisos.',
          expired: 'El registro del teléfono venció. Tu pareja debe volver a activar los avisos.',
          credentials: 'El servicio de avisos rechazó la firma del servidor. Revisen la configuración Web Push.',
          rejected: 'No se pudo enviar el aviso. Inténtalo de nuevo en un momento.'
        };
        if (v === version)
          menu(data, data.accepted ? 'Señal enviada 💜' : reasons[data.issue] || reasons.rejected);
      }
      catch (e) {
        if (v === version)
          menu(null, e.message);
      }
      finally {
        busy = false;
        draw();
      }
    };
  }
  heart.onclick = () => {
    box.showModal();
    menu();
  };
  function receive() {
    if (!state || document.getElementById('board').hidden)
      return;
    const m = /^#signal=(total|([0-9]+)-([0-9]{13})-([12]))$/.exec(location.hash);
    if (!m)
      return;
    history.replaceState(null, '', location.pathname + location.search);
    if (m[1] === 'total')
      return heart.click();
    const item = options[+m[2]], sender = state.members.find(n => n !== state.name);
    if (!item || !sender || +m[4] !== state.slot)
      return;
    version++;
    status.textContent = '';
    area.innerHTML = '<article><div>' + item[0] + '</div><h3>' + item[1] + '</h3><p>' + item[3] + '</p><small></small></article>';
    area.querySelector('small').textContent = sender + ' · ' + new Date(+m[3]).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
    box.showModal();
  }
  window.addEventListener('hashchange', receive);
  return s => {
    state = s;
    receive();
  };
}
