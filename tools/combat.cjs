const { chromium } = require('playwright');
const fs = require('node:fs'), crypto = require('node:crypto'), path = require('node:path'), assert = require('node:assert/strict');
const output = path.resolve('.makefun-kit/combat-browser'); fs.mkdirSync(output, { recursive: true });
const hash = crypto.createHash('sha256');
(function walk(dir) { for (const name of fs.readdirSync(dir).sort()) { const file = path.join(dir, name); if (fs.statSync(file).isDirectory()) walk(file); else { hash.update(path.relative('game', file).replaceAll('\\', '/')); hash.update(fs.readFileSync(file)); } } })('game');
const report = { buildId: hash.digest('hex'), method: 'real-browser-input', startedAt: new Date().toISOString(), environment: { viewport: '1280x800', channel: 'msedge', headless: true }, checks: [], trace: [], errors: [], externalRequests: [], captures: [] };
let browser, context, page;
const snapshot = () => page.evaluate(() => window.wickfen.snapshot());
const wait = ms => page.waitForTimeout(ms);
async function record(label, inputs = []) { const state = await snapshot(); report.trace.push({ at: new Date().toISOString(), label, inputs, state }); return state; }
function check(id, expected, actual, ok, inputs) { report.checks.push({ id, expected, actual, status: ok ? 'PASS' : 'FAIL', inputs }); assert.ok(ok, `${id}: ${JSON.stringify(actual)}`); }
async function capture(name) { const file = path.join(output, name); await page.screenshot({ path: file, type: 'jpeg', quality: 85 }); report.captures.push({ path: `.makefun-kit/combat-browser/${name}`, state: await snapshot() }); }
async function start() { await page.goto('http://127.0.0.1:4173/?inspect=1'); await page.locator('#start-button').click(); await wait(100); return record('new run', ['click Wake the keeper']); }
function direction(x, y) { const keys = []; if (Math.abs(x) > .25) keys.push(x > 0 ? 'KeyD' : 'KeyA'); if (Math.abs(y) > .25) keys.push(y > 0 ? 'KeyS' : 'KeyW'); return keys; }
async function holdVector(x, y, ms, dash = false) {
  const d = Math.hypot(x, y) || 1, keys = direction(x / d, y / d);
  for (const key of keys) await page.keyboard.down(key);
  if (dash) await page.keyboard.press('Space');
  await wait(ms); for (const key of keys) await page.keyboard.up(key);
  report.trace.push({ at: new Date().toISOString(), inputs: keys, durationMs: ms, dash });
}
async function approach(id, until = 'windup', maxMs = 22000) {
  const down = new Set(), start = Date.now();
  try {
    while (Date.now() - start < maxMs) {
      const s = await snapshot(); assert.equal(s.mode, 'playing'); const e = s.enemies.find(e => e.id === id && e.health > 0); assert.ok(e, `Threat ${id} missing`);
      if (e.state === until) return record(`${e.kind} ${until}`, ['WASD approach with normal simulation']);
      const dx = e.x - s.player.x, dy = e.y - s.player.y, d = Math.hypot(dx, dy);
      const want = new Set(direction(dx / Math.max(1, d), dy / Math.max(1, d)));
      for (const key of down) if (!want.has(key)) { await page.keyboard.up(key); down.delete(key); }
      for (const key of want) if (!down.has(key)) { await page.keyboard.down(key); down.add(key); }
      await wait(60);
    }
    throw new Error(`No ${until} from enemy ${id}`);
  } finally { for (const key of down) await page.keyboard.up(key); }
}
(async () => {
  browser = await chromium.launch({ channel: 'msedge', headless: true }); report.environment.version = browser.version();
  context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true }); page = await context.newPage();
  page.on('pageerror', e => report.errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
  await context.route('**/*', async route => { if (route.request().url().startsWith('http://127.0.0.1:4173/') || route.request().url().startsWith('data:')) await route.continue(); else { report.externalRequests.push(route.request().url()); await route.abort(); } });

  await start(); let s = await approach(2), e = s.enemies.find(e => e.id === 2);
  const locked = { x: e.targetX, y: e.targetY }, before = s.player.health;
  await capture('01-reedstalker-telegraph.jpg');
  await holdVector(-(locked.y - e.y), locked.x - e.x, 550, true); await wait(800);
  s = await record('reedstalker dodge resolved', ['Space + perpendicular WASD', 'wait for locked leap']); e = s.enemies.find(e => e.id === 2);
  check('reedstalker-real-dodge', 'locked leap misses after a perpendicular dodge', { locked, targetX: e.targetX, targetY: e.targetY, healthBefore: before, healthAfter: s.player.health, state: e.state }, e.targetX === locked.x && e.targetY === locked.y && !s.events.some(event => event.type === 'damage' && event.source.includes('Reedstalker')), ['WASD approach', 'Space', 'perpendicular movement']);

  await start(); s = await approach(5); e = s.enemies.find(e => e.id === 5);
  await capture('02-sporeback-telegraph.jpg');
  const target = { x: e.targetX, y: e.targetY };
  await holdVector(-(target.y - e.y), target.x - e.x, 950, true); await wait(1100);
  s = await record('spore zone avoided', ['Space + sideways WASD', 'wait for spore landing']);
  check('sporeback-real-zone-dodge', 'a locked cloud lands while player is outside it', { hazards: s.hazards, player: s.player, damage: s.events.filter(v => v.type === 'damage') }, s.hazards.some(h => h.kind === 'spore' && h.delay === 0 && Math.hypot(h.x - target.x, h.y - target.y) < 1) && !s.events.some(event => event.type === 'damage' && event.source.includes('Spore')), ['approach ranged threat', 'Space', 'sideways WASD']);
  await capture('03-spores-on-ground.jpg');

  await start(); s = await approach(6);
  await page.waitForFunction(() => window.wickfen.presentation().bosses.some(b => b.id === 6 && b.emergency), null, { timeout: 2500 });
  const lateTell = await page.evaluate(() => window.wickfen.presentation().bosses.find(b => b.id === 6));
  check('radial-fill-and-space-cue', 'the actual-radius tell reaches at least 70 percent while the keeper is inside', lateTell, lateTell.progress >= .7 && lateTell.emergency && lateTell.radius === 175, ['WASD approach','remain in windup until late cue']);
  await capture('04-late-space-cue.jpg');
  await start(); s = await approach(6); e = s.enemies.find(e => e.id === 6);
  await page.waitForFunction(() => ['danger','critical'].includes(document.getElementById('danger-cue').dataset.level), null, { timeout: 2000 });
  const dangerCue = await page.locator('#danger-cue').innerText();
  check('readable-danger-cue', 'an actionable warning names the committed heavy attack', dangerCue, /Bellower|Shockwave/.test(dangerCue), ['WASD approach to actual windup']);
  const armor = e.health, begin = s.elapsed;
  await page.keyboard.press('KeyQ'); await wait(100); s = await record('armored flare', ['Q during raised-fist windup']);
  check('bellower-real-armor', 'a panic flare spends light but armor prevents damage', { health: s.enemies.find(e => e.id === 6).health, lantern: s.player.lantern }, s.enemies.find(e => e.id === 6).health === armor && s.stats.flares === 1, ['Q during windup']);
  // Observe the 250ms window before moving; an expensive screenshot must not
  // delay the observer until after a correctly bounded focus moment has ended.
  const focusWindow = page.waitForFunction(() => { const f=window.wickfen.presentation().focus; return f.remaining>0&&f.scale<1?f:false; }, null, { timeout: 2500 });
  await holdVector(s.player.x - e.x, s.player.y - e.y, 450, true);
  const focusHandle = await focusWindow, focus = await focusHandle.jsonValue();
  check('global-focus-moment', 'a new exposed heart starts one bounded global slow-motion moment', focus, focus.remaining <= .25 && focus.scale < 1 && focus.triggers === 1, ['bait slam','observe actual opening']);
  await page.keyboard.press('Escape'); await wait(70); const pausedFocus = await page.evaluate(() => window.wickfen.presentation().focus.remaining); await wait(180);
  check('focus-pause-freeze', 'pause freezes the remaining real-time focus window', {first:pausedFocus,second:await page.evaluate(()=>window.wickfen.presentation().focus.remaining)}, pausedFocus>0 && pausedFocus===(await page.evaluate(()=>window.wickfen.presentation().focus.remaining)), ['Escape during focus','wait 180ms']);
  await page.locator('#resume-button').click();
  while ((await snapshot()).elapsed < begin + 1.45) await wait(45);
  s = await snapshot(); e = s.enemies.find(e => e.id === 6);
  const distance = Math.hypot(e.x - s.player.x, e.y - s.player.y);
  if (distance > 185) await holdVector(e.x - s.player.x, e.y - s.player.y, Math.min(550, (distance - 180) / 95 * 1000));
  s = await snapshot(); e = s.enemies.find(e => e.id === 6);
  check('bellower-real-recovery-window', 'the heart is exposed after the shockwave', { state: e.state, cracked: e.cracked, distance: Math.hypot(e.x - s.player.x, e.y - s.player.y) }, e.cracked > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 205, ['Space away', 'approach after the slam']);
  await page.waitForFunction(() => window.wickfen.presentation().bosses.some(b => b.id === 6 && b.exposed && b.inFlareRange), null, { timeout: 1500 });
   const opportunity = await page.evaluate(() => { const cue=document.getElementById('danger-cue'); return { boss:window.wickfen.presentation().bosses.find(b=>b.id===6),cueHidden:cue.hidden,cueLevel:cue.dataset.level,cueText:cue.innerText }; });
   check('readable-exposed-heart-cue', 'the heart keeps an actionable Q reticle; any visible cue remains a distinct, higher-priority danger signal', opportunity, opportunity.boss.key==='Q' && (opportunity.cueHidden || ['danger','critical'].includes(opportunity.cueLevel) && opportunity.cueText.trim().length>0 && !/Heart exposed/i.test(opportunity.cueText)), ['bait slam and approach recovery']);
  await capture('05-bellower-exposed.jpg'); await page.keyboard.press('KeyQ');
  await page.waitForFunction(()=>window.wickfen.presentation().feedback.activeFlashes>0,null,{timeout:1000});
  const flash = await page.evaluate(()=>window.wickfen.presentation().feedback.activeFlashes);
  check('real-impact-flash', 'a successful flare opens the short impact-mask window', {activeFlashes:flash}, flash>0 && flash<=32, ['Q during exposed recovery']);
  await wait(140); s = await record('exposed heart punished', ['Q after baiting the slam']);
  check('bellower-real-counterattack', 'a recovery flare damages the exposed heavy', { health: s.enemies.find(e => e.id === 6).health, original: armor }, s.enemies.find(e => e.id === 6).health === armor - 1, ['bait slam', 'move out', 'Q during recovery']);

  await page.keyboard.press('Escape'); await wait(120); const frozen = await snapshot(); await wait(300);
  check('combat-pause', 'combat and hazard timers freeze', { first: frozen.elapsed, second: (await snapshot()).elapsed }, frozen.elapsed === (await snapshot()).elapsed, ['Escape']);
  await page.locator('#restart-pause').click(); await wait(150); s = await record('combat restart', ['click Begin again']);
  check('combat-restart', 'new director, no hazards, seven original guards', { hazards: s.hazards.length, wave: s.director.wave, enemies: s.enemies.length }, s.hazards.length === 0 && s.director.wave === 0 && s.enemies.length === 7, ['restart from pause']);
  await page.keyboard.press('KeyH'); await wait(150); await page.locator('#guide-return').scrollIntoViewIfNeeded(); await capture('06-expanded-field-guide.jpg'); await page.locator('#guide-return').click();
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1024, height: 768 }]) {
    await page.setViewportSize(viewport); await wait(160);
    const geometry = await page.evaluate(async () => {
      await document.fonts.ready;
      const all = [...document.querySelectorAll('.topline,.vitals,.tide-panel,.satchel,.map-panel')];
      const rects = all.map(el => { const r = el.getBoundingClientRect(); return { name: el.className, x: r.x, y: r.y, right: r.right, bottom: r.bottom }; });
      const svgInvalid = [...document.querySelectorAll('svg')].filter(el => el.getBoundingClientRect().width > 0 && !el.closest('[hidden]')).filter(el => { const b = el.getBBox(); return !Number.isFinite(b.width) || !Number.isFinite(b.height); }).length;
      return { rects, svgInvalid, fonts: document.fonts.check('14px "Segoe UI"') && document.fonts.check('30px Georgia'), overflow: document.documentElement.scrollWidth > innerWidth, clipped: rects.filter(r => r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight) };
    });
    check(`combat-layout-${viewport.width}`, 'fonts present, HUD within viewport, SVG bounds valid', geometry, geometry.fonts && !geometry.overflow && !geometry.clipped.length && !geometry.svgInvalid, [`resize ${viewport.width}x${viewport.height}`]);
  }
  await page.emulateMedia({reducedMotion:'reduce'}); await start(); s = await approach(6); const reducedBegin=s.elapsed; e=s.enemies.find(e=>e.id===6);
  await holdVector(s.player.x-e.x,s.player.y-e.y,800,true); while((await snapshot()).elapsed<reducedBegin+1.6) await wait(45);
  const reducedOpening=await page.evaluate(()=>window.wickfen.presentation());
  check('reduced-motion-heart', 'a real heart opening keeps its cue but triggers no time dilation under reduced motion', reducedOpening, reducedOpening.focus.triggers===0 && reducedOpening.bosses.some(b=>b.id===6&&b.exposed), ['reduced motion','new run','bait and dodge slam']);
  await capture('07-reduced-motion-heart.jpg');
  check('runtime-clean', 'no browser errors or external requests', { errors: report.errors, externalRequests: report.externalRequests }, !report.errors.length && !report.externalRequests.length, ['all browser scenarios']);
  report.profile = await page.evaluate(() => window.wickfen.profile()); report.status = 'PASS';
})().catch(async error => { report.status = 'FAIL'; report.error = error.stack; if (page) try { await capture('failure.jpg'); await record('failure'); } catch {} }).finally(async () => {
  report.finishedAt = new Date().toISOString();
  if (context) await context.tracing.stop({ path: path.join(output, 'trace.zip') }).catch(() => {});
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, checks: report.checks, error: report.error }, null, 2));
  if (browser) await browser.close(); if (report.status !== 'PASS') process.exitCode = 1;
});
