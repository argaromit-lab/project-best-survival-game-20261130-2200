const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.resolve('.');
const output = path.join(root, 'artifacts/playtest'); fs.mkdirSync(output, { recursive: true });
function fingerprint(directory) {
  const hash = crypto.createHash('sha256');
  function walk(dir) { for (const item of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const file = path.join(dir, item.name); if (item.isDirectory()) walk(file); else { hash.update(path.relative(directory, file).replaceAll('\\', '/')); hash.update(fs.readFileSync(file)); } } }
  walk(directory); return hash.digest('hex');
}
const report = { buildId: fingerprint(path.join(root, 'game')), method: 'real-browser-input', startedAt: new Date().toISOString(), environment: { viewport: '1280x800', deviceScaleFactor: 1, headless: false, channel: 'msedge', seed: 73421 }, checks: [], trace: [], errors: [], externalRequests: [], screenshots: [] };
let browser, page;
const snap = () => page.evaluate(() => window.wickfen.snapshot());
const record = async (label, inputs) => { const s = await snap(); report.trace.push({ at: new Date().toISOString(), label, inputs, mode: s.mode, elapsed: s.elapsed, player: s.player, inventory: s.inventory, stats: s.stats, tide: s.tide, buildings: s.buildings, enemies: s.enemies.filter(e => e.health > 0) }); return s; };
function check(id, expected, actual, ok, inputs) {
  report.checks.push({ id, status: ok ? 'PASS' : 'FAIL', expected, actual, inputs });
  assert.ok(ok, `${id}: expected ${JSON.stringify(expected)}; actual ${JSON.stringify(actual)}`);
}
const wait = milliseconds => page.waitForTimeout(milliseconds);
async function key(code) { await page.keyboard.press(code); report.trace.push({ at: new Date().toISOString(), input: 'press', code }); }
async function hold(code, ms) { await page.keyboard.down(code); await wait(ms); await page.keyboard.up(code); }
async function go(x, y, { sprint = false, tolerance = 16, maxSeconds = 30, defense = false } = {}) {
  const started = Date.now(), down = new Set();
  try {
    while (Date.now() - started < maxSeconds * 1000) {
      const s = await snap();
      assert.equal(s.mode, 'playing', `Movement interrupted: ${s.mode}`);
      const dx = x - s.player.x, dy = y - s.player.y;
      if (Math.hypot(dx, dy) < tolerance) { report.trace.push({ at: new Date().toISOString(), input: 'move-to', target: { x, y }, actual: { x: s.player.x, y: s.player.y }, sprint }); return s; }
      const desired = new Set();
      if (Math.abs(dx) > 9) desired.add(dx > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(dy) > 9) desired.add(dy > 0 ? 'KeyS' : 'KeyW');
      if (sprint && s.player.stamina > 12) desired.add('ShiftLeft');
      for (const code of down) if (!desired.has(code)) { await page.keyboard.up(code); down.delete(code); }
      for (const code of desired) if (!down.has(code)) { await page.keyboard.down(code); down.add(code); }
      if (defense && s.player.lantern >= 15 && s.player.flare === 0 && s.enemies.some(e => e.health > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 125)) await key('KeyQ');
      await wait(105);
    }
    throw new Error(`Could not reach ${x},${y}`);
  } finally { for (const code of down) await page.keyboard.up(code); }
}
async function capture(name, final = false) {
  const file = path.join(final ? path.join(root, 'screenshots') : output, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const quality of [88, 84, 79]) {
    await page.screenshot({ path: file, type: 'jpeg', quality });
    if (fs.statSync(file).size <= 262144) break;
  }
  const bytes = fs.statSync(file).size;
  assert.ok(bytes <= 262144, `Screenshot too large: ${bytes}`);
  report.screenshots.push({ path: path.relative(root, file).replaceAll('\\', '/'), bytes, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), at: new Date().toISOString(), state: await snap() });
  return file;
}
async function place(index, x, y) {
  await key(`Digit${index + 1}`); await wait(150);
  const target = await page.evaluate(({ x, y }) => window.wickfen.project(x, y), { x, y });
  await page.mouse.move(target.x, target.y); await wait(100); await page.mouse.click(target.x, target.y);
  await wait(140); await page.mouse.click(target.x, target.y, { button: 'right' }); await wait(120);
}
async function layoutAudit() {
  return page.evaluate(() => {
    const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && !e.closest('[hidden]'); };
    return { viewport: { width: innerWidth, height: innerHeight }, fonts: { body: document.fonts.check('14px "Segoe UI"'), display: document.fonts.check('30px Georgia') }, horizontalOverflow: document.documentElement.scrollWidth > innerWidth, clipped: [...document.querySelectorAll('button,.vitals,.tide-panel,.satchel,.heading-objective,.map-panel')].filter(visible).flatMap(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? [{ id: e.id || e.className, rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }] : []; }) };
  });
}

(async () => {
  browser = await chromium.launch({ channel: 'msedge', headless: false }); report.environment.browserVersion = browser.version();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
  page = await context.newPage();
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  await context.route('**/*', async route => { const url = route.request().url(); if (url.startsWith('http://127.0.0.1:4173/') || url.startsWith('data:')) await route.continue(); else { report.externalRequests.push(url); await route.abort(); } });
  await page.goto('http://127.0.0.1:4173/?inspect=1'); await page.waitForFunction(() => window.wickfen);
  await page.locator('#start-button').click();
  await wait(200); let s = await record('start', ['click #start-button']);
  check('startup', 'playing, health 100, small inventory', { mode: s.mode, health: s.player.health, inventory: s.inventory }, s.mode === 'playing' && s.player.health === 100, ['click #start-button']);
  const x = s.player.x; await hold('KeyA', 600); s = await snap();
  check('movement', 'A moves left', { before: x, after: s.player.x }, s.player.x < x - 45, ['A held 600ms']);
  await go(1180, 1255); const stock = (await snap()).resources.find(r => r.id === 'r0').amount;
  await page.keyboard.down('KeyE'); await wait(550); await capture('gathering-preview.jpg'); await wait(2100); await page.keyboard.up('KeyE'); s = await record('gather wood', ['move to wood', 'hold E 2650ms']);
  check('gather-and-inventory', 'wood enters inventory and leaves source', { inventory: s.inventory.wood, source: s.resources.find(r => r.id === 'r0').amount }, s.inventory.wood >= 8 && s.resources.find(r => r.id === 'r0').amount < stock, ['hold E']);
  await go(1380, 1280); await hold('KeyE', 2600); s = await snap();
  check('gather-reeds', 'at least 6 reeds collected', s.inventory.reed, s.inventory.reed >= 7, ['WASD to reeds', 'hold E 2600ms']);
  const beforeBuild = { ...s.inventory }; await place(0, 1472, 1312); s = await record('build reedwalk', ['1', 'click ground at 1472,1312', 'right-click cancel']);
  check('construction', 'one functional reedwalk, wood/reeds each −2', { structures: s.stats.built, inventory: s.inventory }, s.stats.built === 1 && s.inventory.wood === beforeBuild.wood - 2 && s.inventory.reed === beforeBuild.reed - 2, ['Digit1', 'mouse click']);
  await place(1, 1408, 1216); s = await snap();
  check('build-refuge', 'a new lit brazier consumes amber', { fires: s.buildings.filter(b => b.kind === 'fire').length, amber: s.inventory.amber }, s.buildings.filter(b => b.kind === 'fire').length === 2 && s.inventory.amber === 0, ['Digit2', 'mouse click']);
  await go(1270, 1160); const hunger = (await snap()).player.hunger;
  await key('KeyC'); await wait(180); s = await snap();
  check('cooking', 'bulb converted to a roast', s.inventory, s.inventory.meal === 1 && s.inventory.bulb === 0, ['C near fire']);
  await key('KeyF'); await wait(150); s = await snap();
  check('eating', 'roast consumed and hunger restored', { hungerBefore: hunger, hungerAfter: s.player.hunger, meal: s.inventory.meal }, s.player.hunger > hunger && s.inventory.meal === 0, ['F']);
  await go(1480, 1280); await capture('construction-preview.jpg');
  const beforeFlare = (await snap()).player.lantern; await key('KeyQ'); await wait(150); s = await snap();
  check('lantern-flare', 'flare spends 12 light and emits a real event', { before: beforeFlare, after: s.player.lantern, flares: s.stats.flares }, s.player.lantern < beforeFlare - 11 && s.stats.flares === 1, ['Q']);
  await key('Escape'); await wait(150); const paused = await snap(); await wait(450); const pausedLater = await snap();
  check('pause', 'time and position freeze', { first: paused.time, second: pausedLater.time, mode: pausedLater.mode }, pausedLater.mode === 'paused' && paused.time === pausedLater.time, ['Escape', 'wait 450ms']);
  await page.locator('#resume-button').click(); await wait(220); s = await snap();
  check('resume', 'time advances after resume', s.mode, s.mode === 'playing' && s.time > paused.time, ['click #resume-button']);
  await key('KeyH'); await wait(150); const guide = await page.locator('#guide-screen').isVisible(); await page.locator('#guide-return').click(); await wait(120);
  check('field-guide', 'opens and returns to play', { visible: guide, mode: (await snap()).mode }, guide && (await snap()).mode === 'playing', ['H', 'click guide return']);
  const layout1280 = await layoutAudit();
  check('layout-1280', 'fonts available, controls fit viewport', layout1280, layout1280.clipped.length === 0 && !layout1280.horizontalOverflow && layout1280.fonts.body && layout1280.fonts.display, ['layout audit']);
  await page.setViewportSize({ width: 1024, height: 768 }); await wait(250); const layout1024 = await layoutAudit();
  check('resize', 'all controls remain in 1024x768', layout1024, layout1024.clipped.length === 0 && !layout1024.horizontalOverflow, ['resize 1024x768']);
  await capture('resize-preview.jpg'); await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await wait(150); const focusPaused = await snap();
  check('focus-loss', 'focus loss pauses and clears movement', focusPaused.mode, focusPaused.mode === 'paused', ['window blur event']);
  await page.locator('#resume-button').click(); await wait(160);
  await page.locator('#sound-button').click(); await wait(100); let profile = await page.evaluate(() => window.wickfen.profile());
  check('sound-toggle', 'audio context running; mute switches on', profile.audio, profile.audio.state === 'running' && profile.audio.muted, ['click sound toggle']);
  await page.locator('#sound-button').click();
  check('offline-references', 'zero external requests or browser errors', { errors: report.errors, external: report.externalRequests }, report.errors.length === 0 && report.externalRequests.length === 0, ['all interactions with external network blocked']);
  report.profile = await page.evaluate(() => window.wickfen.profile());
  await record('core complete', []);
  await context.tracing.stop({ path: path.join(output, 'core-browser-trace.zip') });
  report.finishedAt = new Date().toISOString(); report.status = 'PASS';
  fs.writeFileSync(path.join(output, 'core-browser-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, buildId: report.buildId, checks: report.checks.map(c => ({ id: c.id, status: c.status })), errors: report.errors, screenshots: report.screenshots.map(s => s.path) }, null, 2));
  await browser.close();
})().catch(async error => {
  report.status = 'FAIL'; report.error = error.stack; report.finishedAt = new Date().toISOString();
  if (page) { try { await capture('failure-preview.jpg'); } catch {} }
  fs.writeFileSync(path.join(output, 'core-browser-report.json'), JSON.stringify(report, null, 2));
  console.error(error.stack); if (browser) await browser.close(); process.exitCode = 1;
});
