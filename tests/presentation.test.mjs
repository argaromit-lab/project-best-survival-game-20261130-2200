import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurvival } from '../game/src/survival.js';
import { createThreat } from '../game/src/threats.js';
import { bellBearing, dangerSignal, regionIndex, terrainBand } from '../game/src/presentation.js';

const fixture = () => { const s = createSurvival(73421, 'playing'); s.enemies = []; s.events = []; return s; };
test('terrain colors respect the exact flooded boundary and never label low ground permanently safe', () => {
  for (const level of [.12, .3, .37, .58, .76]) {
    for (const height of [-.5, .119, .12, .29, .37, .6, .759, .76, 1]) {
      const band = terrainBand(height, level);
      assert.equal(['water', 'flooded'].includes(band), height < level);
      if (band === 'high') assert.ok(height >= .76);
    }
    assert.ok(!['water', 'flooded'].includes(terrainBand(level, level)), 'the simulation treats equality as dry');
  }
});
test('the map bearing skips repaired bells and does not invent a safe route', () => {
  const s = fixture(); s.player.x = 635; s.player.y = 1070;
  assert.equal(bellBearing(s).target.id, 'root'); s.world.bells[0].repaired = true;
  assert.equal(bellBearing(s).target.id, 'star');
  s.world.bells.forEach(b => { b.repaired = true; });
  assert.equal(bellBearing(s).target, null); assert.match(bellBearing(s).text, /survive until dawn/);
});
test('rush warnings follow the committed capsule, not just proximity', () => {
  const s = fixture(), e = createThreat('mudling', s.player.x + 100, s.player.y, 9);
  e.state = 'windup'; e.angle = Math.PI; s.enemies = [e];
  assert.equal(dangerSignal(s).level, 'danger');
  s.player.y += 120; assert.equal(dangerSignal(s).level, 'none');
  e.state = 'emerge'; s.player.y -= 120; assert.equal(dangerSignal(s).level, 'none');
});
test('exposed hearts use an opportunity cue and respect flare range and available light', () => {
  const s = fixture(), e = createThreat('brute', s.player.x + 170, s.player.y, 9);
  e.cracked = 2; e.state = 'recover'; s.enemies = [e];
  assert.equal(dangerSignal(s).level, 'opportunity'); assert.equal(dangerSignal(s).edge, 0);
  s.selectedBuild = 0; assert.match(dangerSignal(s).detail, /cancel plan/); s.selectedBuild = -1;
  s.player.lantern = 5; assert.match(dangerSignal(s).detail, /R to refill/);
  s.inventory.amber = 0; assert.match(dangerSignal(s).detail, /No light/);
  e.x += 36; assert.equal(dangerSignal(s).level, 'none');
});
test('spore warnings honor shelter protection and clear when the player leaves the area', () => {
  const s = fixture(); s.hazards = [{kind:'spore',x:s.player.x,y:s.player.y,radius:58,delay:.4}];
  assert.match(dangerSignal(s).label, /spore/);
  s.buildings.push({kind:'shelter',x:s.player.x,y:s.player.y}); assert.equal(dangerSignal(s).level, 'none');
  s.buildings = []; s.player.x += 100; assert.equal(dangerSignal(s).level, 'none');
});
test('critical and paused states are explicit, and presentation reads do not mutate the simulation', () => {
  const s = fixture(); s.player.health = 20;
  assert.equal(dangerSignal(s).level, 'critical'); s.mode = 'paused'; assert.equal(dangerSignal(s).level, 'none');
  const original = JSON.stringify(s); bellBearing(s); dangerSignal(s); regionIndex(s.world, 1900, 1040);
  assert.equal(JSON.stringify(s), original); assert.equal(regionIndex(s.world, 1900, 1040), 3);
});
