import { registeredName, editablePlace, mapLink } from './lugares.js';
import { memoryImage, memoryDetails } from './recuerdos.js?v=8';
import { currentPosition, drivingDistances, showDrivingDistance } from './citas.js';
const region = [4.83, -75.67];
const views = {
    colombia: [[4.25, -73.25], 5],
    manizales: [[5.0689, -75.5174], 13],
    eje: [region, 9],
};
const byId = id => document.getElementById(id);
const hasPoint = ({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon)
    && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
function openMap(element, onTileError) {
    const map = L.map(element, { scrollWheelZoom: false }).setView(region, 9);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        referrerPolicy: 'strict-origin',
        className: 'rose-tiles',
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', onTileError).addTo(map);
    return map;
}
function heartIcon(done = false) {
    return L.divIcon({
        className: done ? 'heart-pin is-done' : 'heart-pin',
        html: '<span aria-hidden="true">♥</span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -15],
    });
}
export function busiestArea(plans, distance) {
    let best = [];
    let bestSpread = Infinity;
    for (const origin of plans) {
        const nearby = [];
        let spread = 0;
        for (const plan of plans) {
            const meters = distance(origin, plan);
            if (meters <= 18000) {
                nearby.push(plan);
                spread += meters;
            }
        }
        if (nearby.length > best.length || (nearby.length === best.length && spread < bestSpread)) {
            best = nearby;
            bestSpread = spread;
        }
    }
    return best;
}
export function createPlanMap(onOpenPlan, actions, escapeText) {
    const element = byId('plansMap');
    const status = byId('mapStatus');
    const fit = byId('allPins');
    const locationButton = byId('myLocation');
    const regionSelect = byId('mapRegion');
    const feedback = byId('locationStatus');
    if (!window.L) {
        status.textContent = 'El mapa no está disponible en este momento.';
        locationButton.disabled = regionSelect.disabled = true;
        return { update() { }, focus() { } };
    }
    let description = '';
    let tilesFailed = false;
    const updateStatus = () => {
        status.textContent = description + (tilesFailed ? ' Algunas calles no se pudieron cargar.' : '');
    };
    const map = openMap(element, () => {
        tilesFailed = true;
        updateStatus();
    });
    const markers = new Map();
    const group = L.featureGroup().addTo(map);
    let previous;
    let preview, locationDot, locationRequest = 0;
    let centered = false;
    const selectView = () => {
        centered = true;
        locationRequest++;
        locationButton.disabled = false;
        feedback.hidden = true;
    };
    regionSelect.onchange = () => {
        if (!regionSelect.value)
            return;
        selectView();
        map.setView(...views[regionSelect.value]);
        regionSelect.value = '';
    };
    fit.onclick = () => {
        selectView();
        map.fitBounds(group.getBounds(), { padding: [40, 40], maxZoom: 15 });
    };
    locationButton.onclick = async () => {
        const request = ++locationRequest;
        locationButton.disabled = true;
        feedback.hidden = false;
        feedback.textContent = 'Buscando tu ubicación…';
        try {
            const position = await currentPosition();
            if (request !== locationRequest)
                return;
            const coordinates = [position.latitude, position.longitude];
            centered = true;
            locationDot?.remove();
            locationDot = L.circleMarker(coordinates, {
                radius: 7,
                color: '#fdfaff',
                weight: 2,
                fillColor: '#633aff',
                fillOpacity: 1,
            }).bindTooltip('Tu ubicación').addTo(map);
            map.setView(coordinates, 15);
            feedback.textContent = 'Mapa centrado en tu ubicación.';
        }
        catch (error) {
            if (request === locationRequest)
                feedback.textContent = error.message;
        }
        finally {
            if (request === locationRequest)
                locationButton.disabled = false;
        }
    };
    const panel = element.closest('.map-panel');
    byId('mapTitle').textContent = 'Nuestro mundo juntos ♡';
    element.insertAdjacentHTML('beforebegin', `<div id="atlas">
    <div id="secretCard" hidden></div>
    <details><summary>Buscar y filtrar</summary><div class="fields">
    <input type="search" placeholder="Lugar o recuerdo" aria-label="Buscar lugar o recuerdo">
    <select aria-label="Categoría"><option value="">Todo</option><option>Pendiente</option><option>Visitado</option><option>Sorpresa</option><option>Recuerdo</option></select>
    <select aria-label="Ciudad aproximada"></select><select aria-label="Creador"></select>
    <label>Fecha de realización<input type="date"></label><button>Limpiar</button></div></details>
    <div class="tools"><button>Ver recuerdos</button><button>Más cercano</button><button>Recorrido</button><button aria-pressed="false">Unir visitas</button><button>Ampliar</button></div>
    <small role="status"></small></div>`);
    const box = byId('atlas'), [search, kind, town, creator, date] = box.querySelectorAll('input,select');
    const [clear, all, near, tour, join, expand] = box.querySelectorAll('button'), info = box.querySelector('small');
    const cities = [['Manizales', 5.068, -75.518, 8], ['Villamaría', 5.045, -75.514, 2], ['Pereira', 4.814, -75.695, 9], ['Dosquebradas', 4.836, -75.677, 4], ['Armenia', 4.534, -75.675, 7], ['Salento', 4.637, -75.57, 4], ['Medellín', 6.245, -75.57, 12], ['Bogotá', 4.65, -74.09, 19], ['Cali', 3.43, -76.53, 12], ['Pasto', 1.214, -77.28, 7], ['La Unión', 1.605, -77.131, 5], ['Popayán', 2.44, -76.61, 8], ['Cartagena', 10.4, -75.51, 11], ['Barranquilla', 10.98, -74.8, 10]];
    const xy = p => [p.lat, p.lon], key = p => xy(p).join(','), photo = p => p.memories?.find(m => m.has_photo);
    function city(p) {
        return cities.map(([name, x, y, r]) => ({ name, d: map.distance(xy(p), [x, y]), r }))
            .filter(c => c.d < c.r * 1000).sort((a, b) => a.d - b.d)[0]?.name || 'Sin identificar';
    }
    const category = p => p.done ? (photo(p) ? 'Recuerdo' : 'Visitado') : p.surprise ? 'Sorpresa' : 'Pendiente';
    const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let data = [], visits = [], line, timer, request, owner;
    function stop() {
        clearInterval(timer);
        timer = null;
        tour.textContent = 'Recorrido';
        request?.abort();
        near.disabled = !visits.length;
    }
    function full(off = false) {
        const active = panel.classList.toggle('wideMap', !off && !panel.classList.contains('wideMap'));
        expand.textContent = active ? 'Reducir' : 'Ampliar';
        requestAnimationFrame(() => map.invalidateSize());
    }
    expand.onclick = () => full();
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape')
            full(true);
    });
    function show(p) {
        const marker = markers.get(p.id);
        if (!marker)
            return;
        selectView();
        marker.select(p);
        map.invalidateSize().setView(xy(p), 15, { animate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
        marker.openPopup();
    }
    function pin(list) {
        const p = list.find(x => category(x) === 'Recuerdo') || list[0], type = category(p);
        const [color, symbol] = {
            Pendiente: ['#7741bd', '●'],
            Visitado: ['#43216b', '✓'],
            Sorpresa: ['#962cb5', '🎁'],
            Recuerdo: ['#9756cb', '']
        }[type];
        const html = type === 'Recuerdo' ? '<div class="snap">' + memoryImage(p, photo(p)) + '</div>' : '<div class="needle" style="background:' + color + '"><span>' + symbol + '</span></div>';
        const marker = L.marker(xy(p), {
            title: type + ' · ' + p.title,
            icon: L.divIcon({
                className: 'atlasPin ' + type,
                html,
                iconSize: [40, 46],
                iconAnchor: [20, 46],
                popupAnchor: [0, -42]
            })
        });
        let index = 0, controller;
        function content() {
            controller?.abort();
            controller = new AbortController();
            const x = list[index], div = document.createElement('div');
            div.className = 'storyPopup';
            function add(tag, text, click) {
                const el = document.createElement(tag);
                el.textContent = text;
                if (click)
                    el.onclick = click;
                div.append(el);
                return el;
            }
            if (list.length > 1) {
                const shift = n => {
                    index = (index + n + list.length) % list.length;
                    marker.setPopupContent(content());
                };
                add('button', '‹', () => shift(-1));
                add('span', ' ' + (index + 1) + ' / ' + list.length + ' ');
                add('button', '›', () => shift(1));
            }
            add('strong', x.title + (x.done ? ' ♡' : ''));
            add('small', [category(x), editablePlace(x.place), x.author, x.realized].filter(Boolean).join(' · '));
            if (x.done)
                div.insertAdjacentHTML('beforeend', memoryDetails(x, escapeText));
            const distance = add('small', '');
            add('button', 'Distancia por carretera', () => showDrivingDistance(x, distance, controller.signal));
            const link = add('a', 'Google Maps');
            link.href = mapLink(x);
            link.target = '_blank';
            link.rel = 'noopener';
            const action = (label, fn) => add('button', label, () => {
                stop();
                full(true);
                map.closePopup();
                fn(x);
            });
            action(x.privateGift ? 'Ver sorpresa' : 'Ver plan', x.privateGift ? actions.gift : onOpenPlan);
            if (x.done) {
                action('Ver en el álbum', actions.album);
                action('Repetir cita', actions.repeat);
            }
            return div;
        }
        marker.bindPopup(content, {
            maxWidth: 235,
            maxHeight: Math.max(160, Math.min(330, element.clientHeight - 110)),
            autoPanPadding: [12, 15]
        });
        marker.select = x => {
            index = list.indexOf(x);
            if (index < 0)
                index = 0;
            if (marker.isPopupOpen())
                marker.setPopupContent(content());
        };
        marker.on('popupclose', () => controller?.abort());
        marker.on('click', stop);
        return marker;
    }
    function drawLine() {
        line?.remove();
        if (join.getAttribute('aria-pressed') === 'true' && visits.length > 1)
            line = L.polyline(visits.map(xy), { color: '#7740bb', weight: 3, dashArray: '6 7', interactive: false }).addTo(map);
    }
    join.onclick = () => {
        join.setAttribute('aria-pressed', String(join.getAttribute('aria-pressed') !== 'true'));
        drawLine();
    };
    function renderPins(zoom = true) {
        stop();
        group.clearLayers();
        markers.clear();
        const visible = data.filter(p => (!kind.value || category(p) === kind.value) && (!town.value || p.city === town.value) && (!creator.value || p.author === creator.value) && (!date.value || p.realized === date.value) && normalize([p.title, p.place, p.details, p.city, ...(p.memories || []).flatMap(m => [m.felt, m.liked, m.disliked, m.improve])].join(' ')).includes(normalize(search.value.trim())));
        const places = new Map();
        for (const p of visible) {
            if (!places.has(key(p)))
                places.set(key(p), []);
            places.get(key(p)).push(p);
        }
        for (const list of places.values()) {
            const marker = pin(list).addTo(group);
            for (const p of list)
                markers.set(p.id, marker);
        }
        visits = visible.filter(p => p.done).reverse().sort((a, b) => (a.realized || '9999').localeCompare(b.realized || '9999'));
        fit.disabled = !visible.length;
        all.disabled = near.disabled = tour.disabled = !visits.length;
        info.textContent = visible.length + ' de ' + data.length + ' citas con ubicación';
        drawLine();
        if (visible.length && zoom)
            fit.click();
        else if (!centered && visible.length) {
            centered = true;
            map.fitBounds(busiestArea(visible, (a, b) => map.distance(xy(a), xy(b))).map(xy), { padding: [45, 45], maxZoom: 13 });
        }
    }
    box.oninput = () => renderPins();
    clear.onclick = () => {
        for (const field of [search, kind, town, creator, date])
            field.value = '';
        renderPins();
    };
    all.onclick = () => {
        stop();
        selectView();
        map.fitBounds(visits.map(xy), { padding: [45, 45], maxZoom: 15 });
    };
    near.onclick = async () => {
        stop();
        const ctrl = request = new AbortController();
        near.disabled = true;
        info.textContent = 'Calculando rutas…';
        try {
            const pos = await currentPosition();
            if (ctrl.signal.aborted)
                return;
            const distances = await drivingDistances(visits, pos, ctrl.signal);
            if (ctrl.signal.aborted)
                return;
            const meters = p => distances.get(p.lon + ',' + p.lat) ?? Infinity;
            const closest = [...visits].sort((a, b) => meters(a) - meters(b))[0];
            if (!Number.isFinite(meters(closest)))
                throw Error('No hay rutas disponibles.');
            show(closest);
            info.textContent = (meters(closest) / 1000).toFixed(1) + ' km por carretera';
        }
        catch (e) {
            if (!ctrl.signal.aborted)
                info.textContent = e.message;
        }
        finally {
            if (!ctrl.signal.aborted)
                near.disabled = false;
        }
    };
    tour.onclick = () => {
        if (timer)
            return stop();
        stop();
        let i = 0;
        const next = () => {
            show(visits[i++]);
            if (i === visits.length)
                stop();
        };
        timer = setInterval(next, 5500);
        tour.textContent = 'Detener';
        next();
    };
    map.on('dragstart', stop);
    return {
        update(plans, gifts, user, active) {
            if (!active) {
                stop();
                full(true);
            }
            if (owner !== user) {
                owner = user;
                centered = false;
                previous = null;
                locationDot?.remove();
                locationRequest++;
                for (const field of [search, kind, town, creator, date])
                    field.value = '';
            }
            const signature = JSON.stringify([plans, gifts]);
            if (previous === signature)
                return;
            previous = signature;
            const card = byId('secretCard');
            card.hidden = !gifts.some(g => !g.mine);
            card.textContent = '🎁 Hay una sorpresa para ti. Su destino sigue en secreto.';
            data = [...plans, ...gifts.filter(g => g.mine).map(g => ({ ...g, author: g.name, privateGift: true, surprise: true }))].filter(hasPoint).map(p => ({ ...p, city: city(p) }));
            for (const [field, prop, label] of [[town, 'city', 'Ciudad aproximada'], [creator, 'author', 'Quién lo creó']]) {
                const value = field.value;
                field.replaceChildren(new Option(label, ''));
                for (const v of [...new Set(data.map(p => p[prop]))].sort())
                    field.add(new Option(v, v));
                field.value = value;
                if (field.selectedIndex < 0)
                    field.selectedIndex = 0;
            }
            const done = data.filter(p => p.done);
            description = new Set(done.map(key)).size + ' lugares visitados · ' + new Set(done.map(p => p.city).filter(c => c !== 'Sin identificar')).size + ' ciudades estimadas · ' + done.filter(photo).length + ' recuerdos';
            updateStatus();
            renderPins(false);
        },
        focus(plan) {
            if (!hasPoint(plan))
                return;
            stop();
            if (!markers.has(plan.id))
                clear.click();
            show(plan);
        }
    };
}
const geocodingCache = new Map();
let nextSearchTime = 0;
async function searchPlace(query, signal) {
    const key = query.toLocaleLowerCase('es');
    if (geocodingCache.has(key))
        return geocodingCache.get(key);
    const slot = Math.max(nextSearchTime, Date.now());
    nextSearchTime = slot + 1100;
    if (slot > Date.now())
        await new Promise(resolve => setTimeout(resolve, slot - Date.now()));
    const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '5', 'accept-language': 'es' });
    const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
        signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin',
    });
    if (!response.ok)
        throw new Error('No se pudo buscar el lugar.');
    const results = (await response.json()).map(row => ({
        lat: Number(row.lat),
        lon: Number(row.lon),
        name: (row.name?.trim() || row.display_name?.trim() || '').slice(0, 196),
        address: row.display_name,
    })).filter(hasPoint);
    geocodingCache.set(key, results);
    return results;
}
export function setupLocationPicker(savedPlace = '', home) {
    const place = byId('place');
    const lat = byId('lat');
    const lon = byId('lon');
    const search = byId('lookup');
    const clear = byId('clearPin');
    const status = byId('results');
    const matches = byId('matches');
    const element = byId('pickerMap');
    const help = byId('pinHelp');
    let savedValue = savedPlace;
    let map, marker, pending;
    const point = () => ({
        lat: lat.value === '' ? null : Number(lat.value),
        lon: lon.value === '' ? null : Number(lon.value),
    });
    function updateMarker(center = false) {
        const coordinates = point();
        clear.hidden = coordinates.lat === null && coordinates.lon === null;
        if (!hasPoint(coordinates)) {
            marker?.remove();
            marker = null;
            return;
        }
        if (!map)
            return;
        const position = [coordinates.lat, coordinates.lon];
        if (!marker) {
            marker = L.marker(position, { icon: heartIcon(), draggable: true, title: 'Pin del plan' }).addTo(map);
            marker.on('dragend', () => {
                const position = marker.getLatLng();
                setPoint(position.lat, position.lng);
                status.textContent = 'Pin ajustado.';
            });
        }
        else
            marker.setLatLng(position);
        if (center)
            map.setView(position, 16);
    }
    function setPoint(latitude, longitude, center = false) {
        lat.value = latitude.toFixed(6);
        lon.value = ((((longitude + 180) % 360) + 360) % 360 - 180).toFixed(6);
        updateMarker(center);
    }
    function cancelSearch() {
        pending?.abort();
        pending = null;
        search.disabled = false;
    }
    if (window.L) {
        map = openMap(element, () => {
            help.textContent = 'Algunas calles no cargaron. También puedes ingresar coordenadas.';
        });
        map.on('click', ({ latlng }) => {
            cancelSearch();
            setPoint(latlng.lat, latlng.lng);
            status.textContent = 'Pin ajustado.';
        });
    }
    else {
        element.hidden = true;
        help.textContent = 'El mapa no cargó. Puedes buscar el lugar o ingresar coordenadas.';
    }
    updateMarker(true);
    clear.onclick = () => {
        cancelSearch();
        lat.value = lon.value = '';
        updateMarker();
        matches.replaceChildren();
        status.textContent = 'Pin retirado.';
    };
    place.oninput = () => {
        cancelSearch();
        savedValue = place.value.trim();
        matches.replaceChildren();
        if (hasPoint(point()))
            status.textContent = 'Si cambió el lugar, vuelve a buscar o ajusta el pin.';
        else
            status.textContent = '';
    };
    lat.onchange = lon.onchange = () => {
        cancelSearch();
        updateMarker(true);
    };
    place.onkeydown = event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            search.click();
        }
    };
    function chooseHome() {
        cancelSearch();
        matches.replaceChildren();
        place.value = savedValue = home.name;
        lat.value = String(home.lat);
        lon.value = String(home.lon);
        updateMarker(true);
        status.textContent = 'Lugar seleccionado: ' + home.name;
    }
    if (home) {
        const shortcut = document.createElement('button');
        shortcut.type = 'button';
        shortcut.className = 'alt';
        shortcut.textContent = home.name;
        shortcut.onclick = chooseHome;
        search.after(shortcut);
    }
    search.onclick = async () => {
        if (home && place.value.trim().toLowerCase().replace(/\s+/g, ' ') === home.name.toLowerCase())
            return chooseHome();
        const query = place.value.trim();
        if (!query) {
            status.textContent = 'Escribe un lugar o una dirección.';
            place.focus();
            return;
        }
        cancelSearch();
        const controller = new AbortController();
        pending = controller;
        search.disabled = true;
        status.textContent = 'Buscando…';
        matches.replaceChildren();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
            const results = await searchPlace(query, controller.signal);
            if (pending !== controller)
                return;
            if (!results.length) {
                status.textContent = 'Sin resultados. Añade la ciudad o fija el punto a mano.';
                return;
            }
            const select = result => {
                setPoint(result.lat, result.lon, true);
                savedValue = result.name ? 'osm:' + result.name : query;
                place.value = result.name || query;
                status.textContent = 'Lugar sugerido: ' + (result.address || result.name);
            };
            select(results[0]);
            if (results.length > 1) {
                const options = document.createElement('details');
                const summary = document.createElement('summary');
                summary.textContent = 'Ver otras coincidencias';
                options.append(summary);
                for (const result of results.slice(1)) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'link';
                    button.textContent = result.address || result.name;
                    button.onclick = () => select(result);
                    options.append(button);
                }
                matches.append(options);
            }
        }
        catch {
            if (pending === controller)
                status.textContent = 'La búsqueda no respondió. Puedes fijar el punto a mano.';
        }
        finally {
            clearTimeout(timeout);
            if (pending === controller)
                cancelSearch();
        }
    };
    return {
        savedValue: () => savedValue,
        isSearching: () => Boolean(pending),
        destroy() {
            cancelSearch();
            map?.remove();
        },
    };
}
export function setupPhotos() {
    const board = byId('board');
    const gallery = byId('boardPhotos');
    const toggle = byId('photoPause');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let slides, timer, index = 0, paused = motion.matches;
    function showPhoto(next) {
        slides[index].classList.remove('is-current');
        slides[index].setAttribute('aria-hidden', 'true');
        index = (next + slides.length) % slides.length;
        for (const position of [index, (index + 1) % slides.length]) {
            const slide = slides[position];
            if (!slide.hasAttribute('src'))
                slide.src = slide.dataset.src;
        }
        slides[index].classList.add('is-current');
        slides[index].removeAttribute('aria-hidden');
        byId('photoCount').textContent = (index + 1) + ' / ' + slides.length;
    }
    function sync() {
        if (board.hidden && slides) {
            slides.forEach(slide => slide.remove());
            slides = null;
            index = 0;
        }
        if (!board.hidden && !slides) {
            slides = Array.from({ length: 11 }, (_, i) => {
                const image = new Image();
                image.alt = 'Nuestra foto ' + (i + 1);
                image.decoding = 'async';
                image.dataset.src = '/api/gallery/' + String(i + 1).padStart(2, '0');
                return image;
            });
            gallery.prepend(...slides);
            slides.forEach(slide => {
                slide.classList.remove('is-current');
                slide.setAttribute('aria-hidden', 'true');
            });
            showPhoto(0);
        }
        toggle.textContent = paused ? 'Reproducir' : 'Pausar';
        if (board.hidden || gallery.hidden || document.hidden || paused) {
            clearInterval(timer);
            timer = undefined;
        }
        else if (!timer)
            timer = setInterval(() => showPhoto(index + 1), 3000);
    }
    function move(offset) {
        showPhoto(index + offset);
        clearInterval(timer);
        timer = undefined;
        sync();
    }
    toggle.onclick = () => {
        paused = !paused;
        sync();
    };
    byId('photoPrev').onclick = () => move(-1);
    byId('photoNext').onclick = () => move(1);
    motion.addEventListener('change', event => {
        paused = event.matches;
        sync();
    });
    document.addEventListener('visibilitychange', sync);
    return { sync };
}
