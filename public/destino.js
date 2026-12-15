export function setupDestiny({ request, refresh, detail, getState, visible }) {
  const box = document.createElement('details');
  box.id = 'destino';
  box.innerHTML = `<summary>✦ Que decida el destino</summary>
 <p>Ábranla los dos. Con que uno gire, verán el mismo resultado.</p>
 <div class="stage" hidden><div class="deck" aria-hidden="true"></div><strong aria-live="polite"></strong></div>
 <small></small><div class="choices"><button disabled>Girar</button><button hidden class="alt">Cerrar</button></div>
 <div role="alert"></div>`;
  document.getElementById('list').before(box);
  const [go, close] = box.querySelectorAll('button');
  const stage = box.querySelector('.stage'), deck = stage.firstChild, title = stage.lastChild, hint = box.querySelector('small'), warning = box.lastElementChild;
  let pending, current, busy = false, closed = -1, animated = -1, finish, offset = 0, poll;
  const watching = () => box.open && !box.hidden && visible() && !document.hidden;
  function paint() {
    const { rev, start, winner, plans, left } = current;
    const elapsed = Date.now() + offset - start;
    const show = winner && closed !== rev;
    const moving = show && elapsed < 5000;
    stage.hidden = !show;
    deck.hidden = !moving;
    title.hidden = !!moving;
    close.hidden = !show || !!moving;
    go.hidden = !!moving;
    go.disabled = busy || (!show && plans.length < 2);
    go.textContent = show ? '❤️ ¡Hagámoslo!' : !left && plans.length >= 2 ? 'Reiniciar ruleta' : left < plans.length ? 'Volver a girar' : 'Girar';
    hint.textContent = show ? '' : plans.length < 2 ? 'Necesitan al menos dos planes normales pendientes.' : !left ? 'Ya salieron todos los planes.' : left + ' de ' + plans.length + ' disponibles · Sin repeticiones';
    if (!show)
      return;
    if (animated !== rev) {
      deck.getAnimations().forEach(a => a.cancel());
      animated = rev;
      deck.replaceChildren();
      title.textContent = '';
      if (moving) {
        const count = 26;
        for (let i = 0; i <= count; i++) {
          const c = document.createElement('div');
          c.textContent = i === count ? winner.title : plans[i % plans.length].title;
          deck.append(c);
        }
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          deck.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-' + count * 100 + '%)' }], { duration: 5000, easing: 'cubic-bezier(.48,0,.19,1)', fill: 'both', delay: -elapsed });
        }
        clearTimeout(finish);
        finish = setTimeout(() => {
          paint();
          if (watching() && current.rev === rev && closed !== rev)
            celebrate();
        }, 5010 - elapsed);
      }
    }
    if (!moving)
      title.textContent = winner.title;
  }
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    for (let i = 0; i < 32; i++) {
      const bit = document.createElement('i');
      bit.textContent = i % 3 ? '▪' : '♥';
      bit.style.left = Math.random() * 100 + '%';
      bit.style.color = ['#ad69dc', '#733ac3', '#c99aff'][i % 3];
      stage.append(bit);
      bit.animate([{ transform: 'translateY(-30px)' }, { transform: 'translateY(220px) rotate(340deg)' }], { duration: 1100 + Math.random() * 800 }).onfinish = () => bit.remove();
    }
  }
  async function sync(op) {
    if (!watching())
      return;
    if (busy) {
      if (op && !go.disabled)
        pending = { op, rev: current.rev };
      return;
    }
    busy = true;
    const t = Date.now();
    if (op)
      go.disabled = close.disabled = true;
    try {
      const res = await request('roulette', op ? { op, rev: current.rev } : undefined);
      warning.textContent = '';
      if (res.picked) {
        closed = current.rev;
        await refresh();
        const plan = getState()?.plans.find(p => p.id === res.picked);
        if (plan && watching())
          detail(plan);
        return;
      }
      offset = res.clock - (Date.now() + t) / 2;
      current = res;
      if (op === 'pick')
        warning.textContent = 'Hubo otro giro. Revisa el nuevo resultado.';
    }
    catch (e) {
      warning.textContent = e.message;
    }
    finally {
      busy = false;
      close.disabled = false;
      if (current)
        paint();
      const next = pending;
      pending = null;
      if (next && current?.rev === next.rev)
        sync(next.op);
    }
  }
  go.onclick = () => sync(current.winner && closed !== current.rev ? 'pick' : current.left ? 'spin' : 'reset');
  close.onclick = () => {
    closed = current.rev;
    paint();
  };
  function update(enabled) {
    if (typeof enabled === 'boolean')
      box.hidden = !enabled;
    if (watching() && !poll) {
      sync();
      poll = setInterval(() => sync(), 1000);
    }
    if (!watching()) {
      clearInterval(poll);
      poll = null;
    }
  }
  box.ontoggle = update;
  document.addEventListener('visibilitychange', update);
  document.getElementById('modal').addEventListener('close', update);
  return update;
}
