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

// Baseline JPEG, 4:4:4. Independent of the browser's canvas encoders.
function portableJPEG(ctx, w, h, strength) {
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const out = [];
  const word = n => out.push(n >> 8, n & 255);
  const zig = [];
  for (let s=0; s<=14; s++) {
    const row=[];
    for(let y=Math.max(0,s-7); y<=Math.min(7,s); y++) row.push(8*y+s-y);
    zig.push(...(s%2 ? row : row.reverse()));
  }
  const q = Array.from({length:64}, (_,i)=>Math.min(255, Math.round(strength*(1+((i&7)+(i>>3))**2/20))));
  word(0xffd8);
  word(0xffe0); word(16); out.push(74,70,73,70,0,1,1,0,0,1,0,1,0,0);
  word(0xffdb); word(67); out.push(0,...zig.map(i=>q[i]));
  word(0xffc0); word(17); out.push(8); word(h); word(w);
  out.push(3,1,17,0,2,17,0,3,17,0);
  // Incomplete canonical trees reserve the all-ones padding code.
  function table(id, bits, values) {
    word(0xffc4); word(19+values.length); out.push(id);
    for(let i=1;i<=16;i++) out.push(i===bits ? values.length : 0);
    out.push(...values);
  }
  table(0,4,Array.from({length:12},(_,i)=>i));
  table(16,8,[0,240,...Array.from({length:160},(_,i)=>16*Math.floor(i/10)+i%10+1)]);
  word(0xffda); word(12); out.push(3,1,0,2,0,3,0,0,63,0);
  let pending=0, count=0;
  function put(value,n) {
    pending=(pending<<n)|(value & ((1<<n)-1));
    count+=n;
    while(count>=8) {
      count-=8;
      const b=(pending>>>count)&255;
      out.push(b);
      if(b===255) out.push(0);
    }
  }
  const basis=Float64Array.from({length:64},(_,i)=>{
    const k=i>>3;
    return Math.cos((2*(i&7)+1)*k*Math.PI/16)*(k ? 0.5 : Math.SQRT1_2/2);
  });
  const block=new Float64Array(64), temp=new Float64Array(64), last=[0,0,0];
  for(let top=0;top<h;top+=8) for(let left=0;left<w;left+=8) for(let c=0;c<3;c++) {
    for(let i=0;i<64;i++) {
      const p=4*(Math.min(h-1,top+(i>>3))*w+Math.min(w-1,left+(i&7)));
      const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
      block[i]=c===0 ? .299*r+.587*g+.114*b-128 :
        c===1 ? -.168736*r-.331264*g+.5*b : .5*r-.418688*g-.081312*b;
    }
    for(let y=0;y<64;y+=8) for(let u=0;u<8;u++) {
      let sum=0;
      for(let x=0;x<8;x++) sum+=block[y+x]*basis[8*u+x];
      temp[y+u]=sum;
    }
    let zeros=0;
    for(const i of zig) {
      let sum=0;
      for(let y=0;y<8;y++) sum+=temp[8*y+(i&7)]*basis[(i&56)+y];
      let v=Math.round(sum/q[i]);
      if(!i) {const dc=v; v-=last[c]; last[c]=dc;}
      else if(!v) {zeros++;continue;}
      const size=32-Math.clz32(Math.abs(v));
      if(!i) put(size,4);
      else {
        while(zeros>=16) {put(1,8);zeros-=16;}
        put(1+10*zeros+size,8); zeros=0;
      }
      put(v<0 ? v-1 : v,size);
    }
    if(zeros) put(0,8);
    if(out.length>525000) return null;
  }
  if(count) put(255,8-count);
  word(0xffd9);
  return new Uint8Array(out);
}

function encodePhoto(bytes) {
  if (!bytes || bytes.length > 525000 || bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255) return null;
  let raw='';
  for(let i=0;i<bytes.length;i+=16384) raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(raw);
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
<<<<<<< HEAD
    for (const side of [1600, 1280, 1024, 768, 600, 320]) {
=======
<<<<<<< HEAD
    for (const side of [1600, 1280, 1024, 768, 600, 320]) {
=======
    for (const side of [2048, 1600, 1280, 960, 640, 400]) {
>>>>>>> 0f22570623ae10348486ab278266be840b3923a2
>>>>>>> b248815799c70f433bae5f41e6dbaf7fb5030b5f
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
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> b248815799c70f433bae5f41e6dbaf7fb5030b5f
      if (target > 1024) {
        for (const quality of [0.87, 0.72]) {
          try {
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
            if (!blob?.size) break;
            if (blob.size > 525000) continue;
            const result = encodePhoto(new Uint8Array(await blob.arrayBuffer()));
            if (result) return result;
          } catch { break; }
        }
      } else {
        try {
          const data = canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
          if (data?.startsWith('/9j/') && data.length <= 700000) return data;
        } catch { /* Use the local encoder below. */ }
        try {
          const result = encodePhoto(portableJPEG(ctx, canvas.width, canvas.height, target > 700 ? 10 : 18));
          if (result) return result;
        } catch (error) {
          if (target <= 320) throw new Error('No se pudieron leer los píxeles de la foto. Abre la página en Safari e intenta con una copia JPEG.');
        }
      }
    }
    throw new Error('No se pudo crear una copia para el álbum. Prueba con una captura de pantalla de la foto.');
<<<<<<< HEAD
=======
=======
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
>>>>>>> 0f22570623ae10348486ab278266be840b3923a2
>>>>>>> b248815799c70f433bae5f41e6dbaf7fb5030b5f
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

<<<<<<< HEAD

=======
<<<<<<< HEAD

=======
>>>>>>> 0f22570623ae10348486ab278266be840b3923a2
>>>>>>> b248815799c70f433bae5f41e6dbaf7fb5030b5f
