import { clamp, distance } from './config.js';
import { fireNear } from './world.js';
import { bossTelegraph, dangerSignal } from './presentation.js';
import { drawArt, ellipse, line, paintBellower, paintHushwing, paintMudling, paintReedstalker, paintSporeback } from './art.js';

// Real-time focus owns no gameplay state: the caller applies its delta to every system.
export class FocusClock {
  constructor() { this.reset(); }
  reset() { this.remaining = 0; this.cooldown = 0; this.scale = 1; this.triggers = 0; this.exposed = new Set(); }
  advance(dt, playing, reduced = false) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (reduced) this.remaining = 0;
    if (!playing) { this.scale = 1; return 0; }
    this.cooldown = Math.max(0, this.cooldown - dt);
    const slowed = Math.min(dt, this.remaining); this.remaining = Math.max(0, this.remaining - dt);
    const delta = dt - slowed + slowed * .3; this.scale = dt ? delta / dt : 1;
    return delta;
  }
  observe(state, reduced = false) {
    const opened = state.enemies.filter(e => e.kind === 'brute' && e.health > 0 && e.cracked > 0);
    const fresh = opened.filter(e => !this.exposed.has(e.id) && distance(e, state.player) < 360);
    this.exposed = new Set(opened.map(e => e.id));
    if (state.mode === 'playing' && !reduced && fresh.length && this.cooldown <= 0) { this.remaining = .25; this.cooldown = 2; this.triggers++; }
    return fresh;
  }
  snapshot() { return { remaining: this.remaining, cooldown: this.cooldown, scale: this.scale, triggers: this.triggers }; }
}
export function frameTiming(clock, rawDt, mode, reduced = false) {
  const realDt = Number.isFinite(rawDt) ? Math.max(0, rawDt) : 0;
  const simulationDt = Math.min(.12, clock.advance(realDt, mode === 'playing', reduced));
  return { simulationDt, visualDt: mode === 'playing' ? simulationDt : mode === 'title' ? Math.min(.12, realDt) : 0 };
}

const painters = { mudling: paintMudling, moth: paintHushwing, skitter: paintReedstalker, spitter: paintSporeback, brute: paintBellower };
export class FenFeedback {
  constructor(art) {
    this.art = art; this.sprite = document.createElement('canvas'); this.tint = document.createElement('canvas');
    for (const canvas of [this.sprite, this.tint]) { canvas.width = 200; canvas.height = 240; }
    this.spriteContext = this.sprite.getContext('2d'); this.tintContext = this.tint.getContext('2d'); this.reset();
  }
  reset() { this.age = 0; this.hits = new Map(); this.flashes = new Map(); this.steps = new Map(); this.pickupFlights = []; this.ghosts = []; this.mists = []; }
  update(state, dt, reduced) {
    const elapsed = state.mode === 'playing' ? dt : 0; this.age += elapsed;
    for (const entries of [this.pickupFlights, this.ghosts, this.mists]) for (const item of entries) item.age += elapsed;
    this.pickupFlights = this.pickupFlights.filter(p => p.age < .65); this.ghosts = this.ghosts.filter(p => p.age < .18); this.mists = this.mists.filter(p => p.age < .7);
    const ids = new Set(state.enemies.map(e => e.id));
    for (const map of [this.hits, this.flashes, this.steps]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
    for (const e of state.enemies) {
      if (e.hit > (this.hits.get(e.id) || 0) + .04) this.flashes.set(e.id, this.age + .08);
      this.hits.set(e.id, e.hit);
      if (e.kind === 'brute' && e.health > 0 && e.state === 'stalk' && !reduced) {
        const step = Math.floor(state.time * 1.5 + e.id);
        if (this.steps.has(e.id) && this.steps.get(e.id) !== step) this.mists.push({ x: e.x, y: e.y, age: 0 });
        this.steps.set(e.id, step);
      }
    }
    if (this.mists.length > 24) this.mists.splice(0, this.mists.length - 24);
  }
  event(event, state) {
    if (event.type === 'gather') {
      const resource = state.world.resources.find(r => r.kind === event.kind && Math.hypot(r.x - event.x, r.y - event.y) < 1);
      this.pickupFlights.push({ x: event.x, y: event.y, kind: event.kind, variation: resource?.variation || 0, age: 0 });
      if (this.pickupFlights.length > 16) this.pickupFlights.shift();
    }
    if (event.type === 'defeat') {
      const enemy = state.enemies.find(e => e.kind === event.kind && Math.hypot(e.x - event.x, e.y - event.y) < 2);
      if (enemy) this.ghosts.push({ enemy: { ...enemy }, age: 0 });
      if (this.ghosts.length > 12) this.ghosts.shift();
    }
    if ((event.type === 'warning' && event.kind === 'brute') || event.type === 'slam') this.mists.push({ x: event.x, y: event.y, age: 0 });
  }
  mask(color) {
    const ctx = this.tintContext; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, 200, 240); ctx.drawImage(this.sprite, 0, 0);
    ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = color; ctx.fillRect(0, 0, 200, 240); ctx.globalCompositeOperation = 'source-over';
    return this.tint;
  }
  body(enemy, time, reduced) {
    const ctx = this.spriteContext; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 200, 240);
    ctx.translate(100, 216);
    const breath = enemy.kind === 'brute' && !reduced ? Math.sin(time * 1.5 + enemy.id) * .026 : 0;
    const pull = enemy.state === 'windup' && enemy.kind !== 'brute' ? clamp((enemy.windupDuration - enemy.timer) / .3, 0, 1) : 0;
    ctx.translate(-Math.cos(enemy.angle) * pull * 6, -Math.sin(enemy.angle) * pull * 3);
    ctx.scale(1 - breath * .25 + pull * .06, 1 + breath - pull * .09); ctx.translate(-enemy.x, -enemy.y);
    painters[enemy.kind](ctx, enemy, time);
    return this.sprite;
  }
  creature(ctx, enemy, state, reduced, zoom) {
    this.body(enemy, state.time, reduced);
    const cue = enemy.kind === 'brute' ? bossTelegraph(state, enemy) : null;
    const rim = cue ? cue.exposed ? '#ffe5a0' : enemy.state === 'windup' ? '#ff6b65' : '#202f3b' : '#9bc9bd';
    const radius = (cue ? 2.7 : 1.25) / zoom, mask = this.mask(rim);
    ctx.save(); ctx.globalAlpha *= cue ? enemy.state === 'windup' && !reduced ? .67 + Math.sin(state.time * 7) ** 2 * .23 : .86 : .65;
    for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-.7,-.7],[.7,.7]]) ctx.drawImage(mask, enemy.x - 100 + dx * radius, enemy.y - 216 + dy * radius);
    ctx.restore(); ctx.drawImage(this.sprite, enemy.x - 100, enemy.y - 216);
    const hit = this.age < (this.flashes.get(enemy.id) || 0) && (enemy.kind !== 'brute' || enemy.cracked > 0);
    const anticipate = enemy.kind === 'brute' && enemy.state === 'windup' && enemy.timer < .1;
    if (hit || anticipate || enemy.state === 'windup' && enemy.kind !== 'brute') {
      ctx.save(); ctx.globalAlpha *= hit && !reduced ? 1 : anticipate ? .75 : .12;
      ctx.drawImage(this.mask(hit ? '#fff5dc' : anticipate ? '#ffe7d5' : '#e98669'), enemy.x - 100, enemy.y - 216); ctx.restore();
    }
  }
  resource(ctx, resource, state, reduced, zoom) {
    const working = state.interaction && state.interaction.kind === resource.kind && Math.hypot(state.interaction.x - resource.x, state.interaction.y - resource.y) < 1;
    const progress = working ? clamp(state.interaction.progress, 0, 1) : 0;
    const shake = working && !reduced ? Math.sin(state.time * 52) * .8 : 0, scale = 1 + (!reduced ? Math.sin(progress * Math.PI) * .06 : 0);
    const asset = this.art.get(`${resource.kind}${Math.floor(resource.variation * 5.99)}`);
    if (distance(resource, state.player) < 77 && asset?.rim) {
      for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) ctx.drawImage(asset.rim, resource.x - asset.x + dx * 1.4 / zoom, resource.y - asset.y + dy * 1.4 / zoom);
    }
    drawArt(ctx, this.art, resource.kind, resource.x + shake, resource.y, scale, resource.variation);
    const glint = (state.time + resource.variation * 4.8) % 4.8;
    if (!reduced && asset && ['amber','bulb'].includes(resource.kind) && state.tide.darkness > .2 && glint < .9) {
      const c = this.tintContext; c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation = 'source-over'; c.clearRect(0,0,200,240);
      const x = glint / .9 * 180 - 30, g = c.createLinearGradient(x-18,0,x+18,12);
      g.addColorStop(0,'#fff4c300'); g.addColorStop(.5,'#fff4c3d0'); g.addColorStop(1,'#fff4c300'); c.fillStyle=g; c.fillRect(0,0,120,135);
      c.globalCompositeOperation='destination-in'; c.drawImage(asset.canvas,0,0); c.globalCompositeOperation='source-over';
      ctx.drawImage(this.tint,resource.x-asset.x,resource.y-asset.y);
    }
  }
  ground(ctx, reduced) {
    if (reduced) return;
    for (const mist of this.mists) for (let i=0;i<4;i++) ellipse(ctx,mist.x+(i-1.5)*(9+mist.age*25),mist.y-2-mist.age*6,8+mist.age*16,3+mist.age*4,`rgba(172,188,183,${Math.max(0,.14*(1-mist.age/.7))})`);
  }
  liveCues(ctx, state, reduced, zoom) {
    ctx.save();
    for (const enemy of state.enemies) {
      if (enemy.health <= 0 || distance(enemy,state.player)>800) continue;
      const pulse = reduced ? 1 : 1 + Math.sin(state.time * 7) * .06;
      let eyes=[];
      if(enemy.kind==='mudling') eyes=[[Math.cos(enemy.angle)<0?-28:28,-23]];
      if(enemy.kind==='skitter') eyes=[[-13,-28+(enemy.state==='leap'?-23:enemy.state==='windup'?enemy.windup*9:0)],[13,-28+(enemy.state==='leap'?-23:enemy.state==='windup'?enemy.windup*9:0)]];
      if(enemy.kind==='spitter') eyes=[[-8,-20],[8,-20]];
      if(enemy.kind==='moth') eyes=[[-3,-32+Math.sin(state.time*3+enemy.id)*7],[3,-32+Math.sin(state.time*3+enemy.id)*7]];
      if(enemy.kind==='brute') eyes=[[-8,-83],[8,-83]];
      for(const [x,y] of eyes) ellipse(ctx,enemy.x+x,enemy.y+y,1.8,1.5,enemy.state==='windup'?'#ffbc8f':'#fff0af');
      if(enemy.kind!=='brute') continue;
      const cue=bossTelegraph(state,enemy), heartY=enemy.y-47*(1+(reduced?0:Math.sin(state.time*1.5+enemy.id)*.026));
      if(cue.exposed) {
        ellipse(ctx,enemy.x,heartY,14,17,'#ffc75b'); ellipse(ctx,enemy.x,heartY,7,11,'#fff7c9');
        if(!reduced) for(let i=0;i<7;i++){const t=(state.time*1.4+i/7)%1,a=i*2.4,r=36*(1-t);ellipse(ctx,enemy.x+Math.cos(a)*r,heartY+Math.sin(a)*r,1.4,1.4,`rgba(255,224,148,${t})`);}
        if(cue.inFlareRange) {
          const r=22*pulse;ctx.strokeStyle='#fff0b7';ctx.lineWidth=1.6/zoom;
          for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) line(ctx,[enemy.x+sx*r,heartY+sy*(r-7),enemy.x+sx*r,heartY+sy*r,enemy.x+sx*(r-7),heartY+sy*r],'#fff0b7',1.6/zoom);
          if(cue.key) this.key(ctx,enemy.x+34,heartY-26,cue.key,zoom,'#fff1bb');
          else if(cue.cooling) {ctx.beginPath();ctx.arc(enemy.x,heartY,19,-Math.PI/2,-Math.PI/2+clamp(1-state.player.flare/.65,0,1)*Math.PI*2);ctx.strokeStyle='#ffe4a1';ctx.lineWidth=2/zoom;ctx.stroke();}
        }
      }
      if(cue.emergency) this.key(ctx,state.player.x+38,state.player.y+13,'Space',zoom,'#ffc1aa',pulse);
    }
    for(const item of this.pickupFlights) {
      const t=reduced ? 1 : clamp((item.age-.12)/.53,0,1), ease=1-(1-t)**3;
      const x=item.x+(state.player.x-item.x)*ease, y=item.y+(state.player.y-22-item.y)*ease-Math.sin(t*Math.PI)*32;
      ctx.globalAlpha=Math.max(0,1-t*t);drawArt(ctx,this.art,item.kind,x,y,reduced ? .8 : 1.15-t*.65,item.variation);
    }
    for(const ghost of this.ghosts) {this.body(ghost.enemy,state.time,reduced);ctx.globalAlpha=Math.max(0,1-ghost.age/.18)*(reduced ? .4 : 1);ctx.drawImage(this.mask(reduced ? '#d8c49b' : '#fff5db'),ghost.enemy.x-100,ghost.enemy.y-216);}
    ctx.restore();
  }
  key(ctx,x,y,text,zoom,color,pulse=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(pulse/zoom,pulse/zoom);ctx.font='bold 12px "Segoe UI"';ctx.textAlign='center';
    const w=ctx.measureText(text).width+12;ctx.fillStyle='#102c37f2';ctx.fillRect(-w/2,-10,w,21);ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.strokeRect(-w/2,-10,w,21);ctx.fillStyle=color;ctx.fillText(text,0,5);ctx.restore();
  }
  corners(ctx,state,width,height,reduced) {
    const signal=dangerSignal(state), danger=state.mode==='playing'?signal.edge:0, fire=fireNear(state,state.player);
    const cool=clamp((state.tide.level-.42)/.34,0,1)*(state.tide.rising?1:.5)+state.weather.storm*.45;
    const heartbeat=reduced?1:.76+Math.sin(state.time*Math.PI*2)*.16+Math.sin(state.time*Math.PI*4)*.08;
    const radius=Math.min(240,height*.34);
    for(const [x,y] of [[0,0],[width,0],[0,height],[width,height]]) {
      const red=danger*.48*heartbeat, warm=y===height&&fire&&!danger ? .17 : 0, blue=cool*.15;
      const color=red?`rgba(173,34,52,${red})`:warm?`rgba(238,137,54,${warm})`:`rgba(40,102,150,${blue})`;
      if(!red&&!warm&&!blue)continue;
      const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,color);g.addColorStop(1,red?'rgba(173,34,52,0)':warm?'rgba(238,137,54,0)':'rgba(40,102,150,0)');ctx.fillStyle=g;ctx.fillRect(x?width-radius:0,y?height-radius:0,radius,radius);
    }
  }
}
