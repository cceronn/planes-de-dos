import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// Android SDK Build Tools. Verifica el binario antes de cambiar los metadatos publicados.
const [tools,apk='public/descargas/PlanesDeDos.apk',notes]=process.argv.slice(2);
assert(tools,'Indica la carpeta build-tools de Android SDK.');
const windows=process.platform==='win32';
const sign=execFileSync('java',['-jar',join(tools,'lib/apksigner.jar'),'verify','--print-certs',apk],{encoding:'utf8'});
const manifest=execFileSync(join(tools,windows?'aapt.exe':'aapt'),['dump','badging',apk],{encoding:'utf8'});
const [,name,codeText,version]=manifest.match(/package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/)||[];
const code=Number(codeText);
const cert=sign.match(/certificate SHA-256 digest: ([0-9a-f]+)/i)?.[1]?.toUpperCase();
const links=JSON.parse(readFileSync('public/.well-known/assetlinks.json','utf8'));
assert(links.some(({target:t})=>t.package_name===name&&t.sha256_cert_fingerprints.some(fp=>fp.replaceAll(':','').toUpperCase()===cert)),'Firma o paquete incorrecto');
const bytes=readFileSync(apk);
const sha256=createHash('sha256').update(bytes).digest('hex');
const path='public/descargas/version.json',current=JSON.parse(readFileSync(path,'utf8'));
if(!notes){
 assert.deepEqual({code,version,sha256},{code:current.code,version:current.version,sha256:current.sha256});
 console.log('Firma y versión verificadas');
}else{
 const gradle=readFileSync('android/app/build.gradle','utf8');
 assert(code>current.code&&version&&notes.trim());
 assert.equal(Number(gradle.match(/versionCode\s+(\d+)/)[1]),code);
 assert.equal(gradle.match(/versionName\s+'([^']+)'/)[1],version);
 writeFileSync('public/descargas/PlanesDeDos.apk',bytes);
 writeFileSync(path,JSON.stringify({code,version,notes,sha256},null,2)+'\n');
}
