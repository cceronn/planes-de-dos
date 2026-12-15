const questions = [
  ['felt', '¿Cómo te sentiste?'],
  ['liked', '¿Qué te gustó?'],
  ['disliked', '¿Qué no te gustó?'],
  ['improve', '¿Qué podría mejorar?']
];

export function memoryForm(complete) {
  return `<form>
   ${questions.map(([key, label]) => {
    const required = complete || key === 'felt';
    return `<label>${label}${required ? '' : ' (opcional)'}
     <textarea name="${key}" maxlength="2000" rows="2" ${required ? 'required' : ''}></textarea>
    </label>`;
   }).join('')}
   <label>Foto${complete ? '' : ' (opcional)'}
    <input type="file" name="photo" accept="image/*,.heic,.heif,.avif" ${complete ? 'required' : ''}>
   </label>
   <button>Guardar recuerdo</button><p role="alert" class="msg" data-error></p>
  </form>`;
}

export async function memoryPhoto(file) {
  if (!file?.size) return null;
  const url = URL.createObjectURL(file);
  const img = new Image();
  const canvas = document.createElement('canvas');
  let bitmap;
  try {
    try {
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
    } catch {
      try { bitmap = await createImageBitmap(file); }
      catch {
        throw new Error('No pude leer esta foto. En iPhone, elige Fotos → Opciones → Más compatible o selecciona una copia JPEG.');
      }
    }
    const width = bitmap?.width || img.naturalWidth;
    const height = bitmap?.height || img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx || !width || !height) throw new Error('No se pudo preparar la foto. Vuelve a seleccionarla.');
    let previous = Infinity;
    for (const side of [2048, 1600, 1280, 960, 640, 400]) {
      const target = Math.min(side, Math.max(width, height));
      if (target === previous) continue;
      previous = target;
      const scale = target / Math.max(width, height);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap || img, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.9, 0.8, 0.68, 0.55]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        // 525000 bytes become 700000 base64 characters in saveMemory.
        if (!blob?.size || blob.size > 525000 || blob.type !== 'image/jpeg') continue;
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(new Error('No se pudo leer la copia de la foto.'));
          reader.readAsDataURL(blob);
        });
      }
    }
    throw new Error('No se pudo convertir la foto. Intenta elegirla otra vez desde Fotos.');
  } finally {
    bitmap?.close();
    canvas.width = canvas.height = 0;
    img.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}
export function memoryImage(plan, memory) {
  const params = new URLSearchParams({plan: plan.id, author: memory.author});
  return `<img class="memory-image" loading="lazy" src="/api/memory-photo?${params}" alt="Foto del recuerdo">`;
}

export function memoryDetails(plan, esc) {
  if (!plan.memories.length) return '';
  return `<section class="memory-details"><h3>Nuestro recuerdo</h3>
   ${plan.memories.map(memory => `<article>
    <h4>${esc(memory.author)}</h4>
    ${memory.has_photo ? memoryImage(plan, memory) : ''}
    <dl>${questions.filter(([key]) => memory[key]).map(([key, label]) =>
      `<div><dt>${label}</dt><dd>${esc(memory[key])}</dd></div>`).join('')}</dl>
   </article>`).join('')}
  </section>`;
}

