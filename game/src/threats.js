import { clamp, distance, emit, WORLD } from './config.js';

export const THREAT_TYPES = {
  mudling: { name: 'Mudling', health: 2, radius: 27, color: '#d3b17d', tell: 'Dodge across its charge' },
  moth: { name: 'Hushwing', health: 1, radius: 19, color: '#b5e5d5', tell: 'Flare before it steals your light' },
  skitter: { name: 'Reedstalker', health: 1, radius: 22, color: '#f3bb6f', tell: 'It flanks, then leaps. Dodge late' },
  spitter: { name: 'Sporeback', health: 2, radius: 29, color: '#d7afd1', tell: 'Leave the violet circles; shelter blocks spores' },
  brute: { name: 'Bellower', health: 4, radius: 43, color: '#ee9275', tell: 'Bait the slam; flare its exposed heart' },
};
export const ATTACKS = {
  mudling: { speed: 265, duration: .65, radius: 36 },
  skitter: { speed: 310, duration: .52, radius: 31 },
  brute: { radius: 158, band: 17, duration: .6 },
};
const inside = (a, b, radius) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < radius * radius;
const snareRadius = kind => kind === 'brute' ? 43 : 30 + THREAT_TYPES[kind].radius * .45;
export function createThreat(kind, x, y, id) {
  if (!THREAT_TYPES[kind]) throw new Error(`Unknown threat: ${kind}`);
  return { id, kind, x, y, homeX: x, homeY: y, vx: 0, vy: 0, state: 'prowl', timer: .4, cooldown: 0, health: THREAT_TYPES[kind].health, maxHealth: THREAT_TYPES[kind].health, hit: 0, angle: 0, targetX: x, targetY: y, windup: 0, cracked: 0, rewarded: false };
}
export function createDirector() {
  return { wave: 0, phase: 'quiet', timer: 18, lastBell: 0, pendingBell: false, finalHuntAt: null, label: 'The reeds are listening', active: 0, pressure: 1 };
}
export function damageKeeper(state, amount, source) {
  const player = state.player;
  if (player.invulnerable > 0 || state.mode !== 'playing') return false;
  player.health = Math.max(0, player.health - amount); player.invulnerable = .9;
  state.stats.hits++; state.cause = source;
  emit(state, 'damage', player.x, player.y, { amount, source });
  return true;
}
function dropThreat(state, enemy, trapped = false) {
  if (enemy.rewarded) return;
  enemy.rewarded = true; enemy.health = 0; enemy.state = 'fallen';
  state.stats.defeated = (state.stats.defeated || 0) + 1;
  const kind = trapped || enemy.kind === 'brute' ? 'amber' : 'bulb';
  // Food rewards taking a risk; ordinary flare kills cannot farm infinite lantern fuel.
  const drops = state.world.resources.filter(r => r.initial === 0);
  if (drops.length >= 32) {
    const expired = drops.find(r => r.amount === 0) || drops[0];
    const index = state.world.resources.indexOf(expired); state.world.resources.splice(index, 1);
  }
  state.world.resources.push({ id: `drop-${enemy.id}`, kind, x: enemy.x, y: enemy.y, amount: kind === 'amber' ? 2 : 1, initial: 0, regrow: 9999, progress: 0, variation: .5 });
  emit(state, trapped ? 'trap' : 'defeat', enemy.x, enemy.y, { kind: enemy.kind, loot: kind });
}
export function repelThreats(state, point, radius, strength = 1) {
  let hit = 0;
  for (const enemy of state.enemies) {
    const d = distance(enemy, point);
    if (enemy.health <= 0 || d >= radius) continue;
    if (enemy.state === 'emerge') continue;
    const armored = enemy.kind === 'brute' && enemy.state !== 'recover' && enemy.cracked <= 0;
    enemy.hit = .6; hit++;
    if (armored) {
      // Armor absorbs a panic flare. It briefly staggers, so escaping still works.
      if (!['windup', 'slam'].includes(enemy.state)) { enemy.state = 'stagger'; enemy.timer = .55; }
      emit(state, 'armor', enemy.x, enemy.y); continue;
    }
    enemy.health -= 1;
    if (enemy.health <= 0) { dropThreat(state, enemy); continue; }
    enemy.state = 'flee'; enemy.timer = 1.35 * strength;
    enemy.vx = (enemy.x - point.x) / Math.max(1, d) * 190;
    enemy.vy = (enemy.y - point.y) / Math.max(1, d) * 190;
  }
  for (const hazard of state.hazards || []) if (hazard.kind === 'spore' && inside(hazard, point, radius)) { hazard.life = 0; emit(state, 'cleanse', hazard.x, hazard.y); }
  return hit;
}
function contactTime(px, py, ax, ay, bx, by, radius) {
  const dx = bx - ax, dy = by - ay;
  const ox = ax - px, oy = ay - py, c = ox * ox + oy * oy - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = 2 * (ox * dx + oy * dy), discriminant = b * b - 4 * a * c;
  if (a < .000001 || discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  return t >= 0 && t <= 1 ? t : Infinity;
}
function advanceAttack(state, enemy, dt, damage, snares) {
  const x = enemy.x, y = enemy.y;
  const activeDt = Math.min(dt, Math.max(0, enemy.timer + dt));
  const nx = clamp(x + enemy.vx * activeDt, 35, WORLD.width - 35), ny = clamp(y + enemy.vy * activeDt, 35, WORLD.height - 35);
  const playerContact = contactTime(state.player.x, state.player.y, x, y, nx, ny, ATTACKS[enemy.kind].radius);
  let trap = null, trapContact = Infinity;
  for (const snare of snares) {
    if (!snare.armed) continue;
    const t = contactTime(snare.x, snare.y, x, y, nx, ny, snareRadius(enemy.kind));
    if (t < trapContact) { trap = snare; trapContact = t; }
  }
  if (playerContact < trapContact) damageKeeper(state, damage, `${THREAT_TYPES[enemy.kind].name} caught you in its rush.`);
  if (trap) {
    enemy.x = x + (nx - x) * trapContact; enemy.y = y + (ny - y) * trapContact;
    trap.armed = false; state.stats.trapped++; dropThreat(state, enemy, true); return;
  }
  enemy.x = nx; enemy.y = ny;
  if (enemy.timer <= 0) { enemy.state = 'recover'; enemy.timer = enemy.kind === 'skitter' ? 1.35 : 1.5; }
}
function windup(state, enemy, duration) {
  enemy.state = 'windup'; enemy.timer = duration; enemy.windupDuration = duration; enemy.windup = 0;
  enemy.targetX = state.player.x; enemy.targetY = state.player.y;
  enemy.angle = Math.atan2(enemy.targetY - enemy.y, enemy.targetX - enemy.x);
  emit(state, 'warning', enemy.x, enemy.y, { kind: enemy.kind });
  if (!state.seenThreats) state.seenThreats = {};
  if (!state.seenThreats[enemy.kind]) {
    state.seenThreats[enemy.kind] = true; state.message = `${THREAT_TYPES[enemy.kind].name}: ${THREAT_TYPES[enemy.kind].tell}.`; state.messageUntil = state.elapsed + 5;
  }
}
function moveToward(enemy, x, y, speed, dt, enemies) {
  const d = Math.hypot(x - enemy.x, y - enemy.y);
  if (d < 3) return;
  let vx = (x - enemy.x) / d, vy = (y - enemy.y) / d;
  for (const other of enemies) {
    if (other === enemy || other.health <= 0 || other.kind === 'moth') continue;
    const dx = enemy.x - other.x, dy = enemy.y - other.y, d2 = dx * dx + dy * dy;
    if (d2 > .01 && d2 < 42 * 42) { const weight = (42 - Math.sqrt(d2)) / 42; vx += dx / Math.sqrt(d2) * weight * 1.4; vy += dy / Math.sqrt(d2) * weight * 1.4; }
  }
  const length = Math.hypot(vx, vy) || 1;
  enemy.x += vx / length * speed * dt; enemy.y += vy / length * speed * dt; enemy.angle = Math.atan2(vy, vx);
}
function addHazard(state, hazard) {
  state.hazards ||= [];
  if (state.hazards.length >= 32) return;
  state.hazards.push({ id: state.nextHazard = (state.nextHazard || 0) + 1, age: 0, ...hazard });
}
function stepHazards(state, dt) {
  const shelters = state.buildings.filter(b => b.kind === 'shelter');
  for (const hazard of state.hazards) {
    const previous = hazard.delay;
    hazard.age += dt; hazard.delay = Math.max(0, hazard.delay - dt); hazard.life -= dt;
    if (hazard.life <= 0 || hazard.delay > 0) continue;
    if (previous > 0) emit(state, hazard.kind === 'spore' ? 'sporeburst' : 'slam', hazard.x, hazard.y);
    const d = distance(hazard, state.player);
    if (hazard.kind === 'spore') {
      if (d < hazard.radius && !shelters.some(b => inside(b, state.player, 58))) damageKeeper(state, 9, 'Spore clouds smothered your escape.');
    } else if (Math.abs(d - hazard.radius * clamp((hazard.age - hazard.warning) / ATTACKS.brute.duration, 0, 1)) < ATTACKS.brute.band && !hazard.struck) {
      if (damageKeeper(state, 22, 'The bellower caught you in its shockwave.')) hazard.struck = true;
    }
  }
  state.hazards = state.hazards.filter(h => h.life > 0);
}
export function spawnHunt(state, kinds) {
  const spawned = [], live = state.enemies.filter(e => e.health > 0).length;
  const base = state.random() * Math.PI * 2;
  for (let i = 0; i < kinds.length && live + spawned.length < 24; i++) {
    const angle = base + (i - (kinds.length - 1) / 2) * .8;
    let point = { x: clamp(state.player.x + Math.cos(angle) * 500, 50, WORLD.width - 50), y: clamp(state.player.y + Math.sin(angle) * 440, 50, WORLD.height - 50) };
    if (distance(point, state.player) < 340) point = { x: clamp(state.player.x + (state.player.x < WORLD.width / 2 ? 430 : -430), 50, WORLD.width - 50), y: clamp(state.player.y + (state.player.y < WORLD.height / 2 ? 210 : -210), 50, WORLD.height - 50) };
    const enemy = createThreat(kinds[i], point.x, point.y, state.nextEnemy++);
    enemy.hunting = true; enemy.rallyX = state.player.x; enemy.rallyY = state.player.y;
    enemy.state = 'emerge'; enemy.timer = 1.2; state.enemies.push(enemy); spawned.push(enemy);
  }
  return spawned;
}
function stepDirector(state, dt) {
  const director = state.director;
  director.active = state.enemies.filter(e => e.health > 0 && inside(e, state.player, 650)).length;
  director.pressure = Math.min(6, 1 + Math.floor(state.elapsed / 65) + state.stats.bells);
  if (state.stats.bells > director.lastBell) {
    director.lastBell = state.stats.bells; director.pendingBell = true; director.phase = 'warning'; director.timer = 5;
    director.label = state.stats.bells === 3 ? 'LAST HUNT: endure until dawn' : 'The bell has called a hunting party';
    emit(state, 'hunt-warning', state.player.x, state.player.y, { bell: true });
  }
  if (state.elapsed < 14) return;
  director.timer -= dt;
  if (director.timer > 0) return;
  const night = state.tide.darkness > .35;
  if (director.phase === 'warning') {
    const cap = Math.min(18, (night ? 9 : 5) + state.stats.bells * 2 + Math.floor(state.elapsed / 140));
    let kinds;
    if (director.pendingBell) kinds = state.stats.bells >= 2 ? ['brute', 'skitter', 'spitter', 'moth'] : ['skitter', 'mudling', 'spitter'];
    else if (night) kinds = director.wave % 2 ? ['brute', 'spitter', 'moth', 'skitter'] : ['skitter', 'skitter', 'moth', 'mudling'];
    else kinds = director.wave % 3 === 1 ? ['spitter', 'skitter'] : ['mudling', 'skitter'];
    // Keep complementary roles instead of stacking several heavy bodies or ranged zones.
    const nearby = state.enemies.filter(e => e.health > 0 && inside(e, state.player, 850));
    if (nearby.some(e => e.kind === 'brute')) kinds = kinds.map(k => k === 'brute' ? 'mudling' : k);
    if (nearby.filter(e => e.kind === 'spitter').length >= 2) kinds = kinds.map(k => k === 'spitter' ? 'skitter' : k);
    if (!night) kinds = kinds.map(k => k === 'moth' ? 'mudling' : k);
    const slots = Math.max(0, cap - director.active);
    const arrived = spawnHunt(state, kinds.slice(0, slots));
    if (state.stats.bells === 3 && director.finalHuntAt === null && (arrived.length || director.active > 0)) {
      director.finalHuntAt = state.time;
      state.winDawn = Math.max(state.winDawn || 0, Math.ceil((state.time + 24) / WORLD.cycle));
    }
    if (arrived.length) { director.wave++; emit(state, 'hunt', state.player.x, state.player.y, { wave: director.wave, count: arrived.length }); }
    director.phase = 'hunt'; director.timer = night ? 16 : 11; director.pendingBell = false;
    director.label = arrived.length ? `Hunt ${director.wave}: keep moving` : 'The hunting ground is crowded';
    state.stats.waves = director.wave;
  } else if (director.phase === 'hunt') {
    director.phase = 'quiet'; director.timer = night ? 8 : 12;
    director.label = 'A lull. Gather, eat, and prepare';
  } else {
    director.phase = 'warning'; director.timer = 4.5;
    director.label = night ? 'Something is gathering beyond the light' : 'Movement in the reeds';
    emit(state, 'hunt-warning', state.player.x, state.player.y);
  }
}
export function stepThreats(state, dt) {
  if (state.mode !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, .1);
  state.hazards ||= []; state.director ||= createDirector();
  const player = state.player, storm = state.weather.storm;
  const flames = state.buildings.filter(b => b.kind === 'fire' && b.fuel > 0);
  const snares = state.buildings.filter(b => b.kind === 'snare' && b.armed);
  const live = state.enemies.filter(e => e.health > 0), globallyFull = live.length >= 24;
  let committed = live.filter(e => ['windup', 'charge', 'leap', 'slam'].includes(e.state)).length;
  for (const enemy of state.enemies) {
    if (enemy.health <= 0) continue;
    enemy.timer -= dt; enemy.cooldown = Math.max(0, (enemy.cooldown || 0) - dt); enemy.cracked = Math.max(0, (enemy.cracked || 0) - dt); enemy.hit = Math.max(0, enemy.hit - dt);
    const d = distance(enemy, player);
    enemy.farTime = d > 650 ? (enemy.farTime || 0) + dt : 0;
    if (enemy.farTime > 18 && (d > 900 || globallyFull) && ['prowl', 'approach', 'warded'].includes(enemy.state)) { enemy.health = 0; enemy.state = 'retreated'; continue; }
    const safeFire = enemy.kind !== 'brute' && enemy.kind !== 'spitter' && enemy.kind !== 'moth' ? flames.find(b => b.fuel > 0 && inside(b, enemy, enemy.kind === 'skitter' ? 108 : 138)) : null;
    const snare = enemy.kind !== 'moth' ? snares.find(b => b.armed && inside(b, enemy, snareRadius(enemy.kind))) : null;
    if (snare) {
      snare.armed = false; state.stats.trapped++;
      if (enemy.kind === 'brute') {
        enemy.health -= 2; enemy.state = 'recover'; enemy.timer = 3; enemy.cracked = 5; enemy.hit = .7;
        emit(state, 'trap', enemy.x, enemy.y, { kind: enemy.kind });
        if (enemy.health <= 0) dropThreat(state, enemy);
      } else { dropThreat(state, enemy, true); continue; }
    }
    if (enemy.state === 'emerge') { if (enemy.timer <= 0) { enemy.state = 'prowl'; enemy.timer = .4; } continue; }
    if (enemy.state === 'flee') {
      enemy.x += enemy.vx * dt; enemy.y += enemy.vy * dt; enemy.vx *= Math.pow(.35, dt); enemy.vy *= Math.pow(.35, dt);
      if (enemy.timer <= 0) { enemy.state = 'prowl'; enemy.cooldown = .6; }
    } else if (enemy.state === 'stagger' || enemy.state === 'recover') {
      if (enemy.timer <= 0) { enemy.state = 'prowl'; enemy.cooldown = enemy.kind === 'brute' ? .9 : .45; }
    } else if (enemy.kind === 'moth') {
      if (state.tide.darkness < .2) { enemy.state = 'vanish'; enemy.health = 0; continue; }
      let target = player.lantern > 0 ? player : null, best = target ? d * .85 : Infinity;
      for (const flame of flames) { if (flame.fuel <= 0) continue; const fd = distance(enemy, flame); if (fd < best) { target = flame; best = fd; } }
      if (!target) { enemy.x += Math.cos(state.time + enemy.homeX) * 14 * dt; continue; }
      const a = Math.atan2(target.y - enemy.y, target.x - enemy.x);
      enemy.angle = a; enemy.state = best < 55 ? 'siphon' : 'stalk';
      if (best > 28) { enemy.x += Math.cos(a) * 76 * dt; enemy.y += Math.sin(a) * 76 * dt; }
      if (distance(enemy, target) < 48) {
        if (target === player) { player.lantern = Math.max(0, player.lantern - 9 * dt); if (enemy.timer <= 0) { damageKeeper(state, 7, 'A hushwing drank the last of your light.'); enemy.timer = 2.4; } }
        else target.fuel = Math.max(0, target.fuel - 3.3 * dt);
      }
    } else if (safeFire) {
      const a = Math.atan2(enemy.y - safeFire.y, enemy.x - safeFire.x);
      enemy.x += Math.cos(a) * 70 * dt; enemy.y += Math.sin(a) * 70 * dt; enemy.state = 'warded';
    } else if (enemy.state === 'windup') {
      enemy.windup = clamp(1 - Math.max(0, enemy.timer) / enemy.windupDuration, 0, 1);
      if (enemy.timer <= 0) {
        if (enemy.kind === 'spitter') {
          addHazard(state, { kind: 'spore', x: enemy.targetX, y: enemy.targetY, fromX: enemy.x, fromY: enemy.y, radius: 58, delay: .65, warning: .65, life: 4.1 });
          enemy.state = 'recover'; enemy.timer = 2.8; emit(state, 'spit', enemy.x, enemy.y);
        } else if (enemy.kind === 'brute') {
          addHazard(state, { kind: 'shock', x: enemy.x, y: enemy.y, radius: ATTACKS.brute.radius, delay: .08, warning: .08, life: .73, struck: false });
          enemy.state = 'recover'; enemy.timer = 2.65; enemy.cracked = 2.65;
        } else {
          enemy.state = enemy.kind === 'skitter' ? 'leap' : 'charge'; enemy.timer = ATTACKS[enemy.kind].duration;
          const speed = ATTACKS[enemy.kind].speed;
          enemy.vx = Math.cos(enemy.angle) * speed; enemy.vy = Math.sin(enemy.angle) * speed;
          emit(state, 'charge', enemy.x, enemy.y, { kind: enemy.kind });
        }
      }
    } else if (enemy.state === 'charge' || enemy.state === 'leap') advanceAttack(state, enemy, dt, enemy.kind === 'skitter' ? 12 : 17, snares);
    else if (d < (state.tide.darkness > .35 ? 540 : 430)) {
      enemy.state = 'stalk';
      if (enemy.kind === 'spitter') {
        if (d < 150) moveToward(enemy, enemy.x + (enemy.x - player.x), enemy.y + (enemy.y - player.y), 44, dt, state.enemies);
        else if (d > 285) moveToward(enemy, player.x, player.y, 48, dt, state.enemies);
        if (d <= 345 && enemy.cooldown <= 0 && committed < 3) { windup(state, enemy, 1.15); committed++; }
      } else if (enemy.kind === 'brute') {
        if (d > 112) moveToward(enemy, player.x, player.y, 48 + storm * 7, dt, state.enemies);
        else if (enemy.cooldown <= 0 && committed < 3) { windup(state, enemy, 1.25); committed++; }
      } else if (enemy.kind === 'skitter') {
        const a = Math.atan2(enemy.y - player.y, enemy.x - player.x) + (enemy.id % 2 ? 1 : -1) * .8;
        const flank = { x: player.x + Math.cos(a) * 80, y: player.y + Math.sin(a) * 80 };
        moveToward(enemy, d > 165 ? player.x : flank.x, d > 165 ? player.y : flank.y, 89 + storm * 7, dt, state.enemies);
        if (d < 135 && enemy.cooldown <= 0 && committed < 3) { windup(state, enemy, .66); committed++; }
      } else if (d > 108) moveToward(enemy, player.x, player.y, 58 + storm * 12, dt, state.enemies);
      else if (enemy.cooldown <= 0 && committed < 3) { windup(state, enemy, .8); committed++; }
    } else if (enemy.hunting && Math.hypot(enemy.rallyX - enemy.x, enemy.rallyY - enemy.y) > 25) {
      enemy.state = 'approach'; moveToward(enemy, enemy.rallyX, enemy.rallyY, enemy.kind === 'skitter' ? 89 : 52, dt, state.enemies);
    } else {
      enemy.state = 'prowl'; enemy.x += Math.sin(state.time * .35 + enemy.homeY) * 10 * dt; enemy.y += Math.cos(state.time * .31 + enemy.homeX) * 8 * dt;
    }
    enemy.x = clamp(enemy.x, 35, WORLD.width - 35); enemy.y = clamp(enemy.y, 35, WORLD.height - 35);
  }
  stepHazards(state, dt); stepDirector(state, dt);
  if (state.enemies.length > 32) state.enemies = state.enemies.filter(e => e.health > 0);
}
