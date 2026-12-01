const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const directory = path.resolve('artifacts/playtest'); fs.mkdirSync(directory, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => requests.push(request.url()));
  await page.goto('http://127.0.0.1:4173/?inspect=1');
  await page.waitForFunction(() => window.wickfen);
  await page.screenshot({ path: path.join(directory, 'title-preview.jpg'), type: 'jpeg', quality: 88 });
  await page.locator('#start-button').click();
  await page.waitForFunction(() => window.wickfen.snapshot().tick > 10);
  await page.screenshot({ path: path.join(directory, 'gameplay-preview.jpg'), type: 'jpeg', quality: 88 });
  console.log(JSON.stringify({ browser: browser.version(), errors, externalRequests: requests.filter(url => !url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('data:')), snapshot: await page.evaluate(() => { const s = window.wickfen.snapshot(); return { mode: s.mode, player: s.player, inventory: s.inventory }; }), files: ['artifacts/playtest/title-preview.jpg', 'artifacts/playtest/gameplay-preview.jpg'] }, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exitCode = 1; });
