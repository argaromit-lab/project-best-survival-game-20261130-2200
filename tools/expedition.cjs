const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve('.'), artifacts = path.join(root, 'artifacts/playtest');
fs.mkdirSync(artifacts, { recursive: true }); fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
const hash = crypto.createHash('sha256');
(function walk(dir) { for (const name of fs.readdirSync(dir).sort()) { const file = path.join(dir, name); if (fs.statSync(file).isDirectory()) walk(file); else { hash.update(path.relative(path.join(root, 'game'), file).replaceAll('\\', '/')); hash.update(fs.readFileSync(file)); } } })(path.join(root, 'game'));
const report = { buildId: hash.digest('hex'), method: 'real-browser-input', startedAt: new Date().toISOString(), environment: { browser: 'Desktop Edge', headless: false, viewport: '1280x800', seed: 73421 }, checks: [], trace: [], errors: [], externalRequests: [], captures: [] };
let browser, context, page, finalNightCaptured = false, lastFlare = 0;
const snap = () => page.evaluate(() => window.wickfen.snapshot());
const wait = ms => page.waitForTimeout(ms);
function result(id, expected, actual, ok, inputs) { report.checks.push({ id, status: ok ? 'PASS' : 'FAIL', expected, actual, inputs }); assert.ok(ok, `${id}: ${JSON.stringify(actual)}`); }
async function checkpoint(label, inputs = []) {
  const s = await snap(); report.trace.push({ at: new Date().toISOString(), label, inputs, state: s });
  console.log(JSON.stringify({ checkpoint: label, elapsed: Math.round(s.elapsed), health: Math.round(s.player.health), warmth: Math.round(s.player.warmth), hunger: Math.round(s.player.hunger), inventory: s.inventory, bells: s.stats.bells, mode: s.mode }));
  fs.writeFileSync(path.join(artifacts, 'expedition-progress.json'), JSON.stringify(report, null, 2)); return s;
}
async function key(code) { await page.keyboard.press(code); report.trace.push({ at: new Date().toISOString(), input: 'press', code }); }
async function defend(s, navigating = false) {
  if (s.player.lantern < 24 && s.inventory.amber > 0 && s.player.flare === 0) { await key('KeyR'); return; }
  const close = s.enemies.some(e => e.health > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < (e.kind === 'brute' ? 195 : 145) && e.state !== 'flee' && e.state !== 'warded' && (e.kind !== 'brute' || e.cracked > 0 || e.state === 'recover'));
  if (close && s.player.lantern >= 12 && s.player.flare === 0 && Date.now() - lastFlare > 900) { await key('KeyQ'); lastFlare = Date.now(); }
  // Respond through normal controls to a committed attack, rather than tanking it at a bell.
  const heavy = s.enemies.find(e => e.health > 0 && e.kind === 'brute' && e.state === 'windup' && e.timer < .4 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 180);
  const spore = s.hazards?.find(h => h.kind === 'spore' && Math.hypot(h.x - s.player.x, h.y - s.player.y) < h.radius + 8);
  const roof = s.buildings.some(b => b.kind === 'shelter' && Math.hypot(b.x - s.player.x, b.y - s.player.y) < 58);
  if ((heavy || spore && !roof) && s.player.stamina >= 24) {
    const danger = heavy || spore, a = Math.atan2(s.player.y - danger.y, s.player.x - danger.x);
    const code = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? Math.cos(a) > 0 ? 'KeyD' : 'KeyA' : Math.sin(a) > 0 ? 'KeyS' : 'KeyW';
    if (navigating) await key('Space');
    else { await page.keyboard.down(code); await key('Space'); await wait(250); await page.keyboard.up(code); }
  }
  // Raw bulbs do not heal and make the keeper colder. Preserve them for cooking
  // when low health is the only concern; otherwise a foraging policy eats its target.
  if (s.inventory.meal > 0 && (s.player.hunger < 52 || s.player.health < 55 || s.player.warmth < 22)) await key('KeyF');
  else if (s.inventory.bulb > 0 && s.player.hunger < 45 && s.player.warmth > 35) await key('KeyF');
}
async function go(x, y, tolerance = 18) {
  const down = new Set(), start = Date.now();
  try {
    while (Date.now() - start < 45000) {
      const s = await snap(); assert.equal(s.mode, 'playing', `At ${x},${y}: ${s.mode}`);
      const dx = x - s.player.x, dy = y - s.player.y;
      if (Math.hypot(dx, dy) < tolerance) return s;
      const desired = new Set();
      if (Math.abs(dx) > Math.min(9, tolerance / 2)) desired.add(dx > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(dy) > Math.min(9, tolerance / 2)) desired.add(dy > 0 ? 'KeyS' : 'KeyW');
      if (s.player.stamina > 35 && Math.hypot(dx, dy) > 100) desired.add('ShiftLeft');
      for (const code of down) if (!desired.has(code)) { await page.keyboard.up(code); down.delete(code); }
      for (const code of desired) if (!down.has(code)) { await page.keyboard.down(code); down.add(code); }
      await defend(s, true); await wait(110);
    }
    throw new Error(`Movement timed out at ${x},${y}`);
  } finally { for (const code of down) await page.keyboard.up(code); }
}
async function workUntil(test, label, limit = 20000) {
  const start = Date.now(), anchor = { ...(await snap()).player }; await page.keyboard.down('KeyE');
  try {
    while (Date.now() - start < limit) {
      const s = await snap(); assert.equal(s.mode, 'playing', `${label}: ${s.mode}`);
      if (test(s)) return s;
      await defend(s); await wait(130);
      const after = await snap();
      if (Math.hypot(after.player.x - anchor.x, after.player.y - anchor.y) > 22) {
        await page.keyboard.up('KeyE'); await go(anchor.x, anchor.y, 12); await page.keyboard.down('KeyE');
      }
    }
    throw new Error(`Work timed out: ${label}; ${(await snap()).message}`);
  } finally { await page.keyboard.up('KeyE'); }
}
async function ensure(kind, target) {
  let attempts = 0;
  while ((await snap()).inventory[kind] < target) {
    assert.ok(attempts++ < 14, `Resource search exhausted: ${kind}`);
    const s = await snap();
    assert.ok(Object.values(s.inventory).reduce((a, b) => a + b, 0) < 35, 'Bag full during route');
    const sources = s.resources.filter(r => r.kind === kind && r.amount > 0 && !s.bells.some(b => !b.repaired && Math.hypot(b.x - r.x, b.y - r.y) < 130));
    sources.sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y));
    const source = sources[0]; assert.ok(source, `No ${kind} resource`);
    await go(source.x, source.y);
    await workUntil(n => n.inventory[kind] >= target || n.resources.find(r => r.id === source.id).amount === 0, `gather ${kind}`);
    await checkpoint(`gathered ${kind}`, ['WASD and Shift to resource', 'hold E', 'Q/R/F only when needed']);
  }
}
async function build(index, x, y) {
  const before = await snap(); await key(`Digit${index + 1}`); await wait(160);
  const point = await page.evaluate(({ x, y }) => window.wickfen.project(x, y), { x, y });
  await page.mouse.move(point.x, point.y); await wait(110); await page.mouse.click(point.x, point.y); await wait(130);
  await page.mouse.click(point.x, point.y, { button: 'right' }); await wait(100);
  const after = await snap();
  result(`build-${['walk', 'fire', 'shelter', 'snare'][index]}-${after.stats.built}`, 'one new structure paid by inventory', { before: before.stats.built, after: after.stats.built, message: after.message }, after.stats.built === before.stats.built + 1, [`Digit${index + 1}`, `native mouse click at world ${x},${y}`, 'right-click']);
  return after.buildings.at(-1);
}
async function capture(name) {
  const file = path.join(root, 'screenshots', name);
  for (const quality of [88, 84, 79]) { await page.screenshot({ path: file, type: 'jpeg', quality }); if (fs.statSync(file).size <= 262144) break; }
  assert.ok(fs.statSync(file).size <= 262144);
  report.captures.push({ path: `screenshots/${name}`, bytes: fs.statSync(file).size, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), at: new Date().toISOString(), state: await snap() });
}
async function warmAt(fire) {
  await go(fire.x + 15, fire.y + 34);
  const start = Date.now();
  while (Date.now() - start < 24000) {
    const s = await snap(); assert.equal(s.mode, 'playing');
    if (s.player.warmth >= 96) break;
    await defend(s);
    if (Math.hypot(s.player.x - fire.x, s.player.y - fire.y) > 90) await go(fire.x + 15, fire.y + 34);
    if (s.inventory.bulb > 0 && s.inventory.meal < 4 && s.buildings.find(b => b.id === fire.id)?.fuel > 0) await key('KeyC');
    await wait(200);
  }
}
async function forageFood() {
  let s = await snap();
  if (s.inventory.meal + s.inventory.bulb < 3) await ensure('bulb', 4);
  s = await snap();
  const fire = s.buildings.filter(b => b.kind === 'fire' && b.fuel > 12).sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
  if (fire && Math.hypot(fire.x - s.player.x, fire.y - s.player.y) < 450) {
    await go(fire.x + 15, fire.y + 34);
    while ((await snap()).inventory.bulb > 0) { await key('KeyC'); await wait(120); }
    await warmAt(fire);
  }
}

(async () => {
  browser = await chromium.launch({ channel: 'msedge', headless: false }); report.environment.version = browser.version();
  context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  // The expedition already stores state/input traces and its four final
  // screenshots. Avoid retaining per-frame DOM/source/screenshot snapshots
  // for a multi-minute survival loop.
  await context.tracing.start({ screenshots: false, snapshots: false, sources: false }); page = await context.newPage();
  page.on('pageerror', error => report.errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  await context.route('**/*', async route => { if (route.request().url().startsWith('http://127.0.0.1:4173/') || route.request().url().startsWith('data:')) await route.continue(); else { report.externalRequests.push(route.request().url()); await route.abort(); } });
  await page.goto('http://127.0.0.1:4173/?inspect=1'); await page.waitForFunction(() => window.wickfen); await page.locator('#start-button').click(); await wait(180);
  await checkpoint('new expedition', ['click start']);
  await ensure('wood', 8); await ensure('reed', 7);
  await go(1405, 1125); await page.keyboard.down('KeyE'); await wait(560); await capture('02-gathering.jpg'); await page.keyboard.up('KeyE');
  await ensure('amber', 5); await ensure('bulb', 5);
  await go(1380, 1280); await build(0, 1472, 1312); const refuge = await build(1, 1408, 1216);
  await warmAt(refuge); await forageFood(); await capture('03-refuge.jpg');
  await ensure('wood', 8); await ensure('amber', 5);
  // These are actual navigation and gathering decisions; diagnostics never set state.
  for (const id of ['root', 'star', 'moth']) {
    await forageFood(); await ensure('wood', 8); await ensure('amber', 5);
    let s = await snap();
    const nearestFire = s.buildings.filter(b => b.kind === 'fire' && b.fuel > 25).sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
    if (nearestFire && Math.hypot(nearestFire.x - s.player.x, nearestFire.y - s.player.y) < 360) await warmAt(nearestFire);
    const bell = (await snap()).bells.find(b => b.id === id);
    await go(bell.x + 100, bell.y + 85);
    const camp = await build(1, bell.x + 96, bell.y + 96);
    await warmAt(camp);
    if (id === 'moth') {
      // Prepare before the last repair so dawn cannot interrupt construction.
      await ensure('wood', 12); await ensure('reed', 7); await ensure('amber', 5);
      await go(camp.x + 75, camp.y + 32); await build(2, camp.x + 96, camp.y + 32);
      await go(camp.x, camp.y + 90); await build(3, camp.x - 64, camp.y + 64);
      await forageFood(); await warmAt(camp);
    }
    // A roof makes the ranged counter usable while repairing; stand between roof and bell.
    await ensure('wood', 9); await ensure('reed', 4); await ensure('amber', 5);
    await go(bell.x + 55, bell.y + 8);
    const roofX = Math.round((bell.x + 64) / 32) * 32, roofY = Math.round(bell.y / 32) * 32;
    const existingRoof = (await snap()).buildings.find(b => b.kind === 'shelter' && Math.hypot(b.x - roofX, b.y - roofY) < 60);
    if (!existingRoof) await build(2, roofX, roofY);
    await go(bell.x + 34, bell.y, 12);
    const before = (await snap()).stats.bells;
    await workUntil(n => n.stats.bells > before, `repair ${bell.name}`, 10000);
    s = await checkpoint(`${bell.name} rekindled`, ['travel by WASD/Shift', 'build brazier', 'hold E to spend 4 wood + 3 amber']);
    result(`repair-${id}`, `${before + 1} bells repaired with inventory spent`, { bells: s.stats.bells, inventory: s.inventory }, s.stats.bells === before + 1 && s.bells.find(b => b.id === id).repaired, ['hold E at bell']);
    if (!finalNightCaptured && s.tide.darkness > .55) { await go(camp.x - 20, camp.y + 20); await capture('01-nightwatch.jpg'); finalNightCaptured = true; }
    if (id === 'moth') {
      // The failed trace showed a test-policy omission: the last bell spends
      // the reserve, then the unattended brazier dies before dawn. Gather
      // nearby driftwood and tend the real fire; do not inject game state.
      await ensure('wood', 3);
      const fuelWood = (await snap()).inventory.wood;
      await go(camp.x - 65, camp.y - 10);
      await page.keyboard.down('KeyE'); await wait(2500); await page.keyboard.up('KeyE');
      s = await snap(); const stormFire = s.buildings.find(b => b.id === camp.id);
      result('final-camp-fuel-reserve', 'three gathered wood increase the real final-camp fuel reserve', { beforeWood: fuelWood, wood: s.inventory.wood, fuel: stormFire?.fuel }, s.inventory.wood <= fuelWood - 3 && stormFire?.fuel >= 150, ['WASD to nearby wood', 'hold E to gather', 'WASD into brazier range', 'hold E to tend']);
      const safeShelter = s.buildings.filter(b => b.kind === 'shelter' && Math.hypot(b.x - camp.x, b.y - camp.y) < 145).sort((a, b) => Math.hypot(a.x - camp.x, a.y - camp.y) - Math.hypot(b.x - camp.x, b.y - camp.y))[0];
      assert.ok(safeShelter, 'Final camp has no nearby shelter');
      await go(safeShelter.x, safeShelter.y, 30); await checkpoint('prepared for the last storm');
      const start = Date.now();
      while (Date.now() - start < 230000) {
        const current = await snap(); if (current.mode === 'won') break; assert.equal(current.mode, 'playing', 'Last storm ended in failure');
        await defend(current);
        const home = await snap(), retreat = home.buildings.find(b => b.id === safeShelter.id);
        if (retreat && Math.hypot(retreat.x - home.player.x, retreat.y - home.player.y) > 48) await go(retreat.x, retreat.y, 34);
        const currentFire = current.buildings.find(b => b.id === camp.id);
        if (currentFire.fuel < 65 && current.inventory.wood > 0) { await page.keyboard.down('KeyE'); await wait(820); await page.keyboard.up('KeyE'); }
        if (current.tide.darkness > .7 && !finalNightCaptured) { await capture('01-nightwatch.jpg'); finalNightCaptured = true; }
        if (current.tide.darkness > .75 && !report.captures.some(c => c.path.endsWith('04-last-storm.jpg'))) await capture('04-last-storm.jpg');
        await wait(200);
      }
    }
  }
  const win = await checkpoint('survived to dawn', ['normal clock progression', 'tend fire', 'flare threats', 'eat when necessary']);
  result('full-expedition-win', 'all three paid repairs followed by survival to dawn', { mode: win.mode, bells: win.stats.bells, built: win.stats.built, elapsed: win.elapsed }, win.mode === 'won' && win.stats.bells === 3, ['all route keyboard/mouse inputs in trace']);
  await page.screenshot({ path: path.join(artifacts, 'victory-preview.jpg'), type: 'jpeg', quality: 88 });
  report.profile = await page.evaluate(() => window.wickfen.profile());
  await page.locator('#restart-button').click(); await wait(160); const restart = await snap();
  result('win-restart', 'fresh healthy run and cleared buildings/statistics', { mode: restart.mode, health: restart.player.health, bells: restart.stats.bells, buildings: restart.buildings.length }, restart.mode === 'playing' && restart.player.health === 100 && restart.stats.bells === 0 && restart.buildings.length === 1, ['click Wake once more']);
  await go(115, 175); const beforeExposure = await snap();
  const failureStart = Date.now();
  while ((await snap()).mode === 'playing' && Date.now() - failureStart < 110000) await wait(250);
  const loss = await checkpoint('cold exposure failure', ['WASD to open water', 'stay exposed with no food or fire']);
  result('exposure-damage-and-death', 'cold exposure lowers warmth and health to a loss', { initialWarmth: beforeExposure.player.warmth, health: loss.player.health, mode: loss.mode }, loss.mode === 'lost' && loss.player.health === 0, ['actual movement then normal clock']);
  await page.screenshot({ path: path.join(artifacts, 'defeat-preview.jpg'), type: 'jpeg', quality: 88 });
  await page.locator('#restart-button').click(); await wait(130); const secondRestart = await snap();
  result('death-restart', 'second restart also resets health and progress', { health: secondRestart.player.health, mode: secondRestart.mode }, secondRestart.mode === 'playing' && secondRestart.player.health === 100 && secondRestart.stats.bells === 0, ['click Wake once more']);
  result('no-runtime-network-or-errors', 'no external requests or fatal browser errors', { errors: report.errors, externalRequests: report.externalRequests }, report.errors.length === 0 && report.externalRequests.length === 0, ['external requests blocked throughout']);
  await context.tracing.stop({ path: path.join(artifacts, 'expedition-browser-trace.zip') });
  report.status = 'PASS'; report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(artifacts, 'expedition-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, buildId: report.buildId, checks: report.checks.map(c => ({ id: c.id, status: c.status })), captures: report.captures.map(c => c.path), errors: report.errors }, null, 2));
  await browser.close();
})().catch(async error => {
  report.status = 'FAIL'; report.error = error.stack; report.finishedAt = new Date().toISOString();
  try { if (page) { report.failureState = await snap(); await page.screenshot({ path: path.join(artifacts, 'expedition-failure.jpg'), type: 'jpeg', quality: 88 }); } } catch {}
  fs.writeFileSync(path.join(artifacts, 'expedition-report.json'), JSON.stringify(report, null, 2)); console.error(error.stack);
  if (browser) await browser.close(); process.exitCode = 1;
});
