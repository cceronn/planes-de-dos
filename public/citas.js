import { editablePlace } from './lugares.js';
const byId = id => document.getElementById(id);
const distanceFormat = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const routingBase = 'https://routing.openstreetmap.de/routed-car/';
const hasPin = plan => Number.isFinite(plan.lat) && Number.isFinite(plan.lon);
const pointKey = plan => plan.lon + ',' + plan.lat;
const originKey = position => [position.longitude, position.latitude].map(value => value.toFixed(5)).join(',');
let locating;
async function requestRouting(url, signal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  const data = await response.json();
  if (data.code === 'NoRoute' || data.code === 'NoSegment' || data.code === 'NoTable')
    return data;
  if (!response.ok || data.code !== 'Ok')
    throw new Error('Servicio de rutas no disponible.');
  return data;
}
function requestRoute(position, destination, signal) {
  return requestRouting(routingBase + 'route/v1/driving/' + originKey(position) + ';'
    + destination + '?overview=false&steps=false&radiuses=1000;1000', signal);
}
export function currentPosition() {
  if (!navigator.geolocation)
    return Promise.reject(new Error('Este navegador no ofrece ubicación.'));
  locating ??= new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve(coords), error => reject(new Error(error.code === 1
      ? 'Permite el acceso a tu ubicación en el navegador.'
      : 'No se pudo determinar tu ubicación.')), { timeout: 10000, maximumAge: 60000 });
  }).finally(() => {
    locating = undefined;
  });
  return locating;
}
export async function showDrivingDistance(plan, output, signal) {
  if (!hasPin(plan)) {
    output.textContent = 'Guarda un pin para calcular la distancia por carretera.';
    return;
  }
  output.textContent = 'Obteniendo tu ubicación para calcular la ruta…';
  let position;
  try {
    position = await currentPosition();
  }
  catch (error) {
    if (!signal.aborted)
      output.textContent = error.message;
    return;
  }
  if (signal.aborted)
    return;
  output.textContent = 'Calculando distancia por carretera…';
  try {
    const data = await requestRoute(position, pointKey(plan), signal);
    if (signal.aborted)
      return;
    if (data.code === 'NoRoute' || data.code === 'NoSegment') {
      output.textContent = 'No se encontró una ruta en automóvil hasta este punto.';
      return;
    }
    const meters = data.routes?.[0]?.distance;
    if (!Number.isFinite(meters))
      throw new Error();
    output.textContent = distanceFormat.format(meters / 1000) + ' km desde ti por carretera';
  }
  catch {
    if (!signal.aborted)
      output.textContent = 'La distancia por carretera no está disponible en este momento.';
  }
}
export async function drivingDistances(plans, position, signal) {
  const points = [...new Set(plans.filter(hasPin).map(pointKey))];
  const distances = new Map();
  for (let offset = 0; offset < points.length; offset += 40) {
    const batch = points.slice(offset, offset + 40);
    const coordinates = [originKey(position), ...batch];
    const url = routingBase + 'table/v1/driving/' + coordinates.join(';')
      + '?sources=0&destinations=' + batch.map((_, index) => index + 1).join(';')
      + '&annotations=distance';
    let row;
    try {
      row = (await requestRouting(url, signal)).distances?.[0];
    }
    catch {
      signal.throwIfAborted();
    }
    if (!Array.isArray(row)) {
      for (const point of batch) {
        await new Promise(resolve => setTimeout(resolve, 1050));
        signal.throwIfAborted();
        const result = await requestRoute(position, point, signal);
        const meters = result.routes?.[0]?.distance;
        if (Number.isFinite(meters))
          distances.set(point, meters);
      }
      continue;
    }
    batch.forEach((point, index) => {
      if (Number.isFinite(row[index]))
        distances.set(point, row[index]);
    });
  }
  return distances;
}
export function createAgenda(onOpenPlan) {
  const copy = byId('nextDate');
  const controls = byId('dateControls');
  const prev = byId('datePrev');
  const next = byId('dateNext');
  const locate = byId('nearbyLocate');
  const status = byId('nearbyStatus');
  let plans = [], entries = [], index = 0, previous, position, request;
  let distances = new Map();
  function render() {
    const plan = entries[index];
    controls.hidden = !plan;
    locate.hidden = !entries.some(hasPin);
    copy.replaceChildren();
    if (!plan) {
      copy.textContent = 'Aquí aparecerán sus planes pendientes.';
      return;
    }
    const title = document.createElement('strong');
    title.textContent = plan.title;
    const place = document.createElement('span');
    place.textContent = editablePlace(plan.place);
    const distance = document.createElement('span');
    const meters = distances.get(pointKey(plan));
    distance.textContent = Number.isFinite(meters) ? distanceFormat.format(meters / 1000) + ' km por carretera'
      : hasPin(plan) ? '' : 'Pin por ubicar';
    copy.append(title, place, distance);
    byId('dateCount').textContent = (index + 1) + ' / ' + entries.length;
    prev.disabled = index === 0;
    next.disabled = index === entries.length - 1;
    byId('nextOpen').onclick = () => onOpenPlan(plan);
  }
  function order(selected) {
    const distance = plan => distances.get(pointKey(plan)) ?? Infinity;
    entries = [...plans].sort((a, b) => distance(a) - distance(b));
    index = Math.max(0, entries.findIndex(plan => plan.id === selected));
    render();
  }
  async function locatePlans(refresh = true) {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    locate.disabled = true;
    status.textContent = refresh ? 'Consultando tu ubicación…' : 'Calculando rutas por carretera…';
    try {
      const origin = refresh ? await currentPosition() : position;
      if (controller.signal.aborted)
        return;
      position = origin;
      status.textContent = 'Calculando rutas por carretera…';
      const result = await drivingDistances(plans, position, controller.signal);
      if (controller.signal.aborted)
        return;
      distances = result;
      status.textContent = distances.size ? 'Ordenados por distancia en automóvil.'
        : 'No se encontraron rutas en automóvil para los pines guardados.';
      order();
    }
    catch {
      if (controller.signal.aborted)
        return;
      distances = new Map();
      status.textContent = position ? 'No se pudo calcular la distancia por carretera.'
        : 'Permite el acceso a tu ubicación para ordenar por carretera.';
      order(entries[index]?.id);
    }
    finally {
      if (request === controller) {
        request = undefined;
        locate.disabled = false;
      }
    }
  }
  prev.onclick = () => {
    if (index > 0) {
      index--;
      render();
    }
  };
  next.onclick = () => {
    if (index < entries.length - 1) {
      index++;
      render();
    }
  };
  locate.onclick = () => locatePlans();
  return {
    update(allPlans) {
      const pending = allPlans.filter(plan => !plan.done);
      const signature = JSON.stringify(pending);
      if (signature === previous)
        return;
      const changedPins = JSON.stringify(pending.filter(hasPin).map(pointKey).sort())
        !== JSON.stringify(plans.filter(hasPin).map(pointKey).sort());
      previous = signature;
      plans = pending;
      order(entries[index]?.id);
      if (changedPins && !locate.hidden)
        locatePlans(!position);
      if (locate.hidden) {
        request?.abort();
        status.textContent = '';
      }
    },
  };
}
