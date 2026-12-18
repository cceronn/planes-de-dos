import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');

test('la identidad de Lo Nuestro se conserva en web, PWA y Android', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.name, 'Lo Nuestro');
  assert.equal(manifest.short_name, 'Lo Nuestro');
  const surfaces = [
    'public/index.html',
    'public/offline.html',
    'public/sw.js',
    'public/avisos.js',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/cceronn/planesdedos/MainActivity.java'
  ];
  for (const path of surfaces) {
    const content = read(path);
    assert.ok(content.includes('Lo Nuestro'), path);
    assert.doesNotMatch(content, /Planes de dos/i, path);
  }
});
