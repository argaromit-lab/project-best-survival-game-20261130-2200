const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const baseline = process.argv.includes('--baseline'), stage = baseline ? 'h0' : 'final';
const output = path.resolve('.makefun-kit/readability'); fs.mkdirSync(output, { recursive: true });
const hash = crypto.createHash('sha256');
(function walk(dir) { for (const name of fs.readdirSync(dir).sort()) { const f = path.join(dir, name); if (fs.statSync(f).isDirectory()) walk(f); else { hash.update(path.relative('game', f).replaceAll('\\', '/')); hash.update(fs.readFileSync(f)); } } })('game');
const report = { method: 'real-browser-input', buildId: hash.digest('hex'), stage, startedAt: new Date().toISOString(), checks: [], metrics: [], errors: [], externalRequests: [], captures: [] };
let browser, context, page;
function check(id, ok, actual, expected, inputs) { report.checks.push({ id, status: ok ? 'PASS' : 'FAIL', expected, actual, inputs }); if(!baseline) assert.ok(ok, `${id}: ${JSON.stringify(actual)}`); }
async function capture(name) { const f = path.join(output, `${stage}-${name}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); report.captures.push(f); }
async function geometry() {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const names = ['.wordmark', '.heading-objective', '.clock', '.vitals', '.satchel', '.location', '.map-dock', '.map-panel.expanded', '.global-settings', '#toast', '#interaction-hint'];
    const rects = names.filter(name => { const e = document.querySelector(name); return e && !e.closest('[hidden]') && e.getBoundingClientRect().width; }).map(name => { const r = document.querySelector(name).getBoundingClientRect(); return { name, x: r.x, y: r.y, right: r.right, bottom: r.bottom }; });
    const clipped = rects.filter(r => r.x < 0 || r.y < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
    const overlap = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (Math.min(a.right,b.right)-Math.max(a.x,b.x)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1) overlap.push([a.name,b.name]); }
    const sizes = Object.fromEntries(['#footnote','#exposure','.inventory-slot small','.inventory-slot svg','.map-key'].map(s => [s, parseFloat(getComputedStyle(document.querySelector(s)).fontSize)]));
    const invalidSvg = [...document.querySelectorAll('svg')].filter(e => e.getBoundingClientRect().width && !e.closest('[hidden]')).filter(e => { const b = e.getBBox(); return !Number.isFinite(b.width) || !Number.isFinite(b.height); }).length;
    const rgb = text => text.match(/[\d.]+/g).map(Number);
    const lum = c => c.slice(0,3).map(v => { v/=255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4; }).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const contrast = Object.fromEntries(['.inventory-slot small','#count-meal','.map-key'].map(selector => {
      const e = document.querySelector(selector), foreground = rgb(getComputedStyle(e).color); let parent=e, bg=[255,255,255], layers=[];
      while(parent && parent.id!=='hud' && parent!==document.body) { const c=rgb(getComputedStyle(parent).backgroundColor); if((c[3]??1)>0) layers.unshift(c); parent=parent.parentElement; }
      for(const c of layers) { const alpha=c[3]??1; bg=bg.map((v,i)=>c[i]*alpha+v*(1-alpha)); }
      return [selector,(Math.max(lum(foreground),lum(bg))+.05)/(Math.min(lum(foreground),lum(bg))+.05)];
    }));
    const vitals=getComputedStyle(document.querySelector('.vitals')), tide=getComputedStyle(document.querySelector('.tide-panel'));
    const borderless={background:vitals.backgroundColor,border:vitals.borderTopWidth,shadow:vitals.textShadow,weatherBackground:tide.backgroundColor,weatherDocked:document.querySelector('.map-dock').contains(document.querySelector('.tide-panel')),fireIconVisible:document.getElementById('fire-status').getBoundingClientRect().width>0,fireText:document.getElementById('exposure').textContent};
    return { viewport: [innerWidth,innerHeight], rects, clipped, overlap, sizes, contrast, borderless, fonts: document.fonts.check('14px "Segoe UI"') && document.fonts.check('30px Georgia'), overflow: document.documentElement.scrollWidth > innerWidth, invalidSvg, map: { label: document.getElementById('fen-map').getAttribute('aria-label'), target: document.getElementById('map-target')?.textContent, bands: document.getElementById('fen-map').dataset.bands,legend:getComputedStyle(document.querySelector('.map-panel .map-key')).display } };
  });
}
(async () => {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  context = await browser.newContext({ viewport: { width:1280,height:800 }, deviceScaleFactor:1 }); await context.tracing.start({ screenshots:true,snapshots:true,sources:true }); page = await context.newPage();
  page.on('pageerror', e => report.errors.push(e.message)); page.on('console', m => { if(m.type()==='error') report.errors.push(m.text()); });
  await context.route('**/*', async r => { if(r.request().url().startsWith('http://127.0.0.1:4173/') || r.request().url().startsWith('data:')) await r.continue(); else { report.externalRequests.push(r.request().url()); await r.abort(); } });
  await page.goto('http://127.0.0.1:4173/?inspect=1'); await page.locator('#start-button').click(); await page.waitForTimeout(1500);
  for(const viewport of [{width:1280,height:800},{width:1024,height:768}]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(180); const g = await geometry(); report.metrics.push(g);
    check(`hud-bounds-${viewport.width}`, !g.clipped.length && !g.overlap.length && !g.overflow && g.fonts && !g.invalidSvg, g, 'all HUD panels separate and within viewport; fonts and SVG valid', ['start','resize']);
    if(!baseline) {
      check(`readable-type-${viewport.width}`, g.sizes['#footnote']>=13 && g.sizes['#exposure']>=13 && g.sizes['.inventory-slot small']>=11 && g.sizes['.map-key']>=11, g.sizes, 'instructions/status >=13px and item/map labels >=11px', ['inspect computed type at actual viewport']);
      check(`map-semantics-${viewport.width}`, /high ground/i.test(g.map.label) && /tidal/i.test(g.map.label) && !!g.map.target && !!g.map.bands, g.map, 'elevation-based terrain and objective bearing present', ['inspect minimap after start']);
      check(`hud-contrast-${viewport.width}`, Object.values(g.contrast).every(r=>r>=4.5), g.contrast, 'item/map card labels retain at least 4.5:1 computed contrast; borderless text uses separately verified dark shadows', ['computed foreground and card colors']);
      check(`borderless-status-${viewport.width}`, g.borderless.background==='rgba(0, 0, 0, 0)' && g.borderless.border==='0px' && g.borderless.shadow!=='none' && g.borderless.weatherDocked && g.borderless.weatherBackground==='rgba(0, 0, 0, 0)' && g.borderless.fireIconVisible && /^\d+s$/.test(g.borderless.fireText) && g.map.legend==='none', g.borderless, 'borderless shadowed status, visible inline fire timer, weather over minimap, legend hidden during play', ['inspect compact HUD']);
    }
    await capture(`${viewport.width}-hud`); await page.keyboard.press('KeyM'); await page.waitForTimeout(150); const expanded = await geometry();
    check(`expanded-map-${viewport.width}`, !expanded.clipped.length && !expanded.overlap.length && expanded.map.legend!=='none', expanded, 'expanded map shows its legend and stays clear of other HUD panels', ['M']); await capture(`${viewport.width}-map`); await page.keyboard.press('KeyM');
  }
  if(!baseline) {
    await page.keyboard.press('KeyU'); await page.waitForTimeout(130);
    const minimal=await page.evaluate(()=>({hidden:getComputedStyle(document.getElementById('footnote')).display==='none',vitals:document.querySelector('.vitals').getBoundingClientRect().height>0,saved:localStorage.getItem('wickfen-minimal-hud')}));
    check('minimal-hud-option',minimal.hidden&&minimal.vitals&&minimal.saved==='1',minimal,'U hides reminders while preserving survival status and saving preference',['U']);await page.keyboard.press('KeyU');
    await page.keyboard.down('KeyA');await page.waitForTimeout(600);await page.keyboard.up('KeyA');await page.keyboard.down('KeyE');await page.waitForTimeout(930);await page.keyboard.up('KeyE');
    const gathering=await page.evaluate(()=>{const s=window.wickfen.snapshot(),p=window.wickfen.project(s.player.x,s.player.y),hint=document.getElementById('interaction-hint');return {gathered:s.stats.gathered,foot:p.y,hintTop:hint.getBoundingClientRect().top,hintVisible:!hint.hidden,flights:window.wickfen.presentation().feedback.pickupFlights};});
    check('below-feet-gather-feedback',gathering.gathered>0&&gathering.hintVisible&&gathering.hintTop>gathering.foot+10&&gathering.flights>0,gathering,'real gathering creates a pickup flight and places its E prompt below the keeper',['A 600ms','hold E 930ms']);await capture('gather-feedback');
    await page.keyboard.press('KeyM'); await page.keyboard.press('KeyB'); await page.waitForTimeout(180);
    const buildMap = await page.evaluate(() => ({ expanded:document.querySelector('.map-panel').classList.contains('expanded'), tray:!document.getElementById('build-tray').hidden }));
    check('map-build-exclusion', !buildMap.expanded && buildMap.tray, buildMap, 'opening plans closes the expanded map', ['M','B']); await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyM'); await page.keyboard.press('Digit1'); await page.waitForTimeout(180);
    const selected = await page.evaluate(() => ({ expanded:document.querySelector('.map-panel').classList.contains('expanded'), selected:window.wickfen.snapshot().selectedBuild }));
    check('map-placement-exclusion', !selected.expanded && selected.selected===0, selected, 'selecting a building closes the map', ['M','1']); await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyM'); await page.keyboard.press('Escape'); await page.waitForTimeout(120); await page.locator('#restart-pause').click(); await page.waitForTimeout(180);
    const restart = await page.evaluate(() => ({ expanded:document.querySelector('.map-panel').classList.contains('expanded'), cue:document.getElementById('danger-cue').hidden, elapsed:window.wickfen.snapshot().elapsed }));
    check('map-restart-reset', !restart.expanded && restart.cue && restart.elapsed<1, restart, 'restart clears map expansion and stale danger feedback', ['M','Escape','restart']);
    await page.keyboard.press('KeyH'); await page.waitForTimeout(120); const guideLegend=await page.locator('.guide-map-key').isVisible();check('guide-map-legend',guideLegend,{visible:guideLegend},'H exposes the full terrain legend',['H']);await page.locator('#guide-return').scrollIntoViewIfNeeded(); await capture('guide'); await page.locator('#guide-return').click();
    await page.emulateMedia({ reducedMotion:'reduce' }); await page.reload(); await page.locator('#start-button').click(); await page.waitForTimeout(300);
    const reduced = await page.evaluate(() => ({ requested:matchMedia('(prefers-reduced-motion: reduce)').matches, transition:getComputedStyle(document.querySelector('.inventory-slot')).transitionDuration, mode:window.wickfen.snapshot().mode }));
    check('reduced-motion', reduced.requested && reduced.transition==='0s' && reduced.mode==='playing', reduced, 'reduced motion disables HUD transitions while play remains active', ['emulate reduced motion','reload','start']); await capture('reduced-motion');
    await page.keyboard.press('Escape'); await page.waitForTimeout(140); const t = await page.evaluate(() => window.wickfen.snapshot().elapsed); await page.waitForTimeout(220);
    check('pause-clock', t===(await page.evaluate(() => window.wickfen.snapshot().elapsed)), {elapsed:t}, 'pause freezes simulation time', ['Escape']);
  }
  report.profile = await page.evaluate(() => window.wickfen.profile());
  check('runtime-clean', !report.errors.length && !report.externalRequests.length, {errors:report.errors,external:report.externalRequests}, 'no errors or external requests', ['all scenarios']); report.status=baseline?'BASELINE':'PASS';
})().catch(e=>{report.status='FAIL';report.error=e.stack;}).finally(async()=>{
  report.finishedAt=new Date().toISOString(); if(context) await context.tracing.stop({path:path.join(output,`${stage}-trace.zip`)}).catch(()=>{});
  fs.writeFileSync(path.join(output,`${stage}-report.json`),JSON.stringify(report,null,2)); console.log(JSON.stringify({status:report.status,stage,checks:report.checks.map(c=>({id:c.id,status:c.status})),metrics:report.metrics.map(m=>({viewport:m.viewport,sizes:m.sizes})),error:report.error},null,2));
  if(browser) await browser.close(); if(report.status==='FAIL')process.exitCode=1;
});
