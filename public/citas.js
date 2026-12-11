const byId = id => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat('es-CO', {dateStyle: 'long', timeZone: 'UTC'});
const distanceFormat = new Intl.NumberFormat('es-CO', {maximumFractionDigits: 1});
let locating;

export function currentPosition() {
  if (!navigator.geolocation) return Promise.reject(new Error('Este navegador no ofrece ubicación.'));
  locating ??= new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({coords}) => resolve(coords),
      error => reject(new Error(error.code === 1
        ? 'Permite el acceso a tu ubicación en el navegador.'
        : 'No se pudo determinar tu ubicación.')),
      {timeout: 10000, maximumAge: 60000},
    );
  }).finally(() => {locating = undefined});
  return locating;
}

export function formatDay(day) {
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : day;
}

export async function showDrivingDistance(plan, output, signal) {
  if (!Number.isFinite(plan.lat) || !Number.isFinite(plan.lon)) {
    output.textContent = 'Guarda un pin para calcular la distancia por carretera.';
    return;
  }
  output.textContent = 'Obteniendo tu ubicación para calcular la ruta…';
  let position;
  try {
    position = await currentPosition();
  } catch (error) {
    if (!signal.aborted) output.textContent = error.message;
    return;
  }
  if (signal.aborted) return;
  output.textContent = 'Calculando distancia por carretera…';
  const origin = [position.longitude, position.latitude].map(value => value.toFixed(5)).join(',');
  const destination = [plan.lon, plan.lat].join(',');
  const url = 'https://routing.openstreetmap.de/routed-car/route/v1/driving/'
    + origin + ';' + destination + '?overview=false&steps=false&radiuses=1000;1000';
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      credentials: 'omit', referrerPolicy: 'no-referrer',
    });
    const data = await response.json();
    if (signal.aborted) return;
    if (data.code === 'NoRoute' || data.code === 'NoSegment') {
      output.textContent = 'No se encontró una ruta en automóvil hasta este punto.';
      return;
    }
    const meters = data.routes?.[0]?.distance;
    if (!response.ok || !Number.isFinite(meters)) throw new Error();
    output.textContent = distanceFormat.format(meters / 1000) + ' km desde ti por carretera';
  } catch {
    if (!signal.aborted) output.textContent = 'La distancia por carretera no está disponible en este momento.';
  }
}

const photoCache = new Map();
const words = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .match(/[a-z0-9]+/g)?.filter(word => !['de', 'del', 'el', 'la', 'las', 'los', 'en'].includes(word)) || [];

async function findPhoto(place, signal) {
  const name = place.split(/,|\s+en\s+/i)[0].trim();
  const terms = words(name);
  // Street addresses are unsuitable for an encyclopedia photo search.
  if (terms.length < 2 || /\d/.test(name)) return null;
  if (photoCache.has(name)) return photoCache.get(name);
  const params = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: name, gsrnamespace: '0',
    gsrlimit: '6', prop: 'pageimages|info', inprop: 'url', pithumbsize: '800',
    pilicense: 'free', format: 'json', formatversion: '2', origin: '*',
  });
  const response = await fetch('https://es.wikipedia.org/w/api.php?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error();
  const data = await response.json();
  const pages = (data.query?.pages || []).sort((a, b) => a.index - b.index);
  const match = pages.find(page => page.thumbnail && page.fullurl
    && terms.every(term => words(page.title).includes(term)));
  photoCache.set(name, match || null);
  return match;
}

export function createAgenda(onOpenPlan) {
  const copy = byId('nextDate');
  const controls = byId('dateControls');
  const prev = byId('datePrev');
  const next = byId('dateNext');
  const photo = byId('datePhoto');
  const image = byId('dateImage');
  const source = byId('dateSource');
  let entries = [], index = 0, previous, lookup;

  async function updatePhoto(place) {
    lookup?.abort();
    const request = new AbortController();
    lookup = request;
    photo.hidden = true;
    image.removeAttribute('src');
    source.removeAttribute('href');
    if (!place) return;
    try {
      const result = await findPhoto(place, request.signal);
      if (!result || request.signal.aborted) return;
      image.alt = result.title;
      image.onload = () => {if (!request.signal.aborted) photo.hidden = false};
      image.onerror = () => {if (!request.signal.aborted) photo.hidden = true};
      source.href = result.fullurl;
      source.textContent = 'Foto en Wikipedia';
      image.src = result.thumbnail.source;
    } catch {
      // The agenda remains available if the image provider is unreachable.
    }
  }

  function render() {
    const plan = entries[index];
    controls.hidden = !plan;
    copy.replaceChildren();
    if (!plan) {
      copy.textContent = 'Añade fecha a un plan pendiente para verlo aquí.';
      updatePhoto();
      return;
    }
    const title = document.createElement('strong');
    title.textContent = plan.title;
    const date = document.createElement('time');
    date.dateTime = plan.day;
    date.textContent = formatDay(plan.day);
    copy.append(title, date);
    if (plan.place) copy.append(document.createTextNode(plan.place));
    byId('dateCount').textContent = (index + 1) + ' / ' + entries.length;
    prev.disabled = index === 0;
    next.disabled = index === entries.length - 1;
    byId('nextOpen').onclick = () => onOpenPlan(plan);
    updatePhoto(plan.place);
  }

  prev.onclick = () => {if (index > 0) {index--; render()}};
  next.onclick = () => {if (index < entries.length - 1) {index++; render()}};
  return {
    update(plans) {
      const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Bogota'}).format(new Date());
      const upcoming = plans.filter(plan => !plan.done && plan.day >= today && Number.isFinite(Date.parse(plan.day)))
        .sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title, 'es'));
      const signature = JSON.stringify(upcoming);
      if (signature === previous) return;
      previous = signature;
      const selected = entries[index]?.id;
      entries = upcoming;
      index = Math.max(0, entries.findIndex(plan => plan.id === selected));
      render();
    },
  };
}
