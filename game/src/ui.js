import { ITEMS, RECIPES, WORLD, canAfford, carried, clamp, distance } from './config.js';
import { fireNear, nearestBell, nearestResource, radialShape, regionAt, shelterNear } from './world.js';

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
    this.controls = controls; this.buildOpen = false; this.guideOpen = false; this.mapExpanded = false; this.lastMode = '';
    this.nodes = {};
    for (const id of ['hud', 'title-screen', 'pause-screen', 'ending-screen', 'guide-screen', 'health-value', 'hunger-value', 'warmth-value', 'lantern-value', 'health-bar', 'hunger-bar', 'warmth-bar', 'stamina-bar', 'day-label', 'phase-label', 'clock-art', 'tide-label', 'tide-direction', 'tide-bar', 'weather-label', 'hunt-label', 'objective-label', 'bell-progress', 'exposure', 'region', 'capacity', 'toast', 'interaction-hint', 'build-tray', 'build-button', 'fen-map', 'sound-state', 'sound-button']) this.nodes[id] = element(id);
    element('inventory').innerHTML = Object.entries(ITEMS).map(([id, item]) => `<button class="inventory-slot" id="slot-${id}" title="${item.name}. Shift-click to discard one." aria-label="${item.name} inventory. Shift-click to discard one.">${icon(id)}<strong id="count-${id}">0</strong><small>${item.short}</small></button>`).join('');
    for (const kind of Object.keys(ITEMS)) element(`slot-${kind}`).addEventListener('click', event => { if (event.shiftKey) controls.discard(kind); });
    element('recipe-list').innerHTML = RECIPES.map((recipe, i) => `<button class="recipe" id="recipe-${i}" title="${recipe.description}"><kbd>${i + 1}</kbd>${icon(recipe.id)}<strong>${recipe.name}</strong><span class="recipe-cost">${Object.entries(recipe.cost).map(([kind, amount]) => `${amount} ${ITEMS[kind].name.toLowerCase()}`).join('<br>')}</span></button>`).join('');
    const description = document.createElement('p'); description.className = 'recipe-description'; description.id = 'recipe-description'; description.textContent = 'Select a plan. Elevated crossings outlast the tide; firelight does not.'; this.nodes['build-tray'].append(description);
    for (let i = 0; i < RECIPES.length; i++) element(`recipe-${i}`).addEventListener('click', () => controls.select(i));
    const actions = { 'start-button': 'start', 'pause-button': 'pause', 'resume-button': 'resume', 'restart-button': 'restart', 'restart-pause': 'restart', 'menu-button': 'menu', 'build-button': 'build', 'map-button': 'map', 'help-button': 'guide', 'guide-pause': 'guide', 'close-guide': 'closeGuide', 'guide-return': 'closeGuide', 'sound-button': 'sound', 'eat-button': 'eat', 'cook-button': 'cook' };
    for (const [id, action] of Object.entries(actions)) element(id).addEventListener('click', () => controls[action]());
    this.mapContext = this.nodes['fen-map'].getContext('2d');
  }
  update(state, renderer, audio) {
    const p = state.player, n = this.nodes;
    const playingView = state.mode !== 'title';
    n.hud.hidden = !playingView; n['title-screen'].hidden = playingView;
    n['pause-screen'].hidden = state.mode !== 'paused' || this.guideOpen;
    n['ending-screen'].hidden = !['lost', 'won'].includes(state.mode);
    n['guide-screen'].hidden = !this.guideOpen;
    document.body.classList.toggle('on-title', !playingView);
    n['sound-state'].textContent = audio.muted ? 'Sound off' : 'Sound on'; n['sound-button'].setAttribute('aria-label', audio.muted ? 'Unmute sound' : 'Mute sound');
    if (!playingView) return;
    for (const meter of ['health', 'hunger', 'warmth']) { n[`${meter}-value`].textContent = Math.ceil(p[meter]); n[`${meter}-bar`].style.width = `${p[meter]}%`; }
    n['lantern-value'].textContent = Math.floor(p.lantern); n['stamina-bar'].style.width = `${p.stamina}%`;
    n['day-label'].textContent = `Day ${state.tide.day}`; n['phase-label'].textContent = sentence(state.tide.label);
    n['clock-art'].innerHTML = state.tide.darkness > .3 ? '<path d="M31 33A17 17 0 0 1 15 5a17 17 0 1 0 16 28ZM31 7v8m-4-4h8"/>' : '<circle cx="22" cy="22" r="9"/><path d="M22 2v5m0 30v5M2 22h5m30 0h5M8 8l4 4m20 20 4 4M8 36l4-4m20-20 4-4"/>';
    n['tide-label'].textContent = state.tide.level > .58 ? 'High tide' : state.tide.level < .3 ? 'Low tide' : 'Turning tide';
    n['tide-direction'].textContent = state.tide.rising ? '↑ Rising' : '↓ Receding'; n['tide-bar'].style.width = `${(state.tide.level - .12) / .64 * 100}%`;
    n['weather-label'].textContent = state.weather.storm > .6 ? 'Storm. Find fire or shelter.' : state.tide.darkness > .4 ? 'Hushwings follow the light' : state.tide.rising ? 'Low paths will soon be underwater' : 'The fen is giving its paths back';
    n['hunt-label'].textContent = state.director.phase === 'warning' ? `${state.director.label} · ${Math.ceil(state.director.timer)}s` : `${state.director.label} · ${state.director.active} nearby`;
    n['hunt-label'].classList.toggle('hunt-warning', state.director.phase === 'warning');
    const fire = fireNear(state, p), shelter = shelterNear(state, p);
    n.exposure.textContent = fire ? `By the fire · ${Math.ceil(fire.fuel)}s of warmth` : shelter ? 'Sheltered · conserving food' : p.wet ? state.tide.level > .58 ? 'High water · chilling fast' : 'Wading · warmth falling' : p.warmth < 25 ? 'Cold · find a lit brazier' : 'Dry ground';
    n.exposure.classList.toggle('exposed', p.wet || p.warmth < 25);
    n['objective-label'].textContent = state.winDawn !== null ? 'Keep breathing until dawn' : 'Rekindle the tide bells';
    n['bell-progress'].innerHTML = state.world.bells.map(bell => `<span class="bell-pip ${bell.repaired ? 'repaired' : ''}">${icon('bell')}<span>${bell.name}</span></span>`).join('');
    for (const kind of Object.keys(ITEMS)) { element(`count-${kind}`).textContent = state.inventory[kind]; element(`slot-${kind}`).classList.toggle('empty', !state.inventory[kind]); }
    n.capacity.textContent = `${carried(state.inventory)} / ${WORLD.capacity}`; n.region.textContent = regionAt(state);
    n.toast.hidden = state.elapsed >= state.messageUntil || !state.message || this.buildOpen;
    n.toast.textContent = state.message;
    if (state.selectedBuild >= 0) this.buildOpen = false;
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
  updateHint(state, renderer) {
    const n = this.nodes, p = state.player;
    const bell = nearestBell(state), resource = nearestResource(state);
    const fire = state.buildings.find(b => b.kind === 'fire' && distance(b, p) < 72);
    let text = '';
    if (bell) text = canAfford(state.inventory, { wood: 4, amber: 3 }) ? 'Hold to rekindle the bell' : 'Rekindle · 4 wood + 3 amber';
    else if (resource) text = `Hold to gather ${ITEMS[resource.kind].name.toLowerCase()}`;
    else if (fire) text = state.inventory.bulb > 0 && fire.fuel > 0 ? 'Tend fire · C to roast a bulb' : fire.fuel > 0 ? 'Hold to feed the fire · 1 wood' : 'Relight brazier · 1 wood';
    n['interaction-hint'].hidden = !text || state.mode !== 'playing' || state.selectedBuild >= 0;
    if (text) {
      const pos = renderer.worldToScreen(p.x, p.y - 93);
      n['interaction-hint'].style.left = `${clamp(pos.x, 150, renderer.width - 150)}px`;
      n['interaction-hint'].style.top = `${Math.max(104, pos.y)}px`;
      n['interaction-hint'].innerHTML = `<kbd>E</kbd>${text}`;
    }
  }
  paintMap(state) {
    const ctx = this.mapContext, canvas = this.nodes['fen-map'], sx = canvas.width / WORLD.width, sy = canvas.height / WORLD.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.save(); ctx.scale(sx, sy);
    for (const island of state.world.islands) {
      ctx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const a = i / 50 * 6.283, r = radialShape(island, a) * Math.sqrt(1 - state.tide.level);
        const x = island.x + Math.cos(a) * island.rx * r, y = island.y + Math.sin(a) * island.ry * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fillStyle = '#8fa7834d'; ctx.fill(); ctx.strokeStyle = '#b6c19b88'; ctx.lineWidth = 5; ctx.stroke();
    }
    for (const b of state.buildings) {
      ctx.fillStyle = b.kind === 'fire' && b.fuel > 0 ? '#ebbd76' : '#7d9b83';
      if (b.kind === 'walk') ctx.fillRect(b.x - 38, b.y - 22, 76, 44);
      else { ctx.beginPath(); ctx.arc(b.x, b.y, 17, 0, 6.29); ctx.fill(); }
    }
    for (const bell of state.world.bells) {
      ctx.save(); ctx.translate(bell.x, bell.y); ctx.rotate(.785); ctx.fillStyle = bell.repaired ? '#ffe2a0' : '#c8b37e'; ctx.fillRect(-21, -21, 42, 42); ctx.restore();
    }
    for (const enemy of state.enemies) if (enemy.health > 0 && distance(enemy, state.player) < 360) { ctx.fillStyle = '#e39776'; ctx.beginPath(); ctx.arc(enemy.x, enemy.y, 12, 0, 6.29); ctx.fill(); }
    ctx.strokeStyle = '#ffe1b1'; ctx.lineWidth = 8; ctx.fillStyle = '#db785f'; ctx.beginPath(); ctx.arc(state.player.x, state.player.y, 21, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  showEnding(state) {
    const won = state.mode === 'won';
    element('ending-kicker').textContent = won ? 'Three bells. One more morning.' : `The ${state.tide.day === 1 ? 'first' : state.tide.day === 2 ? 'second' : 'next'} tide keeps its secrets.`;
    element('ending-title').textContent = won ? 'The dawn found you.' : 'A little light, lost.';
    element('ending-description').textContent = won ? 'Across the waking fen, three bells answer the sea. Somewhere beyond the reeds, another keeper hears them. Your fire was enough.' : state.cause || 'The fen is patient. Come back with a plan, a warm meal, and a way home.';
    element('run-stats').innerHTML = [[`${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`, 'Time survived'], [state.stats.defeated, 'Creatures defeated'], [`${state.stats.bells}/3`, 'Bells singing']].map(([value, label]) => `<div><strong>${value}</strong><span>${label}</span></div>`).join('');
  }
}
