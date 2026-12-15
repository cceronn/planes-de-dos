import { registeredName } from './lugares.js';
import { currentPosition } from './citas.js';


const region = [4.83, -75.67];
const views = {
  colombia: [[4.25, -73.25], 5],
  manizales: [[5.0689, -75.5174], 13],
  eje: [region, 9],
};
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

function heartIcon(done=false) {
  return L.divIcon({
    className: done ? 'heart-pin is-done' : 'heart-pin', html: '<span aria-hidden="true">♥</span>',
    iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -15],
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

export function createPlanMap(onOpenPlan) {
  const element = byId('plansMap');
  const status = byId('mapStatus');
  const fit = byId('allPins');
  const locationButton = byId('myLocation');
  const regionSelect = byId('mapRegion');
  const feedback = byId('locationStatus');
  if (!window.L) {
    status.textContent = 'El mapa no está disponible en este momento.';
    locationButton.disabled = regionSelect.disabled = true;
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
  let preview, locationDot, locationRequest = 0;
  let centered = false;
  const selectView = () => {
    centered = true;
    locationRequest++;
    locationButton.disabled = false;
    feedback.hidden = true;
  };
  regionSelect.onchange = () => {
    if (!regionSelect.value) return;
    selectView();
    map.setView(...views[regionSelect.value]);
    regionSelect.value = '';
  };
  fit.onclick = () => {
    selectView();
    map.fitBounds(group.getBounds(), {padding: [40, 40], maxZoom: 15});
  };
  locationButton.onclick = async () => {
    const request = ++locationRequest;
    locationButton.disabled = true;
    feedback.hidden = false;
    feedback.textContent = 'Buscando tu ubicación…';
    try {
      const position = await currentPosition();
      if (request !== locationRequest) return;
      const coordinates = [position.latitude, position.longitude];
      centered = true;
      locationDot?.remove();
      locationDot = L.circleMarker(coordinates, {
        radius: 7, color: '#fffaf8', weight: 2, fillColor: '#532637', fillOpacity: 1,
      }).bindTooltip('Tu ubicación').addTo(map);
      map.setView(coordinates, 15);
      feedback.textContent = 'Mapa centrado en tu ubicación.';
    } catch (error) {
      if (request === locationRequest) feedback.textContent = error.message;
    } finally {
      if (request === locationRequest) locationButton.disabled = false;
    }
  };

  function planMarker(plan) {
    const marker = L.marker([plan.lat, plan.lon], {icon: heartIcon(plan.done), title: plan.title, alt: plan.title});
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = plan.title + (plan.done ? ' · Realizado' : '');
    const place = document.createElement('p');
    place.textContent = registeredName(plan.place) || 'Ubicación elegida en el mapa';
    const detail = document.createElement('button');
    detail.textContent = 'Ver plan';
    detail.onclick = () => onOpenPlan(plan);
    popup.append(title, place, detail);
    return marker.bindPopup(popup);
  }

  return {
    update(plans) {
      const mapped = plans.filter(hasPoint);
      const missing = plans.filter(plan => plan.place && !hasPoint(plan)).length;
      description = (mapped.length === 1 ? '1 plan en el mapa.' : mapped.length + ' planes en el mapa.')
        + (missing ? ' ' + missing + (missing === 1 ? ' lugar por ubicar.' : ' lugares por ubicar.') : '');
      if (mapped.some(p=>p.done)) description += ' En gris, los realizados.';
      updateStatus();
      const signature = JSON.stringify(mapped);
      if (signature === previous) return;
      previous = signature;
      group.clearLayers();
      markers.clear();
      for (const plan of mapped) {
        const marker = planMarker(plan).addTo(group);
        marker.getElement()?.setAttribute('aria-label', plan.title + (plan.done ? ', realizado' : ', pendiente'));
        markers.set(plan.id, marker);
      }
      fit.disabled = !mapped.length;
      if (!centered && mapped.length) {
        centered = true;
        const area = busiestArea(mapped, (a, b) => map.distance([a.lat, a.lon], [b.lat, b.lon]));
        const points = area.map(plan => [plan.lat, plan.lon]);
        map.fitBounds(points, {padding: [42, 42], maxZoom: 13});
      }
    },
    focus(plan) {
      if (!hasPoint(plan)) return;
      selectView();
      preview?.remove();
      preview = null;
      const marker = markers.get(plan.id) || (preview = planMarker(plan).addTo(map));
      if (preview) marker.once('popupclose', () => {
        marker.remove();
        if (preview === marker) preview = null;
      });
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
    lat: Number(row.lat), lon: Number(row.lon), name: (row.name?.trim() || row.display_name?.trim() || '').slice(0, 196), address: row.display_name,
  })).filter(hasPoint);
  geocodingCache.set(key, results);
  return results;
}

export function setupLocationPicker(savedPlace = '') {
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
    savedValue = place.value.trim();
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
    } catch {
      if (pending === controller) status.textContent = 'La búsqueda no respondió. Puedes fijar el punto a mano.';
    } finally {
      clearTimeout(timeout);
      if (pending === controller) cancelSearch();
    }
  };
  return {
    savedValue: () => savedValue,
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
    if (board.hidden || gallery.hidden || document.hidden || paused) {
      clearInterval(timer);
      timer = undefined;
    } else if (!timer) timer = setInterval(() => showPhoto(index + 1), 3000);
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
