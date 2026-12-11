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
    <input type="file" name="photo" accept="image/*" ${complete ? 'required' : ''}>
   </label>
   <button>Guardar recuerdo</button><p role="alert" class="msg" data-error></p>
  </form>`;
}

export async function memoryPhoto(file) {
  if (!file?.size) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); }
    catch { throw new Error('No pude abrir la foto. Prueba con una JPEG o PNG.'); }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo preparar la foto.');
    for (const maxSide of [1600, 1200, 900, 600]) {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      if (jpeg && jpeg.length <= 700000) return jpeg;
    }
    throw new Error('Prueba con una foto más pequeña.');
  } finally {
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
