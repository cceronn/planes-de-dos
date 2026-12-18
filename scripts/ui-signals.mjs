import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch(process.env.PLAYWRIGHT_BROWSER_CHANNEL ? { channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL } : {});
const origin = 'http://127.0.0.1:8791';
try {
  const a = await browser.newPage({ viewport: { width: 390, height: 850 }, serviceWorkers: 'block' });
  const b = await browser.newPage({ viewport: { width: 820, height: 900 }, serviceWorkers: 'block' });
  async function enter(page, name) {
    await page.goto(origin);
    await page.locator('#username').fill(name);
    await page.locator('#pass').fill('testing-123');
    await page.locator('#enter').click();
    await page.locator('#board').waitFor({ state: 'visible' });
    if (await page.locator('#welcome').isVisible()) await page.locator('#welcome button').first().click();
    await page.locator('#welcome').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Señales de amor' }).click();
    await page.locator('#loveBox .love-days').getByText('Cargando historial…').waitFor({ state: 'hidden' });
  }
  await enter(a, 'A');
  await enter(b, 'B');
  const latest = page => page.locator('.love-row').evaluateAll(rows => Math.max(0, ...rows.map(row => Number(row.dataset.signalId))));
  const oldA = await latest(a), oldB = await latest(b);
  await a.locator('.love-toggle').click();
  await a.waitForFunction(() => !document.querySelector('.gesture').disabled);
  await a.locator('.gesture').filter({ hasText: 'Estoy pensando en ti' }).click();
  await b.waitForFunction(id => [...document.querySelectorAll('.love-row')].some(row => Number(row.dataset.signalId) > id), oldB);
  await a.locator('.love-picker').waitFor({ state: 'hidden' });
  assert.equal(await a.locator('.love-picker').isVisible(), false);
  await a.locator('.love-toggle').click();
  assert.equal(await a.locator('.gesture').first().isDisabled(), true);
  await b.locator('.love-toggle').click();
  await b.waitForFunction(() => !document.querySelector('.gesture').disabled);
  await b.locator('.gesture').filter({ hasText: 'Te amo' }).click();
  await a.waitForFunction(id => [...document.querySelectorAll('.love-row:not(.own)')].some(row => Number(row.dataset.signalId) > id), oldA);
  assert.equal(await a.locator('.love-row.own').last().locator('.love-sender').textContent(), 'Tú');
  assert.equal(await a.locator('.love-row:not(.own)').last().locator('.love-sender').textContent(), 'B');
  assert(await a.locator('.love-date').count());
  assert(await a.locator('.love-bubble time').count());
  for (const width of [390, 820, 1440]) {
    await a.setViewportSize({ width, height: 850 });
    assert.equal(await a.evaluate(() => document.documentElement.scrollWidth), width);
    assert(await a.locator('#loveBox').isVisible());
  }
  await a.waitForFunction(() => !document.querySelector('.gesture').disabled, null, { timeout: 10000 });
  await a.locator('#loveBox .dismiss').click();
  assert.equal(await a.locator('#loveBox').isVisible(), false);
  console.log('Historial, dos sesiones en vivo, espera y tres tamaños OK');
} finally {
  await browser.close();
}
