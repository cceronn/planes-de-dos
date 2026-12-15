import { memoryPhoto } from '../recuerdos.js?v=6';
import { request } from './request.js';
export function createMemoryBinder({ refresh, getState, onCompleted, welcome, showWelcome, error }) {
  return function bindMemoryForm(dialog, path, plan, mine) {
    const form = dialog.querySelector('form');
    if (path === 'complete') {
      const today = new Date(Date.now() - 18000000).toISOString().slice(0, 10);
      form.insertAdjacentHTML('afterbegin', '<label>Fecha de realización<input required type="date" name="realized" max="' + today + '"></label>');
    }
    const errorMessage = form.querySelector('[data-error]');
    const picker = form.elements.photo, tray = form.querySelector('[data-pics]');
    const pics = Array.from({ length: mine?.photo_count || 0 }, (_, slot) => ({ src: '/api/memory-photo?' + new URLSearchParams({ plan: plan.id, author: mine.author, slot, v: mine.revision }) }));
    if (mine)
      for (const key of ['felt', 'liked', 'disliked', 'improve'])
        form.elements[key].value = mine[key];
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
        if (path === 'complete' && !pics.length)
          throw Error('Añade al menos una foto.');
        if (picker)
          picker.disabled = true;
        const photos = [];
        for (const pic of pics) {
          errorMessage.textContent = 'Preparando foto ' + (photos.length + 1) + ' de ' + pics.length + '…';
          if (pic.file)
            photos.push(await memoryPhoto(pic.file));
          else {
            const r = await fetch(pic.src, { cache: 'no-store' });
            if (!r.ok)
              throw Error('No pudimos recuperar una foto. Vuelve a abrir la cita.');
            photos.push(await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.onerror = reject;
              r.blob().then(blob => reader.readAsDataURL(blob)).catch(reject);
            }));
          }
        }
        const payload = plan ? { ...data, id: plan.id, version: plan.version, photos, revision: mine?.revision ?? -1 } : {};
        errorMessage.textContent = '';
        await request(path, payload);
        if (path === 'complete')
          onCompleted();
        await refresh();
        dialog.close();
        if (getState())
          showWelcome();
      }
      catch (e) {
        if (dialog.open) {
          if (e.status === 409 && dialog === welcome && plan) {
            try {
              await refresh();
              const current = getState()?.plans.find(item => item.id === plan.id);
              if (!current?.done || current.completion_id !== plan.completion_id ||
                current.memories.some(memory => memory.author === getState().name)) {
                dialog.close();
                if (getState())
                  showWelcome();
              }
              else {
                plan = current;
                errorMessage.textContent = 'El plan se actualizó. Puedes guardar tu respuesta otra vez.';
              }
            }
            catch (refreshError) {
              errorMessage.textContent = refreshError.message;
            }
          }
          else {
            errorMessage.textContent = e.message;
          }
        }
        else {
          error(e);
        }
      }
      finally {
        if (picker)
          picker.disabled = pics.length === 3;
        buttons.forEach(button => button.disabled = false);
      }
    };
  };
}
