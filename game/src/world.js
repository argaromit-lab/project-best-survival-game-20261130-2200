import { WORLD, clamp, distance, randomGenerator, smooth } from './config.js';

export function createFen(seed = 73421) {
  const random = randomGenerator(seed);
  const islands = [
    { x: 1280, y: 1240, rx: 325, ry: 245, phase: 1.4, name: 'Cinder Rest' },
    { x: 635, y: 1070, rx: 258, ry: 215, phase: 3.8, name: 'The Root Choir' },
    { x: 1230, y: 570, rx: 270, ry: 215, phase: 2.2, name: 'Drowned Observatory' },
    { x: 1900, y: 1040, rx: 270, ry: 230, phase: 0.5, name: 'Mothwake Grove' },
    { x: 900, y: 1560, rx: 220, ry: 165, phase: 5.7, name: 'South Shoal' },
    { x: 1755, y: 1580, rx: 230, ry: 150, phase: 4.2, name: 'Whalebone Reach' },
    { x: 690, y: 550, rx: 165, ry: 115, phase: 6.1, name: 'The Small Silence' },
    { x: 1880, y: 485, rx: 185, ry: 145, phase: 0.7, name: 'Amber Hook' },
  ];
  const shoals = [
    { x: 943, y: 1160, rx: 240, ry: 78, angle: -.25 },
    { x: 1260, y: 904, rx: 82, ry: 240, angle: 0 },
    { x: 1595, y: 1160, rx: 238, ry: 80, angle: -.3 },
    { x: 1080, y: 1440, rx: 200, ry: 68, angle: -.65 },
    { x: 1500, y: 1480, rx: 250, ry: 65, angle: .5 },
  ];
  const bells = [
    { id: 'root', x: 600, y: 1020, name: 'Root Choir', repaired: false, progress: 0 },
    { id: 'star', x: 1210, y: 520, name: 'Star Watch', repaired: false, progress: 0 },
    { id: 'moth', x: 1910, y: 985, name: 'Mothwake', repaired: false, progress: 0 },
  ];
  const world = { seed, islands, shoals, bells, resources: [], decorations: [] };
  function resource(kind, x, y, amount = 5) {
    world.resources.push({ id: `r${world.resources.length}`, kind, x, y, amount, initial: amount, regrow: 0, variation: random(), progress: 0 });
  }
  // A readable first encounter, not a random roll that can strand a new player.
  resource('wood', 1180, 1255, 8); resource('reed', 1380, 1280, 8);
  resource('bulb', 1200, 1345, 6); resource('amber', 1405, 1125, 5);
  resource('wood', 1320, 1370, 7); resource('reed', 1105, 1175, 8);
  for (let i = 0; i < 150; i++) {
    const island = islands[i % islands.length];
    const angle = random() * Math.PI * 2;
    const radius = .27 + random() * .65;
    const x = island.x + Math.cos(angle) * island.rx * radius;
    const y = island.y + Math.sin(angle) * island.ry * radius;
    if (distance({ x, y }, { x: 1280, y: 1240 }) < 170 || bells.some(b => distance(b, { x, y }) < 80)) continue;
    const kind = ['reed', 'wood', 'bulb', 'reed', 'amber'][Math.floor(random() * 5)];
    if (!world.resources.some(r => distance(r, { x, y }) < 47)) resource(kind, x, y, kind === 'amber' ? 3 : 5 + Math.floor(random() * 3));
  }
  for (let i = 0; i < 610; i++) {
    const island = islands[i % islands.length];
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * .98;
    const x = island.x + Math.cos(angle) * island.rx * radius;
    const y = island.y + Math.sin(angle) * island.ry * radius;
    const clear = distance({ x, y }, { x: 1280, y: 1240 }) < 205 || bells.some(b => distance(b, { x, y }) < 105 || (Math.abs(x - b.x) < 130 && y > b.y - 40 && y < b.y + 235));
    const kind = clear ? 'grass' : random() < .11 ? 'tree' : random() < .15 ? 'rock' : 'grass';
    world.decorations.push({ x, y, kind, scale: .65 + random() * .75, variation: random(), angle: random() * 6.28 });
  }
  return world;
}

export function radialShape(island, angle) {
  return 1 + .07 * Math.sin(angle * 3 + island.phase) + .045 * Math.sin(angle * 7 - island.phase * 2) + .025 * Math.cos(angle * 11);
}
export function groundHeight(world, x, y) {
  let height = -.5;
  for (const island of world.islands) {
    const dx = (x - island.x) / island.rx, dy = (y - island.y) / island.ry;
    const radius = Math.hypot(dx, dy) / radialShape(island, Math.atan2(dy, dx));
    height = Math.max(height, 1 - radius * radius);
  }
  for (const shoal of world.shoals) {
    const dx = x - shoal.x, dy = y - shoal.y, c = Math.cos(shoal.angle), s = Math.sin(shoal.angle);
    const radius = Math.hypot((dx * c + dy * s) / shoal.rx, (-dx * s + dy * c) / shoal.ry);
    height = Math.max(height, .37 - radius * radius * .32);
  }
  return height;
}
export function tideAt(time) {
  const phase = (time % WORLD.cycle) / WORLD.cycle;
  const darkness = smooth(.59, .74, phase) * (1 - smooth(.94, 1, phase));
  return { phase, day: 1 + Math.floor(time / WORLD.cycle), level: .12 + .64 * (.5 + .5 * Math.sin((phase - .46) * Math.PI * 2)), darkness,
    label: phase < .5 ? 'DAYLIGHT' : phase < .7 ? 'DUSK' : phase < .94 ? 'NIGHTFALL' : 'DAWNBREAK',
    rising: Math.cos((phase - .46) * Math.PI * 2) > 0 };
}
export function isRaised(state, x, y) {
  return state.buildings.some(b => (b.kind === 'walk' && Math.abs(b.x - x) < 48 && Math.abs(b.y - y) < 34) || (b.kind === 'shelter' && distance(b, { x, y }) < 42));
}
export function isFlooded(state, x, y) {
  return !isRaised(state, x, y) && groundHeight(state.world, x, y) < state.tide.level;
}
export function fireNear(state, point, radius = 145) {
  return state.buildings.find(b => b.kind === 'fire' && b.fuel > 0 && distance(b, point) < radius);
}
export function shelterNear(state, point) {
  return state.buildings.find(b => b.kind === 'shelter' && distance(b, point) < 66);
}
export function nearestResource(state, radius = 77) {
  let target = null, best = radius;
  for (const resource of state.world.resources) {
    const d = distance(resource, state.player);
    if (resource.amount > 0 && d < best) { target = resource; best = d; }
  }
  return target;
}
export function nearestBell(state, radius = 83) {
  return state.world.bells.find(b => !b.repaired && distance(b, state.player) < radius);
}
export function regionAt(state) {
  let nearest = state.world.islands[0], best = Infinity;
  for (const island of state.world.islands) { const d = distance(island, state.player); if (d < best) { best = d; nearest = island; } }
  return nearest.name;
}
