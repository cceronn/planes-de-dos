const $ = id => document.getElementById(id);
export function install(state, request) {
  function accountDialog(recover) {
    const d = document.createElement('dialog');
    d.innerHTML = '<form><h2>' + (recover ? 'Recuperar contraseña' : 'Cambiar usuario') + '</h2>' +
      (recover ? '<label>Usuario<input name="name" autocomplete="username" autocapitalize="none" required></label><label>Código privado de activación<input name="code" type="password" required autocomplete="off"></label><label>Nueva contraseña<input required type="password" minlength="8" maxlength="128" autocomplete="new-password" name="password"></label>' :
        '<label>Nuevo usuario<input required name="next" maxlength="50" autocapitalize="none" autocomplete="off"></label><label>Confirma tu contraseña<input required type="password" name="current" autocomplete="current-password"></label>') +
      '<p role="status"></p><button>Guardar</button> <button type="button" class="alt">Cerrar</button></form>';
    document.body.append(d);
    d.onclose = () => d.remove();
    d.querySelector('.alt').onclick = () => d.close();
    if (recover)
      d.querySelector('input').value = $('username').value;
    else
      d.querySelector('input').value = state().name;
    d.onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, data = Object.fromEntries(new FormData(f)), save = f.querySelector('button');
      save.disabled = true;
      try {
        await request(recover ? 'recover' : 'rename', data);
        if (!recover) {
          location.reload();
          return;
        }
        $('username').value = data.name;
        $('pass').value = '';
        $('forgot').hidden = true;
        $('error').textContent = 'Contraseña actualizada. Entra con la nueva contraseña.';
        d.close();
        $('pass').focus();
      }
      catch (err) {
        f.querySelector('p[role]').textContent = err.message;
        save.disabled = false;
      }
    };
    d.showModal();
  }
  $('changePass').onclick = () => accountDialog(false);
  $('forgot').onclick = () => accountDialog(true);
  $('bookOpen').onclick = () => openBook(state());
}
export function chronological(a, b) {
  const date = p => p.realized || '9999-99-99';
  const first = p => p.memories?.[0]?.sequence ?? Number.MAX_SAFE_INTEGER;
  return date(a).localeCompare(date(b)) || first(a) - first(b);
}
function openBook({ members, plans }) {
  const d = document.createElement('dialog');
  d.id = 'ourBook';
  d.innerHTML = `<style>
 #ourBook{background:linear-gradient(150deg,#f7edff,#e2cefa);color:#492465;padding:14px;width:min(96vw,1080px,111dvh);max-height:96dvh;text-align:center;border:none;border-radius:18px}
 #ourBook::backdrop{background:#190832db}
 #ourBook section{display:flex;justify-content:center;position:relative;perspective:1300px;margin:12px 5px;background:#40205e;box-shadow:0 0 0 5px #532482,3px 4px #dfc8ff,6px 7px #9c77bf,0 10px 24px #31134a77}
 #ourBook section.single{width: min(calc(100% - 10px),54dvh);margin:12px auto} #ourBook section.single canvas{width:100%} #ourBook canvas{cursor:zoom-in;display:block;min-width:0;width:50%;transform-origin:left;backface-visibility:hidden}
 #ourBook nav{display:flex;align-items:center;justify-content:space-between;gap:5px}
 #ourBook button{background:#663399;color:white;border:1px solid #9871bd;border-radius:22px;width:auto;padding:8px 13px;font-size:14px}
 #ourBook button.alt{background:#fff7ff;color:#532482} #ourBook button:disabled{opacity:.4}</style><nav><button>Descargar PDF</button><button class="alt">Cerrar</button></nav>
 <section></section><small>Toca una página para ampliarla</small><nav><button aria-label="Anterior">←</button><span aria-live="polite"></span><button aria-label="Siguiente">→</button></nav><small role="status"></small>`;
  document.body.append(d);
  const [download, close, prev, next] = d.querySelectorAll('button'), box = d.querySelector('section'), status = d.querySelector('[role=status]');
  close.onclick = () => d.close();
  d.onclose = () => d.remove();
  const urls = p => p.memories.flatMap(m => Array.from({ length: m.photo_count ?? Number(m.has_photo) }, (_, slot) => '/api/memory-photo?' + new URLSearchParams({ plan: p.id, author: m.author, slot, v: m.revision || 0 })));
  const spreads = [[{ cover: 'Nuestra historia' }, { quote: true }]], months = new Map();
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = '35px Georgia';
  for (const p of plans.filter(p => p.done).sort(chronological)) {
    const photos = urls(p), lines = [];
    if (p.realized) {
      const month = p.realized.slice(0, 7), day = Number(p.realized.slice(-2));
      if (!months.has(month))
        months.set(month, {});
      const days = months.get(month);
      days[day] ??= { count: 0 };
      days[day].count++;
      days[day].src ||= photos[0];
    }
    for (const name of members) {
      lines.push({ name });
      const felt = p.memories.find(m => m.author === name)?.felt || 'Aún falta este recuerdo…';
      for (const para of felt.split('\n')) {
        let line = '';
        for (const word of para.split(/(\s+)/)) {
          if (line && measure.measureText(line + word).width > 824) {
            lines.push({ line });
            line = '';
          }
          for (const ch of word) {
            if (measure.measureText(line + ch).width > 824) {
              lines.push({ line });
              line = '';
            }
            line += ch;
          }
        }
        lines.push({ line });
      }
    }
    function take(n) {
      if (lines[n - 1]?.name)
        n--;
      return lines.splice(0, n);
    }
    const leaves = [{ p, photos, lines: [] }];
    while (lines.length)
      leaves.push({ p, photos: [], lines: take(21) });
    while (leaves.length)
      spreads.push(leaves.splice(0, 2));
  }
  const calendars = Array.from(months, ([month, days]) => ({ month, days }));
  while (calendars.length)
    spreads.push(calendars.splice(0, 2));
  const pages = spreads.flat();
  async function draw({ p, lines, cover, photos, quote, month, days }, i) {
    const c = document.createElement('canvas');
    c.width = 1000;
    c.height = 1440;
    const x = c.getContext('2d');
    const wine = '#552279', lavender = '#ebdcff';
    const paper = x.createLinearGradient(0, 0, 850, 1440);
    paper.addColorStop(0, cover ? '#321456' : '#eadbff');
    paper.addColorStop(.48, cover ? '#7741a5' : '#fff9ff');
    paper.addColorStop(1, cover ? '#361253' : '#f2e2ff');
    x.fillStyle = paper;
    x.fillRect(0, 0, 1000, 1440);
    x.strokeStyle = cover ? lavender : '#bd94d6';
    for (const m of [32, 43])
      x.strokeRect(m, m, 1000 - 2 * m, 1440 - 2 * m);
    const shade = x.createLinearGradient(0, 0, 95, 0);
    shade.addColorStop(0, '#29104380');
    shade.addColorStop(.38, '#29104323');
    shade.addColorStop(1, 'transparent');
    x.fillStyle = shade;
    x.fillRect(0, 0, 95, 1440);
    function write(t, y, font, color = wine, left = false) {
      x.font = font;
      x.fillStyle = color;
      x.textAlign = left ? 'left' : 'center';
      x.fillText(t, left ? 80 : 500, y, 840);
    }
    if (cover) {
      // Mirrored flowering vines around the dedication
      for (const dx of [1, -1])
        for (const dy of [1, -1]) {
          x.save();
          x.translate(dx < 0 ? 1000 : 0, dy < 0 ? 1440 : 0);
          x.scale(dx, dy);
          x.strokeStyle = lavender;
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(75, 460);
          x.bezierCurveTo(95, 165, 175, 105, 446, 76);
          x.stroke();
          for (let k = 0; k < 16; k++) {
            const a = k * Math.PI / 30;
            x.save();
            x.translate(445 - 366 * Math.cos(a), 445 - 366 * Math.sin(a));
            x.rotate(a + .65);
            x.fillStyle = k % 2 ? '#caa5ff' : '#e7c8ff';
            x.beginPath();
            x.ellipse(0, 0, 9, 27, 0, 0, 7);
            x.fill();
            if (k % 4 === 0) {
              x.translate(24, 12);
              for (let petal = 0; petal < 5; petal++) {
                x.rotate(Math.PI * 2 / 5);
                x.fillStyle = '#e4c5fc';
                x.beginPath();
                x.ellipse(0, 14, 10, 16, 0, 0, 7);
                x.fill();
              }
              x.fillStyle = lavender;
              x.beginPath();
              x.arc(0, 0, 7, 0, 7);
              x.fill();
            }
            x.restore();
          }
          x.restore();
        }
      write('✧   ♡   ✧', 490, '92px Georgia', lavender);
      write(cover, 722, 'italic 98px Georgia', '#f6eeff');
      write(members.join('  &  '), 845, '45px Georgia', lavender);
      write('Contigo, una página más', 1015, 'italic 38px Georgia', '#ebd8ff');
      write('—   ♥   —', 1190, '38px Georgia', lavender);
    }
    else if (quote) {
      write('♡', 395, '100px Georgia');
      ['De todos los planes', 'que hemos hecho,', 'mi favorito sigue siendo', 'hacerlos contigo.'].forEach((t, j) => write(t, 590 + j * 86, 'italic 61px Georgia'));
      write(members.join('   ·   '), 1080, '34px Georgia');
    }
    else if (month) {
      const [year, m] = month.split('-').map(Number);
      const first = new Date(Date.UTC(year, m - 1, 1));
      write('NUESTRO CALENDARIO', 144, '30px Georgia');
      write(first.toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }), 240, 'italic 66px Georgia');
      x.textAlign = 'center';
      [...'LMXJVSD'].forEach((l, j) => {
        x.font = 'bold 31px Georgia';
        x.fillText(l, 128 + j * 124, 342);
      });
      for (let day = 1; day <= new Date(Date.UTC(year, m, 0)).getUTCDate(); day++) {
        const k = (first.getUTCDay() + 6) % 7 + day - 1, cx = 128 + k % 7 * 124, cy = 398 + Math.floor(k / 7) * 157, info = days[day];
        x.fillStyle = info ? '#69388d' : '#ffffffaa';
        x.fillRect(cx - 58, cy - 35, 116, 148);
        x.fillStyle = info ? 'white' : wine;
        x.font = '29px Georgia';
        x.fillText(day + (info?.count > 1 ? ' ×' + info.count : ''), cx, cy);
        if (info?.src)
          await picture(info.src, cx, cy + 57, 98, 94, 0, false);
        else if (info)
          x.fillText('♥', cx, cy + 67);
      }
    }
    else if (lines.length) {
      write('Sentimientos', 140, 'italic 72px Georgia');
      write(p.title, 208, '32px Georgia');
      let y = 305 + Math.min(220, (21 - lines.length) * 12);
      for (const row of lines) {
        write(row.name ? '♡  ' + row.name : row.line, y, row.name ? 'bold italic 37px Georgia' : '35px Georgia', row.name ? '#75349b' : '#432658', true);
        y += 49;
      }
    }
    else {
      write(p.title, 121, 'bold 51px Georgia');
      write(p.realized ? new Date(p.realized + 'T12:00:00Z').toLocaleDateString('es-CO', { dateStyle: 'long', timeZone: 'UTC' }) : 'Fecha sin registrar', 178, '32px Georgia');
      const n = photos.length;
      const layouts = [
        [], [[500, 775, 814, 1070]],
        [[280, 775, 400, 780], [720, 775, 400, 780]],
        [[280, 480, 400, 500], [720, 480, 400, 500], [500, 1055, 660, 530]],
        [[284, 480, 392, 510], [716, 480, 392, 510], [284, 1060, 392, 510], [716, 1060, 392, 510]],
        [[280, 406, 355, 350], [720, 406, 355, 350], [500, 777, 355, 350], [280, 1148, 355, 350], [720, 1148, 355, 350]],
        [395, 775, 1155].flatMap(y => [[290, y, 370, 337], [710, y, 370, 337]])
      ];
      for (const [j, src] of photos.entries())
        await picture(src, ...layouts[n][j], j % 2 ? .032 : -.032, true);
      if (!n)
        write('♡', 775, '100px Georgia');
    }
    async function picture(src, cx, cy, w, h, angle, frame) {
      const img = new Image();
      img.src = src;
      await img.decode();
      x.save();
      x.translate(cx, cy);
      x.rotate(angle);
      if (frame) {
        const fit = Math.min((w - 28) / img.width, (h - 56) / img.height);
        w = img.width * fit + 28;
        h = img.height * fit + 56;
        x.shadowColor = '#36144b50';
        x.shadowBlur = 16;
        x.shadowOffsetY = 8;
        x.fillStyle = 'white';
        x.fillRect(-w / 2, -h / 2, w, h);
        x.shadowColor = 'transparent';
        x.fillStyle = '#a875bd';
        x.font = '23px Georgia';
        x.textAlign = 'center';
        x.fillText('♥', 0, h / 2 - 11);
        w -= 28;
        h -= 56;
        x.translate(0, -14);
      }
      const scale = Math.max(w / img.width, h / img.height), sw = w / scale, sh = h / scale;
      x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
      x.restore();
    }
    if (!cover)
      write('·   ' + (i + 1) + '   ·', 1383, '24px Georgia');
    return c;
  }
  let index = -1, target = 0, busy = false;
  const cache = new Map();
  function prepare(i) {
    if (!spreads[i] || !d.open)
      return;
    if (!cache.has(i)) {
      const job = Promise.all(spreads[i].map(page => draw(page, pages.indexOf(page))));
      cache.set(i, job);
      job.catch(() => {
        if (cache.get(i) === job)
          cache.delete(i);
      });
    }
    return cache.get(i);
  }
  d.addEventListener('close', () => cache.clear());
  function controls() {
    prev.disabled = target === 0;
    next.disabled = target === spreads.length - 1;
  }
  async function show(i) {
    if (!spreads[i] || !d.open)
      return;
    target = i;
    controls();
    if (busy || index === i)
      return;
    busy = true;
    status.textContent = '';
    const forward = i > index;
    const old = forward ? box.lastElementChild : box.firstElementChild;
    const motion = old && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let turn;
    const wait = setTimeout(() => {
      status.textContent = 'Cargando fotos…';
    }, 220);
    try {
      if (motion) {
        old.style.transformOrigin = forward ? 'left' : 'right';
        turn = old.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(' + (forward ? -74 : 74) + 'deg)' }], { duration: 135, easing: 'ease-in', fill: 'forwards' });
      }
      const [sheets] = await Promise.all([prepare(i), turn?.finished]);
      clearTimeout(wait);
      status.textContent = '';
      if (!d.open)
        return;
      box.classList.toggle('single', sheets.length === 1);
      box.replaceChildren(...sheets);
      index = i;
      d.querySelector('span').textContent = (i + 1) + ' / ' + spreads.length;
      for (const k of cache.keys())
        if (Math.abs(k - i) > 1)
          cache.delete(k);
      if (motion) {
        const sheet = forward ? sheets[0] : sheets.at(-1);
        sheet.style.transformOrigin = forward ? 'right' : 'left';
        await sheet.animate([{ transform: 'rotateY(' + (forward ? 78 : -78) + 'deg)' }, { transform: 'rotateY(0deg)' }], { duration: 165, easing: 'ease-out' }).finished;
      }
    }
    catch {
      target = Math.max(0, index);
      controls();
      status.textContent = 'No se pudo abrir esta página. Revisa la conexión e intenta de nuevo.';
    }
    finally {
      clearTimeout(wait);
      turn?.cancel();
      busy = false;
      if (d.open && index >= 0) {
        if (target !== index)
          show(target);
        else {
          prepare(index + 1);
          prepare(index - 1);
        }
      }
    }
  }
  box.onclick = e => {
    if (e.target.tagName !== 'CANVAS')
      return;
    const zoom = document.createElement('dialog');
    zoom.style.cssText = 'width:min(96vw,680px);padding:0;border:none';
    const copy = e.target.cloneNode();
    copy.style.width = '100%';
    copy.getContext('2d').drawImage(e.target, 0, 0);
    zoom.append(copy);
    document.body.append(zoom);
    zoom.onclick = () => zoom.close();
    zoom.onclose = () => zoom.remove();
    zoom.showModal();
  };
  prev.onclick = () => show(target - 1);
  next.onclick = () => show(target + 1);
  d.onkeydown = e => {
    if (e.key === 'ArrowLeft')
      prev.click();
    if (e.key === 'ArrowRight')
      next.click();
  };
  download.onclick = async () => {
    download.disabled = true;
    try {
      const pdf = await makePDF(pages.length, async (i) => {
        download.textContent = 'PDF ' + (i + 1) + ' / ' + pages.length;
        return draw(pages[i], i);
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(pdf);
      a.download = 'Nuestra-historia.pdf';
      d.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    catch {
      status.textContent = 'No se pudo crear el PDF. Revisa tu conexión e intenta de nuevo.';
    }
    finally {
      download.disabled = false;
      download.textContent = 'Descargar PDF';
    }
  };
  d.showModal();
  show(0);
}
// Each leaf is a JPEG XObject. Track byte offsets for the PDF cross-reference table.
export async function makePDF(count, render) {
  const parts = [], offsets = [0];
  let size = 0;
  function put(data) {
    parts.push(data);
    size += typeof data === 'string' ? data.length : data.size;
  }
  function obj(id, data, stream) {
    offsets[id] = size;
    put(id + ' 0 obj\n<< ' + data + ' >>\n');
    if (stream) {
      put('stream\n');
      put(stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  }
  put('%PDF-1.4\n');
  obj(1, '/Type /Catalog /Pages 2 0 R');
  obj(2, '/Type /Pages /Count ' + count + ' /Kids [' + Array.from({ length: count }, (_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']');
  for (let i = 0; i < count; i++) {
    const c = await render(i), id = 3 + i * 3;
    const jpeg = await new Promise(resolve => c.toBlob(resolve, 'image/jpeg', .93));
    c.width = 0;
    obj(id, `/Type /Page /Parent 2 0 R /MediaBox [0 0 500 720] /Resources << /XObject << /Pic ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R`);
    const cmd = 'q 500 0 0 720 0 0 cm /Pic Do Q';
    obj(id + 1, '/Length ' + cmd.length, cmd);
    obj(id + 2, '/Type /XObject /Subtype /Image /Width 1000 /Height 1440 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.size, jpeg);
  }
  const start = size;
  put('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const n of offsets.slice(1))
    put(String(n).padStart(10, '0') + ' 00000 n \n');
  put('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}
