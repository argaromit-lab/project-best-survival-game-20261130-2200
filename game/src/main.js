import { createSurvival, stepSurvival } from './survival.js';
import { KeeperInput } from './input.js';
import { FenRenderer } from './renderer.js';
import { KeeperUI } from './ui.js';
import { FenAudio } from './audio.js';
import { FocusClock, frameTiming } from './feedback.js';
import { bossTelegraph } from './presentation.js';

let state = createSurvival();
const renderer = new FenRenderer(document.getElementById('world'));
const audio = new FenAudio();
const focusClock = new FocusClock();
let input, ui, guideReturn = 'playing', lastEvent = null;
const frameTimes = [], performanceSamples = [];
function begin() {
  state = createSurvival(state.seed, 'playing');
  renderer.particles = []; renderer.rings = []; renderer.damage = 0; renderer.shake = 0; lastEvent = null;
  renderer.feedback.reset(); focusClock.reset(); visualTime = 0;
  renderer.camera = { x: state.player.x, y: state.player.y - 55 };
  ui.buildOpen = false; ui.guideOpen = false; ui.setMapExpanded(false); input.clear();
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
  menu: () => { state = createSurvival(state.seed); focusClock.reset(); renderer.feedback.reset(); ui.guideOpen = false; ui.buildOpen = false; ui.setMapExpanded(false); input.clear(); },
  select: i => { if (state.mode === 'playing') { ui.buildOpen = false; ui.setMapExpanded(false); input.action('selectBuild', i); } },
  build: () => { if (state.mode === 'playing') { ui.setMapExpanded(false); ui.buildOpen = !ui.buildOpen; input.action('cancel'); } },
  map: () => { ui.setMapExpanded(!ui.mapExpanded); if (ui.mapExpanded) { ui.buildOpen = false; if (state.selectedBuild >= 0) input.action('cancel'); } },
  sound: () => { audio.setMuted(!audio.muted); audio.start().catch(() => {}); },
  minimalHud: () => ui.setMinimalHud(!ui.minimalHud),
  eat: () => input.action('eat'), cook: () => input.action('cook'),
  discard: kind => input.action('discard', kind),
  isTitle: () => state.mode === 'title', isBuilding: () => state.selectedBuild >= 0,
  focusLost: () => { if (state.mode === 'playing') { state.mode = 'paused'; document.getElementById('pause-reason').textContent = 'Paused while you were away. The tide has not moved.'; } },
};
ui = new KeeperUI(controls); input = new KeeperInput(document.getElementById('world'), renderer, controls);
window.addEventListener('resize', () => renderer.resize());
let previous = performance.now(), accumulator = 0, lastUI = 0, visualTime = 0;
function frame(now) {
  const start = performance.now(), rawDt = (now - previous) / 1000; previous = now;
  const timing = frameTiming(focusClock, rawDt, state.mode, renderer.reducedMotion);
  if (state.mode === 'playing') {
    accumulator = Math.min(accumulator + timing.simulationDt, .14);
    while (accumulator >= 1 / 60) { stepSurvival(state, input.consume(), 1 / 60); focusClock.observe(state, renderer.reducedMotion); accumulator -= 1 / 60; }
  } else accumulator = 0;
  const offset = lastEvent ? state.events.indexOf(lastEvent) + 1 : 0;
  for (const event of state.events.slice(offset)) { renderer.event(event, state); audio.event(event); }
  if (state.events.length) lastEvent = state.events.at(-1);
  visualTime += timing.visualDt; renderer.draw(state, timing.visualDt, visualTime); audio.update(state);
  if (now - lastUI >= 80) { ui.update(state, renderer, audio); lastUI = now; }
  if (rawDt < .5) { frameTimes.push(rawDt * 1000); performanceSamples.push(performance.now() - start); if (frameTimes.length > 1800) { frameTimes.shift(); performanceSamples.shift(); } }
  requestAnimationFrame(frame);
}
// Diagnostics are read-only, opt-in, and provide no state setters or gameplay shortcuts.
if (new URLSearchParams(location.search).has('inspect')) {
  Object.defineProperty(window, 'wickfen', { value: Object.freeze({
    snapshot: () => structuredClone({ mode: state.mode, seed: state.seed, time: state.time, elapsed: state.elapsed, tick: state.tick, player: state.player, inventory: state.inventory, buildings: state.buildings, enemies: state.enemies, hazards: state.hazards, director: state.director, bells: state.world.bells, resources: state.world.resources, stats: state.stats, tide: state.tide, weather: state.weather, selectedBuild: state.selectedBuild, winDawn: state.winDawn, interaction: state.interaction, events: state.events, message: state.message }),
    project: (x, y) => renderer.worldToScreen(x, y),
    profile: () => ({ frameIntervalsMs: [...frameTimes], frameWorkMs: [...performanceSamples], dpr: renderer.dpr, viewport: { width: renderer.width, height: renderer.height }, focus: focusClock.snapshot(), visualTime, audio: { state: audio.ctx?.state || 'unstarted', voices: audio.voices, muted: audio.muted } }),
    presentation: () => ({ focus: focusClock.snapshot(), bosses: state.enemies.filter(e => e.kind === 'brute').map(e => bossTelegraph(state, e)), feedback: { pickupFlights: renderer.feedback.pickupFlights.length, ghosts: renderer.feedback.ghosts.length, mists: renderer.feedback.mists.length, activeFlashes: [...renderer.feedback.flashes.values()].filter(until => until > renderer.feedback.age).length } }),
  }), writable: false });
}
ui.update(state, renderer, audio);
requestAnimationFrame(frame);
