import { registeredName } from './lugares.js';

const byId = id => document.getElementById(id);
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

export function proximity(plan, position) {
  if (!position || !Number.isFinite(plan.lat) || !Number.isFinite(plan.lon)) return Infinity;
  const rad = Math.PI / 180;
  const lat = plan.lat * rad;
  const here = position.latitude * rad;
  const lonDelta = (plan.lon - position.longitude) * rad;
  const h = Math.sin((lat - here) / 2) ** 2 + Math.cos(lat) * Math.cos(here) * Math.sin(lonDelta / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function createAgenda(onOpenPlan) {
  const copy = byId('nextDate');
  const controls = byId('dateControls');
  const prev = byId('datePrev');
  const next = byId('dateNext');
  const locate = byId('nearbyLocate');
  const status = byId('nearbyStatus');
  let plans = [], entries = [], index = 0, previous, position;

  function render() {
    const plan = entries[index];
    controls.hidden = !plan;
    locate.hidden = !entries.some(item => Number.isFinite(item.lat) && Number.isFinite(item.lon));
    copy.replaceChildren();
    if (!plan) {
      copy.textContent = 'Aquí aparecerán sus planes pendientes.';
      return;
    }
    const title = document.createElement('strong');
    title.textContent = plan.title;
    const place = document.createElement('span');
    place.textContent = registeredName(plan.place) || (plan.place ? 'Nombre del lugar por verificar' : '');
    const distance = document.createElement('span');
    const km = proximity(plan, position);
    distance.textContent = Number.isFinite(km) ? distanceFormat.format(km) + ' km de cercanía'
      : Number.isFinite(plan.lat) && Number.isFinite(plan.lon) ? '' : 'Pin por ubicar';
    copy.append(title, place, distance);
    byId('dateCount').textContent = (index + 1) + ' / ' + entries.length;
    prev.disabled = index === 0;
    next.disabled = index === entries.length - 1;
    byId('nextOpen').onclick = () => onOpenPlan(plan);
  }

  function order(selected) {
    entries = [...plans].sort((a, b) => proximity(a, position) - proximity(b, position));
    index = Math.max(0, entries.findIndex(plan => plan.id === selected));
    render();
  }

  async function locatePlans() {
    locate.disabled = true;
    status.textContent = 'Consultando tu ubicación…';
    try {
      position = await currentPosition();
      status.textContent = 'Cercanía en línea recta desde ti.';
      order();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      locate.disabled = false;
    }
  }

  prev.onclick = () => {if (index > 0) {index--; render()}};
  next.onclick = () => {if (index < entries.length - 1) {index++; render()}};
  locate.onclick = locatePlans;
  return {
    update(allPlans) {
      const pending = allPlans.filter(plan => !plan.done);
      const signature = JSON.stringify(pending.map(({day, ...plan}) => plan));
      if (signature === previous) return;
      const first = previous === undefined;
      previous = signature;
      plans = pending;
      order(entries[index]?.id);
      if (first && !locate.hidden) locatePlans();
    },
  };
}

