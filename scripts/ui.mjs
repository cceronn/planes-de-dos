import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch();
const origin = 'http://127.0.0.1:8791';
const titles = ['Café', 'Parque'].map(label => `${label} de prueba ${Date.now()}`);

async function login(page, name) {
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.locator('#username').fill(name);
  await page.locator('#pass').fill('testing-123');
  await page.locator('#enter').click();
  await page.locator('#board').waitFor({ state: 'visible', timeout: 15000 });
  if (await page.locator('#welcome').isVisible())
    await page.locator('#welcome button').first().click();
  await page.locator('#welcome').waitFor({ state: 'hidden' });
}

async function verifyMemories(page) {
  const partner = await browser.newPage({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  try {
    for (const title of titles) {
      await page.evaluate(async title => {
        const response = await fetch('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title })
        });
        if (!response.ok)
          throw Error(`No se pudo crear la cita de prueba (${response.status}): ${await response.text()}`);
      }, title);
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await login(partner, 'B');
    const badge = partner.locator('#notificationCount');
    const previousCount = Number(await badge.textContent());
    const modal = page.locator('#modal');
    const jpeg = await page.evaluate(() => document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]);
    await page.getByRole('button', { name: 'Nuestros planes' }).click();
    for (const title of titles) {
      await page.locator('#pending').click();
      await page.locator('#list .card').filter({ hasText: title }).click();
      await modal.getByRole('button', { name: 'Marcar como realizado' }).click();
      await modal.getByLabel('Fecha de realización').fill('2025-01-01');
      await modal.getByLabel('¿Cómo te sentiste y qué te gustó?').fill('Me sentí feliz y me gustó el paseo.');
      await modal.locator('input[type=file]').setInputFiles({ name: 'recuerdo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
      await modal.getByRole('button', { name: 'Guardar recuerdo' }).click();
      await modal.waitFor({ state: 'hidden' });
    }
    const bell = partner.locator('#notificationsOpen');
    await bell.getByText(String(previousCount + 2), { exact: true }).waitFor();
    assert.equal(await partner.locator('dialog[open]').count(), 0);
    assert.equal(await page.locator('#notificationCount').isVisible(), false);
    await bell.click();
    const [first, second] = titles.map(title => partner.locator('#notificationList').getByRole('button', { name: title, exact: true }));
    await first.waitFor();
    await second.waitFor();
    await second.click();
    const reply = partner.locator('#modal');
    await reply.getByRole('button', { name: 'Cerrar' }).click();
    assert.equal(await first.isVisible(), true);
    assert.equal(await second.isVisible(), true);
    await second.click();
    await reply.getByLabel('¿Cómo te sentiste y qué te gustó?').fill('Disfruté estar juntos.');
    await reply.getByRole('button', { name: 'Guardar recuerdo' }).click();
    await reply.waitFor({ state: 'hidden' });
    assert.equal(await first.isVisible(), true);
    assert.equal(await second.count(), 0);
    assert.equal(await badge.textContent(), String(previousCount + 1));
  } finally {
    await partner.close();
  }
}

try{
 for(const width of [390,820,1440]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await login(page, 'A');
  await page.locator('#elapsed').filter({hasText:'juntos'}).waitFor({state:'visible',timeout:5000});
  assert.equal(await page.locator('#boardPhotos img').count(),11);
  assert.equal(await page.locator('#dock button').count(),5);
  await page.getByRole('button',{name:'Configuración'}).click();
  await page.getByRole('heading',{name:'Configuración'}).waitFor();
  assert.equal(await page.locator('#boardPhotos').isVisible(),false);
  assert.equal(await page.locator('#accountName').textContent(),'A');
  assert.equal(await page.getByRole('button',{name:'Activar avisos'}).isVisible(),true);
  assert.equal(await page.getByLabel('Leer sin conexión en este dispositivo').isVisible(),true);
  const apk = page.locator('#settings').getByRole('link',{name:/Descargar para Android/});
  assert.equal(await apk.getAttribute('href'),'/descargas/PlanesDeDos.apk');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
  if (width === 390) {
    const download = page.waitForEvent('download');
    await apk.click();
    assert.equal((await download).suggestedFilename(),'PlanesDeDos.apk');
    const modal = page.locator('#modal');
    for (const [current, next] of [['testing-123','testing-456'], ['testing-456','testing-123']]) {
      await page.getByRole('button',{name:'Cambiar contraseña'}).click();
      await modal.getByLabel('Contraseña actual').fill(current);
      await modal.getByLabel('Nueva contraseña',{exact:true}).fill(next);
      await modal.getByLabel('Confirma la nueva contraseña').fill(next);
      await modal.getByRole('button',{name:'Guardar cambios'}).click();
      await modal.waitFor({state:'hidden'});
      assert.equal(await page.locator('#accountStatus').textContent(),'Contraseña actualizada.');
    }
    for (const next of ['A de prueba','A']) {
      await page.getByRole('button',{name:'Cambiar usuario'}).click();
      await modal.getByLabel('Contraseña actual').fill('testing-123');
      await modal.getByLabel('Nuevo usuario').fill(next);
      await modal.getByRole('button',{name:'Guardar cambios'}).click();
      await modal.waitFor({state:'hidden'});
      assert.equal(await page.locator('#accountName').textContent(),next);
    }
  }
  await page.goBack();
  await page.getByRole('heading',{name:'Nuestro rincón'}).waitFor();
  if (width === 390)
    await verifyMemories(page);
  await page.getByRole('button', { name: 'Álbum', exact: true }).click();
  const frame = page.locator('.album-frame').filter({ hasText: titles[0] });
  const toggle = frame.locator('.frame-toggle');
  const photo = frame.locator('img');
  if (width <= 1024) {
    await toggle.waitFor();
    assert.equal(await photo.isVisible(), false);
    await toggle.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  } else {
    assert.equal(await toggle.isVisible(), false);
  }
  await photo.waitFor();
  // Live updates can replace a frame while Playwright is waiting for stability.
  // Resolve the current image on each attempt and require a decoded image.
  const deadline = Date.now() + 20000;
  let loaded = false;
  while (!loaded && Date.now() < deadline) {
    loaded = await photo.evaluateAll(images => {
      const img = images[0];
      if (!img)
        return false;
      img.scrollIntoView({ block: 'center', behavior: 'instant' });
      return img.isConnected && img.complete && img.naturalWidth > 0;
    });
    if (!loaded)
      await page.waitForTimeout(100);
  }
  assert(loaded, 'La foto del álbum no terminó de cargar.');
  if (width <= 1024) {
    await toggle.click();
    assert.equal(await photo.isVisible(), false);
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
