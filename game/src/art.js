import { randomGenerator } from './config.js';

export const PALETTE = { ink: '#102d32', deep: '#102f39', water: '#24545a', moss: '#526a4b', grass: '#8a9b68', cream: '#efe0b2', brass: '#c79f57', flame: '#ffbb58', red: '#d85d47', mint: '#b6d6bc' };
export function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
}
export function line(ctx, points, color, width = 1) {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function leaf(ctx, x, y, angle, length, width, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.beginPath();
  ctx.moveTo(0, 0); ctx.bezierCurveTo(-width, -length * .4, -width * .35, -length, 0, -length);
  ctx.bezierCurveTo(width * .9, -length * .7, width, -length * .18, 0, 0);
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
function paintWillow(ctx, random) {
  ellipse(ctx, 0, -1, 53, 15, '#102a263b');
  ctx.lineCap = 'round';
  const bend = (random() - .5) * 30;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(bend, -60);
    ctx.bezierCurveTo(-9, -37, Math.cos(a) * 18, -10, Math.cos(a) * 45, Math.sin(a) * 9);
    ctx.strokeStyle = i % 2 ? '#42594b' : '#243e35'; ctx.lineWidth = 8 - i * .5; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-13, -9); ctx.bezierCurveTo(3, -41, -24 + bend, -65, bend - 6, -111);
  ctx.bezierCurveTo(bend + 15, -147, bend + 30, -154, bend + 35, -169);
  ctx.lineTo(bend + 42, -176); ctx.bezierCurveTo(bend + 42, -151, bend + 19, -133, bend + 11, -102);
  ctx.bezierCurveTo(bend - 1, -62, 22, -26, 16, -8); ctx.closePath(); ctx.fillStyle = '#2b4538'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(4, -13); ctx.bezierCurveTo(11, -58, bend - 10, -80, bend + 7, -118);
  ctx.strokeStyle = '#77805a'; ctx.lineWidth = 2; ctx.stroke();
  for (let j = 0; j < 4; j++) {
    const side = j % 2 ? 1 : -1, height = 68 + j * 23;
    const endX = bend + side * (40 + random() * 32), endY = -height - 25;
    ctx.beginPath(); ctx.moveTo(bend, -height + 25); ctx.quadraticCurveTo(endX, -height + 12, endX, endY);
    ctx.strokeStyle = '#324e3f'; ctx.lineWidth = 5 - j * .5; ctx.stroke();
    for (let k = 0; k < 7; k++) {
      const px = endX + (random() - .5) * 43, py = endY + (random() - .5) * 30;
      leaf(ctx, px, py, side * .8 + (random() - .5), 29 + random() * 24, 13 + random() * 5, ['#345e4e', '#446d54', '#5c815e', '#75916a'][Math.floor(random() * 4)]);
      if (k % 2 === 0) {
        const drop = 24 + random() * 35;
        ctx.beginPath(); ctx.moveTo(px, py - 12); ctx.quadraticCurveTo(px + 8, py + drop * .5, px + 3, py + drop);
        ctx.strokeStyle = '#8b9e6b'; ctx.lineWidth = 1; ctx.stroke();
        ellipse(ctx, px + 3, py + drop, 3, 5.5, j === 2 ? '#d9bd73' : '#91aa79');
      }
    }
  }
  for (let i = 0; i < 8; i++) leaf(ctx, (random() - .5) * 40, 0, (random() - .5) * 2, 16 + random() * 22, 4, '#6e8961');
}
function paintGrass(ctx, random) {
  for (let j = 0; j < 10; j++) {
    const x = (random() - .5) * 34, y = (random() - .5) * 10;
    const h = 8 + random() * 18;
    ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.quadraticCurveTo(x - 4, y - h * .55, x + (random() - .5) * 12, y - h);
    ctx.quadraticCurveTo(x + 3, y - h * .4, x + 2, y); ctx.fillStyle = ['#667d53', '#92a26c', '#adc283', '#42654f'][j % 4]; ctx.fill();
  }
}
function paintRock(ctx, random) {
  const width = 18 + random() * 20, height = 18 + random() * 28, peak = (random() - .5) * width;
  ellipse(ctx, 0, 1, width, 9, '#102b2c36');
  ctx.beginPath(); ctx.moveTo(-width, 0); ctx.lineTo(-width * .74, -height * .7); ctx.lineTo(peak, -height); ctx.lineTo(width * .8, -height * .68); ctx.lineTo(width, -2); ctx.lineTo(width * .4, 7); ctx.closePath(); ctx.fillStyle = '#58747b'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-width * .74, -height * .7); ctx.lineTo(peak, -height); ctx.lineTo(width * .8, -height * .68); ctx.lineTo(1, -height * .35); ctx.closePath(); ctx.fillStyle = '#acbdb2'; ctx.fill();
  line(ctx, [1, -height * .35, 3, 4], '#324f5d', 1.8);
  if (random() > .5) line(ctx, [-width * .6, -height * .5, 0, -height * .58, width * .55, -height * .4], '#dde2c8', 1.4);
  for (let i = 0; i < 5; i++) ellipse(ctx, (random() - .5) * width, -5 - random() * height * .5, 3 + random() * 4, 2, '#91a96e');
}
function paintAlder(ctx, random) {
  const lean = (random() - .5) * 26;
  ellipse(ctx, 0, 0, 38, 12, '#102c3945');
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 5, -5); ctx.bezierCurveTo(side * 22, -60, lean + side * 11, -101, lean + side * 34, -160);
    ctx.strokeStyle = '#314f5a'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#b3c9bb'; ctx.lineWidth = 7; ctx.stroke();
    for (let j = 0; j < 6; j++) {
      const y = -35 - j * 20, x = lean * j / 7 + side * (8 + j * 3);
      line(ctx, [x - 4, y, x + 5, y - 2], '#4d6870', 2);
      const end = x + side * (22 + random() * 22);
      line(ctx, [x, y, end, y - 18], '#809c91', 3);
      for (let k = 0; k < 5; k++) leaf(ctx, end + (random() - .5) * 36, y - 12 + (random() - .5) * 27, side * .6 + random() - .5, 19 + random() * 16, 8, ['#506f74', '#819e95', '#b6b8a3', '#b2a0b3'][k % 4]);
    }
    line(ctx, [side * 5, -6, side * 24, 3, side * 36, 0], '#7e9d8b', 4);
  }
}
function paintSnag(ctx, random) {
  ellipse(ctx, 0, 1, 32, 10, '#102b3048');
  const lean = (random() - .5) * 25;
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-8, -42); ctx.lineTo(lean - 8, -110); ctx.lineTo(lean + 7, -137); ctx.lineTo(lean + 3, -74); ctx.lineTo(15, -8); ctx.lineTo(29, 3); ctx.closePath(); ctx.fillStyle = '#52645a'; ctx.fill();
  for (const side of [-1, 1]) { line(ctx, [lean, -74, lean + side * 31, -99, lean + side * 40, -128], '#65786a', 7); line(ctx, [lean + side * 30, -100, lean + side * 48, -97], '#99a789', 2); }
  line(ctx, [-5, -10, -1, -55, lean - 1, -97], '#b3af82', 2);
  ellipse(ctx, 1, -30, 6, 14, '#233f41');
  for (let i = 0; i < 3; i++) { ellipse(ctx, -10 - i * 3, -29 - i * 10, 9 - i, 4, '#b88e72'); line(ctx, [-18 - i * 2, -29 - i * 10, -4 - i * 2, -30 - i * 10], '#e4c6a1', 1.5); }
}
function paintFern(ctx, random) {
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 9, h = 15 + random() * 23;
    line(ctx, [0, 0, x, -h], '#9fba79', 1.4);
    for (let j = 1; j < 6; j++) { const t = j / 6, px = x * t, py = -h * t; for (const side of [-1, 1]) leaf(ctx, px, py, side * .9, 9 * (1 - t) + 4, 3, side < 0 ? '#5d946e' : '#a2bc80'); }
  }
}
function paintFlowers(ctx, random) {
  for (let i = 0; i < 4; i++) {
    const x = (random() - .5) * 37, y = -6 - random() * 17;
    line(ctx, [x, 1, x + 2, y], '#668f75', 1.2);
    for (let j = 0; j < 5; j++) ellipse(ctx, x + 2 + Math.cos(j * 1.257) * 3.5, y + Math.sin(j * 1.257) * 2.5, 2.3, 1.7, i % 2 ? '#ddc1d5' : '#e8d795');
    ellipse(ctx, x + 2, y, 1.6, 1.6, '#fff1bd');
  }
}
function paintWood(ctx, random) {
  ctx.save(); ctx.rotate(-.23);
  ellipse(ctx, 0, 1, 37, 10, '#1b332c40');
  ctx.beginPath(); ctx.moveTo(-31, -7); ctx.quadraticCurveTo(-7, -22, 32, -12); ctx.lineTo(36, -1); ctx.quadraticCurveTo(9, -4, -27, 8); ctx.closePath(); ctx.fillStyle = '#8d7453'; ctx.fill();
  ellipse(ctx, -29, 0, 7, 9, '#c0a06b'); ellipse(ctx, -29, 0, 4, 6, '#745f45'); ellipse(ctx, -29, 0, 2, 3, '#bca171');
  line(ctx, [-18, -6, 1, -12, 30, -8], '#d0b47a', 2);
  line(ctx, [-12, 0, 9, -5, 29, -3], '#4e5640', 2);
  ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(6, -27); ctx.lineTo(12, -29); ctx.lineTo(9, -11); ctx.fillStyle = '#8b7953'; ctx.fill();
  for (let i = 0; i < 8; i++) leaf(ctx, random() * 55 - 22, -7, (random() - .5) * 2, 7 + random() * 9, 3, '#7b9b67');
  ctx.restore();
}
function paintReeds(ctx, random) {
  ellipse(ctx, 0, 0, 30, 9, '#264c3b44');
  for (let j = 0; j < 15; j++) {
    const x = (random() - .5) * 40, h = 29 + random() * 34, lean = (random() - .5) * 18;
    line(ctx, [x, 0, x + lean * .3, -h * .55, x + lean, -h], ['#bac48b', '#7e9b68', '#d4c58c'][j % 3], 1.6);
    if (j % 2 === 0) { leaf(ctx, x, -9, lean > 0 ? .7 : -.7, 28, 4, '#8da673'); ellipse(ctx, x + lean, -h, 2.8, 7, '#dbc18a'); }
  }
}
function paintBulb(ctx, random) {
  ellipse(ctx, 0, 0, 24, 8, '#284b3545');
  for (let j = 0; j < 7; j++) leaf(ctx, (random() - .5) * 25, -2, (j - 3) * .4, 28 + random() * 14, 7, j % 2 ? '#7f9d70' : '#4d785c');
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 9, y = j % 2 ? -2 : -7;
    ctx.beginPath(); ctx.moveTo(x, y - 23); ctx.bezierCurveTo(x - 2, y - 16, x - 12, y - 11, x - 9, y - 3); ctx.bezierCurveTo(x - 3, y + 4, x + 9, y, x + 8, y - 8); ctx.bezierCurveTo(x + 6, y - 15, x + 1, y - 17, x, y - 23); ctx.fillStyle = j % 2 ? '#d18c79' : '#e6ac84'; ctx.fill();
    line(ctx, [x - 1, y - 15, x - 4, y - 6], '#f3d3a2', 1.5);
  }
}
function paintAmber(ctx, random) {
  ellipse(ctx, 0, 0, 26, 8, '#28463852');
  ctx.beginPath(); ctx.moveTo(-25, 0); ctx.lineTo(-11, -15); ctx.lineTo(14, -18); ctx.lineTo(29, -2); ctx.lineTo(3, 5); ctx.closePath(); ctx.fillStyle = '#50695a'; ctx.fill();
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 9, h = 16 + random() * 22, y = j % 2 ? -2 : -8;
    ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x - 6, y - h * .6); ctx.lineTo(x, y - h); ctx.lineTo(x + 6, y - h * .68); ctx.lineTo(x + 5, y); ctx.closePath(); ctx.fillStyle = ['#e6a749', '#f2c56e', '#bc783c'][j % 3]; ctx.fill();
    line(ctx, [x, y - h + 3, x - 2, y - 3], '#ffe4a0', 1.3);
  }
}

export function createArtBank() {
  const bank = new Map();
  for (const kind of ['tree', 'alder', 'snag', 'fern', 'flower', 'grass', 'rock', 'wood', 'reed', 'bulb', 'amber']) {
    for (let v = 0; v < 6; v++) {
      const tall = ['tree', 'alder', 'snag'].includes(kind);
      const canvas = document.createElement('canvas'); canvas.width = tall ? 230 : 120; canvas.height = tall ? 265 : 135;
      const ctx = canvas.getContext('2d'); const anchor = { x: canvas.width / 2, y: canvas.height - 24 };
      ctx.translate(anchor.x, anchor.y);
      const random = randomGenerator(187 + v * 19 + kind.charCodeAt(0));
      ({ tree: paintWillow, alder: paintAlder, snag: paintSnag, fern: paintFern, flower: paintFlowers, grass: paintGrass, rock: paintRock, wood: paintWood, reed: paintReeds, bulb: paintBulb, amber: paintAmber })[kind](ctx, random);
      let rim;
      if (['wood', 'reed', 'bulb', 'amber'].includes(kind)) { rim = document.createElement('canvas'); rim.width = canvas.width; rim.height = canvas.height; const r = rim.getContext('2d'); r.drawImage(canvas, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = '#fff0c0'; r.fillRect(0, 0, rim.width, rim.height); }
      bank.set(`${kind}${v}`, { canvas, rim, ...anchor });
    }
  }
  return bank;
}
export function drawArt(ctx, bank, kind, x, y, scale = 1, variation = 0) {
  const asset = bank.get(`${kind}${Math.floor(variation * 5.99)}`);
  if (asset) ctx.drawImage(asset.canvas, x - asset.x * scale, y - asset.y * scale, asset.canvas.width * scale, asset.canvas.height * scale);
}
export function paintKeeper(ctx, player, time) {
  const step = Math.sin(player.stepping), moving = Math.hypot(player.vx, player.vy) > 1;
  const bob = moving ? Math.abs(step) * 2 : Math.sin(time * 2) * .7;
  ctx.save(); ctx.translate(player.x, player.y);
  ellipse(ctx, 0, 0, 19, 7, '#09272d60');
  if (player.wet) {
    ctx.strokeStyle = '#afc8ad7a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 2, 25 + Math.sin(time * 5) * 3, 8, 0, 0, 6.29); ctx.stroke();
  }
  if (player.invulnerable > 0 && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = .6;
  ctx.translate(0, -bob);
  // Boots, an oilcloth coat, a knitted hood and a swinging brass lantern.
  line(ctx, [-7, -14, -9 - step * (moving ? 3 : 0), -1, -3 - step * 3, 0], '#162f32', 7);
  line(ctx, [6, -14, 9 + step * (moving ? 3 : 0), -2, 14 + step * 3, -2], '#162f32', 7);
  ctx.beginPath(); ctx.moveTo(-10, -44); ctx.quadraticCurveTo(-20, -30, -23, -12); ctx.quadraticCurveTo(-3, -2, 20, -14); ctx.lineTo(12, -44); ctx.closePath(); ctx.fillStyle = '#233f40'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-9, -43); ctx.quadraticCurveTo(-4, -32, -12, -11); ctx.quadraticCurveTo(-1, -7, 10, -13); ctx.lineTo(9, -44); ctx.closePath(); ctx.fillStyle = '#477b72'; ctx.fill();
  line(ctx, [-13, -28, -18, -13, -8, -9], '#89a188', 1.4);
  ctx.beginPath(); ctx.moveTo(-9, -42); ctx.lineTo(-22, -35); ctx.lineTo(-26 - Math.sin(time * 5) * 3, -17); ctx.lineTo(-13, -24); ctx.closePath(); ctx.fillStyle = '#b94838'; ctx.fill();
  ellipse(ctx, 0, -48, 15, 16, '#9b3f34');
  ctx.beginPath(); ctx.moveTo(-14, -45); ctx.bezierCurveTo(-20, -61, 0, -75, 14, -56); ctx.lineTo(16, -43); ctx.quadraticCurveTo(6, -48, -14, -45); ctx.fillStyle = '#df6d51'; ctx.fill();
  line(ctx, [-12, -55, -3, -63, 6, -62], '#f2ad77', 2);
  const face = player.facing > 0 ? 6 : -4;
  ellipse(ctx, face, -48, 7, 8, '#ecc79b');
  line(ctx, [face + player.facing * 2, -51, face + player.facing * 2, -48], '#213b3a', 1.6);
  ctx.beginPath(); ctx.moveTo(-14, -44); ctx.quadraticCurveTo(3, -37, 16, -44); ctx.lineTo(13, -37); ctx.quadraticCurveTo(-4, -33, -14, -40); ctx.fillStyle = '#e47a51'; ctx.fill();
  line(ctx, [9, -34, 21, -28, 29, -33], '#365c56', 7);
  ellipse(ctx, 28, -33, 4, 4, '#e1bb8a');
  const lanternX = 30, lanternY = -24 + Math.sin(player.stepping * .5) * 1.5;
  ctx.strokeStyle = '#e2b674'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lanternX, lanternY - 5, 5, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#745b3b'; ctx.fillRect(lanternX - 6, lanternY - 4, 12, 17);
  ctx.fillStyle = player.lantern > 0 ? '#ffda86' : '#53665a'; ctx.fillRect(lanternX - 4, lanternY - 2, 8, 11);
  line(ctx, [lanternX, lanternY - 3, lanternX, lanternY + 10], '#d6a05b', 1.5);
  ctx.fillStyle = '#eac082'; ctx.fillRect(lanternX - 7, lanternY + 10, 14, 3);
  if (player.lantern > 0) ellipse(ctx, lanternX, lanternY + 3, 2, 4, '#fff5bf');
  ctx.restore();
}
export function paintMudling(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y); ctx.scale(enemy.angle && Math.cos(enemy.angle) < 0 ? -1 : 1, 1);
  const breathing = Math.sin(time * 3 + enemy.id) * 1.8;
  ellipse(ctx, 0, 0, 32, 10, '#061e2f69');
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 3; i++) {
      const x = -21 + i * 18, gait = Math.sin(time * (enemy.state === 'charge' ? 18 : 6) + i * 2 + side);
      line(ctx, [x, -11, x + side * 10, -4 - Math.abs(gait) * 4, x + side * 14 + gait * 3, 5], '#1d403f', 5);
      line(ctx, [x + side * 10, -4 - Math.abs(gait) * 4, x + side * 14 + gait * 3, 5], '#72917a', 1.2);
    }
  }
  ctx.beginPath(); ctx.moveTo(-33, -11); ctx.bezierCurveTo(-36, -36, -14, -52 + breathing, 7, -40); ctx.bezierCurveTo(27, -32, 32, -20, 27, -12); ctx.quadraticCurveTo(-4, 1, -33, -11); ctx.fillStyle = enemy.hit > 0 ? '#a6b897' : '#294c49'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-32, -21); ctx.quadraticCurveTo(-8, -51, 14, -31); ctx.quadraticCurveTo(-4, -37, -32, -21); ctx.fillStyle = '#5b7a60'; ctx.fill();
  for (let i = 0; i < 5; i++) {
    const x = -23 + i * 9;
    leaf(ctx, x, -28 - Math.sin(i) * 6, (i - 2) * .4, 18 + i % 3 * 9, 3.5, i % 2 ? '#85966c' : '#4c7963');
  }
  ctx.beginPath(); ctx.moveTo(11, -26); ctx.lineTo(31, -31); ctx.lineTo(39, -17); ctx.lineTo(28, -9); ctx.lineTo(13, -13); ctx.fillStyle = '#24413e'; ctx.fill();
  const anger = enemy.state === 'windup' || enemy.state === 'charge';
  line(ctx, [24, -23, 33, -23], anger ? '#ff9e68' : '#d0ddaa', 3);
  line(ctx, [28, -10, 37, -5, 42, -10], '#b4b28b', 2);
  ctx.restore();
}
export function paintHushwing(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y - 25 + Math.sin(time * 3 + enemy.id) * 7);
  ellipse(ctx, 0, 25, 19, 6, '#051e2d40');
  for (let side = -1; side <= 1; side += 2) {
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.bezierCurveTo(side * 18, -34, side * 48, -31 + Math.sin(time * 9) * 8, side * 39, -4); ctx.bezierCurveTo(side * 35, 15, side * 14, 7, side * 6, 20); ctx.quadraticCurveTo(side * 9, 1, 0, -8); ctx.fillStyle = '#9ecbbd80'; ctx.fill();
    ctx.strokeStyle = '#d0e2be'; ctx.lineWidth = 1; ctx.stroke();
    line(ctx, [0, -8, side * 28, -15, side * 39, -4], '#7aa99d', 1);
    line(ctx, [side * 4, 0, side * 15, 9, side * 13, 29], '#9dc8b8', 1);
  }
  ellipse(ctx, 0, 0, 5, 15, enemy.hit > 0 ? '#fff4bf' : '#c6dbb2');
  line(ctx, [-2, -13, -9, -22, -13, -20], '#d9e4bc', 1.4); line(ctx, [2, -13, 9, -22, 13, -20], '#d9e4bc', 1.4);
  ellipse(ctx, -3, -7, 1.5, 2, '#173e45'); ellipse(ctx, 3, -7, 1.5, 2, '#173e45');
  ctx.restore();
}
export function paintReedstalker(ctx, enemy, time) {
  const moving = ['stalk', 'leap', 'flee'].includes(enemy.state), leap = enemy.state === 'leap';
  const crouch = enemy.state === 'windup' ? enemy.windup * 9 : 0;
  ctx.save(); ctx.translate(enemy.x, enemy.y);
  ellipse(ctx, 0, 2, leap ? 18 : 27, 7, '#071f3266');
  ctx.scale(Math.cos(enemy.angle) < 0 ? -1 : 1, 1);
  ctx.translate(0, leap ? -23 : crouch);
  for (const side of [-1, 1]) {
    const step = moving ? Math.sin(time * 15 + side * 2) * 8 : Math.sin(time * 2) * 1.5;
    line(ctx, [-12, -23, -29 + step, -14, -35 + step * .5, -1], '#31464b', 6);
    line(ctx, [12, -24, 29 - step, -13, 34 - step * .5, 0], '#5c5745', 5);
    line(ctx, [27 - step, -13, 34 - step * .5, 0, 42 - step * .5, 0], '#e6c794', 1.6);
  }
  ctx.beginPath(); ctx.moveTo(-27, -24); ctx.bezierCurveTo(-13, -50, 18, -48, 28, -24); ctx.lineTo(15, -10); ctx.lineTo(-15, -12); ctx.closePath(); ctx.fillStyle = enemy.hit > 0 ? '#ffe5ab' : '#855944'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-22, -29); ctx.quadraticCurveTo(0, -52, 22, -29); ctx.quadraticCurveTo(0, -39, -22, -29); ctx.fillStyle = '#d49d5e'; ctx.fill();
  for (const side of [-1, 1]) {
    leaf(ctx, side * 12, -36, side * .4, 24, 5, '#c5b877');
    line(ctx, [side * 8, -28, side * 18, -30], enemy.state === 'windup' ? '#fff3b9' : '#f2b45c', 3);
    line(ctx, [side * 12, -17, side * 25, -10, side * 29, -18], '#eee0b4', 2.5);
  }
  line(ctx, [-4, -15, 0, -10, 5, -15], '#2a3035', 2);
  ctx.restore();
}
export function paintSporeback(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y);
  const pulse = enemy.state === 'windup' ? 1 + enemy.windup * .18 : 1 + Math.sin(time * 2 + enemy.id) * .025;
  ellipse(ctx, 0, 1, 36, 10, '#101c3766');
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = side * (13 + i * 6), sway = Math.sin(time * 4 + i * 2) * 3;
    line(ctx, [side * 9, -15, x + side * 12, -8, x + side * 18 + sway, 2], '#4c5262', 4);
    line(ctx, [x + side * 12, -8, x + side * 18 + sway, 2], '#bdacba', 1);
  }
  ellipse(ctx, 0, -22, 23, 22, enemy.hit > 0 ? '#f0d5d6' : '#65556b');
  ctx.save(); ctx.translate(0, -34); ctx.scale(pulse, pulse);
  ctx.beginPath(); ctx.moveTo(-37, 0); ctx.bezierCurveTo(-27, -39, 18, -51, 37, -3); ctx.quadraticCurveTo(12, 13, -37, 0); ctx.fillStyle = '#9e758e'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-32, -5); ctx.bezierCurveTo(-15, -33, 13, -39, 28, -9); ctx.quadraticCurveTo(0, -22, -32, -5); ctx.fillStyle = '#d2a7b6'; ctx.fill();
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 11; ellipse(ctx, x, -11 - Math.sin(i * 1.3) * 12, 3, 2, '#ead7b9'); }
  ellipse(ctx, 5, -29, 8, 5, enemy.state === 'windup' ? '#f0c5ee' : '#624760');
  ctx.restore();
  ellipse(ctx, -8, -20, 3, 2, '#efd5ad'); ellipse(ctx, 8, -20, 3, 2, '#efd5ad');
  for (let i = 0; i < 4; i++) { const age = (time * .4 + i / 4) % 1; ellipse(ctx, Math.sin(i * 5 + time) * 18, -55 - age * 27, 1.6, 1.6, `rgba(232,183,218,${1 - age})`); }
  ctx.restore();
}
export function paintBellower(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y);
  const exposed = enemy.cracked > 0 || enemy.state === 'recover';
  const windup = enemy.state === 'windup' ? enemy.windup : 0;
  ellipse(ctx, 0, 4, 51, 15, '#071e326e');
  const step = enemy.state === 'stalk' ? Math.sin(time * 5 + enemy.id) * 5 : 0;
  for (const side of [-1, 1]) {
    line(ctx, [side * 21, -26, side * 28, -9, side * 36 + step * side, 3], '#343f43', 13);
    line(ctx, [side * 26, -63, side * (45 + windup * 9), -39 - windup * 36, side * (48 + windup * 16), -13 - windup * 57], '#5b5146', 15);
    line(ctx, [side * (48 + windup * 16), -13 - windup * 57, side * (52 + windup * 16), -7 - windup * 57], '#c1b58b', 4);
  }
  ctx.beginPath(); ctx.moveTo(-32, -17); ctx.lineTo(-39, -56); ctx.quadraticCurveTo(-35, -86, 0, -91); ctx.quadraticCurveTo(35, -86, 39, -56); ctx.lineTo(32, -17); ctx.quadraticCurveTo(0, -3, -32, -17); ctx.fillStyle = enemy.hit > 0 ? '#ab9680' : '#494e48'; ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 2, -80); ctx.lineTo(side * 29, -70); ctx.lineTo(side * 35, -31); ctx.lineTo(side * 12, -22); ctx.lineTo(side * (exposed ? 20 : 3), -53); ctx.closePath(); ctx.fillStyle = side < 0 ? '#71816a' : '#8e9570'; ctx.fill();
    line(ctx, [side * 8, -72, side * 23, -63, side * 28, -39], '#c9bd8f', 1.5);
    line(ctx, [side * 20, -75, side * 37, -105, side * 26, -101, side * 27, -116], '#a7a180', 5);
  }
  ellipse(ctx, 0, -47, exposed ? 12 : 4, exposed ? 15 : 10, exposed ? '#ffb574' : '#d19462');
  if (exposed) { ellipse(ctx, 0, -48, 5, 9, '#ffe2a5'); line(ctx, [-10, -53, -18, -59, -21, -52], '#ee9873', 2); }
  ellipse(ctx, 0, -81, 17, 13, '#394644');
  line(ctx, [-12, -84, -4, -82], '#ffb67c', 3); line(ctx, [4, -82, 12, -84], '#ffb67c', 3);
  ctx.beginPath(); ctx.moveTo(-10, -73); ctx.quadraticCurveTo(0, -65, 10, -73); ctx.strokeStyle = '#cdc498'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 5; i++) leaf(ctx, -24 + i * 12, -71, (i - 2) * .4, 20 + i % 2 * 10, 4, '#849066');
  ctx.restore();
}
export function paintBrazier(ctx, building, time) {
  ctx.save(); ctx.translate(building.x, building.y);
  ellipse(ctx, 0, 1, 40, 11, '#122e354b');
  for (const [x, y] of [[-22, 0], [21, 0], [0, 10]]) {
    line(ctx, [x, y - 25, x * 1.2, y + 8], '#544e38', 6); line(ctx, [x - 1, y - 25, x * 1.2 - 1, y + 4], '#b19a60', 1.5);
  }
  ellipse(ctx, 0, -24, 29, 11, '#9e7e49'); ellipse(ctx, 0, -28, 29, 10, '#d6b779'); ellipse(ctx, 0, -29, 23, 7, '#4b4931');
  for (let i = 0; i < 5; i++) line(ctx, [-18 + i * 7, -28, -6 + i * 6, -33], '#5f4935', 4);
  if (building.fuel > 0) {
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 5, height = 16 + Math.sin(time * 12 + i * 2) * 7 + (i % 2) * 12;
      ctx.beginPath(); ctx.moveTo(x - 7, -30); ctx.bezierCurveTo(x - 14, -41, x + 8, -42 - height, x + 2, -34 - height); ctx.bezierCurveTo(x + 16, -44, x + 10, -27, x - 7, -30); ctx.fillStyle = i % 2 ? '#ffd784' : '#e88c48'; ctx.fill();
    }
    ellipse(ctx, 0, -33, 10, 6, '#fff0ae');
    for (let i = 0; i < 4; i++) {
      const age = (time * .6 + i / 4) % 1;
      ellipse(ctx, Math.sin(age * 10 + i) * age * 22, -40 - age * 48, 1.2, 2, `rgba(255,204,109,${1 - age})`);
    }
  }
  ctx.restore();
}
export function paintReedwalk(ctx, building) {
  ctx.save(); ctx.translate(building.x, building.y);
  ellipse(ctx, 0, 4, 51, 28, '#142f3445');
  for (const x of [-43, 43]) for (const y of [-21, 21]) {
    line(ctx, [x, y - 4, x, y + 13], '#423f2f', 5); line(ctx, [x - 1, y - 9, x - 1, y + 6], '#c5ad70', 1.3);
  }
  for (let i = 0; i < 9; i++) {
    const x = -45 + i * 10;
    ctx.fillStyle = i % 3 ? '#b49c64' : '#988750'; ctx.fillRect(x, -31 + i % 2 * 1.5, 9, 53);
    line(ctx, [x + 2, -27, x + 2, 18], '#d3c68a', 1);
  }
  for (const y of [-23, 15]) line(ctx, [-47, y, 45, y], '#4d6147', 2.3);
  ctx.restore();
}
export function paintShelter(ctx, building) {
  ctx.save(); ctx.translate(building.x, building.y);
  ellipse(ctx, 0, 4, 56, 16, '#183a3e55');
  for (const x of [-39, 39]) line(ctx, [x, -36, x, 8], '#6f6543', 5);
  ctx.beginPath(); ctx.moveTo(-43, -9); ctx.lineTo(-10, -80); ctx.lineTo(44, -8); ctx.lineTo(16, 6); ctx.closePath(); ctx.fillStyle = '#9e9d63'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, -80); ctx.lineTo(44, -8); ctx.lineTo(16, 6); ctx.lineTo(6, -13); ctx.closePath(); ctx.fillStyle = '#667d51'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, -51); ctx.lineTo(-20, -3); ctx.lineTo(15, 0); ctx.closePath(); ctx.fillStyle = '#233d36'; ctx.fill();
  for (let i = 0; i < 10; i++) line(ctx, [-10, -77 + i * 5, -42 + i * 3, -11], i % 2 ? '#b8ae72' : '#80905e', 1.3);
  line(ctx, [-11, -83, 47, -8], '#d9ca8b', 3);
  leaf(ctx, 34, -10, .4, 30, 4, '#7a965b');
  ctx.restore();
}
export function paintSnare(ctx, building) {
  ctx.save(); ctx.translate(building.x, building.y);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(0, -1, 12 + i * 4, 5 + i * 2, 0, 0, 6.29); ctx.strokeStyle = building.armed ? '#d5c387' : '#5e6f58'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  for (const x of [-24, 25]) line(ctx, [x, 1, x + 2, -21, x + 5, -18], '#a79565', 3);
  ctx.restore();
}
export function paintTideBell(ctx, bell, time) {
  ctx.save(); ctx.translate(bell.x, bell.y);
  ellipse(ctx, 0, 6, 59, 19, '#1a363c60');
  ellipse(ctx, 0, -3, 48, 18, '#5a7467'); ellipse(ctx, 0, -10, 46, 17, '#a2aa83');
  for (const side of [-1, 1]) {
    const x = side * 29;
    ctx.beginPath(); ctx.moveTo(x - 10, -13); ctx.lineTo(x - 8, -99); ctx.lineTo(x + 4, -112); ctx.lineTo(x + 12, -99); ctx.lineTo(x + 9, -13); ctx.closePath(); ctx.fillStyle = side < 0 ? '#859a7b' : '#506f61'; ctx.fill();
    line(ctx, [x - 4, -25, x - 3, -94], '#bdc29a', 2);
  }
  ctx.beginPath(); ctx.moveTo(-41, -101); ctx.quadraticCurveTo(-1, -133, 41, -101); ctx.lineTo(39, -87); ctx.quadraticCurveTo(0, -113, -40, -87); ctx.fillStyle = '#819578'; ctx.fill();
  line(ctx, [-33, -104, -2, -119, 33, -104], '#c0c6a0', 2.5);
  line(ctx, [0, -109, 0, -88], '#a18a55', 3);
  const sway = bell.repaired ? Math.sin(time * 1.4 + bell.x) * .075 : .04;
  ctx.save(); ctx.translate(0, -82); ctx.rotate(sway);
  ctx.beginPath(); ctx.moveTo(-10, -2); ctx.quadraticCurveTo(-13, 14, -22, 23); ctx.quadraticCurveTo(0, 34, 22, 23); ctx.quadraticCurveTo(12, 13, 10, -2); ctx.closePath(); ctx.fillStyle = bell.repaired ? '#e1b86b' : '#7e8460'; ctx.fill();
  ellipse(ctx, 0, 24, 21, 6, bell.repaired ? '#ffe8a0' : '#465b49'); ellipse(ctx, 0, 27, 4, 7, '#d4b477');
  line(ctx, [-6, 2, -10, 15], '#f4d293', 2);
  ctx.restore();
  for (let i = 0; i < 6; i++) leaf(ctx, -38 + i * 13, -3, (i - 2) * .2, 20 + (i % 3) * 5, 4, '#6c895e');
  ctx.restore();
}
