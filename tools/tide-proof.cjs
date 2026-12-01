const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const directory = path.resolve('artifacts/playtest'); fs.mkdirSync(directory, { recursive: true });
const report = { method: 'real-browser-input', startedAt: new Date().toISOString(), checks: [], trace: [], errors: [] };
let browser, context, page;
const snap = () => page.evaluate(() => window.wickfen.snapshot());
const wait = ms => page.waitForTimeout(ms);
async function key(code) { await page.keyboard.press(code); }
function check(id, expected, actual, ok, inputs) { report.checks.push({ id, status: ok ? 'PASS' : 'FAIL', expected, actual, inputs }); assert.ok(ok, `${id}: ${JSON.stringify(actual)}`); }
async function move(x, y) {
  const keys = new Set(), start = Date.now();
  try {
    while (Date.now() - start < 25000) {
      const s = await snap(); assert.equal(s.mode, 'playing'); const dx = x - s.player.x, dy = y - s.player.y;
      if (Math.hypot(dx, dy) < 12) return;
      const next = new Set(); if (Math.abs(dx) > 7) next.add(dx > 0 ? 'KeyD' : 'KeyA'); if (Math.abs(dy) > 7) next.add(dy > 0 ? 'KeyS' : 'KeyW');
      for (const key of keys) if (!next.has(key)) { await page.keyboard.up(key); keys.delete(key); }
      for (const key of next) if (!keys.has(key)) { await page.keyboard.down(key); keys.add(key); }
      await wait(75);
    }
    throw new Error(`Movement timeout ${x},${y}`);
  } finally { for (const key of keys) await page.keyboard.up(key); }
}
async function build(index, x, y) {
  const before = await snap(); await key(`Digit${index + 1}`); await wait(150);
  const p = await page.evaluate(({ x, y }) => window.wickfen.project(x, y), { x, y }); await page.mouse.move(p.x, p.y); await wait(100); await page.mouse.click(p.x, p.y); await wait(120); await page.mouse.click(p.x, p.y, { button: 'right' }); await wait(100);
  const after = await snap(); assert.equal(after.stats.built, before.stats.built + 1, after.message);
}
(async () => {
  browser = await chromium.launch({ channel: 'msedge', headless: false }); context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true }); page = await context.newPage(); page.on('pageerror', e => report.errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?inspect=1'); await page.waitForFunction(() => window.wickfen); await page.locator('#start-button').click();
  await move(1180, 1255); await page.keyboard.down('KeyE'); await wait(3500); await page.keyboard.up('KeyE');
  await move(1380, 1280); await page.keyboard.down('KeyE'); await wait(1800); await page.keyboard.up('KeyE');
  await move(1056, 1152); const low = await snap();
  report.trace.push({ label: 'low-tide shoal reached by walking', input: 'WASD', state: low });
  check('low-tide-crossing', 'shoal is dry while tide is low', { tide: low.tide.level, wet: low.player.wet }, low.tide.level < .3 && !low.player.wet, ['WASD to shoal']);
  await build(1, 1056, 1152); await build(0, 992, 1152); await move(992, 1152);
  while ((await snap()).time < 130) {
    const s = await snap(); assert.equal(s.mode, 'playing');
    if (s.player.hunger < 55 && s.inventory.bulb > 0) await key('KeyF');
    if (s.player.lantern >= 12 && s.player.flare === 0 && s.enemies.some(e => e.health > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 135 && e.state !== 'warded' && e.state !== 'flee')) await key('KeyQ');
    await wait(250);
  }
  const raised = await snap(); report.trace.push({ label: 'same shoal at high tide on built crossing', inputs: ['normal clock', 'remain on reedwalk'], state: raised });
  check('high-tide-raised-crossing', 'night/high tide reached, keeper remains dry on reedwalk', { tide: raised.tide.level, wet: raised.player.wet, darkness: raised.tide.darkness, label: raised.tide.label }, raised.tide.level > .6 && !raised.player.wet && raised.tide.darkness > .9 && raised.tide.label === 'NIGHTFALL', ['build reedwalk', 'normal clock to high tide']);
  const warmth = raised.player.warmth;
  await move(896, 1152); await wait(650); const exposed = await snap();
  report.trace.push({ label: 'step off raised crossing into the same flooded shoal', inputs: ['A to x896', 'wait 650ms'], state: exposed });
  check('step-off-causes-exposure', 'adjacent ground is now flooded and costs warmth outside the fire', { wet: exposed.player.wet, x: exposed.player.x, warmth: exposed.player.warmth, warmthBefore: warmth }, exposed.player.wet && exposed.player.warmth < warmth, ['A to adjacent shoal']);
  await move(992, 1152); await wait(200); const returned = await snap();
  check('return-to-crossing', 'returning to built route removes water exposure', { wet: returned.player.wet, warmth: returned.player.warmth, fireFuel: returned.buildings.find(b => b.id === 1).fuel }, !returned.player.wet, ['D to reedwalk']);
  await page.screenshot({ path: path.join(directory, 'tide-proof.jpg'), type: 'jpeg', quality: 88 });
  await context.tracing.stop({ path: path.join(directory, 'tide-browser-trace.zip') }); report.status = 'PASS'; report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(directory, 'tide-browser-report.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify({ status: report.status, checks: report.checks, errors: report.errors }, null, 2)); await browser.close();
})().catch(async error => { report.status = 'FAIL'; report.error = error.stack; try { report.state = await snap(); await page.screenshot({ path: path.join(directory, 'tide-failure.jpg'), type: 'jpeg', quality: 88 }); } catch {} fs.writeFileSync(path.join(directory, 'tide-browser-report.json'), JSON.stringify(report, null, 2)); console.error(error.stack); if (browser) await browser.close(); process.exitCode = 1; });
