import { ITEMS, RECIPES, WORLD, canAfford, carried, clamp, distance } from './config.js';
import { fireNear, groundHeight, nearestBell, nearestResource, regionAt, shelterNear } from './world.js';
import { bellBearing, dangerSignal, terrainBand } from './presentation.js';

const paths = {
  wood: '<path d="m5 25 23-9 5 6-23 9Zm3-2 4 6m-3-4 3 1m4-5 11-3M20 21l-1-9 4-2 1 10"/><path d="m12 18-3-5m17 13 4 4"/>',
  reed: '<path d="m8 32 3-24m4 25L21 6m-1 27 9-21m-15 9-8-5m14 8 9-4M8 8l4-5 2 6m4-3 4-4 2 6m2 4 5-4 1 5"/>',
  bulb: '<path d="M20 12C18 20 7 20 8 28c1 10 24 10 24-1 0-7-10-8-12-15ZM19 17l-4 13m5-18L10 4l3 12m8-4 8-8-4 13m-6-5 1-10"/>',
  amber: '<path d="m8 31-1-15 7-9 7 9-2 16Zm12 0 1-11 7-10 7 10-3 13ZM14 7v22m14-19-2 20M5 33h30"/>',
  meal: '<path d="M8 25q12-11 24 0l-3 8H11ZM10 23q-2-8 4-12m5 9q-4-8 2-14m5 14q-1-5 4-10M9 28h22"/>',
  walk: '<path d="m4 17 26-8 7 15-27 9ZM7 16l8 15m-1-17 8 15m-1-17 8 15m-1-17 7 15M6 20v16m28-13v12M5 23l29-8"/>',
  fire: '<path d="M8 23q12 8 24 0l-4 9H12Zm3 9-3 7m21-7 3 7M20 23c-15-9 7-12 0-22 20 17 8 25 0 22ZM9 26h23"/>',
  shelter: '<path d="M3 31 17 6l19 24-14 7Zm14-25 5 31M8 29l6-10 3 15m-12-2v6m29-6v6M19 10l12 18"/>',
  snare: '<path d="M8 26c-3-12 28-12 25 0s-28 12-25 0Zm5 0c0-6 16-6 16 0s-16 6-16 0ZM6 32 8 9l5-2m20 25 1-21-5-3M12 26l18-13"/>',
  bell: '<path d="M7 34V8h6v26m14 0V8h6v26M5 9q15-13 30 0M20 7v7m-6 0q0 10-5 13 11 7 22 0-5-3-5-13Zm6 16v5M5 36h30"/>',
};
export const icon = (name, label = '') => `<svg viewBox="0 0 40 40" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${paths[name] || paths.bell}</svg>`;
const element = id => document.getElementById(id);
const sentence = text => text.charAt(0) + text.slice(1).toLowerCase();
export class KeeperUI {
  constructor(controls) {
    this.controls = controls; this.buildOpen = false; this.guideOpen = false; this.mapExpanded = false; this.lastMode = ''; this.minimalHud = false;
    try { this.minimalHud = localStorage.getItem('wickfen-minimal-hud') === '1'; } catch {}
    this.nodes = {};
    for (const id of ['hud', 'title-screen', 'pause-screen', 'ending-screen', 'guide-screen', 'health-value', 'hunger-value', 'warmth-value', 'lantern-value', 'health-bar', 'hunger-bar', 'warmth-bar', 'stamina-bar', 'day-label', 'phase-label', 'clock-art', 'tide-label', 'tide-direction', 'tide-bar', 'weather-label', 'hunt-label', 'objective-label', 'bell-progress', 'exposure', 'fire-status', 'minimal-hud-button', 'region', 'capacity', 'toast', 'interaction-hint', 'build-tray', 'build-button', 'fen-map', 'map-target', 'map-button', 'danger-cue', 'danger-title', 'danger-detail', 'sound-state', 'sound-button']) this.nodes[id] = element(id);
    element('inventory').innerHTML = Object.entries(ITEMS).map(([id, item]) => `<button class="inventory-slot" id="slot-${id}" title="${item.name}. Shift-click to discard one." aria-label="${item.name} inventory. Shift-click to discard one.">${icon(id)}<strong id="count-${id}">0</strong><small>${item.short}</small></button>`).join('');
    for (const kind of Object.keys(ITEMS)) element(`slot-${kind}`).addEventListener('click', event => { if (event.shiftKey) controls.discard(kind); });
    element('recipe-list').innerHTML = RECIPES.map((recipe, i) => `<button class="recipe" id="recipe-${i}" title="${recipe.description}"><kbd>${i + 1}</kbd>${icon(recipe.id)}<strong>${recipe.name}</strong><span class="recipe-cost">${Object.entries(recipe.cost).map(([kind, amount]) => `${amount} ${ITEMS[kind].name.toLowerCase()}`).join('<br>')}</span></button>`).join('');
    const description = document.createElement('p'); description.className = 'recipe-description'; description.id = 'recipe-description'; description.textContent = 'Select a plan. Elevated crossings outlast the tide; firelight does not.'; this.nodes['build-tray'].append(description);
    for (let i = 0; i < RECIPES.length; i++) element(`recipe-${i}`).addEventListener('click', () => controls.select(i));
    const actions = { 'start-button': 'start', 'pause-button': 'pause', 'resume-button': 'resume', 'restart-button': 'restart', 'restart-pause': 'restart', 'menu-button': 'menu', 'build-button': 'build', 'map-button': 'map', 'help-button': 'guide', 'guide-pause': 'guide', 'close-guide': 'closeGuide', 'guide-return': 'closeGuide', 'sound-button': 'sound', 'eat-button': 'eat', 'cook-button': 'cook', 'minimal-hud-button': 'minimalHud' };
    for (const [id, action] of Object.entries(actions)) element(id).addEventListener('click', () => controls[action]());
    this.mapContext = this.nodes['fen-map'].getContext('2d');
    this.mapRaster = document.createElement('canvas'); this.mapRaster.width = 130; this.mapRaster.height = 105;
    this.mapRasterContext = this.mapRaster.getContext('2d'); this.itemCounts = {}; this.itemChanged = {};
  }
  update(state, renderer, audio) {
    const p = state.player, n = this.nodes;
    const playingView = state.mode !== 'title';
    n.hud.hidden = !playingView; n['title-screen'].hidden = playingView;
    n['pause-screen'].hidden = state.mode !== 'paused' || this.guideOpen;
    n['ending-screen'].hidden = !['lost', 'won'].includes(state.mode);
    n['guide-screen'].hidden = !this.guideOpen;
    document.body.classList.toggle('on-title', !playingView);
    n.hud.classList.toggle('minimal-hud', this.minimalHud); n.hud.classList.toggle('late-day', state.tide.day > 1);
    n['minimal-hud-button'].textContent = `Minimal HUD: ${this.minimalHud ? 'on' : 'off'} (U)`; n['minimal-hud-button'].setAttribute('aria-pressed', String(this.minimalHud));
    n['sound-state'].textContent = audio.muted ? 'Sound off' : 'Sound on'; n['sound-button'].setAttribute('aria-label', audio.muted ? 'Unmute sound' : 'Mute sound');
    if (!playingView) return;
    for (const meter of ['health', 'hunger', 'warmth']) { n[`${meter}-value`].textContent = Math.ceil(p[meter]); n[`${meter}-bar`].style.width = `${p[meter]}%`; }
    n['lantern-value'].textContent = Math.floor(p.lantern); n['stamina-bar'].style.width = `${p.stamina}%`;
    n['day-label'].textContent = `Day ${state.tide.day}`; n['phase-label'].textContent = sentence(state.tide.label);
    const nightClock = state.tide.darkness > .3;
    if (nightClock !== this.nightClock) { this.nightClock = nightClock; n['clock-art'].innerHTML = nightClock ? '<path d="M31 33A17 17 0 0 1 15 5a17 17 0 1 0 16 28ZM31 7v8m-4-4h8"/>' : '<circle cx="22" cy="22" r="9"/><path d="M22 2v5m0 30v5M2 22h5m30 0h5M8 8l4 4m20 20 4 4M8 36l4-4m20-20 4-4"/>'; }
    n['tide-label'].textContent = state.tide.level > .58 ? 'High tide' : state.tide.level < .3 ? 'Low tide' : 'Turning tide';
    n['tide-direction'].textContent = state.tide.rising ? '↑ Rising' : '↓ Receding'; n['tide-bar'].style.width = `${(state.tide.level - .12) / .64 * 100}%`;
    n['weather-label'].textContent = state.weather.storm > .6 ? 'Storm. Find fire or shelter.' : state.tide.darkness > .4 ? 'Hushwings follow the light' : state.tide.rising ? 'Low paths will soon be underwater' : 'The fen is giving its paths back';
    const huntLabel = state.director.phase === 'warning' ? `${state.director.label} · ${Math.ceil(state.director.timer)}s` : `${state.director.label} · ${state.director.active} nearby`;
    if (n['hunt-label'].textContent !== huntLabel) n['hunt-label'].textContent = huntLabel;
    n['hunt-label'].classList.toggle('hunt-warning', state.director.phase === 'warning');
    n['hunt-label'].hidden = state.director.phase !== 'warning';
    const fire = fireNear(state, p), shelter = shelterNear(state, p);
    const fireSeconds = fire ? Math.ceil(fire.fuel / (1 + state.weather.storm * .25)) : 0;
    const exposure = fire ? `${fireSeconds}s` : shelter ? 'Sheltered' : p.wet ? 'Wading' : p.warmth < 25 ? 'Cold' : '';
    if (n.exposure.textContent !== exposure) n.exposure.textContent = exposure;
    n['fire-status'].toggleAttribute('hidden', !fire); n.exposure.setAttribute('aria-label', fire ? `About ${fireSeconds} seconds of fire warmth remaining` : exposure);
    n.exposure.classList.toggle('exposed', !fire && (p.wet || p.warmth < 25));
    n['objective-label'].textContent = state.winDawn !== null ? 'Keep breathing until dawn' : 'Rekindle the tide bells';
    const bells = state.world.bells.map(b => Number(b.repaired)).join('');
    if (bells !== this.bells) { this.bells = bells; n['bell-progress'].innerHTML = state.world.bells.map(bell => `<span class="bell-pip ${bell.repaired ? 'repaired' : ''}">${icon('bell')}<span>${bell.name}</span></span>`).join(''); }
    if (state.elapsed < (this.lastElapsed || 0)) { this.itemCounts = {}; this.itemChanged = {}; }
    this.lastElapsed = state.elapsed;
    for (const kind of Object.keys(ITEMS)) {
      const count = state.inventory[kind], slot = element(`slot-${kind}`);
      if (this.itemCounts[kind] !== undefined && count > this.itemCounts[kind]) this.itemChanged[kind] = state.elapsed + .8;
      this.itemCounts[kind] = count; element(`count-${kind}`).textContent = count;
      slot.classList.toggle('empty', !count); slot.classList.toggle('changed', state.elapsed < (this.itemChanged[kind] || 0));
    }
    const signal = dangerSignal(state), cue = n['danger-cue'];
    cue.hidden = ['none', 'opportunity'].includes(signal.level) || this.buildOpen; cue.dataset.level = signal.level;
    if (n['danger-title'].textContent !== signal.label) n['danger-title'].textContent = signal.label;
    if (n['danger-detail'].textContent !== signal.detail) n['danger-detail'].textContent = signal.detail;
    n.capacity.textContent = `${carried(state.inventory)} / ${WORLD.capacity}`; n.region.textContent = regionAt(state);
    const bossActive = state.enemies.some(e => e.kind === 'brute' && e.health > 0 && (e.state === 'windup' || e.cracked > 0) && distance(e, p) < 360);
    n.toast.hidden = state.elapsed >= state.messageUntil || !state.message || this.buildOpen || this.mapExpanded || bossActive;
    if (n.toast.textContent !== state.message) n.toast.textContent = state.message;
    if (state.selectedBuild >= 0) { this.buildOpen = false; if (this.mapExpanded) this.setMapExpanded(false); }
    n['build-tray'].hidden = !this.buildOpen || state.mode !== 'playing'; n['build-button'].classList.toggle('active', this.buildOpen || state.selectedBuild >= 0);
    for (let i = 0; i < RECIPES.length; i++) {
      element(`recipe-${i}`).classList.toggle('selected', i === state.selectedBuild);
      element(`recipe-${i}`).classList.toggle('cannot-afford', !canAfford(state.inventory, RECIPES[i].cost));
    }
    element('recipe-description').textContent = RECIPES[state.selectedBuild]?.description || 'Select a plan. Elevated crossings outlast the tide; firelight does not.';
    this.updateHint(state, renderer);
    this.paintMap(state);
    if (state.mode !== this.lastMode && ['lost', 'won'].includes(state.mode)) this.showEnding(state);
    this.lastMode = state.mode;
  }
  setMapExpanded(expanded) {
    this.mapExpanded = expanded;
    this.nodes['fen-map'].closest('.map-panel').classList.toggle('expanded', expanded);
    this.nodes['map-button'].setAttribute('aria-expanded', String(expanded));
  }
  setMinimalHud(minimal) { this.minimalHud = minimal; try { localStorage.setItem('wickfen-minimal-hud', minimal ? '1' : '0'); } catch {} }
  updateHint(state, renderer) {
    const n = this.nodes, p = state.player;
    const bell = nearestBell(state), resource = nearestResource(state);
    const fire = state.buildings.find(b => b.kind === 'fire' && distance(b, p) < 72);
    let text = '';
    if (bell) text = canAfford(state.inventory, { wood: 4, amber: 3 }) ? 'Hold to rekindle the bell' : 'Rekindle · 4 wood + 3 amber';
    else if (resource) text = `Hold to gather ${ITEMS[resource.kind].name.toLowerCase()}`;
    else if (fire) text = state.inventory.bulb > 0 && fire.fuel > 0 ? 'Tend fire · C to roast a bulb' : fire.fuel > 0 ? 'Hold to feed the fire · 1 wood' : 'Relight brazier · 1 wood';
    n['interaction-hint'].hidden = !text || state.mode !== 'playing' || state.selectedBuild >= 0 || this.mapExpanded;
    if (text) {
      const pos = renderer.worldToScreen(p.x, p.y + 44);
      n['interaction-hint'].style.left = `${clamp(pos.x, 150, renderer.width - 150)}px`;
      n['interaction-hint'].style.top = `${clamp(pos.y, 150, renderer.height - 110)}px`;
      n['interaction-hint'].innerHTML = `<kbd>E</kbd>${text}`;
    }
  }
  paintMap(state) {
    const ctx = this.mapContext, canvas = this.nodes['fen-map'], w = 260, h = 210;
    if (this.mapWorld !== state.world) {
      this.mapWorld = state.world; this.mapLevel = null; this.mapHeights = new Float32Array(130 * 105);
      for (let y = 0; y < 105; y++) for (let x = 0; x < 130; x++) this.mapHeights[y * 130 + x] = groundHeight(state.world, (x + .5) * 20, (y + .5) * 20);
    }
    const levelKey = Math.round(state.tide.level * 128);
    if (levelKey !== this.mapLevel) {
      this.mapLevel = levelKey; const image = this.mapRasterContext.createImageData(130, 105), counts = { high: 0, tidal: 0, flooded: 0, water: 0 };
      const colors = { high: [166, 195, 130], tidal: [215, 177, 111], flooded: [57, 126, 151], water: [20, 57, 76] };
      for (let i = 0; i < this.mapHeights.length; i++) {
        const band = terrainBand(this.mapHeights[i], state.tide.level);
        const hatch = band === 'tidal' && (i % 130 + Math.floor(i / 130)) % 6 === 0, color = hatch ? [135, 115, 75] : colors[band]; counts[band]++;
        image.data[i * 4] = color[0]; image.data[i * 4 + 1] = color[1]; image.data[i * 4 + 2] = color[2]; image.data[i * 4 + 3] = 255;
      }
      this.mapRasterContext.putImageData(image, 0, 0); canvas.dataset.bands = JSON.stringify(counts);
    }
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, w, h); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.mapRaster, 0, 0, w, h);
    const point = p => ({ x: p.x / 10, y: p.y / 10 }), player = point(state.player), bearing = bellBearing(state);
    this.nodes['map-target'].textContent = bearing.text;
    if (bearing.target) {
      const to = point(bearing.target); ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = '#f5e3b2aa'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(to.x, to.y); ctx.stroke(); ctx.restore();
    }
    for (const b of state.buildings) {
      const p = point(b); ctx.strokeStyle = '#173745'; ctx.lineWidth = 1.5;
      if (b.kind === 'walk') { ctx.fillStyle = '#fff1bd'; ctx.fillRect(p.x - 5, p.y - 3, 10, 6); ctx.strokeRect(p.x - 5, p.y - 3, 10, 6); }
      else if (b.kind === 'fire' && b.fuel > 0) { ctx.fillStyle = '#ffb35e'; ctx.beginPath(); ctx.moveTo(p.x, p.y - 5); ctx.lineTo(p.x + 4, p.y + 3); ctx.lineTo(p.x - 4, p.y + 3); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (b.kind === 'shelter') { ctx.strokeStyle = '#f3e4b9'; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 3); ctx.lineTo(p.x, p.y - 4); ctx.lineTo(p.x + 4, p.y + 3); ctx.stroke(); }
    }
    for (const bell of state.world.bells) {
      const p = point(bell); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4); ctx.fillStyle = bell.repaired ? '#f9d782' : '#183c4d'; ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 2; ctx.fillRect(-4, -4, 8, 8); ctx.strokeRect(-4, -4, 8, 8); ctx.restore();
      if (bell === bearing.target) { ctx.strokeStyle = '#ffe2a1'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const enemy of state.enemies) if (enemy.health > 0 && distance(enemy, state.player) < 360) { const p = point(enemy); ctx.fillStyle = '#fc927f'; ctx.strokeStyle = '#401f29'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#ff8c68'; ctx.strokeStyle = '#fff4ce'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(player.x, player.y - 6); ctx.lineTo(player.x + 4.5, player.y + 4); ctx.lineTo(player.x - 4.5, player.y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  showEnding(state) {
    const won = state.mode === 'won';
    element('ending-kicker').textContent = won ? 'Three bells. One more morning.' : `The ${state.tide.day === 1 ? 'first' : state.tide.day === 2 ? 'second' : 'next'} tide keeps its secrets.`;
    element('ending-title').textContent = won ? 'The dawn found you.' : 'A little light, lost.';
    element('ending-description').textContent = won ? 'Across the waking fen, three bells answer the sea. Somewhere beyond the reeds, another keeper hears them. Your fire was enough.' : state.cause || 'The fen is patient. Come back with a plan, a warm meal, and a way home.';
    element('run-stats').innerHTML = [[`${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`, 'Time survived'], [state.stats.defeated, 'Creatures defeated'], [`${state.stats.bells}/3`, 'Bells singing']].map(([value, label]) => `<div><strong>${value}</strong><span>${label}</span></div>`).join('');
  }
}
