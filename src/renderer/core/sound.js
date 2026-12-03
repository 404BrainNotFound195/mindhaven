/**
 * All audio is synthesised locally with the Web Audio API — no audio files or network needed.
 *  - sfx:      short UI / game sound effects
 *  - ambience: layered procedural soundscapes (rain, ocean, wind, fire, forest, ...)
 *  - music:    a generative music engine (calm piano, dream pads, focus arpeggios)
 */
import { settings, bus } from './repo.js';

let ctx = null;
let master = null;
let sfxBus = null;
let reverbNode = null;

export function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = settings.get('sfxVolume') ?? 0.6;
    sfxBus.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function masterOut() { audioCtx(); return master; }

function noiseBuffer(type = 'white', seconds = 4) {
  const c = audioCtx();
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else if (type === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else d[i] = w;
  }
  return buf;
}
const noiseCache = {};
function getNoise(type) { return (noiseCache[type] ||= noiseBuffer(type, 6)); }

function getReverb() {
  if (reverbNode) return reverbNode;
  const c = audioCtx();
  const len = c.sampleRate * 3;
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  reverbNode = c.createConvolver();
  reverbNode.buffer = buf;
  const wet = c.createGain(); wet.gain.value = 0.9;
  reverbNode.connect(wet).connect(master);
  return reverbNode;
}

// ------------------------------------------------------------------ SFX
function tone(freq, { type = 'sine', dur = 0.12, vol = 0.3, attack = 0.005, when = 0, slide = 0, dest } = {}) {
  const c = audioCtx(); if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || sfxBus);
  o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit({ dur = 0.06, vol = 0.25, freq = 2000, q = 1, when = 0, type = 'bandpass' } = {}) {
  const c = audioCtx(); if (!c) return;
  const t = c.currentTime + when;
  const src = c.createBufferSource(); src.buffer = getNoise('white');
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 4); src.stop(t + dur + 0.02);
}

const SFX = {
  click: () => tone(880, { type: 'triangle', dur: 0.05, vol: 0.12 }),
  hover: () => tone(1200, { type: 'sine', dur: 0.03, vol: 0.04 }),
  move: () => { noiseHit({ dur: 0.05, vol: 0.35, freq: 1400, q: 2 }); tone(220, { type: 'sine', dur: 0.06, vol: 0.15 }); },
  capture: () => { noiseHit({ dur: 0.09, vol: 0.5, freq: 900, q: 1.5 }); tone(160, { type: 'triangle', dur: 0.1, vol: 0.2 }); },
  place: () => { tone(330, { type: 'sine', dur: 0.12, vol: 0.25, slide: -120 }); noiseHit({ dur: 0.04, vol: 0.2, freq: 3000 }); },
  flip: () => tone(600, { type: 'triangle', dur: 0.08, vol: 0.15, slide: 300 }),
  pop: () => tone(520, { type: 'sine', dur: 0.09, vol: 0.22, slide: 400 }),
  tick: () => tone(1500, { type: 'square', dur: 0.02, vol: 0.05 }),
  error: () => { tone(200, { type: 'sawtooth', dur: 0.18, vol: 0.12 }); tone(150, { type: 'sawtooth', dur: 0.22, vol: 0.1, when: 0.08 }); },
  correct: () => { tone(660, { dur: 0.1, vol: 0.2 }); tone(990, { dur: 0.16, vol: 0.2, when: 0.08 }); },
  wrong: () => { tone(300, { type: 'triangle', dur: 0.15, vol: 0.2 }); tone(220, { type: 'triangle', dur: 0.25, vol: 0.2, when: 0.1 }); },
  reveal: () => tone(740, { type: 'sine', dur: 0.05, vol: 0.08 }),
  boom: () => { noiseHit({ dur: 0.6, vol: 0.8, freq: 300, q: 0.5, type: 'lowpass' }); tone(80, { dur: 0.5, vol: 0.4, slide: -40 }); },
  merge: () => tone(440, { type: 'sine', dur: 0.08, vol: 0.12, slide: 220 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.35, vol: 0.18, when: i * 0.09 })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.3, vol: 0.16, when: i * 0.12 })),
  draw: () => [440, 440].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.2, vol: 0.15, when: i * 0.15 })),
  achievement: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, { type: 'sine', dur: 0.5, vol: 0.14, when: i * 0.07 })),
  whoosh: () => noiseHit({ dur: 0.25, vol: 0.15, freq: 800, q: 0.7 }),
};

export const sfx = {
  play(name) {
    if (!settings.get('sfx')) return;
    try { audioCtx(); SFX[name]?.(); } catch (err) { console.warn('sfx', err); }
  },
  setVolume(v) { if (sfxBus) sfxBus.gain.value = v; },
};

// ------------------------------------------------------------------ Ambient soundscapes
function loopNoise(type, dest) {
  const c = audioCtx();
  const src = c.createBufferSource();
  src.buffer = getNoise(type); src.loop = true;
  src.connect(dest); src.start(0, Math.random() * 5);
  return src;
}
function lfo(freq, depth, target, offset) {
  const c = audioCtx();
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.value = freq; g.gain.value = depth;
  o.connect(g).connect(target);
  if (offset != null) target.value = offset;
  o.start();
  return o;
}

/** Each layer builder returns {nodes:[...], timers:[...]} connected to the provided gain. */
const LAYERS = {
  rain(out) {
    const c = audioCtx();
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0.45;
    const src = loopNoise('pink', hp); hp.connect(lp).connect(g).connect(out);
    const timers = [setInterval(() => {
      if (Math.random() < 0.6) {
        const t = c.currentTime, o = c.createBufferSource(); o.buffer = getNoise('white');
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500 + Math.random() * 4000; f.Q.value = 8;
        const dg = c.createGain(); dg.gain.setValueAtTime(0.25 * Math.random(), t); dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        o.connect(f).connect(dg).connect(out); o.start(t, Math.random() * 5); o.stop(t + 0.05);
      }
    }, 45)];
    return { nodes: [src, hp, lp, g], timers };
  },
  thunder(out) {
    const c = audioCtx();
    const timers = [setInterval(() => {
      if (Math.random() > 0.12) return;
      const t = c.currentTime, o = c.createBufferSource(); o.buffer = getNoise('brown');
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180 + Math.random() * 200;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 0.4 + Math.random());
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5 + Math.random() * 3);
      o.connect(f).connect(g).connect(out); o.start(t, Math.random()); o.stop(t + 9);
    }, 1500)];
    return { nodes: [], timers };
  },
  ocean(out) {
    const c = audioCtx();
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = c.createGain(); g.gain.value = 0.3;
    const src = loopNoise('brown', lp); lp.connect(g).connect(out);
    const l1 = lfo(0.09, 0.28, g.gain, 0.32);
    const l2 = lfo(0.09, 420, lp.frequency, 700);
    return { nodes: [src, lp, g, l1, l2], timers: [] };
  },
  wind(out) {
    const c = audioCtx();
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = 0.35;
    const src = loopNoise('pink', bp); bp.connect(g).connect(out);
    const l1 = lfo(0.05, 350, bp.frequency, 500);
    const l2 = lfo(0.13, 0.15, g.gain, 0.3);
    return { nodes: [src, bp, g, l1, l2], timers: [] };
  },
  fire(out) {
    const c = audioCtx();
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 350;
    const g = c.createGain(); g.gain.value = 0.5;
    const src = loopNoise('brown', lp); lp.connect(g).connect(out);
    const timers = [setInterval(() => {
      const n = Math.random() < 0.3 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        if (Math.random() > 0.45) continue;
        const t = c.currentTime + Math.random() * 0.1, o = c.createBufferSource(); o.buffer = getNoise('white');
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500 + Math.random() * 3000;
        const cg = c.createGain(); cg.gain.setValueAtTime(0.2 + Math.random() * 0.6, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.01 + Math.random() * 0.03);
        o.connect(f).connect(cg).connect(out); o.start(t, Math.random() * 5); o.stop(t + 0.06);
      }
    }, 90)];
    return { nodes: [src, lp, g], timers };
  },
  forest(out) {
    const c = audioCtx();
    const timers = [setInterval(() => {
      if (Math.random() > 0.25) return;
      const base = 2000 + Math.random() * 2500, notes = 2 + Math.floor(Math.random() * 5);
      for (let i = 0; i < notes; i++) {
        const t = c.currentTime + i * (0.08 + Math.random() * 0.06);
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.25), t);
        o.frequency.exponentialRampToValueAtTime(base * (1.1 + Math.random() * 0.4), t + 0.06);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        const pan = c.createStereoPanner(); pan.pan.value = Math.random() * 2 - 1;
        o.connect(g).connect(pan).connect(out); o.start(t); o.stop(t + 0.1);
      }
    }, 700)];
    return { nodes: [], timers };
  },
  crickets(out) {
    const c = audioCtx();
    const o = c.createOscillator(); o.frequency.value = 4400;
    const am = c.createGain(); am.gain.value = 0;
    const g = c.createGain(); g.gain.value = 0.025;
    o.connect(am).connect(g).connect(out); o.start();
    const pulse = c.createOscillator(); pulse.type = 'square'; pulse.frequency.value = 28;
    const pg = c.createGain(); pg.gain.value = 0.5; pulse.connect(pg).connect(am.gain); pulse.start();
    const chirp = lfo(0.7, 0.02, g.gain, 0.02);
    return { nodes: [o, am, g, pulse, pg, chirp], timers: [] };
  },
  stream(out) {
    const c = audioCtx();
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.35;
    const src = loopNoise('white', bp); bp.connect(g).connect(out);
    const timers = [setInterval(() => { bp.frequency.setTargetAtTime(800 + Math.random() * 1400, c.currentTime, 0.05); }, 120)];
    return { nodes: [src, bp, g], timers };
  },
  brown(out) {
    const c = audioCtx(); const g = c.createGain(); g.gain.value = 0.5;
    const src = loopNoise('brown', g); g.connect(out);
    return { nodes: [src, g], timers: [] };
  },
  white(out) {
    const c = audioCtx(); const g = c.createGain(); g.gain.value = 0.08;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    const src = loopNoise('white', lp); lp.connect(g).connect(out);
    return { nodes: [src, lp, g], timers: [] };
  },
  cafe(out) {
    const c = audioCtx();
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = 0.3;
    const src = loopNoise('pink', bp); bp.connect(g).connect(out);
    const l = lfo(0.3, 0.08, g.gain, 0.3);
    const timers = [setInterval(() => {
      if (Math.random() > 0.08) return;
      const t = c.currentTime;
      [3200, 4100].forEach((f, i) => {
        const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * (0.95 + Math.random() * 0.1);
        og.gain.setValueAtTime(0.0001, t + i * 0.02); og.gain.exponentialRampToValueAtTime(0.03, t + i * 0.02 + 0.005);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(og).connect(out); o.start(t); o.stop(t + 0.45);
      });
    }, 400)];
    return { nodes: [src, bp, g, l], timers };
  },
};

export const AMBIENT_LAYERS = [
  { id: 'rain', name: 'Rain', emoji: '🌧️' },
  { id: 'thunder', name: 'Thunder', emoji: '⛈️' },
  { id: 'ocean', name: 'Ocean Waves', emoji: '🌊' },
  { id: 'wind', name: 'Wind', emoji: '🍃' },
  { id: 'fire', name: 'Campfire', emoji: '🔥' },
  { id: 'forest', name: 'Forest Birds', emoji: '🐦' },
  { id: 'crickets', name: 'Night Crickets', emoji: '🌙' },
  { id: 'stream', name: 'Stream', emoji: '💧' },
  { id: 'cafe', name: 'Café Murmur', emoji: '☕' },
  { id: 'brown', name: 'Brown Noise', emoji: '🟤' },
  { id: 'white', name: 'White Noise', emoji: '⚪' },
];

class AmbientMixer {
  constructor() { this.active = {}; }
  isOn(id) { return !!this.active[id]; }
  start(id, volume = 0.6) {
    if (this.active[id] || !LAYERS[id]) return;
    const c = audioCtx(); if (!c) return;
    const gain = c.createGain(); gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), c.currentTime + 1.2);
    gain.connect(master);
    const built = LAYERS[id](gain);
    this.active[id] = { gain, ...built, volume };
  }
  setVolume(id, v) {
    const a = this.active[id]; if (!a) return;
    a.volume = v; a.gain.gain.setTargetAtTime(Math.max(0.0001, v), audioCtx().currentTime, 0.1);
  }
  stop(id) {
    const a = this.active[id]; if (!a) return;
    delete this.active[id];
    a.timers.forEach(clearInterval);
    const c = audioCtx();
    a.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.3);
    setTimeout(() => {
      a.nodes.forEach((n) => { try { n.stop?.(); } catch { /* already stopped */ } try { n.disconnect(); } catch { /* noop */ } });
      a.gain.disconnect();
    }, 1500);
  }
  stopAll() { Object.keys(this.active).forEach((id) => this.stop(id)); }
}
export const ambience = new AmbientMixer();

// ------------------------------------------------------------------ Generative music
const SCALES = {
  calm: { root: 57, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]], bpm: 66 },
  dream: { root: 50, scale: [0, 2, 3, 7, 10], chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 5]], bpm: 54 },
  focus: { root: 60, scale: [0, 2, 4, 7, 9, 12], chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], bpm: 92 },
};
export const MUSIC_STYLES = [
  { id: 'calm', name: 'Calm Piano', desc: 'Soft pentatonic piano with warm chords' },
  { id: 'dream', name: 'Dream Pads', desc: 'Slow evolving synth pads' },
  { id: 'focus', name: 'Focus Pulse', desc: 'Gentle arpeggios for concentration' },
];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

class MusicEngine {
  constructor() { this.playing = false; this.style = 'calm'; this.out = null; this.timer = null; this.step = 0; this.nextTime = 0; }

  start(style = this.style, volume = settings.get('musicVolume')) {
    const c = audioCtx(); if (!c) return;
    this.stop(true);
    this.style = style;
    this.out = c.createGain();
    this.out.gain.setValueAtTime(0.0001, c.currentTime);
    this.out.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), c.currentTime + 2);
    const dry = c.createGain(); dry.gain.value = 0.7;
    this.out.connect(dry).connect(master);
    this.out.connect(getReverb());
    this.playing = true; this.step = 0; this.nextTime = c.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 100);
    bus.dispatchEvent(new CustomEvent('music', { detail: { playing: true, style } }));
  }

  setVolume(v) { if (this.out) this.out.gain.setTargetAtTime(Math.max(0.0001, v), audioCtx().currentTime, 0.2); }

  stop(silent) {
    if (!this.playing) return;
    clearInterval(this.timer); this.playing = false;
    const out = this.out; this.out = null;
    if (out) { out.gain.setTargetAtTime(0.0001, audioCtx().currentTime, 0.4); setTimeout(() => out.disconnect(), 3000); }
    if (!silent) bus.dispatchEvent(new CustomEvent('music', { detail: { playing: false } }));
  }

  _note(midi, t, dur, vol, kind) {
    const c = audioCtx(); const out = this.out; if (!out) return;
    const g = c.createGain();
    const f = c.createBiquadFilter(); f.type = 'lowpass';
    if (kind === 'pad') {
      f.frequency.value = 900;
      [-6, 6].forEach((det) => {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(midi); o.detune.value = det;
        o.connect(f); o.start(t); o.stop(t + dur + 2.5);
      });
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur + 2.4);
    } else {
      f.frequency.value = kind === 'bass' ? 500 : 3200;
      const o = c.createOscillator(); o.type = kind === 'bass' ? 'sine' : 'triangle'; o.frequency.value = mtof(midi);
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = mtof(midi) * 2;
      const g2 = c.createGain(); g2.gain.value = 0.25;
      o.connect(f); o2.connect(g2).connect(f);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }
    f.connect(g).connect(out);
  }

  _schedule() {
    const c = audioCtx(); const S = SCALES[this.style];
    const beat = 60 / S.bpm / 2; // eighth notes
    while (this.nextTime < c.currentTime + 0.4) {
      const t = this.nextTime, step = this.step;
      const bar = Math.floor(step / 16) % S.chords.length;
      const chord = S.chords[bar];
      if (step % 16 === 0) {
        if (this.style === 'dream') chord.forEach((n) => this._note(S.root + n, t, beat * 14, 0.035, 'pad'));
        else chord.forEach((n, i) => this._note(S.root + n - 12 + (i ? 12 : 0), t + i * 0.03, beat * 10, 0.05, 'key'));
        this._note(S.root + chord[0] - 24, t, beat * 14, 0.12, 'bass');
      }
      if (this.style === 'calm' && Math.random() < 0.38) {
        const deg = S.scale[Math.floor(Math.random() * S.scale.length)] + (Math.random() < 0.5 ? 12 : 0);
        this._note(S.root + deg + 12, t, beat * 6, 0.06 + Math.random() * 0.04, 'key');
      } else if (this.style === 'focus') {
        const n = chord[step % chord.length] + (Math.floor(step / chord.length) % 2 ? 12 : 0);
        this._note(S.root + n + 12, t, beat * 1.6, 0.045, 'key');
      } else if (this.style === 'dream' && Math.random() < 0.12) {
        const deg = S.scale[Math.floor(Math.random() * S.scale.length)];
        this._note(S.root + deg + 24, t, beat * 8, 0.04, 'key');
      }
      this.nextTime += beat; this.step++;
    }
  }
}
export const music = new MusicEngine();

bus.addEventListener('settings', (e) => {
  const { key, value } = e.detail;
  if (key === 'sfxVolume') sfx.setVolume(value);
  if (key === 'musicVolume') music.setVolume(value);
  if (key === 'music') { if (value) music.start(settings.get('musicStyle')); else music.stop(); }
  if (key === 'musicStyle' && music.playing) music.start(value);
});
