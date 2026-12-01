import test from 'node:test';
import assert from 'node:assert/strict';
import { FocusClock, frameTiming } from '../game/src/feedback.js';
import { bossTelegraph } from '../game/src/presentation.js';
import { createSurvival } from '../game/src/survival.js';
import { createThreat, ATTACKS } from '../game/src/threats.js';

function scene() {
  const s = createSurvival(73421, 'playing'), e = createThreat('brute', s.player.x + 100, s.player.y, 9);
  s.enemies = [e]; return { s, e };
}
test('boss radial fill uses the collision boundary and the late dodge cue starts at 70 percent', () => {
  const {s,e}=scene(); e.state='windup'; e.windup=.699;
  assert.equal(bossTelegraph(s,e).radius,ATTACKS.brute.radius+ATTACKS.brute.band);
  assert.equal(bossTelegraph(s,e).emergency,false); e.windup=.7; assert.equal(bossTelegraph(s,e).emergency,true);
  e.x=s.player.x+175; assert.equal(bossTelegraph(s,e).inside,false); assert.equal(bossTelegraph(s,e).emergency,false);
});
test('the weak-point key reflects actual flare, cancel-plan and refill actions', () => {
  const {s,e}=scene(); e.cracked=2; e.state='recover';
  assert.equal(bossTelegraph(s,e).key,'Q'); s.selectedBuild=0; assert.equal(bossTelegraph(s,e).key,'Esc');
  s.selectedBuild=-1;s.player.flare=.55;assert.equal(bossTelegraph(s,e).key,null);assert.equal(bossTelegraph(s,e).cooling,true);s.player.flare=0;
  s.selectedBuild=-1; s.player.lantern=2; assert.equal(bossTelegraph(s,e).key,'R'); s.inventory.amber=0; assert.equal(bossTelegraph(s,e).key,null);
  e.x=s.player.x+205; assert.equal(bossTelegraph(s,e).inFlareRange,false);
});
test('focus spends exactly a quarter second of real time at global 0.3 scale', () => {
  const clock=new FocusClock(),{s,e}=scene(); e.cracked=2;
  clock.observe(s); let simulated=0; for(let i=0;i<15;i++) simulated+=clock.advance(1/60,true);
  assert.ok(Math.abs(simulated-.075)<1e-9); assert.ok(clock.remaining<1e-9);
  assert.ok(Math.abs(clock.advance(.1,true)-.1)<1e-9); assert.equal(clock.triggers,1);
});
test('focus does not retrigger each frame or stack across simultaneous exposed bosses', () => {
  const clock=new FocusClock(),{s,e}=scene(); e.cracked=2; clock.observe(s);
  for(let i=0;i<10;i++){clock.advance(1/60,true);clock.observe(s);}assert.equal(clock.triggers,1);
  const other=createThreat('brute',s.player.x+120,s.player.y,10);other.cracked=2;s.enemies.push(other);clock.observe(s);assert.equal(clock.triggers,1);
  e.cracked=other.cracked=0;clock.observe(s);for(let i=0;i<120;i++)clock.advance(1/60,true);e.cracked=2;clock.observe(s);assert.equal(clock.triggers,2);
});
test('pause, reduced motion, distance and restart have explicit focus behavior', () => {
  const clock=new FocusClock(),{s,e}=scene();e.cracked=2;clock.observe(s);const remaining=clock.remaining;
  assert.equal(clock.advance(.1,false),0);assert.equal(clock.remaining,remaining);
  assert.equal(clock.advance(.1,true,true),.1);assert.equal(clock.remaining,0);
  clock.reset();e.x+=500;clock.observe(s);assert.equal(clock.triggers,0);
  clock.reset();e.x=s.player.x+100;clock.observe(s,true);assert.equal(clock.triggers,0);
  clock.reset();assert.deepEqual(clock.snapshot(),{remaining:0,cooldown:0,scale:1,triggers:0});
});
test('cue and focus observation do not mutate authoritative survival data', () => {
  const {s,e}=scene();e.cracked=2;const original=JSON.stringify(s);bossTelegraph(s,e);new FocusClock().observe(s);
  assert.equal(JSON.stringify(s),original);
});
test('stalled 200ms frames expire focus in wall time while bounding simulation and visual deltas equally', () => {
  const clock=new FocusClock(),{s,e}=scene();e.cracked=2;clock.observe(s);
  const first=frameTiming(clock,.2,'playing');assert.ok(Math.abs(first.simulationDt-.06)<1e-9);assert.equal(first.visualDt,first.simulationDt);
  const second=frameTiming(clock,.2,'playing');assert.equal(clock.remaining,0);assert.equal(second.simulationDt,.12);assert.equal(second.visualDt,second.simulationDt);
  assert.equal(frameTiming(clock,.2,'paused').visualDt,0);assert.equal(frameTiming(clock,.2,'title').visualDt,.12);
});
