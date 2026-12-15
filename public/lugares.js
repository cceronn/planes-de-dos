export function registeredName(value = '') {
  return value?.startsWith('osm:') ? value.slice(4) : '';
}
export function editablePlace(value = '') {
  return value?.startsWith('google:') ? '' : registeredName(value) || value || '';
}
export function mapLink(plan) {
  const hasPoint = Number.isFinite(plan.lat) && Number.isFinite(plan.lon);
  const id = plan.place?.startsWith('google:') ? plan.place.slice(7) : '';
  const query = hasPoint ? plan.lat + ',' + plan.lon : editablePlace(plan.place) || (id ? plan.title : '');
  if (!query)
    return '';
  const params = new URLSearchParams({ api: '1', query });
  if (id)
    params.set('query_place_id', id);
  return 'https://www.google.com/maps/search/?' + params;
}
