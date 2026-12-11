const region = [4.83, -75.67];
const byId = id => document.getElementById(id);
const hasPoint = ({lat, lon}) => Number.isFinite(lat) && Number.isFinite(lon)
  && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

function openMap(element, onTileError) {
  const map = L.map(element, {scrollWheelZoom: false}).setView(region, 9);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'rose-tiles',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).on('tileerror', onTileError).addTo(map);
  return map;
}

function heartIcon() {
  return L.divIcon({
    className: 'heart-pin', html: '<span aria-hidden="true">♥</span>',
    iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -15],
  });
}

export function createPlanMap(onOpenPlan) {
  const element = byId('plansMap');
  const status = byId('mapStatus');
  const fit = byId('allPins');
  if (!window.L) {
    status.textContent = 'El mapa no está disponible en este momento.';
    byId('region').disabled = true;
    return {update() {}, focus() {}};
  }
  let description = '';
  let tilesFailed = false;
  const updateStatus = () => {
    status.textContent = description + (tilesFailed ? ' Algunas calles no se pudieron cargar.' : '');
  };
  const map = openMap(element, () => {tilesFailed = true; updateStatus()});
  const markers = new Map();
  const group = L.featureGroup().addTo(map);
  let previous;
  byId('region').onclick = () => map.setView(region, 9);
  fit.onclick = () => map.fitBounds(group.getBounds(), {padding: [40, 40], maxZoom: 15});

  return {
    update(plans) {
      const pending = plans.filter(plan => !plan.done);
      const mapped = pending.filter(hasPoint);
      const missing = pending.filter(plan => plan.place && !hasPoint(plan)).length;
      description = (mapped.length === 1 ? '1 plan en el mapa.' : mapped.length + ' planes en el mapa.')
        + (missing ? ' ' + missing + (missing === 1 ? ' lugar por ubicar.' : ' lugares por ubicar.') : '');
      updateStatus();
      const signature = JSON.stringify(mapped);
      if (signature === previous) return;
      previous = signature;
      group.clearLayers();
      markers.clear();
      for (const plan of mapped) {
        const marker = L.marker([plan.lat, plan.lon], {icon: heartIcon(), title: plan.title, alt: plan.title});
        const popup = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = plan.title;
        const place = document.createElement('p');
        place.textContent = plan.place || 'Ubicación elegida en el mapa';
        const detail = document.createElement('button');
        detail.textContent = 'Ver plan';
        detail.onclick = () => onOpenPlan(plan);
        popup.append(title, place, detail);
        marker.bindPopup(popup).addTo(group);
        marker.getElement()?.setAttribute('aria-label', plan.title);
        markers.set(plan.id, marker);
      }
      fit.disabled = !mapped.length;
    },
    focus(id) {
      const marker = markers.get(id);
      if (!marker) return;
      element.scrollIntoView({block: 'nearest'});
      map.invalidateSize().setView(marker.getLatLng(), 15);
      marker.openPopup();
      marker.getElement()?.focus({preventScroll: true});
    },
  };
}

const geocodingCache = new Map();
let nextSearchTime = 0;

async function searchPlace(query, signal) {
  const key = query.toLocaleLowerCase('es');
  if (geocodingCache.has(key)) return geocodingCache.get(key);
  const slot = Math.max(nextSearchTime, Date.now());
  nextSearchTime = slot + 1100;
  if (slot > Date.now()) await new Promise(resolve => setTimeout(resolve, slot - Date.now()));
  const params = new URLSearchParams({q: query, format: 'jsonv2', limit: '5', 'accept-language': 'es'});
  const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
    signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin',
  });
  if (!response.ok) throw new Error('No se pudo buscar el lugar.');
  const results = (await response.json()).map(row => ({
    lat: Number(row.lat), lon: Number(row.lon), name: row.display_name,
  })).filter(hasPoint);
  geocodingCache.set(key, results);
  return results;
}

export function setupLocationPicker() {
  const place = byId('place');
  const lat = byId('lat');
  const lon = byId('lon');
  const search = byId('lookup');
  const clear = byId('clearPin');
  const status = byId('results');
  const matches = byId('matches');
  const element = byId('pickerMap');
  const help = byId('pinHelp');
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
    if (!map) return;
    const position = [coordinates.lat, coordinates.lon];
    if (!marker) {
      marker = L.marker(position, {icon: heartIcon(), draggable: true, title: 'Pin del plan'}).addTo(map);
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        setPoint(position.lat, position.lng);
        status.textContent = 'Pin ajustado.';
      });
    } else marker.setLatLng(position);
    if (center) map.setView(position, 16);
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
    map = openMap(element, () => {help.textContent = 'Algunas calles no cargaron. También puedes ingresar coordenadas.'});
    map.on('click', ({latlng}) => {
      cancelSearch();
      setPoint(latlng.lat, latlng.lng);
      status.textContent = 'Pin ajustado.';
    });
  } else {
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
    matches.replaceChildren();
    if (hasPoint(point())) status.textContent = 'Si cambió el lugar, vuelve a buscar o ajusta el pin.';
    else status.textContent = '';
  };
  lat.onchange = lon.onchange = () => {cancelSearch(); updateMarker(true)};
  place.onkeydown = event => {
    if (event.key === 'Enter') {event.preventDefault(); search.click()}
  };
  search.onclick = async () => {
    const query = place.value.trim();
    if (!query) {status.textContent = 'Escribe un lugar o una dirección.'; place.focus(); return}
    cancelSearch();
    const controller = new AbortController();
    pending = controller;
    search.disabled = true;
    status.textContent = 'Buscando…';
    matches.replaceChildren();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const results = await searchPlace(query, controller.signal);
      if (pending !== controller) return;
      if (!results.length) {
        status.textContent = 'Sin resultados. Añade la ciudad o fija el punto a mano.';
        return;
      }
      const select = result => {
        setPoint(result.lat, result.lon, true);
        status.textContent = 'Pin sugerido: ' + result.name;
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
          button.textContent = result.name;
          button.onclick = () => select(result);
          options.append(button);
        }
        matches.append(options);
      }
    } catch {
      if (pending === controller) status.textContent = 'La búsqueda no respondió. Puedes fijar el punto a mano.';
    } finally {
      clearTimeout(timeout);
      if (pending === controller) cancelSearch();
    }
  };
  return {
    isSearching: () => Boolean(pending),
    destroy() {cancelSearch(); map?.remove()},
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
    slides[index].classList.add('is-current');
    slides[index].removeAttribute('aria-hidden');
    byId('photoCount').textContent = (index + 1) + ' / ' + slides.length;
  }

  function sync() {
    if (!board.hidden && !slides) {
      slides = [...byId('loginPhotos').querySelectorAll('img')].map(image => image.cloneNode());
      gallery.prepend(...slides);
      slides.forEach(slide => {
        slide.classList.remove('is-current');
        slide.setAttribute('aria-hidden', 'true');
      });
      showPhoto(0);
    }
    toggle.textContent = paused ? 'Reproducir' : 'Pausar';
    if (board.hidden || document.hidden || paused) {
      clearInterval(timer);
      timer = undefined;
    } else if (!timer) timer = setInterval(() => showPhoto(index + 1), 5000);
  }

  function move(offset) {
    showPhoto(index + offset);
    clearInterval(timer);
    timer = undefined;
    sync();
  }

  toggle.onclick = () => {paused = !paused; sync()};
  byId('photoPrev').onclick = () => move(-1);
  byId('photoNext').onclick = () => move(1);
  motion.addEventListener('change', event => {paused = event.matches; sync()});
  document.addEventListener('visibilitychange', sync);
  return {sync};
}
