const $=id=>document.getElementById(id)
export function install(state,request){
 function accountDialog(recover){
  const d=document.createElement('dialog')
  d.innerHTML='<form><h2>'+(recover?'Recuperar contraseña':'Cambiar usuario')+'</h2>'+
   (recover?'<label>Usuario<input name="name" autocomplete="username" autocapitalize="none" required></label><label>Código privado de activación<input name="code" type="password" required autocomplete="off"></label><label>Nueva contraseña<input required type="password" minlength="8" maxlength="128" autocomplete="new-password" name="password"></label>':
   '<label>Nuevo usuario<input required name="next" maxlength="50" autocapitalize="none" autocomplete="off"></label><label>Confirma tu contraseña<input required type="password" name="current" autocomplete="current-password"></label>')+
   '<p role="status"></p><button>Guardar</button> <button type="button" class="alt">Cerrar</button></form>'
  document.body.append(d)
  d.onclose=()=>d.remove()
  d.querySelector('.alt').onclick=()=>d.close()
  if(recover)d.querySelector('input').value=$('username').value
  else d.querySelector('input').value=state().name
  d.onsubmit=async e=>{
   e.preventDefault()
   const f=e.target,data=Object.fromEntries(new FormData(f)),save=f.querySelector('button')
   save.disabled=true
   try{
    await request(recover?'recover':'rename',data)
    if(!recover){location.reload();return}
    $('username').value=data.name
    $('pass').value=''
    $('forgot').hidden=true
    $('error').textContent='Contraseña actualizada. Entra con la nueva contraseña.'
    d.close()
    $('pass').focus()
   }catch(err){f.querySelector('p[role]').textContent=err.message;save.disabled=false}
  }
  d.showModal()
 }
 $('changePass').onclick=()=>accountDialog(false)
 $('forgot').onclick=()=>accountDialog(true)
 $('bookOpen').onclick=()=>openBook(state())
}

export function chronological(a,b){
 const date=p=>p.realized||'9999-99-99';
 const first=p=>p.memories?.[0]?.sequence??Number.MAX_SAFE_INTEGER;
 return date(a).localeCompare(date(b)) || first(a)-first(b);
}
function openBook({members,plans}){
 const d=document.createElement('dialog')
 d.id='ourBook'
 d.innerHTML=`<style>
 #ourBook{background:linear-gradient(150deg,#f7edff,#e2cefa);color:#492465;padding:14px;width:min(96vw,540px,59dvh);max-height:96dvh;text-align:center;border:none;border-radius:18px}
 #ourBook::backdrop{background:#190832db}
 #ourBook section{position:relative;perspective:1300px;margin:12px 5px;background:#40205e;box-shadow:0 0 0 5px #532482,3px 4px #dfc8ff,6px 7px #9c77bf,0 10px 24px #31134a77}
 #ourBook canvas{display:block;width:100%;transform-origin:left;backface-visibility:hidden}
 #ourBook nav{display:flex;align-items:center;justify-content:space-between;gap:5px}
 #ourBook button{background:#663399;color:white;border:1px solid #9871bd;border-radius:22px;width:auto;padding:8px 13px;font-size:14px}
 #ourBook button.alt{background:#fff7ff;color:#532482} #ourBook button:disabled{opacity:.4}</style><nav><button>Descargar PDF</button><button class="alt">Cerrar</button></nav>
 <section></section><nav><button aria-label="Anterior">←</button><span aria-live="polite"></span><button aria-label="Siguiente">→</button></nav><small role="status"></small>`
 document.body.append(d)
 const [download,close,prev,next]=d.querySelectorAll('button'),box=d.querySelector('section'),status=d.querySelector('small')
 close.onclick=()=>d.close()
 d.onclose=()=>d.remove()
 const pages=[{cover:'Nuestra historia'}]
 const measure=document.createElement('canvas').getContext('2d')
 measure.font='34px Georgia'
 for(const p of plans.filter(p=>p.done).sort(chronological)){
  const lines=[]
  for(const name of members){
   const felt=p.memories.find(m=>m.author===name)?.felt||'Aún falta este recuerdo…'
   lines.push({name})
   for(const para of felt.split('\n')){
    let line=''
    for(const word of para.split(/(\s+)/)){
     if(line&&measure.measureText(line+word).width>840){lines.push({line});line=''}
     for(const ch of word){
      if(measure.measureText(line+ch).width>840){lines.push({line});line=''}
      line+=ch
     }
    }
    lines.push({line})
   }
  }
  do{
   let n=14
   if(lines[n-1]?.name)n--
   pages.push({p,lines:lines.splice(0,n)})
  }while(lines.length)
 }
 pages.push({cover:'Continuará…'})
 async function draw({p,lines,cover},i){
  const c=document.createElement('canvas')
  c.width=1000;c.height=1440
  const x=c.getContext('2d')
  const wine='#552279',lavender='#ebdcff'
  const paper=x.createLinearGradient(0,0,850,1440)
  paper.addColorStop(0,cover?'#321456':'#eadbff')
  paper.addColorStop(.48,cover?'#7741a5':'#fff9ff')
  paper.addColorStop(1,cover?'#361253':'#f2e2ff')
  x.fillStyle=paper;x.fillRect(0,0,1000,1440)
  x.strokeStyle=cover?lavender:'#bd94d6'
  for(const m of [32,43])x.strokeRect(m,m,1000-2*m,1440-2*m)
  const shade=x.createLinearGradient(0,0,95,0)
  shade.addColorStop(0,'#29104380');shade.addColorStop(.38,'#29104323');shade.addColorStop(1,'transparent')
  x.fillStyle=shade;x.fillRect(0,0,95,1440)
  function write(t,y,font,color=wine,left=false){
   x.font=font;x.fillStyle=color;x.textAlign=left?'left':'center';x.fillText(t,left?80:500,y,840)
  }
  if(cover){
   // Mirrored flowering vines around the dedication
   for(const dx of [1,-1])for(const dy of [1,-1]){
    x.save()
    x.translate(dx<0?1000:0,dy<0?1440:0)
    x.scale(dx,dy)
    x.strokeStyle=lavender;x.lineWidth=2
    x.beginPath();x.moveTo(75,460);x.bezierCurveTo(95,165,175,105,446,76);x.stroke()
    for(let k=0;k<16;k++){
     const a=k*Math.PI/30
     x.save();x.translate(445-366*Math.cos(a),445-366*Math.sin(a))
     x.rotate(a+.65)
     x.fillStyle=k%2?'#caa5ff':'#e7c8ff'
     x.beginPath();x.ellipse(0,0,9,27,0,0,7);x.fill()
     if(k%4===0){
      x.translate(24,12)
      for(let petal=0;petal<5;petal++){
       x.rotate(Math.PI*2/5);x.fillStyle='#e4c5fc'
       x.beginPath();x.ellipse(0,14,10,16,0,0,7);x.fill()
      }
      x.fillStyle=lavender;x.beginPath();x.arc(0,0,7,0,7);x.fill()
     }
     x.restore()
    }
    x.restore()
   }
   write('✧   ♡   ✧',490,'92px Georgia',lavender)
   write(cover,722,'italic 98px Georgia','#f6eeff')
   write(members.join('  &  '),845,'45px Georgia',lavender)
   write('Contigo, una página más',1015,'italic 38px Georgia','#ebd8ff')
   write('—   ♥   —',1190,'38px Georgia',lavender)
  }else{
   write(p.title,121,'bold 54px Georgia')
   write(p.realized?new Date(p.realized+'T12:00:00Z').toLocaleDateString('es-CO',{dateStyle:'long',timeZone:'UTC'}):'Fecha sin registrar',184,'32px Georgia')
   const photos=p.memories.filter(m=>m.has_photo)
   if(!photos.length)write('♡',480,'100px Georgia')
   for(const [j,m] of photos.entries()){
    const img=new Image()
    img.src='/api/memory-photo?'+new URLSearchParams({plan:p.id,author:m.author})
    await img.decode()
    const w=850/photos.length,s=Math.min((w-60)/img.width,424/img.height)
    const iw=img.width*s,ih=img.height*s
    x.save()
    x.translate(75+w*(j+.5),450)
    x.shadowColor='#49256855';x.shadowBlur=18;x.shadowOffsetY=10
    x.fillStyle='#fdfaff';x.fillRect(-iw/2-21,-ih/2-21,iw+42,ih+49)
    x.shadowColor='transparent'
    for(const [pad,color,width] of [[21,'#764592',5],[15,'#a472d3',3],[5,'#c5a0e4',5]]){
     x.strokeStyle=color;x.lineWidth=width
     x.strokeRect(-iw/2-pad,-ih/2-pad,iw+2*pad,ih+2*pad+7)
    }
    x.drawImage(img,-iw/2,-ih/2,iw,ih)
    x.fillStyle=wine;x.beginPath();x.arc(0,ih/2+20,22,0,7);x.fill()
    x.font='26px Georgia';x.textAlign='center';x.fillStyle='#efddff';x.fillText('♥',0,ih/2+29)
    x.restore()
   }
   lines.forEach(({name,line},k)=>write(name||line,760+k*43,name?'bold italic 37px Georgia':'34px Georgia',name?wine:'#362046',true))
   write('♡   '+i,1375,'28px Georgia')
  }
  return c
 }
 let index=-1,busy=false
 async function show(i){
  if(busy||!pages[i])return
  busy=true;status.textContent=''
  try{
   const page=await draw(pages[i],i),old=box.firstChild
   if(old&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sheet=i>index?old:page
    box.append(i>index?page:old,sheet)
    sheet.style.cssText='position:absolute;inset:0'
    await sheet.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(-95deg)',filter:'brightness(.55)'}],{duration:540,direction:i>index?'normal':'reverse'}).finished
   }
   page.style.cssText='';box.replaceChildren(page);index=i
   prev.disabled=!i;next.disabled=i===pages.length-1
   d.querySelector('span').textContent=(i+1)+' / '+pages.length
  }catch{status.textContent='No se pudo cargar la foto. Intenta de nuevo.'}
  finally{busy=false}
 }
 prev.onclick=()=>show(index-1);next.onclick=()=>show(index+1)
 d.onkeydown=e=>{if(e.key==='ArrowLeft')prev.click();if(e.key==='ArrowRight')next.click()}
 download.onclick=async()=>{
  download.disabled=true
  try{
   const pdf=await makePDF(pages.length,async i=>{
    download.textContent='PDF '+(i+1)+' / '+pages.length
    return draw(pages[i],i)
   })
   const a=document.createElement('a')
   a.href=URL.createObjectURL(pdf);a.download='Nuestra-historia.pdf';d.append(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }catch{status.textContent='No se pudo crear el PDF. Revisa tu conexión e intenta de nuevo.'}
  finally{download.disabled=false;download.textContent='Descargar PDF'}
 }
 d.showModal();show(0)
}

// Each leaf is a JPEG XObject. Track byte offsets for the PDF cross-reference table.
export async function makePDF(count,render){
 const parts=[],offsets=[0]
 let size=0
 function put(data){parts.push(data);size+=typeof data==='string'?data.length:data.size}
 function obj(id,data,stream){
  offsets[id]=size
  put(id+' 0 obj\n<< '+data+' >>\n')
  if(stream){put('stream\n');put(stream);put('\nendstream\n')}
  put('endobj\n')
 }
 put('%PDF-1.4\n')
 obj(1,'/Type /Catalog /Pages 2 0 R')
 obj(2,'/Type /Pages /Count '+count+' /Kids ['+Array.from({length:count},(_,i)=>(3+i*3)+' 0 R').join(' ')+']')
 for(let i=0;i<count;i++){
  const c=await render(i),id=3+i*3
  const jpeg=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.93))
  c.width=0
  obj(id,`/Type /Page /Parent 2 0 R /MediaBox [0 0 500 720] /Resources << /XObject << /Pic ${id+2} 0 R >> >> /Contents ${id+1} 0 R`)
  const cmd='q 500 0 0 720 0 0 cm /Pic Do Q'
  obj(id+1,'/Length '+cmd.length,cmd)
  obj(id+2,'/Type /XObject /Subtype /Image /Width 1000 /Height 1440 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size,jpeg)
 }
 const start=size
 put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const n of offsets.slice(1))put(String(n).padStart(10,'0')+' 00000 n \n')
 put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF')
 return new Blob(parts,{type:'application/pdf'})
}
