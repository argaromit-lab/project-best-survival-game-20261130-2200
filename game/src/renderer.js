import { clamp, distance, lerp, randomGenerator, RECIPES, WORLD } from './config.js';
import { groundHeight, isFlooded, radialShape } from './world.js';
import { createArtBank, drawArt, ellipse, line, paintBrazier, paintHushwing, paintKeeper, paintMudling, paintReedstalker, paintSporeback, paintBellower, paintReedwalk, paintShelter, paintSnare, paintTideBell } from './art.js';
import { placementReason } from './survival.js';
import { ATTACKS, THREAT_TYPES } from './threats.js';

function contour(ctx, island, factor, offsetY = 0) {
  const points = [];
  for (let i = 0; i < 80; i++) {
    const a = i / 80 * Math.PI * 2, radius = radialShape(island, a) * factor;
    points.push([island.x + Math.cos(a) * island.rx * radius, island.y + Math.sin(a) * island.ry * radius + offsetY]);
  }
  const last = points.at(-1), first = points[0];
  ctx.beginPath(); ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < points.length; i++) {
    const p = points[i], n = points[(i + 1) % points.length];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  ctx.closePath();
}
function softLight(ctx, x, y, radius, color, strength = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${color},${.29 * strength})`); g.addColorStop(.35, `rgba(${color},${.15 * strength})`); g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
export class FenRenderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.art = createArtBank();
    this.width = 1280; this.height = 800; this.zoom = 1; this.dpr = 1;
    this.camera = { x: 1280, y: 1200 }; this.particles = []; this.rings = []; this.shake = 0; this.damage = 0;
    this.pointer = { x: 0, y: 0, visible: false }; this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const random = randomGenerator(421);
    this.waterMarks = Array.from({ length: 180 }, () => ({ x: random() * WORLD.width, y: random() * WORLD.height, size: 15 + random() * 54, phase: random() * 6.28 }));
    this.fireflies = Array.from({ length: 45 }, () => ({ x: random() * WORLD.width, y: random() * WORLD.height, phase: random() * 6.28 }));
    this.resize();
  }
  resize() {
    this.width = window.innerWidth; this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.width * this.dpr); this.canvas.height = Math.round(this.height * this.dpr);
    this.zoom = clamp(Math.min(this.width / 1280, this.height / 800) * 1.13, .65, 1.4);
    this.canvas.style.width = `${this.width}px`; this.canvas.style.height = `${this.height}px`;
  }
  screenToWorld(x, y) { return { x: (x - this.width / 2) / this.zoom + this.camera.x, y: (y - this.height / 2) / this.zoom + this.camera.y }; }
  worldToScreen(x, y) { return { x: (x - this.camera.x) * this.zoom + this.width / 2, y: (y - this.camera.y) * this.zoom + this.height / 2 }; }
  visible(x, y, margin = 240) { return Math.abs(x - this.camera.x) < this.width / this.zoom / 2 + margin && Math.abs(y - this.camera.y) < this.height / this.zoom / 2 + margin; }
  event(event) {
    const colors = { gather: '#e3d5a0', build: '#e3c17b', damage: '#ed8268', flare: '#ffe7ad', bell: '#ffe2a1', trap: '#a8c7a0', cook: '#ffd68c', dash: '#a8c5b1', defeat: '#f1d2a1', sporeburst: '#d8a9cd', slam: '#d3ae85', armor: '#b0b9aa', cleanse: '#ead8b1' };
    const color = colors[event.type];
    if (color) {
      const amount = event.type === 'bell' ? 48 : event.type === 'build' ? 22 : event.type === 'flare' ? 26 : 10;
      for (let i = 0; i < amount; i++) {
        const angle = i / amount * 6.28 + i * 1.72, speed = event.type === 'bell' ? 70 : 25 + i % 6 * 12;
        this.particles.push({ x: event.x, y: event.y - 18, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35, life: 1, color, size: i % 3 + 1.3 });
      }
    }
    if (event.type === 'gather') this.particles.push({ x: event.x, y: event.y - 60, vx: 0, vy: -20, life: 1.5, text: `+${event.amount} ${event.kind === 'reed' ? 'reeds' : event.kind}`, color: '#fff0be' });
    if (event.type === 'flare' || event.type === 'bell' || event.type === 'build') this.rings.push({ x: event.x, y: event.y, age: 0, radius: event.type === 'flare' ? 205 : event.type === 'bell' ? 260 : 85, color: '#f8d99c' });
    if (event.type === 'damage') { this.shake = 5; this.damage = .45; }
    if (event.type === 'bell') this.shake = 3;
    if (event.type === 'slam') { if (this.visible(event.x, event.y, 0)) this.shake = 4; }
    if (event.type === 'armor') this.particles.push({ x: event.x, y: event.y - 96, vx: 0, vy: -12, life: 1.1, text: 'Armored · bait the slam', color: '#f4c3a3' });
    if (event.type === 'defeat') this.particles.push({ x: event.x, y: event.y - 65, vx: 0, vy: -14, life: 1.4, text: event.loot === 'amber' ? 'Amber left behind' : 'A bulb left behind', color: '#f1d2a1' });
    if (this.particles.length > 230) this.particles.splice(0, this.particles.length - 230);
  }
  draw(state, dt, realTime) {
    const ctx = this.ctx, p = state.player, night = state.tide.darkness, time = state.time;
    const framing = state.mode === 'title' ? { x: p.x - 210, y: p.y - 58 } : { x: p.x, y: p.y - 55 };
    const follow = 1 - Math.exp(-dt * 5);
    this.camera.x = lerp(this.camera.x, framing.x, follow); this.camera.y = lerp(this.camera.y, framing.y, follow);
    this.shake *= Math.exp(-dt * 13); this.damage = Math.max(0, this.damage - dt);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const water = ctx.createLinearGradient(0, 0, this.width * .4, this.height);
    water.addColorStop(0, '#234b56'); water.addColorStop(.5, '#386967'); water.addColorStop(1, '#1b4551');
    ctx.fillStyle = water; ctx.fillRect(0, 0, this.width, this.height);
    ctx.save(); ctx.translate(this.width / 2 + (this.reducedMotion ? 0 : Math.sin(realTime * 60) * this.shake), this.height / 2);
    ctx.scale(this.zoom, this.zoom); ctx.translate(-this.camera.x, -this.camera.y);
    this.paintWater(ctx, time, night);
    this.paintLand(ctx, state);
    this.paintHazards(ctx, state, false);
    const objects = [];
    for (const deco of state.world.decorations) {
      if (!this.visible(deco.x, deco.y)) continue;
      const height = groundHeight(state.world, deco.x, deco.y);
      if (deco.kind === 'grass' && height < state.tide.level) continue;
      if (deco.kind === 'grass') { drawArt(ctx, this.art, deco.kind, deco.x, deco.y, deco.scale * .7, deco.variation); continue; }
      const coversKeeper = deco.kind === 'tree' && deco.y > p.y - 12 && deco.y - p.y < 220 * deco.scale && Math.abs(deco.x - p.x) < 83 * deco.scale;
      const coversFire = deco.kind === 'tree' && state.buildings.some(b => b.kind === 'fire' && b.fuel > 0 && deco.y > b.y && deco.y - b.y < 210 * deco.scale && Math.abs(deco.x - b.x) < 68 * deco.scale);
      const coversThreat = deco.kind === 'tree' && state.enemies.some(e => e.health > 0 && distance(e, p) < 360 && deco.y > e.y - 12 && deco.y - e.y < 210 * deco.scale && Math.abs(deco.x - e.x) < 84 * deco.scale);
      objects.push({ y: deco.y, draw: () => { ctx.globalAlpha = coversKeeper || coversFire || coversThreat ? .24 : height < state.tide.level ? .65 : 1; drawArt(ctx, this.art, deco.kind, deco.x, deco.y, deco.scale, deco.variation); ctx.globalAlpha = 1; } });
    }
    // Flood-proof walkways form the lowest, traversable layer.
    for (const b of state.buildings) if (b.kind === 'walk' && this.visible(b.x, b.y)) paintReedwalk(ctx, b);
    for (const resource of state.world.resources) {
      if (!this.visible(resource.x, resource.y, 100)) continue;
      if (resource.amount === 0) {
        ellipse(ctx, resource.x, resource.y, 14, 4, '#38584950'); continue;
      }
      objects.push({ y: resource.y, draw: () => {
        if (resource.kind === 'amber') softLight(ctx, resource.x, resource.y - 15, 50, '246,188,92', .5 + night * .7);
        drawArt(ctx, this.art, resource.kind, resource.x, resource.y, 1, resource.variation);
      } });
    }
    for (const bell of state.world.bells) if (this.visible(bell.x, bell.y)) objects.push({ y: bell.y, draw: () => paintTideBell(ctx, bell, time) });
    for (const building of state.buildings) if (building.kind !== 'walk' && this.visible(building.x, building.y)) {
      const paint = { fire: paintBrazier, shelter: paintShelter, snare: paintSnare }[building.kind];
      objects.push({ y: building.y, draw: () => paint(ctx, building, time) });
    }
    for (const enemy of state.enemies) {
      if (enemy.health <= 0 || !this.visible(enemy.x, enemy.y, 90)) continue;
      objects.push({ y: enemy.y, draw: () => {
        ctx.save();
        if (enemy.state === 'emerge') ctx.globalAlpha = clamp(1 - enemy.timer / 1.2, .15, 1);
        else if (enemy.y > p.y + 6 && enemy.y - p.y < (enemy.kind === 'brute' ? 118 : 75) && Math.abs(enemy.x - p.x) < (enemy.kind === 'brute' ? 54 : 35)) ctx.globalAlpha = .42;
        ({ mudling: paintMudling, moth: paintHushwing, skitter: paintReedstalker, spitter: paintSporeback, brute: paintBellower })[enemy.kind](ctx, enemy, time);
        ctx.restore();
      } });
    }
    objects.push({ y: p.y, draw: () => paintKeeper(ctx, p, time) });
    objects.sort((a, b) => a.y - b.y);
    for (const object of objects) object.draw();
    // Consequential attack warnings stay readable above even a foreground canopy.
    this.paintThreatWarnings(ctx, state);
    this.paintHazards(ctx, state, true);
    this.paintInteraction(ctx, state);
    this.paintParticles(ctx, dt);
    if (state.selectedBuild >= 0 && this.pointer.visible) this.paintPlacement(ctx, state);
    ctx.restore();
    // Atmospheric darkness dims the same world; every flame remains a local landmark.
    ctx.fillStyle = `rgba(7,22,39,${night * .48})`; ctx.fillRect(0, 0, this.width, this.height);
    ctx.save(); ctx.translate(this.width / 2, this.height / 2); ctx.scale(this.zoom, this.zoom); ctx.translate(-this.camera.x, -this.camera.y);
    ctx.globalCompositeOperation = 'screen';
    for (const b of state.buildings) if (b.kind === 'fire' && b.fuel > 0 && this.visible(b.x, b.y)) {
      softLight(ctx, b.x, b.y - 25, 180 + Math.sin(time * 4) * 6, '255,161,65', .7 + night * .8);
      softLight(ctx, b.x, b.y - 35, 62, '255,207,112', 1);
    }
    if (p.lantern > 0) softLight(ctx, p.x + 30, p.y - 24, 110 + p.flare * 260, '255,190,93', .6 + night * .65);
    for (const bell of state.world.bells) if (bell.repaired && this.visible(bell.x, bell.y)) {
      softLight(ctx, bell.x, bell.y - 70, 185, '255,209,128', 1.1);
      const g = ctx.createLinearGradient(bell.x, bell.y - 520, bell.x, bell.y - 70); g.addColorStop(0, '#f7df9c00'); g.addColorStop(1, '#f7df9c29');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bell.x - 11, bell.y - 72); ctx.lineTo(bell.x - 39, bell.y - 520); ctx.lineTo(bell.x + 39, bell.y - 520); ctx.lineTo(bell.x + 11, bell.y - 72); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (night > .1) for (const fly of this.fireflies) {
      if (!this.visible(fly.x, fly.y)) continue;
      ellipse(ctx, fly.x + Math.sin(time * .3 + fly.phase) * 22, fly.y + Math.cos(time * .5 + fly.phase) * 8, 1.4, 1.4, `rgba(231,220,150,${night * (.5 + Math.sin(time + fly.phase) * .4)})`);
    }
    ctx.restore();
    this.paintWeather(ctx, state, realTime);
    const vignette = ctx.createRadialGradient(this.width * .5, this.height * .45, this.height * .24, this.width * .5, this.height * .5, this.width * .7);
    vignette.addColorStop(0, '#071c2900'); vignette.addColorStop(1, '#071c2980'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, this.width, this.height);
    if (this.damage > 0) { ctx.fillStyle = `rgba(169,49,45,${this.damage * .3})`; ctx.fillRect(0, 0, this.width, this.height); }
  }
  paintWater(ctx, time, night) {
    for (const mark of this.waterMarks) {
      if (!this.visible(mark.x, mark.y, 100)) continue;
      const sway = Math.sin(time * .35 + mark.phase) * 13;
      ctx.beginPath(); ctx.moveTo(mark.x + sway, mark.y); ctx.bezierCurveTo(mark.x + mark.size * .3 + sway, mark.y - 4, mark.x + mark.size * .8 + sway, mark.y + 3, mark.x + mark.size + sway, mark.y - 1);
      ctx.strokeStyle = mark.phase > 3 ? '#89ad9a26' : '#103d4b40'; ctx.lineWidth = mark.phase > 3 ? 1 : 2; ctx.stroke();
      if (mark.phase < .8) { ctx.beginPath(); ctx.ellipse(mark.x, mark.y + 3, mark.size * .4, mark.size * .11, 0, 0, 6.29); ctx.strokeStyle = '#aac6a41b'; ctx.lineWidth = 1; ctx.stroke(); }
    }
  }
  paintThreatWarnings(ctx, state) {
    for (const enemy of state.enemies) {
      if (enemy.health <= 0 || !this.visible(enemy.x, enemy.y, 150)) continue;
      const type = THREAT_TYPES[enemy.kind];
      if (enemy.state === 'emerge') {
        ctx.save(); ctx.setLineDash([4, 6]); ctx.strokeStyle = type.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(enemy.x, enemy.y, 35, 13, 0, 0, 6.29); ctx.stroke(); ctx.restore();
      }
      if (enemy.state === 'windup') {
        ctx.save(); ctx.strokeStyle = type.color; ctx.lineWidth = 2;
        ctx.fillStyle = enemy.kind === 'spitter' ? `rgba(219,156,209,${.09 + enemy.windup * .14})` : `rgba(244,143,94,${.08 + enemy.windup * .17})`;
        ctx.setLineDash([7, 5]);
        if (enemy.kind === 'spitter' || enemy.kind === 'brute') {
          const x = enemy.kind === 'brute' ? enemy.x : enemy.targetX, y = enemy.kind === 'brute' ? enemy.y : enemy.targetY, r = enemy.kind === 'brute' ? ATTACKS.brute.radius + ATTACKS.brute.band : 58;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]); ctx.beginPath(); ctx.arc(x, y, r * enemy.windup, 0, 6.29); ctx.stroke();
          line(ctx, [x - 8, y, x + 8, y], type.color, 1.5); line(ctx, [x, y - 8, x, y + 8], type.color, 1.5);
        } else {
          ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.angle);
          const attack = ATTACKS[enemy.kind], reach = attack.speed * attack.duration, w = attack.radius;
          ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(reach, -w); ctx.arc(reach, 0, w, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0, w); ctx.arc(0, 0, w, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]); line(ctx, [reach * .5, -7, reach * .5 + 10, 0, reach * .5, 7], type.color, 1.5);
        }
        ctx.restore();
      }
      if (enemy.kind === 'brute' || enemy.health < enemy.maxHealth) {
        const y = enemy.y - (enemy.kind === 'brute' ? 129 : enemy.kind === 'spitter' ? 93 : 70), width = enemy.kind === 'brute' ? 65 : 38;
        ctx.fillStyle = '#102f35df'; ctx.fillRect(enemy.x - width / 2 - 2, y - 2, width + 4, 7);
        ctx.fillStyle = enemy.cracked > 0 ? '#ffce8b' : type.color; ctx.fillRect(enemy.x - width / 2, y, width * enemy.health / enemy.maxHealth, 3);
        if (enemy.kind === 'brute' && distance(enemy, state.player) < 360) {
          ctx.font = 'bold 11px "Segoe UI"'; ctx.textAlign = 'center'; ctx.fillStyle = enemy.cracked > 0 ? '#ffdda5' : '#efba9d';
          ctx.fillText(enemy.cracked > 0 ? 'EXPOSED · FLARE NOW' : 'BELLOWER', enemy.x, y - 8);
        }
      }
    }
  }
  paintHazards(ctx, state, above) {
    for (const hazard of state.hazards || []) {
      if (!this.visible(hazard.x, hazard.y, 180)) continue;
      ctx.save();
      if (hazard.kind === 'spore') {
        if (!above) {
          ctx.beginPath(); ctx.arc(hazard.x, hazard.y, hazard.radius, 0, 6.29);
          ctx.fillStyle = hazard.delay > 0 ? '#cba2cd1c' : '#a477a54d'; ctx.fill();
          ctx.setLineDash(hazard.delay > 0 ? [6, 5] : []); ctx.strokeStyle = '#e1b5d2'; ctx.lineWidth = 1.8; ctx.stroke();
        } else if (hazard.delay > 0) {
          const t = 1 - hazard.delay / hazard.warning;
          const x = lerp(hazard.fromX, hazard.x, t), y = lerp(hazard.fromY - 55, hazard.y, t) - Math.sin(t * Math.PI) * 65;
          ellipse(ctx, x, y, 6, 7, '#edc5df'); ellipse(ctx, x - 2, y - 2, 2, 3, '#fff0cf');
          ctx.beginPath(); ctx.arc(hazard.x, hazard.y, hazard.radius, 0, 6.29); ctx.strokeStyle = '#efc6e2'; ctx.lineWidth = 1.8; ctx.stroke();
        } else if (above) {
          for (let i = 0; i < 7; i++) { const a = i * 2.4 + state.time * .2, r = hazard.radius * .6; ellipse(ctx, hazard.x + Math.cos(a) * r, hazard.y + Math.sin(a) * r - 8 - Math.sin(state.time * 2 + i) * 9, 9 + i % 3 * 2, 7, `rgba(218,173,213,${Math.min(.24, hazard.life * .15)})`); }
        }
      } else if (above && hazard.delay <= 0) {
        const radius = hazard.radius * clamp((hazard.age - hazard.warning) / ATTACKS.brute.duration, 0, 1);
        ctx.beginPath(); ctx.arc(hazard.x, hazard.y, Math.max(1, radius), 0, 6.29); ctx.strokeStyle = '#ffc99655'; ctx.lineWidth = ATTACKS.brute.band * 2; ctx.globalAlpha = Math.min(1, hazard.life * 3); ctx.stroke();
        ctx.beginPath(); ctx.arc(hazard.x, hazard.y, Math.max(1, radius), 0, 6.29); ctx.strokeStyle = '#ffc996'; ctx.lineWidth = 4; ctx.stroke();
        ctx.beginPath(); ctx.arc(hazard.x, hazard.y, Math.max(1, radius - 8), 0, 6.29); ctx.strokeStyle = '#cb8562'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();
    }
  }
  paintLand(ctx, state) {
    const level = state.tide.level;
    for (const shoal of state.world.shoals) {
      const factor = Math.sqrt(Math.max(.03, (.37 - level) / .32));
      ctx.save(); ctx.translate(shoal.x, shoal.y); ctx.rotate(shoal.angle);
      ellipse(ctx, 0, 0, shoal.rx, shoal.ry, '#70927b23');
      if (level < .37) {
        ellipse(ctx, 0, 5, shoal.rx * factor, shoal.ry * factor, '#5d7960');
        ellipse(ctx, 0, 0, shoal.rx * factor, shoal.ry * factor, '#a3a574');
        ellipse(ctx, 0, 0, shoal.rx * factor * .92, shoal.ry * factor * .82, '#89986a');
      }
      ctx.restore();
    }
    for (const island of state.world.islands) {
      if (!this.visible(island.x, island.y, 430)) continue;
      const shore = Math.sqrt(1 - level);
      contour(ctx, island, 1.03); ctx.fillStyle = '#80a18115'; ctx.fill();
      contour(ctx, island, shore + .07, 10); ctx.fillStyle = '#1a443e50'; ctx.fill();
      contour(ctx, island, shore + .035, 3); ctx.strokeStyle = '#b7c4a256'; ctx.lineWidth = 2.2; ctx.stroke();
      contour(ctx, island, shore, 11); ctx.fillStyle = '#485f4b'; ctx.fill();
      contour(ctx, island, shore, 5); ctx.fillStyle = '#7c8055'; ctx.fill();
      contour(ctx, island, shore); ctx.fillStyle = '#a1a576'; ctx.fill();
      contour(ctx, island, Math.max(.1, shore - .032), -1); ctx.fillStyle = '#869869'; ctx.fill();
      contour(ctx, island, Math.max(.1, shore - .08), -2); ctx.fillStyle = '#829269'; ctx.fill();
      ctx.save(); contour(ctx, island, shore); ctx.clip();
      const random = randomGenerator(Math.floor(island.x * island.y));
      for (let i = 0; i < 140; i++) {
        const x = island.x + (random() - .5) * island.rx * 2, y = island.y + (random() - .5) * island.ry * 2;
        const size = 2 + random() * 11;
        if (i % 4 === 0) ellipse(ctx, x, y, size * 2, size * .75, '#4d765034');
        else line(ctx, [x, y, x + size, y - 1], i % 3 ? '#bdbe8845' : '#456b5338', 1.3);
      }
      // A worn path runs through the refuge; it is genuinely submerged by the tide.
      if (island.name === 'Cinder Rest') {
        ctx.beginPath(); ctx.moveTo(1030, 1220); ctx.bezierCurveTo(1160, 1205, 1250, 1170, 1310, 1230); ctx.bezierCurveTo(1370, 1280, 1430, 1280, 1540, 1260);
        ctx.strokeStyle = '#b9b08465'; ctx.lineWidth = 31; ctx.lineCap = 'round'; ctx.stroke();
        for (let i = 0; i < 13; i++) ellipse(ctx, 1150 + i * 23, 1210 + Math.sin(i * .5) * 24, 6, 3, '#c5bd905e');
      }
      ctx.restore();
    }
    // The exposed ribs of a long-lost ferry give the starting refuge its silhouette.
    for (let i = 0; i < 6; i++) {
      const x = 1450 + i * 19, y = 1390 - i * 8;
      if (!this.visible(x, y)) continue;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 14, y - 14, x + 23, y - 59 + i * 2, x + 8, y - 74 + i * 2);
      ctx.strokeStyle = '#203f3c'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#b0ad7c'; ctx.lineWidth = 4; ctx.stroke();
      line(ctx, [x + 8, y - 74 + i * 2, x + 4, y - 70 + i * 2], '#d4c699', 2);
    }
  }
  paintInteraction(ctx, state) {
    const target = state.interaction;
    if (target) {
      ctx.beginPath(); ctx.ellipse(target.x, target.y + 4, 35, 13, 0, 0, 6.29); ctx.strokeStyle = '#f8e4ab'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(state.player.x, state.player.y - 79, 13, -Math.PI / 2, -Math.PI / 2 + clamp(target.progress, 0, 1) * Math.PI * 2); ctx.strokeStyle = '#f3d39c'; ctx.lineWidth = 3; ctx.stroke();
    }
    for (const bell of state.world.bells) if (distance(bell, state.player) < 165) {
      ctx.font = '14px Georgia'; ctx.textAlign = 'center'; ctx.fillStyle = '#f5e4b4'; ctx.shadowColor = '#153c3c'; ctx.shadowBlur = 5;
      ctx.fillText(bell.repaired ? `${bell.name} is singing` : bell.name, bell.x, bell.y - 144); ctx.shadowBlur = 0;
    }
    if (state.player.wet) {
      ctx.font = '11px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#d9e1c1'; ctx.fillText('Wading · losing warmth', state.player.x, state.player.y + 28);
    }
  }
  paintPlacement(ctx, state) {
    const world = this.screenToWorld(this.pointer.x, this.pointer.y), recipe = RECIPES[state.selectedBuild];
    const x = Math.round(world.x / 32) * 32, y = Math.round(world.y / 32) * 32;
    const valid = !placementReason(state, recipe, x, y);
    state.placement = { x, y, valid };
    ctx.save(); ctx.globalAlpha = .55;
    ({ fire: paintBrazier, walk: paintReedwalk, shelter: paintShelter, snare: paintSnare })[recipe.id](ctx, { x, y, fuel: 100, armed: true }, state.time);
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x, y + 3, recipe.radius, recipe.radius * .5, 0, 0, 6.29); ctx.strokeStyle = valid ? '#f6d494' : '#ed9982'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke();
    ctx.font = '12px "Segoe UI"'; ctx.textAlign = 'center'; ctx.fillStyle = valid ? '#fff0c6' : '#ffc2a6'; ctx.fillText(valid ? 'Click to build' : placementReason(state, recipe, x, y), x, y + 48); ctx.restore();
  }
  paintParticles(ctx, dt) {
    for (const particle of this.particles) {
      particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt;
      if (!particle.text) particle.vy += 35 * dt;
      ctx.globalAlpha = clamp(particle.life, 0, 1); ctx.fillStyle = particle.color;
      if (particle.text) { ctx.font = 'bold 15px "Segoe UI"'; ctx.textAlign = 'center'; ctx.fillText(particle.text, particle.x, particle.y); }
      else ellipse(ctx, particle.x, particle.y, particle.size, particle.size * .55, particle.color);
    }
    ctx.globalAlpha = 1; this.particles = this.particles.filter(p => p.life > 0);
    for (const ring of this.rings) {
      ring.age += dt;
      const r = Math.max(1, ring.age * ring.radius * 2);
      ctx.beginPath(); ctx.ellipse(ring.x, ring.y - 4, r, r * .55, 0, 0, 6.29); ctx.strokeStyle = ring.color; ctx.globalAlpha = Math.max(0, 1 - ring.age * 1.5); ctx.lineWidth = 2; ctx.stroke();
    }
    this.rings = this.rings.filter(r => r.age < .7); ctx.globalAlpha = 1;
  }
  paintWeather(ctx, state, time) {
    const storm = state.weather.storm;
    if (storm > .15) {
      ctx.fillStyle = `rgba(38,62,75,${storm * .12})`; ctx.fillRect(0, 0, this.width, this.height);
      ctx.strokeStyle = `rgba(185,211,196,${storm * .25})`; ctx.lineWidth = 1;
      for (let i = 0; i < 110; i++) {
        const x = ((i * 127.3 - time * 330) % (this.width + 100) + this.width + 100) % (this.width + 100);
        const y = (i * 79.7 + time * 510) % (this.height + 60);
        line(ctx, [x, y, x - 9, y + 24], ctx.strokeStyle, 1);
      }
    }
    const fogY = this.height * .7 + Math.sin(time * .12) * 25;
    const fog = ctx.createLinearGradient(0, fogY - 80, 0, fogY + 100);
    fog.addColorStop(0, '#b7c3aa00'); fog.addColorStop(.5, '#b7c3aa08'); fog.addColorStop(1, '#b7c3aa00');
    ctx.fillStyle = fog; ctx.fillRect(0, fogY - 80, this.width, 180);
  }
}
