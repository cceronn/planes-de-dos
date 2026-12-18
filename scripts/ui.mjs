import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch();
try{
 for(const width of [390,820,1440]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8791/',{waitUntil:'domcontentloaded'});
  await page.locator('#username').fill('A');
  await page.locator('#pass').fill('testing-123');
  await page.locator('#enter').click();
  await page.locator('#board').waitFor({state:'visible',timeout:15000});
  await page.locator('#elapsed').filter({hasText:'juntos'}).waitFor({state:'visible',timeout:5000});
  assert.equal(await page.locator('#boardPhotos img').count(),11);
  assert.equal(await page.locator('#dock button').count(),5);
  if (await page.locator('#welcome').isVisible())
    await page.locator('#welcome button').first().click();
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
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
