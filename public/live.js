// WebSocket messages invalidate state. Never replay a failed write automatically.
export function liveSync(refresh, signedIn) {
  const badge = document.createElement('div');
  badge.setAttribute('role', 'status');
  badge.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;transform:translateX(-50%);z-index:9999;background:#512b81;color:white;padding:8px 16px;border-radius:20px;text-align:center;font-size:14px;width:max-content;max-width:92vw;pointer-events:none';
  badge.hidden = true;
  document.body.append(badge);
  let watchdog, failed, socket, retry, delay = 1000, pending = false, running = false, debounce, missed = false;
  function message(text) {
    badge.hidden = !text;
    badge.textContent = text;
  }
  function stop() {
    clearTimeout(watchdog);
    clearTimeout(failed);
    clearTimeout(retry);
    retry = null;
    const previous = socket;
    socket = null;
    previous?.close();
  }
  function reconnect() {
    if (!retry && signedIn() && !document.hidden && navigator.onLine) {
      retry = setTimeout(() => {
        retry = null;
        connect();
      }, delay);
      delay = Math.min(delay * 2, 60000);
    }
  }
  function connect() {
    if (!navigator.onLine || document.hidden || !signedIn() || socket || retry)
      return;
    try {
      const ws = socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live');
      watchdog = setTimeout(() => {
        if (socket === ws && ws.readyState === 0)
          ws.close();
      }, 9000);
      ws.onopen = () => {
        if (socket === ws) {
          delay = 1000;
          window.dispatchEvent(new Event('room-update'));
          queue();
        }
      };
      ws.onmessage = e => {
        if (socket === ws && e.data === 'update') {
          window.dispatchEvent(new Event('room-update'));
          queue();
        }
      };
      ws.onclose = e => {
        if (socket === ws) {
          clearTimeout(watchdog);
          socket = null;
          if (e.code === 1008)
            queue();
          reconnect();
        }
      };
      ws.onerror = () => ws.close();
    }
    catch {
      socket = null;
      reconnect();
    }
  }
  function queue() {
    pending = true;
    clearTimeout(debounce);
    debounce = setTimeout(load, 120);
  }
  async function load() {
    if (running || document.hidden || !navigator.onLine || document.querySelector('dialog[open]'))
      return;
    pending = false;
    running = true;
    try {
      await refresh();
    }
    catch {
      missed = true;
      clearTimeout(failed);
      failed = setTimeout(() => {
        if (navigator.onLine)
          queue();
      }, 5000);
      message('No se pudo actualizar. Reintentando…');
    }
    finally {
      running = false;
      if (pending)
        queue();
    }
  }
  function resume() {
    if (!navigator.onLine) {
      stop();
      missed = true;
      message('Sin conexión · Solo lectura');
      try {
        if (localStorage.getItem('dos-lectura')) {
          const a = document.createElement('a');
          a.href = '/offline';
          a.textContent = ' · Ver copia';
          a.style.cssText = 'color:white;pointer-events:auto';
          badge.append(a);
        }
      }
      catch { }
      return;
    }
    if (document.hidden) {
      stop();
      return;
    }
    connect();
    if (signedIn() || missed)
      queue();
  }
  document.addEventListener('close', () => {
    if (pending)
      queue();
  }, true);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('online', resume);
  window.addEventListener('offline', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('pagehide', stop);
  let last = 0;
  setInterval(() => {
    if ((signedIn() || missed) && !document.hidden && navigator.onLine &&
      (socket?.readyState !== 1 || Date.now() - last >= 60000))
      queue();
  }, 15000);
  if (!navigator.onLine)
    resume();
  return () => {
    clearTimeout(failed);
    last = Date.now();
    missed = false;
    message('');
    if (signedIn())
      connect();
    else
      stop();
  };
}
