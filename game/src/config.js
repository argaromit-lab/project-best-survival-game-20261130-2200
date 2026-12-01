export const WORLD = { width: 2600, height: 2100, cycle: 170, capacity: 36 };
export const ITEMS = {
  wood: { name: 'Driftwood', short: 'WOOD', color: '#cc9a65' },
  reed: { name: 'Marsh reed', short: 'REEDS', color: '#a7bd76' },
  bulb: { name: 'Brine bulb', short: 'BULBS', color: '#e3a079' },
  amber: { name: 'Sun amber', short: 'AMBER', color: '#ffc36a' },
  meal: { name: 'Roasted bulb', short: 'ROAST', color: '#f4cb80' },
};
export const RECIPES = [
  { id: 'walk', name: 'Reedwalk', key: '1', cost: { wood: 2, reed: 2 }, description: 'An elevated crossing. Keeps your feet above any tide.', radius: 49 },
  { id: 'fire', name: 'Stilt brazier', key: '2', cost: { wood: 4, amber: 1 }, description: 'Warmth, cooking and a circle that mudlings fear. Burns wood.', radius: 24 },
  { id: 'shelter', name: 'Reed shelter', key: '3', cost: { wood: 5, reed: 4 }, description: 'A dry refuge. Slows hunger and shelters you from storm chill.', radius: 40 },
  { id: 'snare', name: 'Tide snare', key: '4', cost: { wood: 1, reed: 3 }, description: 'Traps a charging mudling. Recover sun amber from its shell.', radius: 28 },
];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function randomGenerator(seed) {
  let value = seed >>> 0;
  return () => { value += 0x6D2B79F5; let t = value; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const carried = inventory => Object.values(inventory).reduce((a, b) => a + b, 0);
export const canAfford = (inventory, cost) => Object.entries(cost).every(([item, n]) => inventory[item] >= n);
export function pay(inventory, cost) { for (const [item, n] of Object.entries(cost)) inventory[item] -= n; }
export function emit(state, type, x, y, detail = {}) {
  state.events.push({ type, x, y, at: state.time, ...detail });
  if (state.events.length > 100) state.events.shift();
}
