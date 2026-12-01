import { createSurvival, stepSurvival } from './survival.js';
import { KeeperInput } from './input.js';
import { FenRenderer } from './renderer.js';
import { KeeperUI } from './ui.js';
import { FenAudio } from './audio.js';

let state = createSurvival();
const renderer = new FenRenderer(document.getElementById('world'));
const audio = new FenAudio();
let input, ui, guideReturn = 'playing', lastEvent = null;
const frameTimes = [], performanceSamples = [];
function begin() {
  state = createSurvival(state.seed, 'playing');
  renderer.particles = []; renderer.rings = []; lastEvent = null;
  renderer.camera = { x: state.player.x, y: state.player.y - 55 };
  ui.buildOpen = false; ui.guideOpen = false; input.clear();
  audio.start().catch(() => {});
  document.getElementById('world').focus({ preventScroll: true });
}
function pause() {
  if (ui.guideOpen) { closeGuide(); return; }
  if (state.mode === 'playing' && state.selectedBuild >= 0) { input.action('cancel'); ui.buildOpen = false; return; }
  if (state.mode === 'playing') { state.mode = 'paused'; input.clear(); }
  else if (state.mode === 'paused') resume();
}
function resume() { if (state.mode === 'paused') { state.mode = 'playing'; input.clear(); audio.start().catch(() => {}); document.getElementById('world').focus({ preventScroll: true }); } }
function guide() {
  if (ui.guideOpen) { closeGuide(); return; }
  guideReturn = state.mode; ui.guideOpen = true;
  if (state.mode === 'playing') state.mode = 'paused';
  input.clear();
}
function closeGuide() { ui.guideOpen = false; state.mode = guideReturn; input.clear(); }
const controls = {
  start: begin, restart: begin, pause, resume, guide, closeGuide,
  menu: () => { state = createSurvival(state.seed); ui.guideOpen = false; ui.buildOpen = false; input.clear(); },
  select: i => { if (state.mode === 'playing') { ui.buildOpen = false; input.action('selectBuild', i); } },
  build: () => { if (state.mode === 'playing') { ui.buildOpen = !ui.buildOpen; input.action('cancel'); } },
  map: () => { ui.mapExpanded = !ui.mapExpanded; document.querySelector('.map-panel').classList.toggle('expanded', ui.mapExpanded); },
  sound: () => { audio.setMuted(!audio.muted); audio.start().catch(() => {}); },
  eat: () => input.action('eat'), cook: () => input.action('cook'),
  discard: kind => input.action('discard', kind),
  isTitle: () => state.mode === 'title', isBuilding: () => state.selectedBuild >= 0,
  focusLost: () => { if (state.mode === 'playing') { state.mode = 'paused'; document.getElementById('pause-reason').textContent = 'Paused while you were away. The tide has not moved.'; } },
};
ui = new KeeperUI(controls); input = new KeeperInput(document.getElementById('world'), renderer, controls);
window.addEventListener('resize', () => renderer.resize());
let previous = performance.now(), accumulator = 0, lastUI = 0;
function frame(now) {
  const start = performance.now(), rawDt = (now - previous) / 1000, dt = Math.min(.12, Math.max(0, rawDt)); previous = now;
  if (state.mode === 'playing') {
    accumulator = Math.min(accumulator + dt, .14);
    while (accumulator >= 1 / 60) { stepSurvival(state, input.consume(), 1 / 60); accumulator -= 1 / 60; }
  } else accumulator = 0;
  const offset = lastEvent ? state.events.indexOf(lastEvent) + 1 : 0;
  for (const event of state.events.slice(offset)) { renderer.event(event); audio.event(event); }
  if (state.events.length) lastEvent = state.events.at(-1);
  renderer.draw(state, dt, now / 1000); audio.update(state);
  if (now - lastUI >= 80) { ui.update(state, renderer, audio); lastUI = now; }
  if (rawDt < .5) { frameTimes.push(rawDt * 1000); performanceSamples.push(performance.now() - start); if (frameTimes.length > 1800) { frameTimes.shift(); performanceSamples.shift(); } }
  requestAnimationFrame(frame);
}
// Diagnostics are read-only, opt-in, and provide no state setters or gameplay shortcuts.
if (new URLSearchParams(location.search).has('inspect')) {
  Object.defineProperty(window, 'wickfen', { value: Object.freeze({
    snapshot: () => structuredClone({ mode: state.mode, seed: state.seed, time: state.time, elapsed: state.elapsed, tick: state.tick, player: state.player, inventory: state.inventory, buildings: state.buildings, enemies: state.enemies, hazards: state.hazards, director: state.director, bells: state.world.bells, resources: state.world.resources, stats: state.stats, tide: state.tide, weather: state.weather, selectedBuild: state.selectedBuild, winDawn: state.winDawn, interaction: state.interaction, events: state.events, message: state.message }),
    project: (x, y) => renderer.worldToScreen(x, y),
    profile: () => ({ frameIntervalsMs: [...frameTimes], frameWorkMs: [...performanceSamples], dpr: renderer.dpr, viewport: { width: renderer.width, height: renderer.height }, audio: { state: audio.ctx?.state || 'unstarted', voices: audio.voices, muted: audio.muted } }),
  }), writable: false });
}
ui.update(state, renderer, audio);
requestAnimationFrame(frame);
