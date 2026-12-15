export function validDate(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}
export async function boundedText(request, limit, fail) {
  const reader = request.body?.getReader();
  if (!reader)
    return '';
  const decoder = new TextDecoder();
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done)
      return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
    if (text.length > limit) {
      await reader.cancel().catch(() => { });
      fail(413, 'La solicitud supera el tamaño permitido.');
    }
  }
}
export async function gallery(sql, room, path, fail) {
  if (!/^gallery\/(0[1-9]|1[01])$/.test(path))
    fail(404, 'Foto no disponible.');
  const { results } = await sql('SELECT data FROM gallery_chunks WHERE room=? AND photo=? ORDER BY part', room, path.slice(-2)).all();
  if (!results.length)
    fail(404, 'Foto no disponible.');
  const bytes = results.map(({ data }) => new Uint8Array(data));
  return new Response(new Blob(bytes), { headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    } });
}
