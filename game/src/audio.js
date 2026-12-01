import { randomGenerator } from './config.js';

export class FenAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.voices = 0; this.nextNote = 0; this.note = 0;
    try { this.muted = localStorage.getItem('wickfen-muted') === 'true'; } catch { /* Private file contexts can deny storage. */ }
  }
  async start() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : .22; this.master.connect(this.ctx.destination);
      this.ambience = this.ctx.createGain(); this.ambience.gain.value = .18; this.ambience.connect(this.master);
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate), data = buffer.getChannelData(0), random = randomGenerator(933);
      let smooth = 0;
      for (let i = 0; i < data.length; i++) { smooth = smooth * .985 + (random() * 2 - 1) * .015; data[i] = smooth * 4; }
      const water = this.ctx.createBufferSource(); water.buffer = buffer; water.loop = true;
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 480;
      water.connect(filter); filter.connect(this.ambience); water.start();
    }
    await this.ctx.resume();
  }
  setMuted(value) {
    this.muted = value;
    if (this.ctx) this.master.gain.setTargetAtTime(value ? 0 : .22, this.ctx.currentTime, .06);
    try { localStorage.setItem('wickfen-muted', String(value)); } catch { /* Sound remains usable without persistence. */ }
  }
  tone(frequency, duration, type = 'sine', volume = .2, delay = 0, end = null) {
    if (!this.ctx || this.muted || this.voices >= 16) return;
    this.voices++;
    const now = this.ctx.currentTime + delay, oscillator = this.ctx.createOscillator(), gain = this.ctx.createGain();
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, now);
    if (end) oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(volume, now + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain); gain.connect(this.master); oscillator.start(now); oscillator.stop(now + duration + .02);
    oscillator.onended = () => { this.voices--; oscillator.disconnect(); gain.disconnect(); };
  }
  event(event) {
    if (!this.ctx) return;
    if (event.type === 'gather') { this.tone(event.kind === 'amber' ? 660 : 330, .19, 'triangle', .24); this.tone(event.kind === 'amber' ? 990 : 495, .3, 'sine', .15, .07); }
    if (event.type === 'build') { this.tone(145, .18, 'triangle', .5, 0, 85); this.tone(350, .22, 'triangle', .2, .08); }
    if (event.type === 'damage') { this.tone(95, .28, 'sawtooth', .22, 0, 44); this.tone(55, .4, 'sine', .4); }
    if (event.type === 'warning') {
      const frequency = { brute: 62, spitter: 290, skitter: 210, mudling: 130 }[event.kind] || 130;
      this.tone(frequency, event.kind === 'brute' ? .65 : .2, 'triangle', .26); this.tone(frequency * 1.35, .18, 'triangle', .22, .13);
    }
    if (event.type === 'hunt-warning') { this.tone(110, .7, 'sine', .2, 0, 73); this.tone(147, .8, 'triangle', .08, .25, 98); }
    if (event.type === 'slam') { this.tone(48, .5, 'triangle', .5, 0, 28); this.tone(90, .2, 'sawtooth', .13); }
    if (event.type === 'spit') this.tone(390, .28, 'sine', .18, 0, 150);
    if (event.type === 'sporeburst') this.tone(180, .35, 'triangle', .12, 0, 95);
    if (event.type === 'armor') this.tone(560, .15, 'triangle', .2, 0, 220);
    if (event.type === 'defeat') { this.tone(190, .18, 'triangle', .2); this.tone(380, .3, 'sine', .16, .1); }
    if (event.type === 'flare') { this.tone(240, .5, 'triangle', .3, 0, 900); this.tone(990, .6, 'sine', .18, .06, 220); }
    if (event.type === 'bell' || event.type === 'win') for (let i = 0; i < 5; i++) { this.tone([220, 330, 440, 550, 660][i], 2.7, 'sine', .28, i * .12); this.tone([221, 331, 441, 551, 661][i], 2, 'sine', .08, i * .12); }
    if (event.type === 'cook' || event.type === 'eat' || event.type === 'fuel') { this.tone(310, .13, 'triangle', .2); this.tone(465, .22, 'sine', .12, .08); }
    if (event.type === 'refill') { this.tone(330, .6, 'sine', .18, 0, 660); this.tone(880, .65, 'sine', .12, .1); }
    if (event.type === 'trap') { this.tone(185, .22, 'square', .12, 0, 65); this.tone(670, .15, 'triangle', .2, .12); }
    if (event.type === 'death') { this.tone(165, 1.5, 'sine', .3, 0, 82.5); this.tone(110, 1.8, 'triangle', .1); }
    if (event.type === 'deny') this.tone(140, .13, 'sine', .15);
  }
  update(state) {
    if (!this.ctx) return;
    this.ambience.gain.setTargetAtTime(state.mode === 'playing' ? .18 + state.weather.storm * .14 : .06, this.ctx.currentTime, .2);
    if (state.mode === 'playing' && this.ctx.currentTime > this.nextNote) {
      this.nextNote = this.ctx.currentTime + 5.5;
      const melody = state.tide.darkness > .5 ? [220, 261.63, 329.63, 293.66, 220, 196, 261.63, 164.81] : [293.66, 440, 392, 329.63, 293.66, 220, 329.63, 392];
      const frequency = melody[this.note++ % melody.length];
      this.tone(frequency, 3.2, 'sine', .055); this.tone(frequency / 2, 4.5, 'sine', .05, .25);
    }
  }
}
