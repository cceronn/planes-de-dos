import { memoryExperience, memoryPhoto } from '../recuerdos.js?v=8';
import { request } from './request.js';
async function upload(file) {
  const encoded = await memoryPhoto(file);
  const bytes = typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(encoded)
    : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const response = await fetch('/api/photo-upload', {
    method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: bytes
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(result.error || 'No se pudo subir la foto.');
  return result;
}
export function createMemoryBinder({ refresh, onCompleted, error }) {
  return function bindMemoryForm(dialog, path, plan, mine) {
    const form = dialog.querySelector('form');
    if (path === 'complete') {
      const today = new Date(Date.now() - 18000000).toISOString().slice(0, 10);
      form.insertAdjacentHTML('afterbegin', '<label>Fecha de realización<input required type="date" name="realized" max="' + today + '"></label>');
    }
    const errorMessage = form.querySelector('[data-error]');
    const picker = form.elements.photo, tray = form.querySelector('[data-pics]');
    const pics = Array.from({ length: mine?.photo_count || 0 }, (_, slot) => ({ slot, src: '/api/memory-photo?' + new URLSearchParams({ plan: plan.id, author: mine.author, slot, v: mine.revision }) }));
    const experience = mine && memoryExperience(mine);
    if (mine) {
      form.elements.felt.maxLength = Math.max(form.elements.felt.maxLength, experience.length);
      form.elements.felt.value = experience;
      for (const key of ['disliked', 'improve'])
        form.elements[key].value = mine[key];
    }
    function paint() {
      tray.replaceChildren();
      for (const item of pics) {
        const b = document.createElement('button'), img = new Image();
        b.type = 'button';
        b.className = 'alt';
        b.style.cssText = 'width:30%;padding:5px;font-size:12px';
        img.style.cssText = 'display:block;width:100%;height:75px;object-fit:cover';
        img.src = item.src;
        img.alt = item.file?.name || 'Foto';
        b.append(img, 'Quitar ×');
        tray.append(b);
        b.onclick = () => {
          if (item.file)
            URL.revokeObjectURL(item.src);
          pics.splice(pics.indexOf(item), 1);
          paint();
        };
      }
      picker.disabled = pics.length === 3;
    }
    if (picker) {
      picker.onchange = () => {
        errorMessage.textContent = '';
        if (picker.files.length + pics.length > 3)
          errorMessage.textContent = 'Elige hasta ' + (3 - pics.length) + ' fotos más.';
        else
          for (const file of picker.files)
            pics.push({ file, src: URL.createObjectURL(file) });
        picker.value = '';
        paint();
      };
      dialog.addEventListener('close', () => pics.forEach(p => {
        if (p.file)
          URL.revokeObjectURL(p.src);
      }), { once: true });
      paint();
    }
    form.onsubmit = async (event) => {
      event.preventDefault();
      const buttons = [...form.querySelectorAll('button')];
      buttons.forEach(button => button.disabled = true);
      errorMessage.textContent = '';
      try {
        const data = Object.fromEntries(new FormData(form));
        delete data.photo;
        if (mine && data.felt === experience) {
          data.felt = mine.felt;
          data.liked = mine.liked;
        }
        if (path === 'complete' && !pics.length)
          throw Error('Añade al menos una foto.');
        if (picker)
          picker.disabled = true;
        const photos = [];
        for (const pic of pics) {
          errorMessage.textContent = 'Preparando foto ' + (photos.length + 1) + ' de ' + pics.length + '…';
          if (pic.file) {
            pic.uploaded ||= await upload(pic.file);
            photos.push(pic.uploaded);
          }
          else
            photos.push({ existingSlot: pic.slot });
        }
        const payload = plan ? { ...data, id: plan.id, version: plan.version, photos, revision: mine?.revision ?? -1 } : {};
        errorMessage.textContent = '';
        await request(path, payload);
        if (path === 'complete')
          onCompleted();
        await refresh();
        if (form.isConnected && dialog.open)
          dialog.close();
      }
      catch (e) {
        if (dialog.open && form.isConnected)
          errorMessage.textContent = e.message;
        else
          error(e);
      }
      finally {
        if (picker)
          picker.disabled = pics.length === 3;
        buttons.forEach(button => button.disabled = false);
      }
    };
  };
}
