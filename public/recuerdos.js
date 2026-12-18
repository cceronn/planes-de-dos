const questions = [
    ['felt', '¿Cómo te sentiste y qué te gustó?'],
    ['disliked', '¿Qué no te gustó?'],
    ['improve', '¿Qué cambiarías o mejorarías?']
];
export const memoryExperience = memory => [memory.felt, memory.liked].filter(Boolean).join('\n\n');
export function memoryForm(complete) {
    return `<form>
   ${questions.map(([key, label]) => {
        const required = key === 'felt';
        return `<label>${label}${required ? '' : ' (opcional)'}
     <textarea name="${key}" maxlength="2000" rows="2" ${required ? 'required' : ''}></textarea>
    </label>`;
    }).join('')}
   <label>Fotos · hasta 3${complete ? '' : ' (opcional)'}
    <input type="file" multiple name="photo" accept="image/*,.heic,.heif,.dng,.tif,.tiff,.avif,.webp,.raw,.cr2,.nef,.arw" >
   <small>Puedes elegirlas juntas o una por una.</small>
   </label>
   <div data-pics style="display:flex;gap:8px;justify-content:center"></div><button>Guardar recuerdo</button><p role="alert" class="msg" data-error></p>
  </form>`;
}
const MAX_BYTES = 450000;
async function encodePhoto(source, width, height) {
    if (!width || !height)
        throw new Error('Imagen sin dimensiones');
    const canvas = document.createElement('canvas');
    try {
        for (const side of [2048, 1600, 1280, 960, 640, 400, 256]) {
            const scale = Math.min(1, side / Math.max(width, height));
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx)
                continue;
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
            for (const quality of [.91, .81, .70, .58]) {
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
                if (!blob)
                    break;
                if (!blob.size || blob.size > MAX_BYTES || blob.type !== 'image/jpeg')
                    continue;
                const data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result.split(',')[1]);
                    reader.onerror = () => reject(reader.error);
                    reader.readAsDataURL(blob);
                });
                if (data.startsWith('/9j/') && data.length <= 700000)
                    return data;
            }
        }
        throw new Error('No se pudo preparar la imagen en este dispositivo.');
    }
    finally {
        canvas.width = canvas.height = 1;
    }
}
async function nativePhoto(file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    try {
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = url;
        });
        return await encodePhoto(img, img.naturalWidth, img.naturalHeight);
    }
    catch (error) {
        if (!globalThis.createImageBitmap)
            throw error;
    }
    finally {
        img.onload = img.onerror = null;
        img.removeAttribute('src');
        URL.revokeObjectURL(url);
    }
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
        return await encodePhoto(bitmap, bitmap.width, bitmap.height);
    }
    finally {
        bitmap.close();
    }
}
async function heicPhoto(file) {
    if (!window.heic2any) {
        await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
            script.referrerPolicy = 'no-referrer';
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
        });
    }
    const converted = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: .94 });
    return nativePhoto(Array.isArray(converted) ? converted[0] : converted);
}
// ProRAW/DNG and TIFF frequently contain an embedded JPEG preview.
// Scan in chunks so a large RAW file does not need to fit in RAM.
async function rawPreview(file) {
    let start = -1, previous = -1, best = null, longest = 0;
    for (let offset = 0; offset < file.size; offset += 1048576) {
        const bytes = new Uint8Array(await file.slice(offset, offset + 1048576).arrayBuffer());
        for (let i = 0; i < bytes.length; i++) {
            if (previous === 255) {
                if (bytes[i] === 216)
                    start = offset + i - 1;
                if (bytes[i] === 217 && start >= 0) {
                    const end = offset + i + 1;
                    if (end - start > longest) {
                        longest = end - start;
                        best = file.slice(start, end, 'image/jpeg');
                    }
                    start = -1;
                }
            }
            previous = bytes[i];
        }
    }
    if (!best)
        throw new Error('Sin vista previa');
    return nativePhoto(best);
}
export async function memoryPhoto(file) {
    if (!file?.size)
        return null;
    try {
        return await nativePhoto(file);
    }
    catch { }
    const header = await file.slice(0, 48).text();
    if (/heic|heif|heix|mif1|msf1/i.test([file.name, file.type, header].join(' '))) {
        try {
            return await heicPhoto(file);
        }
        catch { }
    }
    if (/\.(dng|tiff?|raw|cr2|nef|arw)$/i.test(file.name) || /^(II|MM)/.test(header)) {
        try {
            return await rawPreview(file);
        }
        catch { }
    }
    throw new Error('No se pudo leer la foto. En iPhone, abre Fotos, toca Compartir → Opciones → Más compatible y guarda una copia en Archivos para elegirla aquí.');
}
export function memoryImage(plan, memory, slot = 0) {
    const params = new URLSearchParams({ plan: plan.id, author: memory.author, slot, v: memory.revision || 0 });
    return `<img class="memory-image" loading="lazy" src="/api/memory-photo?${params}" alt="Foto del recuerdo">`;
}
export function memoryDetails(plan, esc) {
    if (!plan.memories.length)
        return '';
    return `<section class="memory-details"><h3>Nuestro recuerdo</h3>
   ${plan.memories.map(memory => `<article>
    <h4>${esc(memory.author)}</h4>
    ${Array.from({ length: memory.photo_count ?? Number(memory.has_photo) }, (_, i) => memoryImage(plan, memory, i)).join('')}
    <dl>${questions.map(([key, label]) => [label, key === 'felt' ? memoryExperience(memory) : memory[key]])
            .filter(([, value]) => value).map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
   </article>`).join('')}
  </section>`;
}
