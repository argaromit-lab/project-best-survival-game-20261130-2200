import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurvival, placeStructure, stepSurvival } from '../game/src/survival.js';
import { carried, WORLD } from '../game/src/config.js';
import { createFen, isFlooded, tideAt } from '../game/src/world.js';
import { createThreat, repelThreats, stepThreats } from '../game/src/threats.js';

const run = (s, seconds, input = {}) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) stepSurvival(s, typeof input === 'function' ? input(i) : input); };
const fresh = () => createSurvival(73421, 'playing');

test('seeded fen generation and resources are reproducible', () => {
  assert.deepEqual(createFen(73), createFen(73));
  assert.notDeepEqual(createFen(73).resources, createFen(74).resources);
});
test('movement is normalized and a paused world freezes', () => {
  const a = fresh(), b = fresh();
  run(a, .5, { moveX: 1 }); run(b, .5, { moveX: 1, moveY: 1 });
  assert.ok(Math.abs(Math.hypot(a.player.x - 1280, a.player.y - 1255) - Math.hypot(b.player.x - 1280, b.player.y - 1255)) < .001);
  a.mode = 'paused'; const before = JSON.stringify(a); run(a, 1, { moveX: 1, work: true }); assert.equal(JSON.stringify(a), before);
});
test('gathering has a source, cap, and finite resource stock', () => {
  const s = fresh(); s.player.x = 1180; s.player.y = 1255;
  const source = s.world.resources[0], before = source.amount;
  run(s, .9, { work: true }); assert.equal(s.inventory.wood, 4); assert.equal(source.amount, before - 2);
  s.inventory.wood = WORLD.capacity - 3; run(s, 6, { work: true }); assert.ok(carried(s.inventory) <= WORLD.capacity);
});
test('build costs are atomic; invalid and repeated placements spend nothing', () => {
  const s = fresh(); s.inventory.wood = 12; s.inventory.reed = 12; s.selectedBuild = 0;
  assert.equal(placeStructure(s, 1390, 1360), true); assert.equal(s.inventory.wood, 10); assert.equal(s.inventory.reed, 10); assert.equal(s.stats.built, 1);
  assert.equal(placeStructure(s, 1390, 1360), false); assert.equal(s.inventory.wood, 10);
  assert.equal(placeStructure(s, 2000, 1900), false); assert.equal(s.inventory.reed, 10);
});
test('a built reedwalk changes a flooded crossing into dry traversable ground', () => {
  const s = fresh(); s.player.x = 1000; s.player.y = 1152; s.tide = { ...tideAt(120), level: .74 }; s.selectedBuild = 0;
  s.inventory.wood = 10; s.inventory.reed = 10;
  assert.equal(isFlooded(s, 1024, 1152), true);
  assert.equal(placeStructure(s, 1024, 1152), true);
  assert.equal(isFlooded(s, 1024, 1152), false);
  assert.equal(isFlooded(s, 1024, 1190), true);
});
test('water exposure has consequences and fire restores warmth', () => {
  const s = fresh(); s.enemies = []; s.player.x = 100; s.player.y = 100;
  run(s, 5); assert.ok(s.player.warmth < 80); assert.ok(s.player.hunger < 86);
  s.player.x = 1270; s.player.y = 1160; const warmth = s.player.warmth; run(s, 3); assert.ok(s.player.warmth > warmth);
});
test('cooking spends a real bulb and fire fuel; eating gives different outcomes', () => {
  const cooked = fresh(), raw = fresh(); cooked.player.x = 1270; cooked.player.y = 1160;
  cooked.player.hunger = raw.player.hunger = 30; cooked.player.warmth = raw.player.warmth = 50;
  stepSurvival(cooked, { cook: true }); assert.equal(cooked.inventory.bulb, 0); assert.equal(cooked.inventory.meal, 1);
  stepSurvival(cooked, { eat: true }); stepSurvival(raw, { eat: true });
  assert.ok(cooked.player.hunger > raw.player.hunger + 18); assert.ok(cooked.player.warmth > raw.player.warmth + 20);
});
test('day and night change the tide and darkness independently of render frames', () => {
  const low = tideAt(WORLD.cycle * .21), night = tideAt(WORLD.cycle * .78);
  assert.ok(low.level < .15); assert.ok(night.level > .6); assert.equal(low.darkness, 0); assert.equal(night.darkness, 1);
});
test('flare consumes light, repels nearby enemies, and cannot be free-spammed', () => {
  const s = fresh(); s.enemies = [createThreat('mudling', 1370, 1255, 9)];
  stepSurvival(s, { flare: true }); assert.equal(s.stats.flares, 1); assert.equal(s.enemies[0].state, 'flee');
  const charge = s.player.lantern; stepSurvival(s, { flare: true }); assert.ok(s.player.lantern > charge - .1); assert.equal(s.stats.flares, 1);
  s.player.lantern = 3; run(s, 1); stepSurvival(s, { flare: true }); assert.equal(s.stats.flares, 1);
});
test('mudling telegraph locks its target and fire makes it retreat', () => {
  const s = fresh(); s.buildings = []; s.enemies = [createThreat('mudling', s.player.x + 70, s.player.y, 9)];
  stepThreats(s, 1 / 60); assert.equal(s.enemies[0].state, 'windup'); const targetX = s.enemies[0].targetX;
  s.player.x -= 60; for (let i = 0; i < 30; i++) stepThreats(s, 1 / 60); assert.equal(s.enemies[0].targetX, targetX);
  const safe = fresh(); safe.enemies = [createThreat('mudling', 1300, 1160, 8)]; safe.enemies[0].state = 'charge'; stepThreats(safe, 1 / 60); assert.equal(safe.enemies[0].state, 'warded');
});
test('snares catch mudlings once and leave gatherable amber', () => {
  const s = fresh(); s.buildings.push({ kind: 'snare', x: 1450, y: 1300, armed: true }); s.enemies = [createThreat('mudling', 1450, 1300, 9)];
  stepThreats(s, 1 / 60); assert.equal(s.enemies[0].health, 0); assert.equal(s.stats.trapped, 1); assert.equal(s.world.resources.at(-1).kind, 'amber');
  stepThreats(s, 1 / 60); assert.equal(s.stats.trapped, 1);
});
test('a hushwing follows and drains a lit brazier', () => {
  const s = fresh(); s.tide.darkness = 1; s.player.x = 1600; s.player.y = 1300; s.player.lantern = 0;
  s.enemies = [createThreat('moth', 1272, 1160, 9)]; const fuel = s.buildings[0].fuel;
  stepThreats(s, .1); assert.ok(s.buildings[0].fuel < fuel); assert.equal(s.enemies[0].state, 'siphon');
});
test('repair is paid once and the final goal waits for the following dawn', () => {
  const s = fresh(); s.enemies = []; s.player.x = 600; s.player.y = 1020; s.inventory.wood = 4; s.inventory.amber = 3;
  run(s, 2.5, { work: true }); assert.equal(s.stats.bells, 1); assert.equal(s.inventory.amber, 0); run(s, 3, { work: true }); assert.equal(s.stats.bells, 1);
  s.winDawn = 1; s.director.finalHuntAt = WORLD.cycle - 30; s.time = WORLD.cycle - .02; run(s, .1); assert.equal(s.mode, 'won');
});
test('starvation causes failure and a new run resets all authoritative counters', () => {
  const s = fresh(); s.player.hunger = 0; s.player.health = .01; s.enemies = []; s.buildings = [];
  run(s, 1); assert.equal(s.mode, 'lost'); const next = fresh(); assert.equal(next.stats.bells, 0); assert.equal(next.stats.built, 0); assert.equal(next.player.health, 100);
});
test('same seed and intents replay exactly; sampled worlds retain finite bounded state', () => {
  const a = fresh(), b = fresh();
  const input = i => ({ moveX: Math.sin(i / 90) > 0 ? 1 : -1, moveY: Math.cos(i / 140) > 0 ? 1 : -1, sprint: i % 120 < 20, flare: i % 171 === 0 });
  run(a, 15, input); run(b, 15, input); assert.deepEqual(a.player, b.player); assert.deepEqual(a.enemies, b.enemies); assert.deepEqual(a.inventory, b.inventory);
  for (let seed = 1; seed <= 12; seed++) {
    const s = createSurvival(seed, 'playing'); run(s, 5, input);
    assert.ok(Number.isFinite(s.player.x) && Number.isFinite(s.player.y));
    for (const key of ['health', 'hunger', 'warmth', 'stamina', 'lantern']) assert.ok(s.player[key] >= 0 && s.player[key] <= 100);
    assert.ok(carried(s.inventory) <= WORLD.capacity);
  }
});
