import { clamp, distance } from './config.js';
import { ATTACKS } from './threats.js';

// Presentation reads the same terrain and attack state; it never advances the simulation.
export const REGION_LOOKS = [
  { soil: '#b9a575', grass: '#99a45e', shade: '#738a4f', flower: '#f2cf83' },
  { soil: '#8eaa78', grass: '#71986c', shade: '#4c7860', flower: '#e6c893' },
  { soil: '#9daeb0', grass: '#7e9f95', shade: '#587d83', flower: '#c8e6e0' },
  { soil: '#ada1ad', grass: '#8e9e91', shade: '#697b83', flower: '#ddbcdf' },
  { soil: '#cfb47b', grass: '#b2ac69', shade: '#93965d', flower: '#f5df9b' },
  { soil: '#c4be9d', grass: '#a3b198', shade: '#7c9585', flower: '#e4e5cd' },
  { soil: '#91af9a', grass: '#7ba591', shade: '#557e74', flower: '#bce0c9' },
  { soil: '#d6b176', grass: '#aba267', shade: '#888750', flower: '#f5c577' },
];
export function regionIndex(world, x, y) {
  let nearest = 0, best = Infinity;
  world.islands.forEach((island, i) => { const d = Math.hypot(x - island.x, y - island.y); if (d < best) { best = d; nearest = i; } });
  return nearest;
}
export function terrainBand(height, level) {
  if (height < .12) return 'water';
  if (height < level) return 'flooded';
  return height >= .76 ? 'high' : 'tidal';
}
export function bossTelegraph(state, enemy) {
  const alive = enemy.kind === 'brute' && enemy.health > 0, progress = enemy.state === 'windup' ? clamp(enemy.windup, 0, 1) : 0;
  const radius = ATTACKS.brute.radius + ATTACKS.brute.band, d = distance(enemy, state.player);
  const exposed = alive && enemy.cracked > 0, inFlareRange = d < 205;
  const cooling = state.selectedBuild < 0 && state.player.lantern >= 12 && state.player.flare > 0;
  const key = state.selectedBuild >= 0 ? 'Esc' : state.player.lantern >= 12 ? cooling ? null : 'Q' : state.inventory.amber > 0 ? 'R' : null;
  return { id: enemy.id, alive, progress, radius, inside: d < radius, emergency: alive && enemy.state === 'windup' && progress >= .7 && d < radius, exposed, inFlareRange, cooling, key: exposed ? key : null };
}
export function bellBearing(state) {
  let target = null, best = Infinity;
  for (const bell of state.world.bells) if (!bell.repaired) { const d = distance(bell, state.player); if (d < best) { best = d; target = bell; } }
  if (!target) return { target: null, text: 'All bells lit · survive until dawn' };
  const angle = Math.atan2(target.y - state.player.y, target.x - state.player.x);
  const compass = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][(Math.round(angle / (Math.PI / 4)) + 8) % 8];
  return { target, text: `${target.name} · ${compass}`, distance: best };
}
function segmentDistance(p, x, y, nx, ny) {
  const dx = nx - x, dy = ny - y, length = dx * dx + dy * dy;
  const t = length ? clamp(((p.x - x) * dx + (p.y - y) * dy) / length, 0, 1) : 0;
  return Math.hypot(p.x - x - dx * t, p.y - y - dy * t);
}
export function dangerSignal(state) {
  const quiet = { level: 'none', label: '', detail: '', edge: 0 };
  if (state.mode !== 'playing') return quiet;
  const p = state.player, critical = p.health <= 25;
  const roof = state.buildings.some(b => b.kind === 'shelter' && distance(b, p) < 58);
  let label = '', detail = '';
  for (const h of state.hazards || []) {
    if (h.kind === 'spore' && !roof && distance(h, p) < h.radius + 12) { label = 'Leave the spore circle'; detail = 'Move clear, flare, or take cover'; break; }
    if (h.kind === 'shock' && !h.struck && distance(h, p) < h.radius + ATTACKS.brute.band + 12) { label = 'Shockwave incoming'; detail = 'Space + move to dodge the ring'; break; }
  }
  if (!label) for (const e of state.enemies) {
    if (e.health <= 0 || !['windup', 'charge', 'leap'].includes(e.state)) continue;
    if (e.kind === 'brute' && distance(e, p) < ATTACKS.brute.radius + ATTACKS.brute.band + 18) { label = 'Bellower is striking'; detail = 'Space + move beyond the marked ring'; break; }
    if (e.kind === 'spitter' && !roof && Math.hypot(e.targetX - p.x, e.targetY - p.y) < 72) { label = 'Spores overhead'; detail = 'Leave the marked landing circle'; break; }
    const attack = ATTACKS[e.kind];
    if (attack && e.kind !== 'brute') {
      const reach = attack.speed * (e.state === 'windup' ? attack.duration : Math.max(0, e.timer));
      if (segmentDistance(p, e.x, e.y, e.x + Math.cos(e.angle) * reach, e.y + Math.sin(e.angle) * reach) < attack.radius + 18) { label = 'A rush is coming'; detail = 'Space + move across the marked lane'; break; }
    }
  }
  if (label) return { level: critical ? 'critical' : 'danger', label, detail, edge: critical ? .8 : .55 };
  if (critical) return { level: 'critical', label: 'Health is low', detail: 'Eat a roast · find fire and room to recover', edge: .55 };
  const exposed = state.enemies.find(e => e.health > 0 && e.kind === 'brute' && e.cracked > 0 && distance(e, p) <= 205);
  if (exposed) return { level: 'opportunity', label: 'Heart exposed', detail: state.selectedBuild >= 0 ? 'Q to cancel plan · Q again to flare' : p.lantern >= 12 ? p.flare > 0 ? 'Lantern recovering' : 'Q / right-click · flare now' : state.inventory.amber > 0 ? 'R to refill, then flare' : 'No light · keep clear and find amber', edge: 0 };
  if (state.events.some(e => e.type === 'damage' && state.time - e.at < .5)) return { level: 'danger', label: 'Hit! Keep moving', detail: 'Make space before your next action', edge: .45 };
  return quiet;
}
