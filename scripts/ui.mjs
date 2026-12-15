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
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
