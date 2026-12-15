export async function request(path, data) {
  if (!navigator.onLine)
    throw Error('Sin conexión. Vuelve a intentarlo cuando tengas internet.');
  const r = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    ...(!data && typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(12000) } : {}),
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined
  });
  const res = await r.json();
  if (!r.ok)
    throw Object.assign(new Error(res.error || 'No se pudo completar.'), { status: r.status });
  return res;
}
