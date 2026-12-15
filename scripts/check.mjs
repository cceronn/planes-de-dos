import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const read=file=>readFileSync(file,'utf8');
for(const dir of ['src','scripts','public','tests']){
 for(const name of readdirSync(dir,{recursive:true}).filter(name=>/\.m?js$/.test(name))){
  const file=join(dir,name);
  execFileSync(process.execPath,['--check',file]);
  for(const [,spec] of read(file).matchAll(/(?:from\s*|import\s*\(\s*)['"](\.[^'"]+)['"]/g)){
   assert(existsSync(join(dirname(file),spec.split('?')[0])),file+' → '+spec);
  }
 }
}
assert(!existsSync('public/fotos'),'Retira las fotos de public.');
assert(!/\/fotos\//.test(read('public/index.html')));
const metadata=JSON.parse(read('public/descargas/version.json'));
assert.equal(createHash('sha256').update(readFileSync('public/descargas/PlanesDeDos.apk')).digest('hex'),metadata.sha256,'APK distinto al verificado');
console.log('Sintaxis, rutas, privacidad y APK publicados verificados.');
