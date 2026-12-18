import { setupDestiny } from './destino.js';
import { liveSync } from './live.js?v=4';
import { snapshot, clearLocal } from './offline.js';
import { installUpdates } from './android-update.js?v=1.9.0';
import { setupPush } from './avisos.js?v=8';
import { editablePlace, mapLink, registeredName } from './lugares.js';
import { createPlanMap, setupLocationPicker, setupPhotos } from './cuaderno.js?v=atlas5';
import { createAgenda, showDrivingDistance } from './citas.js';
import { memoryForm, memoryDetails, memoryImage } from './recuerdos.js?v=8';
import { install, chronological } from './libro.js?v=10';
import { request } from './core/request.js';
import { createMemoryBinder } from './core/memory-form.js?v=3';
import { norm, vector } from './core/similarity.js';
import { stats } from './together.mjs';
import { startClock } from './home-clock.js';
import { setupSignals } from './signals.js?v=3';
import { watchPhotos } from './core/photo-queue.js';
watchPhotos();
try {
    installUpdates();
}
catch (e) {
    console.warn('Actualizaciones', e.name);
}
const authBus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dos-session') : null;
authBus?.addEventListener('message', () => location.reload());
const $ = id => document.getElementById(id), modal = $('modal');
const showSignals = setupSignals(request);
const welcome = $('welcome');
welcome.addEventListener('cancel', event => event.preventDefault());
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state, completed = false, register = false, picker, plansMap, routeRequest;
install(() => state, request);
const agenda = createAgenda(detail);
const photos = setupPhotos();
function error(e) {
    (modal.open ? $('modalError') : $('error')).textContent = e.message;
}
function mode() {
    $('pass').minLength = register ? 8 : 1;
    $('forgot').hidden = true;
    $('authTitle').textContent = register ? 'Crear mi cuenta' : 'Iniciar sesión';
    $('enter').textContent = register ? 'Activar mi cuenta' : 'Entrar';
    $('switchAuth').textContent = register ? 'Ya tengo cuenta' : 'Activar mi cuenta';
    $('pass').autocomplete = register ? 'new-password' : 'current-password';
    $('codeLabel').hidden = !register;
    $('code').required = register;
}
mode();
$('switchAuth').onclick = () => {
    register = !register;
    mode();
};
$('authForm').onsubmit = async (e) => {
    e.preventDefault();
    $('enter').disabled = true;
    try {
        await request(register ? 'register' : 'login', { name: $('username').value, password: $('pass').value, code: $('code').value });
        authBus?.postMessage('login');
        $('pass').value = '';
        $('code').value = '';
        register = false;
        mode();
        await refresh();
    }
    catch (e) {
        if (!register && e.status === 401)
            $('forgot').hidden = false;
        error(e);
    }
    finally {
        $('enter').disabled = false;
    }
};
let revision = 0;
async function refresh() {
    const current = ++revision;
    try {
        const next = await request('state');
        if (current !== revision)
            return;
        if (!state)
            $('ourPortrait').src = '/api/gallery/01';
        state = next;
        snapshot(next);
        syncStatus();
        offset = state.clock - Date.now();
        $('auth').hidden = true;
        $('board').hidden = false;
        showSignals(state);
        headerActions.hidden = false;
        $('error').textContent = '';
        photos.sync();
        render();
        showWelcome();
        setupPush(request);
        const url = new URL(location.href), id = url.searchParams.get('cita');
        if (id && !welcome.open && !modal.open && state.giftSeen) {
            url.searchParams.delete('cita');
            history.replaceState(null, '', url);
            const plan = state.plans.find(p => p.id === id);
            if (plan && Number.isFinite(plan.lat) && Number.isFinite(plan.lon)) {
                navigate('mapa');
                plansMap.focus(plan);
            }
            else if (plan)
                detail(plan);
        }
    }
    catch (e) {
        if (current !== revision)
            return;
        if (e.status === 401) {
            clearLocal();
            $('ourPortrait').removeAttribute('src');
            state = null;
            syncClock();
            syncStatus();
            document.querySelectorAll('dialog[open]').forEach(d => d.close());
            $('auth').hidden = false;
            $('board').hidden = true;
            headerActions.hidden = true;
            $('accountStatus').textContent = '';
            photos.sync();
        }
        else
            throw e;
    }
}
function showWelcome() {
    if (state.giftSeen || welcome.open || modal.open)
        return;
    welcome.innerHTML = `
   <img class="gift-photo" src="/api/gallery/01" alt="Una foto de nosotros">
   <h2 id="welcomeTitle">Para ti ♡</h2>
   <p>Amor, te dije que lo iba a hacer. Me demoré, pero lo hice. Quiero que tengamos nuestro rinconcito para guardar las cosas que queremos hacer juntos, sin tener que anotarlas a mano. Te quiero mucho.</p>
   <form><fieldset><legend>¿Me quieres?</legend><div class="actions">
    <button>Sí</button><button class="alt">Sí</button>
   </div></fieldset><p role="alert" data-error></p></form>`;
    bindMemoryForm(welcome, 'gift-seen');
    welcome.showModal();
}
const bindMemoryForm = createMemoryBinder({ refresh, onCompleted: () => {
        completed = true;
    }, error });
function albumCover(plan) {
    const cover = completed && plan.memories.find(memory => memory.has_photo);
    return cover ? memoryImage(plan, cover) : '';
}
function render() {
    updatePages();
    if (page === "mapa")
        plansMap ??= createPlanMap(detail, {
            gift: manageGift,
            album: p => {
                navigate('album');
                document.querySelector('#frames [data-id="' + CSS.escape(String(p.id)) + '"]')?.scrollIntoView({ block: 'center' });
                detail(p);
            },
            repeat: p => editor({}, { title: p.title, details: p.details, place: p.place, lat: p.lat, lon: p.lon })
        }, esc);
    plansMap?.update(state.plans, state.surprises, state.name, page === 'mapa');
    agenda.update(state.plans);
    const items = state.plans.filter(p => !!p.done === completed);
    if (completed)
        items.sort(chronological);
    $('members').textContent = state.members.join(' · ');
    for (const [id, flag, label] of [['pending', false, 'Pendientes'], ['done', true, 'Realizados']]) {
        const el = $(id);
        el.textContent = label + ' (' + state.plans.filter(p => !!p.done === flag).length + ')';
        el.setAttribute('aria-pressed', completed === flag);
        el.onclick = () => {
            completed = flag;
            render();
        };
    }
    $('list').innerHTML = items.length ? items.map(p => '<button class="card" data-plan="' + esc(p.id) + '"><h3>' + (p.surprise ? '🎁 Cita sorpresa · ' : '') + esc(p.title) + '</h3>' + albumCover(p) + '<p>' + esc(p.details.slice(0, 85) || (p.place || Number.isFinite(p.lat) ? 'Ver ubicación' : 'Lugar por definir')) + '</p></button>').join('') : '<div class="empty"><h3>' + (completed ? 'Aquí quedarán sus recuerdos' : '¿Qué les gustaría hacer juntos?') + '</h3><p>' + (completed ? 'Marquen un plan como realizado para verlo aquí.' : 'Guarden su primera idea, incluso si todavía no tiene fecha.') + '</p></div>';
}
$('list').onclick = e => {
    const id = e.target.closest('[data-plan]')?.dataset.plan;
    if (id)
        detail(state.plans.find(p => p.id === id));
};
$('exit').onclick = async () => {
    try {
        await request('logout', {});
        revision++;
        state = null;
        syncClock();
        syncStatus();
        await clearLocal();
        authBus?.postMessage('logout');
        location.reload();
    }
    catch (e) {
        $('accountStatus').textContent = e.message;
    }
};
function editAccount(renaming) {
    const title = renaming ? 'Cambiar usuario' : 'Cambiar contraseña';
    const fields = renaming
        ? `<label>Nuevo usuario<input name="next" value="${esc(state.name)}" required maxlength="50" autocomplete="username" autocapitalize="none"></label>`
        : `<input name="username" value="${esc(state.name)}" autocomplete="username" hidden>
           <label>Nueva contraseña<input name="next" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
           <label>Confirma la nueva contraseña<input name="confirm" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
           <p>Al guardar, se cerrarán tus otras sesiones.</p>`;
    show(title, `<form id="accountForm">
        <label>Contraseña actual<input name="current" type="password" required maxlength="128" autocomplete="current-password" autofocus></label>
        ${fields}<button>Guardar cambios</button>
    </form>`);
    const form = $('accountForm'), save = form.querySelector('button');
    form.onsubmit = async event => {
        event.preventDefault();
        const data = new FormData(form), current = data.get('current'), next = data.get('next');
        $('modalError').textContent = '';
        if (!renaming && next !== data.get('confirm')) {
            $('modalError').textContent = 'Las contraseñas nuevas deben coincidir.';
            form.elements.confirm.focus();
            return;
        }
        save.disabled = true;
        try {
            const result = await request(renaming ? 'rename' : 'change-password', { current, next });
            if (result.name)
                $('accountName').textContent = result.name;
            form.reset();
            if (form.isConnected && modal.open)
                modal.close();
            $('accountStatus').textContent = renaming ? 'Usuario actualizado.' : 'Contraseña actualizada.';
            if (renaming)
                refresh().catch(error);
        }
        catch (e) {
            if (form.isConnected && modal.open)
                $('modalError').textContent = e.message;
            else
                $('accountStatus').textContent = e.message;
        }
        finally {
            save.disabled = false;
        }
    };
}
$('changeUsername').onclick = () => editAccount(true);
$('changePassword').onclick = () => editAccount(false);
function show(title, body) {
    routeRequest?.abort();
    picker?.destroy();
    picker = null;
    $('modalTitle').textContent = title;
    $('content').innerHTML = body;
    $('modalError').textContent = '';
    if (!modal.open)
        modal.showModal();
}
$('close').onclick = () => modal.close();
modal.addEventListener('close', () => {
    if (!modal.open) {
        $('accountForm')?.reset();
        routeRequest?.abort();
        picker?.destroy();
        picker = null;
        if (state) {
            showWelcome();
            if (page === 'notificaciones' && document.activeElement === document.body)
                $('boardTitle').focus({ preventScroll: true });
        }
    }
});
function detail(plan) {
    const pinned = Number.isFinite(plan.lat) && Number.isFinite(plan.lon);
    const mine = plan.memories.find(memory => memory.author === state.name);
    show(plan.title, `
  ${plan.surprise ? '<strong>🎁 Cita sorpresa</strong>' + letterBlock(plan) : ''}
  ${plan.done && plan.destiny ? '<strong>El destino nos trajo aquí 🎡</strong>' : ''}
  <dl class="plan-facts">
   <div><dt>Estado</dt><dd>${plan.done ? 'Realizado' : 'Pendiente'}</dd></div>
   <div><dt>Creado por</dt><dd>${esc(plan.author)}</dd></div>
  </dl>
  ${plan.details?.trim() ? '<section class="detail-notes"><h3>Notas</h3><p class="details">' + esc(plan.details) + '</p></section>' : ''}
  <section class="detail-location">
   <h3>Ubicación</h3>
   <p>${esc(editablePlace(plan.place) || (pinned ? 'Punto marcado en el mapa' : 'Lugar por definir'))}</p>
   ${registeredName(plan.place) ? '<small class="place-credit">Nombre de OpenStreetMap</small>' : ''}
   <div class="actions" id="geo">
    <button type="button" class="alt" id="viewPin" ${pinned ? '' : 'disabled'}>Ver pin en el cuaderno</button>
   </div>
   <p class="route-distance" id="distance" role="status"></p>
  </section>
  ${plan.done && plan.completion_id ? '<button id="review">' + (mine ? 'Editar mi recuerdo y fotos' : 'Añadir mi recuerdo') + '</button>' : ''}
  ${plan.done ? memoryDetails(plan, esc) : ''}
  <div class="actions">
   <button id="toggle">${plan.done ? 'Volver a pendientes' : 'Marcar como realizado'}</button>
   <button class="alt" id="edit">Editar</button>
   <button class="link" id="del">Eliminar</button>
  </div>`);
    if ($('review'))
        $('review').onclick = () => reviewMemory(plan, mine);
    if (pinned) {
        $('viewPin').onclick = () => {
            modal.close();
            navigate("mapa");
            plansMap.focus(plan);
        };
    }
    const url = mapLink(plan);
    if (url) {
        const mapsLink = document.createElement('a');
        mapsLink.href = url;
        mapsLink.target = '_blank';
        mapsLink.rel = 'noopener noreferrer';
        mapsLink.textContent = 'Abrir mapa';
        $('geo').append(mapsLink);
    }
    routeRequest = new AbortController();
    showDrivingDistance(plan, $('distance'), routeRequest.signal);
    $('edit').onclick = () => editor(plan);
    $('toggle').onclick = () => {
        if (plan.done)
            return action('toggle', { id: plan.id, version: plan.version });
        show('Guardar nuestro recuerdo', '<p>' + esc(plan.title) + '</p>' + memoryForm(true));
        bindMemoryForm(modal, 'complete', plan);
    };
    $('del').onclick = () => {
        if (confirm('¿Eliminar «' + plan.title + '» del cuaderno de ambos?'))
            action('delete', plan);
    };
}
function reviewMemory(plan, mine) {
    show('Mi recuerdo', '<p>' + esc(plan.title) + '</p>' + memoryForm(false));
    bindMemoryForm(modal, 'memory', plan, mine);
}
async function action(path, data) {
    const controls = Array.from($('content').querySelectorAll('button'));
    controls.forEach(b => b.disabled = true);
    try {
        await request(path, data);
        await refresh();
        modal.close();
    }
    catch (e) {
        error(e);
        refresh().catch(error);
    }
    finally {
        controls.forEach(b => b.disabled = false);
    }
}
function editor(p = {}, initial = {}, secret = false) {
    const v = { ...p, ...initial };
    show(p.id ? 'Editar plan' : 'Nuevo plan', '<form id="planForm"><label>¿Qué quieren hacer?<input required maxlength="120" id="title" placeholder="Ver una película juntos" value="' + esc(v.title) + '"></label><div id="similar"></div><label>Notas<textarea maxlength="4500" id="notes">' + esc(v.details) + '</textarea></label><fieldset class="location-picker"><legend>Lugar</legend><label class="sr-only" for="place">Nombre o dirección</label><input maxlength="200" id="place" value="' + esc(editablePlace(v.place)) + '" placeholder="Nombre o dirección y ciudad"><div class="actions location-actions"><button type="button" class="alt" id="lookup">Buscar en el mapa</button><button type="button" class="alt" id="clearPin" hidden>Quitar pin</button></div><p id="results" role="status"></p><div id="matches"></div><small class="place-credit">Búsqueda de lugares en <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small><div id="pickerMap" class="romantic-map" role="region" aria-label="Mapa para elegir la ubicación"></div><p class="quiet" id="pinHelp">Toca el mapa o arrastra el corazón para ajustar el punto.</p><details><summary>Ingresar coordenadas</summary><div class="split"><label>Latitud<input type="number" step="any" min="-90" max="90" id="lat" value="' + esc(v.lat) + '"></label><label>Longitud<input type="number" step="any" min="-180" max="180" id="lon" value="' + esc(v.lon) + '"></label></div></details></fieldset><button>Guardar plan</button></form>');
    const draft = () => ({
        title: $('title').value,
        details: $('notes').value,
        place: picker?.savedValue() ?? $('place').value,
        lat: $('lat').value === '' ? null : Number($('lat').value),
        lon: $('lon').value === '' ? null : Number($('lon').value),
        day: p.day || ''
    });
    const candidates = state.plans.filter(x => !x.done && x.id !== p.id), panel = $('similar');
    let seq = 0;
    function suggest(x) {
        panel.innerHTML = '<div class="notice"><p>¿Es la misma salida que <b>' + esc(x.title) + '</b>? Si son dos planes distintos, puedes añadir la película, la fecha o el lugar.</p><button type="button" class="alt" id="inspect">Ver plan</button> <button type="button" class="alt" id="merge">Combinar</button> <button type="button" class="link" id="separate">Mantener separados</button><p hidden class="details" id="peek"></p></div>';
        $('inspect').onclick = () => {
            $('peek').hidden = false;
            $('peek').textContent = [x.details].filter(Boolean).join('\n') || 'Sin detalles adicionales.';
        };
        $('separate').onclick = () => {
            seq++;
            panel.innerHTML = '';
        };
        $('merge').onclick = () => {
            const d = draft();
            editor(x, {
                title: x.title,
                details: [x.details, d.title !== x.title ? d.title : '', d.details].filter(Boolean).join('\n'),
                place: x.place || d.place,
                lat: x.lat ?? d.lat,
                lon: x.lon ?? d.lon
            });
        };
    }
    async function compare() {
        const i = ++seq, s = $('title').value.trim();
        panel.innerHTML = '';
        if (p.id || s.length < 3 || !candidates.length)
            return;
        const words = norm(s), match = candidates.find(x => {
            const a = norm(x.title);
            return a.length && words.length && words.filter(w => a.includes(w)).length / Math.min(words.length, a.length) >= 0.65;
        });
        if (match) {
            suggest(match);
            return;
        }
        panel.innerHTML = '<button type="button" class="link" id="ai">Buscar planes parecidos con IA</button>';
        $('ai').onclick = async () => {
            panel.textContent = 'Cargando el modelo de IA en este dispositivo…';
            try {
                const a = await vector(s);
                let best, score = .66;
                for (const x of candidates) {
                    if (i !== seq || !panel.isConnected)
                        return;
                    const b = await vector(x.title);
                    const val = a.reduce((n, t, j) => n + t * b[j], 0);
                    if (val > score) {
                        score = val;
                        best = x;
                    }
                }
                if (i === seq && panel.isConnected) {
                    if (best)
                        suggest(best);
                    else
                        panel.textContent = 'No se encontraron planes similares.';
                }
            }
            catch {
                if (i === seq)
                    panel.textContent = 'La IA no está disponible. Puedes guardar el plan.';
            }
        };
    }
    if (secret)
        secretFields();
    else
        $('title').oninput = compare;
    picker = setupLocationPicker(v.place, state.homePlace);
    $('planForm').onsubmit = e => {
        e.preventDefault();
        if (picker?.isSearching()) {
            error(Error('Espera a que termine la búsqueda del lugar.'));
            return;
        }
        const d = draft();
        if ((d.lat === null) !== (d.lon === null)) {
            error(Error('Ingresa ambas coordenadas.'));
            return;
        }
        if (secret)
            return saveSecret(d);
        action('save', { ...d, id: p.id, version: p.version });
    };
}
const board = $('board'), layout = board.querySelector('.board-layout');
const listPanel = $('list').closest('section'), mapPanel = board.querySelector('.map-panel');
const nextPanel = board.querySelector('.next-plan'), gallery = $('boardPhotos');
const settings = $('settings'), settingsOpen = $('settingsOpen');
const headerActions = $('headerActions'), notificationsOpen = $('notificationsOpen');
const notificationCount = $('notificationCount'), notifications = $('notifications');
const titles = {
    inicio: 'Nuestro rincón',
    mapa: 'Nuestro mapa',
    planes: 'Nuestros planes',
    album: 'Nuestro álbum',
    notificaciones: 'Notificaciones',
    configuracion: 'Configuración'
};
let page = 'inicio', lastAlbum = '', lastNotifications = '';
const home = document.createElement('section'), album = document.createElement('section');
home.className = 'summary';
home.innerHTML = '<section class="story"><div class="portrait"><img id="ourPortrait" alt="Nosotros"><i aria-hidden="true">♥</i></div><div>Desde el 16 de julio de 2026<h2 id="elapsed"></h2></div><div id="timer"></div><p hidden id="special"></p></section><div class="numbers"><div><strong id="allPlans"></strong>Total de planes</div><div><strong id="progressPlans"></strong>Realizado</div><button id="todoCount"><strong></strong>Pendientes</button><button id="madeCount"><strong></strong>Realizados</button></div><div id="authors"></div><article><small>UN MOMENTO PARA LOS DOS</small><p id="daily"></p><span aria-hidden="true">♡</span></article>';
album.className = 'collection';
album.innerHTML = '<div class="albumTop"></div><div id="frames"></div>';
$('bookOpen').textContent = 'Abrir libro y descargar PDF';
$('bookOpen').hidden = false;
album.firstChild.append($('bookOpen'));
$('add').hidden = true;
layout.replaceChildren(gallery, home, mapPanel, nextPanel, listPanel, album, notifications, settings);
notificationsOpen.onclick = () => {
    navigate('notificaciones');
    $('boardTitle').focus({ preventScroll: true });
};
settingsOpen.onclick = () => {
    navigate('configuracion');
    $('boardTitle').focus({ preventScroll: true });
};
const dock = document.createElement('nav');
dock.id = 'dock';
dock.setAttribute('aria-label', 'Navegación principal');
board.append(dock);
for (const [key, label, path] of [
    ['inicio', 'Inicio', 'M3 10 12 3 21 10V21H15V14H9V21H3Z'],
    ['mapa', 'Mapa', 'M12 22S4 15 4 10A8 8 0 1 1 20 10Q20 15 12 22ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10'],
    ['nuevo', 'Agregar plan', 'M5 12H19M12 5V19'],
    ['planes', 'Nuestros planes', 'M5 5H19V22H5ZM9 3H15V7H9ZM9 14L11 16L16 11'],
    ['album', 'Álbum', 'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M17 9A1 1 0 1 1 15 9A1 1 0 1 1 17 9']
]) {
    const b = document.createElement('button');
    b.dataset.key = key;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg><span>' + label + '</span>';
    b.onclick = () => key === 'nuevo' ? $('add').click() : navigate(key);
    dock.append(b);
}
const syncClock = startClock(() => !!state && page === 'inicio', countdown);
const destiny = setupDestiny({
    request,
    refresh,
    detail,
    getState: () => state,
    visible: () => !!state && page === 'planes' && !completed && !modal.open && !welcome.open
});
function renderNotifications(done) {
    const pending = done.filter(plan => plan.completion_id &&
        plan.memories.some(memory => memory.author !== state.name) &&
        !plan.memories.some(memory => memory.author === state.name));
    notificationCount.hidden = !pending.length;
    notificationCount.textContent = pending.length;
    notificationsOpen.setAttribute('aria-label', pending.length
        ? `Notificaciones (${pending.length} ${pending.length === 1 ? 'pendiente' : 'pendientes'})`
        : 'Notificaciones');
    if (notifications.hidden)
        return;
    const list = $('notificationList');
    const items = pending.map(plan => `<li><button type="button" class="card" data-memory="${esc(plan.id)}">${esc(plan.title)}</button></li>`).join('');
    if (lastNotifications !== items) {
        lastNotifications = items;
        list.innerHTML = items;
    }
    list.hidden = !pending.length;
    $('notificationHint').textContent = pending.length
        ? 'Elige una cita para añadir tu recuerdo cuando quieras.'
        : 'No tienes citas pendientes por responder.';
}
$('notificationList').onclick = event => {
    const id = event.target.closest('[data-memory]')?.dataset.memory;
    if (id)
        reviewMemory(state.plans.find(plan => plan.id === id));
};
const frames = $('frames');
frames.onclick = event => {
    const button = event.target.closest('button');
    if (!button)
        return;
    const frame = button.closest('[data-id]');
    if (button.classList.contains('frame-toggle'))
        button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') === 'false');
    else
        detail(state.plans.find(plan => plan.id === frame.dataset.id));
};
function renderAlbum(done) {
    if (album.hidden)
        return;
    const signature = JSON.stringify(done);
    if (signature === lastAlbum)
        return;
    lastAlbum = signature;
    const expanded = new Set([...frames.querySelectorAll('[aria-expanded=true]')].map(button => button.parentElement.dataset.id));
    frames.innerHTML = done.map(plan => {
        const id = esc(plan.id), title = esc(plan.title);
        const photo = plan.memories.find(memory => memory.has_photo);
        return `<article class="album-frame${plan.surprise ? ' giftFrame' : ''}" data-id="${id}">
          <button type="button" class="frame-toggle" aria-controls="frame-${id}" aria-expanded="${expanded.has(plan.id)}">${title}</button>
          <button type="button" id="frame-${id}" class="frame-preview" aria-label="Ver recuerdo de ${title}">
            ${photo ? memoryImage(plan, photo) : '<span class="frame-placeholder" aria-hidden="true">♡</span>'}
            ${plan.surprise ? '<small>🎁 Cita sorpresa</small>' : ''}
            ${plan.destiny ? '<small>El destino nos trajo aquí 🎡</small>' : ''}
            <span class="frame-title">${title}</span><span class="frame-link">Ver recuerdo</span>
          </button>
        </article>`;
    }).join('') || '<p>Aquí aparecerán los recuerdos de sus citas realizadas.</p>';
}
function updatePages() {
    syncClock();
    destiny(page === "planes" && !completed);
    layout.dataset.page = page;
    $('boardTitle').textContent = titles[page];
    gallery.hidden = home.hidden = page !== 'inicio';
    drawGifts();
    mapPanel.hidden = page !== 'mapa';
    nextPanel.hidden = listPanel.hidden = page !== 'planes';
    album.hidden = page !== 'album';
    notifications.hidden = page !== 'notificaciones';
    settings.hidden = page !== 'configuracion';
    $('accountName').textContent = state.name;
    for (const [panel, button] of [[settings, settingsOpen], [notifications, notificationsOpen]]) {
        if (panel.hidden)
            button.removeAttribute('aria-current');
        else
            button.setAttribute('aria-current', 'page');
    }
    for (const b of dock.children) {
        if (b.dataset.key === page)
            b.setAttribute('aria-current', 'page');
        else
            b.removeAttribute('aria-current');
    }
    const done = state.plans.filter(p => p.done).sort(chronological);
    renderNotifications(done);
    renderAlbum(done);
    $('todoCount').firstChild.textContent = state.plans.length - done.length;
    $('madeCount').firstChild.textContent = done.length;
    const figures = stats(state.plans, state.members);
    $('allPlans').textContent = figures.total;
    $('progressPlans').textContent = figures.percent + ' %';
    $('authors').innerHTML = figures.authors.map(([name, n]) => '<div><b>' + esc(name) + '</b>' + n + (n === 1 ? ' plan propuesto' : ' planes propuestos') + '</div>').join('');
}
function navigate(key, record = true) {
    if (record && key !== page)
        history.pushState({ section: key }, '', location.href);
    page = key;
    render();
    photos.sync();
    window.dispatchEvent(new Event('resize'));
    window.scrollTo(0, 0);
}
$('todoCount').onclick = () => {
    completed = false;
    navigate('planes');
};
$('madeCount').onclick = () => {
    completed = true;
    navigate('planes');
};
$('add').onclick = choosePlan;
const syncStatus = liveSync(refresh, () => !!state);
window.addEventListener('popstate', event => {
    if (!state)
        return;
    const key = event.state?.section || 'inicio';
    if (Object.hasOwn(titles, key))
        navigate(key, false);
});
let offset = 0;
const gifts = document.createElement('div');
home.prepend(gifts);
const nowGift = () => Date.now() + offset;
const when = t => new Date(t).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' });
const localTime = t => new Date(t - 18000000).toISOString().slice(0, 16);
const inputTime = () => Date.parse($('unlock').value + ':00-05:00');
const dateField = t => '<label>Revelación · hora de Colombia<input id="unlock" type="datetime-local" required min="' + localTime(nowGift() + 60000) + '" value="' + (t ? localTime(t) : '') + '"></label><small>La fecha de la cita la acuerdan después.</small>';
const letterBlock = p => p.letter ? '<details class="loveLetter"><summary>💌 Carta para ti</summary><p>' + esc(p.letter) + '</p></details>' : '';
function choosePlan() {
    const busy = state.surprises.some(s => s.mine);
    show('¿Qué quieres preparar?', '<div class="giftChoices"><button id="normal">♡ Plan normal</button><button id="secret" ' + (busy ? 'disabled' : '') + '>🎁 Cita sorpresa</button>' + (busy ? '<p>Ya tienes una sorpresa sin abrir. Puedes verla en Inicio.</p>' : '') + '</div>');
    $('normal').onclick = () => editor();
    $('secret').onclick = () => editor({}, {}, true);
}
function secretFields() {
    $('modalTitle').textContent = 'Una sorpresa para mi amor';
    $('notes').maxLength = 3000;
    const form = $('planForm'), save = form.lastElementChild;
    form.querySelector('legend').textContent = 'Destino secreto';
    form.querySelector('label').firstChild.textContent = 'Nombre secreto de la cita';
    form.insertAdjacentHTML('afterbegin', '<strong>🔒 Solo tú lo verás hasta que se abra</strong>');
    save.insertAdjacentHTML('beforebegin', '<label>Carta opcional para la apertura<textarea id="letter" maxlength="3000"></textarea></label><hr><strong>Visible desde ahora</strong><label>Mensaje romántico<textarea id="message" maxlength="600"></textarea></label><label>Código de vestimenta<input id="dress" maxlength="300" placeholder="Algo cómodo y tus tenis favoritos"></label><label>Qué llevar<input id="bring" maxlength="300"></label>' + dateField());
    save.textContent = 'Guardar y avisar a mi amor';
}
async function saveSecret(d) {
    await action('surprise', {
        ...d,
        op: 'create',
        reveal: inputTime(),
        letter: $('letter').value,
        message: $('message').value,
        dress: $('dress').value,
        bring: $('bring').value
    });
    if (!modal.open)
        navigate('inicio');
}
function drawGifts() {
    gifts.hidden = !state.surprises.length;
    gifts.innerHTML = state.surprises.map((s, i) => '<section class="wrapped"><div aria-hidden="true">🎁</div><h3>' + (s.mine ? 'Tu regalo para dos' : 'Hay una sorpresa para ti') + '</h3><small>Preparada por ' + esc(s.name) + '</small>' +
        (s.message ? '<p><i>' + esc(s.message) + '</i></p>' : '') +
        (s.dress ? '<p><b>Vestimenta</b> · ' + esc(s.dress) + '</p>' : '') +
        (s.bring ? '<p><b>Qué llevar</b> · ' + esc(s.bring) + '</p>' : '') +
        '<p>📍 Destino secreto</p><strong data-time="' + i + '"></strong><small>' + when(s.reveal) + ' · Colombia</small><button data-gift="' + i + '"></button></section>').join('');
    gifts.querySelectorAll('button').forEach(btn => btn.onclick = () => {
        const s = state.surprises[btn.dataset.gift];
        if (s.mine)
            manageGift(s);
        else
            openGift(s, btn);
    });
    countdown();
}
function countdown() {
    if (!state || home.hidden && page !== 'inicio')
        return;
    gifts.querySelectorAll('[data-time]').forEach(el => {
        const s = state.surprises[el.dataset.time], btn = el.parentElement.querySelector('button');
        if (!s)
            return;
        const n = Math.max(0, Math.ceil((s.reveal - nowGift()) / 1000));
        el.textContent = n ? Math.floor(n / 86400) + ' días · ' + [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60].map(v => String(v).padStart(2, '0')).join(':') : (s.mine ? 'Esperando que tu amor la abra' : '¡Llegó el momento!');
        btn.hidden = !!n && !s.mine;
        btn.textContent = s.mine ? 'Ver mi sorpresa' : 'Abrir mi sorpresa';
    });
}
function manageGift(s) {
    const locked = s.reveal > nowGift();
    show(s.title, '<div class="giftChoices"><p>' + esc(s.details) + '</p><b>📍 ' + esc(editablePlace(s.place) || 'Pin elegido') + '</b>' + (s.lat != null ? '<small>' + s.lat + ', ' + s.lon + '</small>' : '') + letterBlock(s) + (locked ? '<form id="moveGift">' + dateField(s.reveal) + '<button>Cambiar revelación</button></form><button id="early">Revelar ahora</button><button class="alt" id="cancelGift">Cancelar sorpresa</button>' : '<p>Tu amor ya puede abrirla.</p>') + '</div>');
    if (!locked)
        return;
    $('moveGift').onsubmit = e => {
        e.preventDefault();
        action('surprise', { op: 'move', id: s.id, reveal: inputTime() });
    };
    $('early').onclick = () => {
        if (confirm('¿Permitir que tu amor abra el regalo ahora?'))
            action('surprise', { op: 'early', id: s.id });
    };
    $('cancelGift').onclick = () => {
        if (confirm('¿Eliminar esta sorpresa y avisar a tu amor?'))
            action('surprise', { op: 'cancel', id: s.id });
    };
}
async function openGift(s, btn) {
    btn.disabled = true;
    try {
        await request('surprise', { op: 'open', id: s.id });
        show('De ' + s.name + ' para ti', '<div class="unwrap">💜 🎁 💜</div>');
        await Promise.all([refresh(), new Promise(resolve => setTimeout(resolve, 1100))]);
        const p = state?.plans.find(p => p.id === s.id);
        if (!modal.open || !document.querySelector('.unwrap'))
            return;
        if (!p) {
            modal.close();
            return;
        }
        if (!p.letter)
            return detail(p);
        show('Para ti, con amor', '<div class="loveLetter"><p>' + esc(p.letter) + '</p><button id="discover">Descubrir nuestro destino</button></div>');
        $('discover').onclick = () => detail(p);
    }
    catch (e) {
        error(e);
    }
    finally {
        btn.disabled = false;
    }
}
refresh().catch(e => {
    if (!e.status && navigator.serviceWorker?.controller)
        location.replace('/offline');
    else
        error(e);
});
