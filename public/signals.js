import { options } from './gestures.js';

export function setupSignals(request) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/signals.css?v=2';
  document.head.append(link);
  const heart = document.createElement('button'), box = document.createElement('dialog');
  heart.id = 'sendLove';
  heart.textContent = '♥';
  heart.setAttribute('aria-label', 'Señales de amor');
  box.id = 'loveBox';
  box.setAttribute('aria-label', 'Señales de amor');
  box.innerHTML = `<div class="love-header"><div><small>Entre nosotros</small><h2>Señales de amor</h2></div><button class="dismiss" aria-label="Cerrar">×</button></div>
    <div class="love-history" tabindex="0" aria-label="Historial de señales"><button class="older" hidden>Ver señales anteriores</button><div class="love-days"></div></div>
    <div class="love-compose"><div class="love-picker" hidden><p>Elige una señal para enviarla</p><div class="gestures"></div></div>
    <button class="love-toggle" aria-expanded="false"><span>♥</span><span class="toggle-label">Elegir una señal para enviar…</span><span class="toggle-arrow">⌃</span></button>
    <p class="love-status" role="status"></p></div>`;
  document.body.append(heart, box);
  const historyArea = box.querySelector('.love-history'), days = box.querySelector('.love-days');
  const older = box.querySelector('.older'), picker = box.querySelector('.love-picker');
  const toggle = box.querySelector('.love-toggle'), status = box.querySelector('.love-status');
  let state, events = new Map(), before = null, end = 0, busy = false, generation = 0, loading = false, timer, poll;
  let refreshQueued = false;
  const dayKey = time => {
    const d = new Date(time);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  };
  function dayLabel(time) {
    const today = new Date(), yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    return dayKey(time) === dayKey(today) ? 'Hoy' : dayKey(time) === dayKey(yesterday) ? 'Ayer' :
      new Date(time).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function render(position = 'keep') {
    const height = historyArea.scrollHeight, top = historyArea.scrollTop;
    const atBottom = height - top - historyArea.clientHeight < 55;
    const frag = document.createDocumentFragment();
    let group, key;
    const list = [...events.values()].sort((a, b) => a.id - b.id);
    for (const event of list) {
      const item = options[event.kind];
      if (!item) continue;
      const day = dayKey(event.sent_at);
      if (day !== key) {
        key = day;
        group = document.createElement('section');
        group.className = 'love-day';
        const label = document.createElement('div');
        label.className = 'love-date';
        label.textContent = dayLabel(event.sent_at);
        group.append(label);
        frag.append(group);
      }
      const own = event.slot === state?.slot;
      const row = document.createElement('div');
      row.className = 'love-row' + (own ? ' own' : '');
      row.dataset.signalId = event.id;
      const bubble = document.createElement('div');
      bubble.className = 'love-bubble';
      const sender = document.createElement('small');
      sender.className = 'love-sender';
      sender.textContent = own ? 'Tú' : event.name || 'Tu pareja';
      const title = document.createElement('strong');
      title.textContent = item[0] + ' ' + item[1];
      const body = document.createElement('p');
      body.textContent = item[3];
      const time = document.createElement('time');
      time.dateTime = new Date(event.sent_at).toISOString();
      time.textContent = new Date(event.sent_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
      bubble.append(sender, title, body, time);
      row.append(bubble);
      group.append(row);
    }
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'love-empty';
      empty.textContent = 'Aquí quedarán sus señales de los últimos 30 días. Elige una para empezar 💜';
      frag.append(empty);
    }
    days.replaceChildren(frag);
    older.hidden = before === null;
    if (position === 'older') historyArea.scrollTop = top + historyArea.scrollHeight - height;
    else if (position === 'bottom' || atBottom) historyArea.scrollTop = historyArea.scrollHeight;
    else historyArea.scrollTop = top;
  }
  function updateControls() {
    const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    box.querySelectorAll('.gesture').forEach(b => b.disabled = busy || seconds > 0);
    box.querySelector('.toggle-label').textContent = seconds ? 'Otra señal en ' + seconds + ' s' : 'Elegir una señal para enviar…';
  }
  function setPicker(open) {
    picker.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) historyArea.scrollTop = historyArea.scrollHeight;
  }
  async function sync(olderPage = false) {
    if (!box.open) return;
    if (loading) { if (!olderPage) refreshQueued = true; return; }
    if (olderPage && before === null) return;
    loading = true;
    const v = generation, cursor = olderPage ? before : null;
    try {
      const data = await request('signals' + (cursor === null ? '' : '?before=' + cursor));
      if (v !== generation || !box.open) return;
      end = Date.now() + data.wait;
      for (const [id, event] of events) if (event.sent_at <= data.cutoff) events.delete(id);
      if (!olderPage && events.size && data.before && !data.events.some(event => events.has(event.id))) {
        events.clear();
        before = null;
      }
      const initial = events.size === 0;
      for (const event of data.events) events.set(event.id, event);
      if (olderPage || initial) before = data.before;
      render(olderPage ? 'older' : initial ? 'bottom' : 'keep');
      updateControls();
    } catch (e) {
      if (v === generation) {
        if (e.status === 401) box.close();
        else status.textContent = e.message;
      }
    } finally {
      loading = false;
      if (refreshQueued) { refreshQueued = false; if (box.open) sync(); }
    }
  }
  for (const [i, [icon, label]] of options.entries()) {
    const button = document.createElement('button');
    button.className = 'gesture';
    const emoji = document.createElement('span');
    emoji.textContent = icon;
    button.append(emoji, document.createTextNode(label));
    button.onclick = async () => {
      if (busy || Date.now() < end) return;
      busy = true;
      status.textContent = 'Enviando…';
      updateControls();
      const v = generation;
      try {
        const data = await request('signals', { index: i });
        if (v !== generation) return;
        end = Date.now() + data.wait;
        status.textContent = 'Señal enviada 💜';
        setPicker(false);
        await sync();
        historyArea.scrollTop = historyArea.scrollHeight;
      } catch (e) {
        if (v === generation) status.textContent = e.message;
      } finally { busy = false; updateControls(); }
    };
    box.querySelector('.gestures').append(button);
  }
  box.querySelector('.dismiss').onclick = () => box.close();
  toggle.onclick = () => setPicker(picker.hidden);
  older.onclick = () => sync(true);
  box.onclose = () => {
    generation++;
    clearInterval(timer); clearInterval(poll);
    events.clear(); before = null; refreshQueued = false;
    days.replaceChildren(); setPicker(false); status.textContent = '';
  };
  function open() {
    if (!box.open) {
      box.showModal();
      days.textContent = 'Cargando historial…';
      timer = setInterval(updateControls, 250);
      poll = setInterval(() => sync(), 15000);
    }
    sync();
  }
  heart.onclick = open;
  window.addEventListener('room-update', () => { if (box.open) sync(); });
  function receive() {
    if (!state || document.getElementById('board').hidden) return;
    if (!/^#signal=(total|[0-9]+-[0-9]{13}-[12])$/.test(location.hash)) return;
    history.replaceState(null, '', location.pathname + location.search);
    open();
  }
  window.addEventListener('hashchange', receive);
  return s => { state = s; receive(); };
}
