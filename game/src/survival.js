import { WORLD, RECIPES, ITEMS, canAfford, carried, clamp, distance, emit, pay, randomGenerator } from './config.js';
import { createFen, fireNear, groundHeight, isFlooded, nearestBell, nearestResource, shelterNear, tideAt } from './world.js';
import { createThreat, createDirector, repelThreats, stepThreats } from './threats.js';

export function createSurvival(seed = 73421, mode = 'title') {
  return {
    mode, seed, time: 20, elapsed: 0, tick: 0, random: randomGenerator(seed + 1), world: createFen(seed), tide: tideAt(20),
    player: { x: 1280, y: 1255, vx: 0, vy: 0, facing: 1, health: 100, hunger: 86, warmth: 88, stamina: 100, lantern: 80, invulnerable: 0, dash: 0, flare: 0, gather: 0, stepping: 0, wet: false, waterDepth: 0 },
    inventory: { wood: 2, reed: 1, bulb: 1, amber: 1, meal: 0 },
    buildings: [{ id: 0, kind: 'fire', x: 1270, y: 1160, fuel: 135, initial: true, health: 100 }],
    enemies: [createThreat('mudling', 1600, 1230, 0), createThreat('mudling', 910, 1020, 1), createThreat('skitter', 1280, 710, 2), createThreat('mudling', 1900, 1205, 3), createThreat('skitter', 1710, 1510, 4), createThreat('spitter', 1830, 960, 5), createThreat('brute', 630, 820, 6)],
    nextEnemy: 7, spawnTimer: 8, nextBuilding: 1, selectedBuild: -1, placement: null,
    director: createDirector(), hazards: [], nextHazard: 0, seenThreats: {},
    weather: { storm: 0 }, stats: { gathered: 0, built: 0, bells: 0, flares: 0, trapped: 0, cooked: 0, hits: 0, distance: 0, defeated: 0, waves: 0 },
    events: [], message: 'Gather wood and reeds near the fire. Hold E to work.', messageUntil: 9,
    interaction: null, winDawn: null, tutorial: 0, cause: '',
  };
}
export function notify(state, message, seconds = 4) { state.message = message; state.messageUntil = state.elapsed + seconds; }
export function addItem(state, kind, count, x, y) {
  const room = WORLD.capacity - carried(state.inventory);
  const gain = Math.min(room, count);
  if (gain <= 0) { notify(state, 'Satchel full. Shift-click an inventory item to discard one.'); return 0; }
  state.inventory[kind] += gain; state.stats.gathered += gain;
  emit(state, 'gather', x, y, { kind, amount: gain });
  return gain;
}
export function placeStructure(state, x, y) {
  const recipe = RECIPES[state.selectedBuild];
  if (!recipe || state.mode !== 'playing') return false;
  const snapped = { x: Math.round(x / 32) * 32, y: Math.round(y / 32) * 32 };
  const reason = placementReason(state, recipe, snapped.x, snapped.y);
  if (reason) { notify(state, reason); emit(state, 'deny', snapped.x, snapped.y); return false; }
  pay(state.inventory, recipe.cost);
  const building = { id: state.nextBuilding++, kind: recipe.id, x: snapped.x, y: snapped.y, fuel: recipe.id === 'fire' ? 110 : 0, armed: recipe.id === 'snare', health: 100 };
  state.buildings.push(building); state.stats.built++;
  emit(state, 'build', building.x, building.y, { kind: recipe.id });
  notify(state, `${recipe.name} built. ${recipe.id === 'walk' ? 'The tide cannot take this crossing.' : recipe.id === 'fire' ? 'Hold E beside it to add wood. C to cook.' : recipe.id === 'snare' ? 'Lead a mudling across it.' : 'A little shelter from a very large sea.'}`);
  return true;
}
export function placementReason(state, recipe, x, y) {
  if (!canAfford(state.inventory, recipe.cost)) return 'Not enough materials. Gather or choose another plan.';
  if (distance(state.player, { x, y }) > 178) return 'Too far to build. Move closer.';
  if (x < 50 || y < 50 || x > WORLD.width - 50 || y > WORLD.height - 50) return 'Beyond the fen.';
  if (state.buildings.length >= 80) return 'The fen holds enough structures. Tend the ones you have.';
  if (state.world.bells.some(b => distance(b, { x, y }) < 62)) return 'Leave room around the tide bell.';
  if (state.buildings.some(b => distance(b, { x, y }) < (recipe.id === 'walk' && b.kind === 'walk' ? 44 : 56))) return 'Another structure is too close.';
  if (recipe.id !== 'walk' && groundHeight(state.world, x, y) < .18) return 'Find a shoal for the stilts. Reedwalks can cross open water.';
  return '';
}
function consumeFood(state) {
  const p = state.player;
  if (p.hunger > 96 && p.health > 96) { notify(state, 'Save your food. You are full.'); return; }
  const cooked = state.inventory.meal > 0;
  if (!cooked && state.inventory.bulb === 0) { notify(state, 'No food. Gather the pink brine bulbs.'); return; }
  state.inventory[cooked ? 'meal' : 'bulb']--;
  p.hunger = Math.min(100, p.hunger + (cooked ? 43 : 24));
  p.health = Math.min(100, p.health + (cooked ? 8 : 0));
  p.warmth = clamp(p.warmth + (cooked ? 14 : -9), 0, 100);
  emit(state, 'eat', p.x, p.y, { cooked });
  notify(state, cooked ? 'Roasted bulb: fed, warmed, and a little less alone.' : 'Brine bulb eaten. Food +24, warmth −9. Roast the next one.');
}
function cookFood(state) {
  if (!fireNear(state, state.player, 113)) { notify(state, 'Get close to a lit brazier to cook.'); return; }
  if (!state.inventory.bulb) { notify(state, 'Gather pink brine bulbs first.'); return; }
  state.inventory.bulb--; state.inventory.meal++; state.stats.cooked++;
  const fire = fireNear(state, state.player, 113); fire.fuel = Math.max(0, fire.fuel - 4);
  emit(state, 'cook', fire.x, fire.y); notify(state, 'One bulb roasted. F to eat: +43 food, +14 warmth, +8 health.');
}
function chargeLantern(state) {
  if (state.player.lantern > 82) { notify(state, 'Your lantern still holds plenty of light.'); return; }
  if (!state.inventory.amber) { notify(state, 'Gather golden sun amber to refill your lantern.'); return; }
  state.inventory.amber--; state.player.lantern = Math.min(100, state.player.lantern + 58);
  emit(state, 'refill', state.player.x, state.player.y); notify(state, 'Sun amber consumed. Lantern +58.');
}
function workInteraction(state, input, dt) {
  const p = state.player;
  const bell = nearestBell(state);
  const resource = nearestResource(state);
  const fire = state.buildings.find(b => b.kind === 'fire' && distance(b, p) < 72);
  const walking = Math.hypot(p.vx, p.vy) > 20;
  if (!input.work || walking || state.selectedBuild >= 0) { p.gather = 0; state.interaction = null; return; }
  if (bell) {
    if (!canAfford(state.inventory, { wood: 4, amber: 3 })) { if (input.workPressed) notify(state, 'To rekindle this bell: 4 driftwood + 3 sun amber.'); p.gather = 0; return; }
    p.gather += dt; state.interaction = { kind: 'bell', name: `Rekindling ${bell.name}`, progress: p.gather / 2.4, x: bell.x, y: bell.y };
    if (p.gather >= 2.4) {
      pay(state.inventory, { wood: 4, amber: 3 }); bell.repaired = true; state.stats.bells++;
      p.gather = 0; emit(state, 'bell', bell.x, bell.y, { name: bell.name });
      if (state.stats.bells === 3) { state.winDawn = Math.ceil((state.time + 31) / WORLD.cycle); notify(state, 'All three bells are singing. Face the last hunt, then survive until dawn.', 8); }
      else notify(state, `${bell.name} rekindled. ${state.stats.bells} of 3 bells singing.`, 6);
    }
  } else if (resource) {
    if (carried(state.inventory) >= WORLD.capacity) { if (input.workPressed) notify(state, 'Satchel full. Shift-click an inventory item to discard one.'); return; }
    p.gather += dt;
    const duration = resource.kind === 'amber' ? 1.25 : .82;
    state.interaction = { kind: resource.kind, name: `Gathering ${ITEMS[resource.kind].name.toLowerCase()}`, progress: p.gather / duration, x: resource.x, y: resource.y };
    if (p.gather >= duration) {
      const gain = addItem(state, resource.kind, Math.min(resource.kind === 'amber' ? 1 : 2, resource.amount), resource.x, resource.y);
      resource.amount -= gain; resource.regrow = 80; p.gather = 0;
      p.stamina = Math.max(0, p.stamina - 3);
      if (state.tutorial === 0) { state.tutorial = 1; notify(state, 'Press 1 for a reedwalk. Click the ground to build. Right-click to cancel.'); }
    }
  } else if (fire) {
    p.gather += dt; state.interaction = { kind: 'fuel', name: 'Tending the fire', progress: p.gather / .75, x: fire.x, y: fire.y };
    if (p.gather >= .75) {
      p.gather = 0;
      if (fire.fuel > 175) { notify(state, 'The brazier is already well fed.'); return; }
      if (!state.inventory.wood) { notify(state, 'No driftwood left to feed the fire.'); return; }
      state.inventory.wood--; fire.fuel = Math.min(210, fire.fuel + 45);
      emit(state, 'fuel', fire.x, fire.y); notify(state, 'One driftwood burned. Fire +45 seconds.');
    }
  } else { p.gather = 0; state.interaction = null; }
}

export function stepSurvival(state, input = {}, dt = 1 / 60) {
  if (state.mode !== 'playing') return;
  dt = clamp(dt, 0, .05);
  state.time += dt; state.elapsed += dt; state.tick++;
  const oldDay = state.tide.day;
  state.tide = tideAt(state.time);
  const p = state.player;
  state.weather.storm = state.tide.darkness * (state.stats.bells >= 2 || state.tide.day >= 3 ? 1 : .15);
  if (state.winDawn !== null && Math.floor(state.time / WORLD.cycle) >= state.winDawn && state.director.finalHuntAt !== null && state.time >= state.director.finalHuntAt + 24) { state.mode = 'won'; emit(state, 'win', p.x, p.y); return; }
  if (state.tide.day !== oldDay) { notify(state, `Dawn ${state.tide.day}. The fen gives back what it took.`, 6); emit(state, 'dawn', p.x, p.y); }
  p.invulnerable = Math.max(0, p.invulnerable - dt); p.flare = Math.max(0, p.flare - dt);
  p.dash = Math.max(0, p.dash - dt);
  if (Number.isInteger(input.selectBuild)) state.selectedBuild = state.selectedBuild === input.selectBuild ? -1 : input.selectBuild;
  if (input.cancel) state.selectedBuild = -1;
  if (Object.hasOwn(ITEMS, input.discard) && state.inventory[input.discard] > 0) {
    state.inventory[input.discard]--;
    notify(state, `One ${ITEMS[input.discard].name.toLowerCase()} discarded. Space for what matters next.`);
    emit(state, 'discard', p.x, p.y, { kind: input.discard });
  }
  if (input.eat) consumeFood(state);
  if (input.cook) cookFood(state);
  if (input.refill) chargeLantern(state);
  if (input.place) placeStructure(state, input.place.x, input.place.y);
  if (input.flare && state.selectedBuild < 0 && p.flare === 0) {
    if (p.lantern >= 12) {
      p.lantern -= 12; p.flare = .65; state.stats.flares++;
      const repelled = repelThreats(state, p, 205);
      emit(state, 'flare', p.x, p.y, { repelled });
      if (repelled) notify(state, 'The dark recoils. Move while it remembers the light.');
    } else notify(state, 'Too little lantern light. R burns one amber to refill.');
  }
  let dx = input.moveX || 0, dy = input.moveY || 0;
  const length = Math.hypot(dx, dy);
  if (length > 1) { dx /= length; dy /= length; }
  p.wet = isFlooded(state, p.x, p.y);
  p.waterDepth = p.wet ? Math.max(0, state.tide.level - groundHeight(state.world, p.x, p.y)) : 0;
  const tidePressure = clamp((state.tide.level - .28) / .42, 0, 1);
  const deep = clamp(p.waterDepth / .65, 0, 1);
  const running = input.sprint && p.stamina > 2 && length > 0;
  if (input.dash && p.stamina >= 24 && length > 0 && p.dash === 0) { p.dash = .22; p.invulnerable = Math.max(p.invulnerable, .26); p.stamina -= 24; emit(state, 'dash', p.x, p.y); }
  const speed = p.dash > 0 ? 380 : (running ? 180 : 119) * (p.wet ? .67 - .2 * tidePressure * deep : 1) * (p.warmth < 15 ? .82 : 1);
  p.vx = dx * speed; p.vy = dy * speed;
  const oldX = p.x, oldY = p.y;
  p.x = clamp(p.x + p.vx * dt, 45, WORLD.width - 45); p.y = clamp(p.y + p.vy * dt, 45, WORLD.height - 45);
  state.stats.distance += Math.hypot(p.x - oldX, p.y - oldY);
  if (dx) p.facing = dx > 0 ? 1 : -1;
  p.stepping += Math.hypot(p.vx, p.vy) * dt * .065;
  p.stamina = clamp(p.stamina + (running ? -15 : p.wet && length ? 2 - 8 * tidePressure * deep : 17) * dt, 0, 100);
  const fire = fireNear(state, p), shelter = shelterNear(state, p);
  const chill = (p.wet ? 2.1 + tidePressure * (2.3 + 1.3 * deep) : .11 + state.tide.darkness * .44) + state.weather.storm * (shelter ? .1 : 1.05);
  p.warmth = clamp(p.warmth + (fire ? 4.7 : shelter ? .75 - chill * .12 : -chill) * dt, 0, 100);
  p.hunger = clamp(p.hunger - (.16 + (running ? .1 : 0) + (p.warmth < 30 ? .14 : 0)) * (shelter ? .6 : 1) * dt, 0, 100);
  p.lantern = Math.max(0, p.lantern - (state.tide.darkness > .3 ? .19 : .015) * dt);
  if (p.hunger <= 0) { p.health = Math.max(0, p.health - 2.9 * dt); state.cause = 'The fen outlasted your provisions.'; }
  if (p.warmth <= 0) { p.health = Math.max(0, p.health - 3.6 * dt); state.cause = 'The cold finally found your heart.'; }
  if (fire && p.hunger > 55 && p.warmth > 65) p.health = Math.min(100, p.health + .55 * dt);
  for (const building of state.buildings) if (building.kind === 'fire') building.fuel = Math.max(0, building.fuel - dt * (1 + state.weather.storm * .25));
  for (const resource of state.world.resources) {
    if (resource.amount > 0 || resource.initial === 0) continue;
    resource.regrow -= dt;
    if (resource.regrow <= 0 && state.tide.darkness < .2) resource.amount = resource.initial;
  }
  workInteraction(state, input, dt);
  stepThreats(state, dt);
   if (p.health <= 0) { state.mode = 'lost'; emit(state, 'death', p.x, p.y); }
}
