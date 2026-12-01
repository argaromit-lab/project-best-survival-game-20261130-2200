import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurvival, stepSurvival } from '../game/src/survival.js';
import { ATTACKS, createThreat, repelThreats, spawnHunt, stepThreats, THREAT_TYPES } from '../game/src/threats.js';
import { WORLD } from '../game/src/config.js';

function fixture(kind, dx = 90) {
  const s = createSurvival(73421, 'playing'); s.buildings = []; s.enemies = [createThreat(kind, s.player.x + dx, s.player.y, 99)];
  s.director.timer = 1e6; return s;
}
function tick(s, seconds) { for (let i = 0; i < Math.ceil(seconds * 60); i++) { s.player.invulnerable = Math.max(0, s.player.invulnerable - 1 / 60); stepThreats(s, 1 / 60); } }

test('five roles have distinct stats; invalid kinds fail explicitly', () => {
  assert.equal(Object.keys(THREAT_TYPES).length, 5); assert.throws(() => createThreat('missing', 0, 0, 0));
  const s = createSurvival(); assert.ok(s.enemies.some(e => e.kind === 'brute')); assert.equal(s.enemies.length, 7);
});
test('reedstalker locks its leap target and a sidestep avoids damage', () => {
  const stay = fixture('skitter'), dodge = fixture('skitter');
  tick(stay, .02); tick(dodge, .02); assert.equal(stay.enemies[0].state, 'windup');
  const target = dodge.enemies[0].targetY; dodge.player.y += 100;
  tick(stay, 1.3); tick(dodge, 1.3);
  assert.equal(dodge.enemies[0].targetY, target); assert.ok(stay.player.health < 100); assert.equal(dodge.player.health, 100);
});
test('sporeback locks a blast zone, leaving it prevents damage', () => {
  const stay = fixture('spitter', 240), leave = fixture('spitter', 240);
  tick(stay, .02); tick(leave, .02); assert.equal(stay.enemies[0].state, 'windup');
  leave.player.y += 130; tick(stay, 2.2); tick(leave, 2.2);
  assert.ok(stay.hazards.length); assert.ok(stay.player.health < 100); assert.equal(leave.player.health, 100);
});
test('shelter blocks spores while a flare clears their remaining lifetime', () => {
  const s = fixture('spitter', 240); s.buildings = [{ kind: 'shelter', x: s.player.x, y: s.player.y }];
  tick(s, 2.2); assert.equal(s.player.health, 100); assert.ok(s.hazards.length);
  repelThreats(s, s.player, 205); tick(s, .02); assert.equal(s.hazards.length, 0);
});
test('bellower armor blocks blind flare spam, recovery exposes its heart', () => {
  const s = fixture('brute'); const e = s.enemies[0];
  repelThreats(s, s.player, 205); assert.equal(e.health, 4); assert.equal(e.state, 'stagger');
  e.state = 'recover'; e.timer = 2; e.cracked = 2;
  repelThreats(s, s.player, 205); assert.equal(e.health, 3); assert.equal(e.state, 'flee');
});
test('bellower shockwave has a long tell and moving beyond its radius avoids damage', () => {
  const stay = fixture('brute', 90), escape = fixture('brute', 90);
  tick(stay, .02); tick(escape, .02); assert.equal(stay.enemies[0].windupDuration, 1.25);
  escape.player.x -= 200; tick(stay, 2.1); tick(escape, 2.1);
  assert.ok(stay.player.health < 100); assert.equal(escape.player.health, 100); assert.ok(stay.enemies[0].cracked > 0);
});
test('a snare breaks heavy armor, two snares kill once without duplicate loot', () => {
  const s = fixture('brute'); const e = s.enemies[0];
  s.buildings.push({ kind: 'snare', x: e.x, y: e.y, armed: true }); tick(s, .02);
  assert.equal(e.health, 2); assert.equal(e.state, 'recover'); assert.ok(e.cracked > 0);
  s.buildings.push({ kind: 'snare', x: e.x, y: e.y, armed: true }); tick(s, .02);
  assert.equal(e.health, 0); assert.equal(s.stats.defeated, 1); assert.equal(s.stats.trapped, 2);
  tick(s, 1); assert.equal(s.world.resources.filter(r => r.id === 'drop-99').length, 1);
});
test('a flare kills a light skirmisher; its food reward cannot create lantern fuel', () => {
  const s = fixture('skitter'); stepSurvival(s, { flare: true });
  assert.equal(s.enemies[0].health, 0); assert.equal(s.stats.defeated, 1); assert.ok(s.player.lantern < 69);
  assert.equal(s.world.resources.at(-1).kind, 'bulb'); repelThreats(s, s.player, 205); assert.equal(s.stats.defeated, 1);
});
test('hunt spawns stay distant, have an arrival grace period, and respect the live cap at every corner', () => {
  for (const [x, y] of [[45, 45], [2555, 45], [45, 2055], [2555, 2055], [1280, 1255]]) {
    const s = createSurvival(8, 'playing'); s.enemies = []; s.player.x = x; s.player.y = y;
    for (let i = 0; i < 12; i++) {
      const spawned = spawnHunt(s, ['brute', 'spitter', 'skitter', 'mudling']);
      for (const e of spawned) { assert.ok(Math.hypot(e.x - x, e.y - y) >= 340); assert.equal(e.state, 'emerge'); }
    }
    assert.equal(s.enemies.length, 24);
  }
});
test('bell repair warns for five seconds before a mixed hunt; pause freezes hazards and director', () => {
  const s = createSurvival(2, 'playing'); s.elapsed = 40; s.enemies = []; s.stats.bells = 2;
  stepThreats(s, .02); assert.equal(s.director.phase, 'warning'); assert.equal(s.enemies.length, 0);
  tick(s, 4.5); assert.equal(s.enemies.length, 0); tick(s, .6);
  assert.ok(s.enemies.some(e => e.kind === 'brute')); assert.ok(s.enemies.some(e => e.kind === 'spitter')); assert.equal(s.director.wave, 1);
  s.mode = 'paused'; const before = JSON.stringify({ enemies: s.enemies, director: s.director, hazards: s.hazards }); tick(s, 1);
  assert.equal(JSON.stringify({ enemies: s.enemies, director: s.director, hazards: s.hazards }), before);
});
test('at most three attacks commit together and charge collision is swept', () => {
  const s = fixture('mudling'); s.enemies = Array.from({ length: 12 }, (_, i) => createThreat('mudling', s.player.x + 70, s.player.y + i, i));
  tick(s, .02); assert.equal(s.enemies.filter(e => e.state === 'windup').length, 3);
  const e = s.enemies[0]; s.enemies = [e]; e.state = 'charge'; e.timer = .5; e.x = s.player.x - 80; e.y = s.player.y; e.vx = 2000; e.vy = 0;
  stepThreats(s, .1); assert.ok(s.player.health < 100);
});
test('long dense encounters keep effects, drops, resources, and entities bounded', () => {
  const s = createSurvival(71, 'playing'); s.elapsed = 120; s.tide.darkness = 1; s.stats.bells = 3; s.buildings = [];
  for (let i = 0; i < 18000; i++) {
    s.player.health = 100; s.player.invulnerable = 1; s.player.lantern = 80;
    s.elapsed += 1 / 60; s.time += 1 / 60; stepThreats(s, 1 / 60);
    if (i % 60 === 0) repelThreats(s, s.player, 205);
    assert.ok(s.enemies.filter(e => e.health > 0).length <= 24); assert.ok(s.hazards.length <= 32); assert.ok(s.events.length <= 100);
    for (const e of s.enemies) assert.ok(Number.isFinite(e.x) && e.x >= 0 && e.x <= WORLD.width && Number.isFinite(e.y));
  }
  assert.ok(s.director.wave >= 5); assert.ok(s.world.resources.filter(r => r.initial === 0).length <= 32);
});
test('rush damage stays within the shared capsule including at a partial final step', () => {
  for (const kind of ['mudling', 'skitter']) {
    const s = fixture(kind, 0), e = s.enemies[0], a = ATTACKS[kind];
    e.x = 1000; e.y = 1000; e.state = kind === 'mudling' ? 'charge' : 'leap'; e.timer = a.duration; e.vx = a.speed; e.vy = 0;
    s.player.x = 1000 + a.speed * a.duration + a.radius + .5; s.player.y = 1000;
    tick(s, a.duration + .01); assert.equal(s.player.health, 100);
    assert.ok(Math.abs(e.x - 1000 - a.speed * a.duration) < .0001, `${kind} cannot overshoot its warning`);
  }
});
test('a swept snare catches a rush before it can hit the keeper standing on it', () => {
  for (const dt of [1 / 60, .1]) {
    const s = fixture('mudling'), e = s.enemies[0];
    e.x = s.player.x - 65; e.y = s.player.y; e.state = 'charge'; e.timer = .65; e.vx = 265; e.vy = 0;
    s.buildings = [{ kind: 'snare', x: s.player.x, y: s.player.y, armed: true }];
    for (let i = 0; i < 20; i++) stepThreats(s, dt);
    assert.equal(s.player.health, 100); assert.equal(e.health, 0); assert.equal(s.stats.trapped, 1);
  }
});
test('dodge preserves a longer damage immunity grace period', () => {
  const s = fixture('mudling', 400); s.enemies = []; s.player.invulnerable = .8;
  stepSurvival(s, { moveX: 1, dash: true }); assert.ok(s.player.invulnerable > .75);
});
test('distant idle populations retire without loot and cannot block all future hunts', () => {
  for (const [x, y, count] of [[50, 50, 24], [2055, 1255, 24], [2055, 1255, 23]]) {
    const s = fixture('mudling'); s.elapsed = 40; s.director.timer = .01;
    s.enemies = Array.from({ length: count }, (_, i) => createThreat('mudling', x + i, y, 100 + i)); s.nextEnemy = 124;
    const resources = s.world.resources.length;
    for (let i = 0; i < 60 * 60; i++) {
      s.elapsed += 1 / 60; s.time += 1 / 60; stepThreats(s, 1 / 60);
      if (count === 23 && i % 360 === 0) for (const e of s.enemies) if (e.hunting) e.health = 0;
    }
    assert.ok(s.director.wave > 0, `idle population at ${x},${y} must not deadlock spawns`); assert.equal(s.stats.defeated, 0); assert.equal(s.world.resources.length, resources);
    assert.ok(!s.enemies.some(e => e.id >= 100 && e.id < 124 && e.health > 0), 'periodically reopening one slot must not preserve an idle global-cap exploit');
  }
});
test('daytime hunting parties approach their rally even outside ordinary perception', () => {
  const s = fixture('mudling'); s.enemies = []; const e = spawnHunt(s, ['brute'])[0];
  const initial = Math.hypot(e.x - s.player.x, e.y - s.player.y); let minimum = initial, committed = false;
  for (let i = 0; i < 20 * 60; i++) { stepThreats(s, 1 / 60); minimum = Math.min(minimum, Math.hypot(e.x - s.player.x, e.y - s.player.y)); if (e.state === 'windup') committed = true; }
  assert.ok(minimum < 115); assert.ok(committed);
});
test('a late final repair cannot skip its hunt by touching the imminent dawn', () => {
  const s = createSurvival(8, 'playing'); s.world.bells[0].repaired = s.world.bells[1].repaired = true; s.stats.bells = 2; s.director.lastBell = 2;
  s.enemies = []; s.time = WORLD.cycle - 6; s.elapsed = 120; s.player.x = s.world.bells[2].x; s.player.y = s.world.bells[2].y;
  s.inventory.wood = 4; s.inventory.amber = 3;
  for (let i = 0; i < 150; i++) stepSurvival(s, { work: true });
  assert.equal(s.stats.bells, 3); assert.equal(s.winDawn, 2);
  for (let i = 0; i < 300; i++) stepSurvival(s, {});
  assert.equal(s.mode, 'playing'); assert.ok(s.time > WORLD.cycle); assert.ok(s.director.finalHuntAt !== null);
});
