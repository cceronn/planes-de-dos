import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const manifestPath = 'package.json';
const lockPath = 'package-lock.json';
const manifest = JSON.parse(read(manifestPath));
const lock = JSON.parse(read(lockPath));
const current = manifest.version;
const majorMinorPatch = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const htmlVersion = /(?<=data-app-version>Versión )\d+\.\d+\.\d+(?=<)/;
const targets = [
  ['public/index.html', [htmlVersion, /(?<=\/app\.js\?v=)\d+\.\d+\.\d+(?=")/]],
  ['public/offline.html', [htmlVersion]],
  ['public/sw.js', [/(?<=const shell = 'dos-reader-)\d+\.\d+\.\d+(?=')/]]
];

const action = process.argv[2];
const part = ['major', 'minor', 'patch'].indexOf(action);
assert(action === 'check' || part >= 0, 'Usa check, patch, minor o major.');
assert(majorMinorPatch.test(current), 'package.json debe tener una versión MAYOR.MENOR.PARCHE.');
assert.equal(lock.version, current, 'Versión general de package-lock.json desactualizada.');
assert.equal(lock.packages[''].version, current, 'Versión raíz de package-lock.json desactualizada.');
const latest = read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1];
assert.equal(latest, current, 'Agrega la versión actual como primera entrada de CHANGELOG.md.');

const files = targets.map(([path, patterns]) => {
  const content = read(path);
  for (const pattern of patterns)
    assert.equal(content.match(pattern)?.[0], current, `Versión desactualizada o ausente en ${path}.`);
  return { path, content, patterns };
});

if (action === 'check') {
  console.log(`Versión ${current} verificada en web, PWA y lector sin conexión.`);
} else {
  const next = current.split('.').map((number, i) => {
    if (i < part) return number;
    return i === part ? String(Number(number) + 1) : '0';
  }).join('.');
  manifest.version = lock.version = lock.packages[''].version = next;
  for (const [path, data] of [[manifestPath, manifest], [lockPath, lock]])
    writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  for (const { path, content, patterns } of files)
    writeFileSync(path, patterns.reduce((value, pattern) => value.replace(pattern, next), content));
  console.log(`${current} → ${next}. Agrega la entrada a CHANGELOG.md y ejecuta npm run check.`);
}
