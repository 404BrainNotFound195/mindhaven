/** Elemental Sandbox — a falling-sand physics toy: sand, water, oil, lava, fire, plants, ice and more interact. */
import { h } from '../../core/dom.js';
import { iconEl } from '../../core/icons.js';

const GW = 240, GH = 150;
export const E = { EMPTY: 0, SAND: 1, WATER: 2, STONE: 3, WOOD: 4, FIRE: 5, SMOKE: 6, OIL: 7, PLANT: 8, LAVA: 9, STEAM: 10, ICE: 11, SEED: 12 };
const DEF = {
  [E.SAND]: { n: 'Sand', e: '🏖️', c: [222, 190, 110], v: 18, dens: 5 },
  [E.WATER]: { n: 'Water', e: '💧', c: [56, 130, 246], v: 12, dens: 3, liquid: true },
  [E.STONE]: { n: 'Stone', e: '🪨', c: [120, 124, 136], v: 14, solid: true },
  [E.WOOD]: { n: 'Wood', e: '🪵', c: [133, 87, 45], v: 14, solid: true, burn: 0.02 },
  [E.FIRE]: { n: 'Fire', e: '🔥', c: [255, 120, 30], v: 60 },
  [E.SMOKE]: { n: 'Smoke', e: '💨', c: [90, 90, 100], v: 12, gas: true },
  [E.OIL]: { n: 'Oil', e: '🛢️', c: [70, 50, 30], v: 8, dens: 2, liquid: true, burn: 0.25 },
  [E.PLANT]: { n: 'Plant', e: '🌿', c: [40, 170, 70], v: 30, solid: true, burn: 0.06 },
  [E.LAVA]: { n: 'Lava', e: '🌋', c: [240, 80, 20], v: 40, dens: 4, liquid: true, viscous: true },
  [E.STEAM]: { n: 'Steam', e: '♨️', c: [200, 210, 225], v: 15, gas: true },
  [E.ICE]: { n: 'Ice', e: '🧊', c: [170, 220, 245], v: 12, solid: true },
  [E.SEED]: { n: 'Seed', e: '🌱', c: [150, 200, 80], v: 20, dens: 5 },
};
const PALETTE = [E.SAND, E.WATER, E.OIL, E.LAVA, E.FIRE, E.STONE, E.WOOD, E.PLANT, E.SEED, E.ICE, E.STEAM, E.SMOKE];

export class World {
  constructor(w = GW, hh = GH) { this.w = w; this.h = hh; this.t = new Uint8Array(w * hh); this.life = new Uint8Array(w * hh); this.shade = new Uint8Array(w * hh); this.stamp = new Uint8Array(w * hh); this.frame = 0; }
  idx(x, y) { return y * this.w + x; }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.t[y * this.w + x] : E.STONE; }
  set(x, y, type, life = 0) { if (!this.in(x, y)) return; const i = y * this.w + x; this.t[i] = type; this.life[i] = life; this.shade[i] = Math.random() * 255; this.stamp[i] = this.frame; }
  swap(a, b) { const { t, life, shade, stamp } = this; [t[a], t[b]] = [t[b], t[a]]; [life[a], life[b]] = [life[b], life[a]]; [shade[a], shade[b]] = [shade[b], shade[a]]; stamp[a] = stamp[b] = this.frame; }
  count(type) { let n = 0; for (const v of this.t) if (v === type) n++; return n; }
  neighbours(x, y, fn) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.in(x + dx, y + dy)) fn(x + dx, y + dy, this.t[this.idx(x + dx, y + dy)]); }
  step() {
    this.frame = (this.frame + 1) & 255;
    const { w } = this;
    for (let y = this.h - 1; y >= 0; y--) {
      const ltr = Math.random() < 0.5;
      for (let k = 0; k < w; k++) {
        const x = ltr ? k : w - 1 - k, i = y * w + x, type = this.t[i];
        if (!type || this.stamp[i] === this.frame) continue;
        this.update(x, y, i, type);
      }
    }
  }
  tryMove(i, x, y, nx, ny, canDisplace) {
    if (!this.in(nx, ny)) return false;
    const j = ny * this.w + nx, o = this.t[j];
    if (o === E.EMPTY || (canDisplace && canDisplace(o))) { this.swap(i, j); return true; }
    return false;
  }
  update(x, y, i, type) {
    const d = DEF[type], r = Math.random();
    const dir = r < 0.5 ? -1 : 1;
    switch (type) {
      case E.SAND: case E.SEED: {
        const sink = (o) => DEF[o]?.liquid && DEF[o].dens < d.dens && Math.random() < 0.6 || DEF[o]?.gas;
        if (this.tryMove(i, x, y, x, y + 1, sink) || this.tryMove(i, x, y, x + dir, y + 1, sink) || this.tryMove(i, x, y, x - dir, y + 1, sink)) return;
        if (type === E.SEED) {
          const below = this.get(x, y + 1);
          if (below === E.SAND || below === E.PLANT) { let wet = false; this.neighbours(x, y, (_, __, o) => { if (o === E.WATER) wet = true; }); if (wet || Math.random() < 0.02) this.set(x, y, E.PLANT, 40 + Math.random() * 60); }
        }
        return;
      }
      case E.WATER: case E.OIL: case E.LAVA: {
        if (type === E.LAVA) {
          let cooled = false;
          this.neighbours(x, y, (nx, ny, o) => {
            if (o === E.WATER || o === E.ICE) { this.set(nx, ny, E.STEAM, 120); cooled = true; }
            else if (DEF[o]?.burn && Math.random() < 0.3) this.set(nx, ny, E.FIRE, 60 + Math.random() * 60);
          });
          if (cooled) { this.set(x, y, E.STONE); return; }
          if (Math.random() < 0.5) return; // viscous
        }
        const lighter = (o) => (DEF[o]?.liquid && DEF[o].dens < d.dens && Math.random() < 0.5) || DEF[o]?.gas;
        if (this.tryMove(i, x, y, x, y + 1, lighter) || this.tryMove(i, x, y, x + dir, y + 1, lighter) || this.tryMove(i, x, y, x - dir, y + 1, lighter)) return;
        const spread = type === E.LAVA ? 1 : 3;
        for (let s = 1; s <= spread; s++) { if (this.get(x + dir * s, y) !== E.EMPTY) break; if (s === spread || this.get(x + dir * s, y + 1) === E.EMPTY) { this.swap(i, this.idx(x + dir * s, y)); return; } }
        if (type === E.WATER && Math.random() < 0.001) { let ice = false; this.neighbours(x, y, (_, __, o) => { if (o === E.ICE) ice = true; }); if (ice) this.set(x, y, E.ICE); }
        return;
      }
      case E.FIRE: {
        let life = this.life[i];
        this.neighbours(x, y, (nx, ny, o) => {
          const df = DEF[o];
          if (df?.burn && Math.random() < df.burn * 3) this.set(nx, ny, E.FIRE, 50 + Math.random() * 80);
          else if (o === E.WATER) { this.set(nx, ny, E.STEAM, 100); life = 0; }
          else if (o === E.ICE && Math.random() < 0.1) this.set(nx, ny, E.WATER);
        });
        if (life <= 1) { this.set(x, y, Math.random() < 0.6 ? E.SMOKE : E.EMPTY, 60 + Math.random() * 80); return; }
        this.life[i] = life - 1 - (Math.random() < 0.5 ? 1 : 0);
        if (Math.random() < 0.4) this.tryMove(i, x, y, x + (Math.random() * 3 | 0) - 1, y - 1);
        return;
      }
      case E.SMOKE: case E.STEAM: {
        const life = this.life[i];
        if (life <= 1) { this.set(x, y, type === E.STEAM && Math.random() < 0.35 ? E.WATER : E.EMPTY); return; }
        this.life[i] = life - 1;
        const heavier = (o) => DEF[o]?.liquid || o === E.SAND;
        if (Math.random() < 0.7 && (this.tryMove(i, x, y, x, y - 1, heavier) || this.tryMove(i, x, y, x + dir, y - 1, heavier))) return;
        this.tryMove(i, x, y, x + dir, y);
        return;
      }
      case E.PLANT: {
        if (this.life[i] > 0 && Math.random() < 0.08) {
          const nx = x + (Math.random() * 3 | 0) - 1, ny = y - (Math.random() < 0.8 ? 1 : 0);
          const o = this.get(nx, ny);
          if (o === E.EMPTY || o === E.WATER) { this.set(nx, ny, E.PLANT, this.life[i] - 1); this.life[i] = 0; }
        }
        if (Math.random() < 0.02) this.neighbours(x, y, (nx, ny, o) => { if (o === E.WATER && Math.random() < 0.3) this.set(nx, ny, E.PLANT, 3); });
        return;
      }
      case E.ICE: {
        if (Math.random() < 0.004) this.neighbours(x, y, (nx, ny, o) => { if (o === E.WATER && Math.random() < 0.5) this.set(nx, ny, E.ICE); });
        let hot = false; this.neighbours(x, y, (_, __, o) => { if (o === E.FIRE || o === E.LAVA) hot = true; });
        if (hot && Math.random() < 0.1) this.set(x, y, E.WATER);
        return;
      }
      default: return;
    }
  }
}

export function mount(root, ctx) {
  const world = new World();
  let sel = E.SAND, brush = 4, paused = false, speed = 1, eraser = false, raf = 0, down = false, last = null;
  const canvas = h('canvas', { class: 'sand-canvas', width: GW, height: GH });
  const g = canvas.getContext('2d'); const img = g.createImageData(GW, GH);
  const pal = h('div', { class: 'sand-pal' });
  const btns = [];
  PALETTE.forEach((t) => { const b = h('button', { class: 'sand-el', title: DEF[t].n, onclick: () => { sel = t; eraser = false; mark(); } }, h('span', null, DEF[t].e), h('small', null, DEF[t].n)); b.dataset.t = t; btns.push(b); pal.appendChild(b); });
  const eraseBtn = h('button', { class: 'sand-el', onclick: () => { eraser = true; mark(); } }, h('span', null, '🧽'), h('small', null, 'Eraser')); pal.appendChild(eraseBtn);
  const mark = () => { btns.forEach((b) => b.classList.toggle('on', !eraser && +b.dataset.t === sel)); eraseBtn.classList.toggle('on', eraser); };
  const pauseBtn = h('button', { class: 'btn btn-sm', onclick: () => { paused = !paused; pauseBtn.lastChild.textContent = paused ? 'Resume' : 'Pause'; pauseBtn.firstChild.replaceWith(iconEl(paused ? 'play' : 'pause')); } }, iconEl('pause'), h('span', null, 'Pause'));
  const sizeInput = h('input', { type: 'range', min: 1, max: 14, value: brush, oninput: (e) => (brush = +e.target.value) });
  const speedInput = h('input', { type: 'range', min: 1, max: 4, value: 1, oninput: (e) => (speed = +e.target.value) });
  const countEl = h('span', { class: 'muted' });
  root.appendChild(h('div', { class: 'sand-wrap' },
    h('div', { class: 'g-toolbar' }, pauseBtn,
      h('button', { class: 'btn btn-sm', onclick: () => { world.t.fill(0); ctx.sfx('whoosh'); } }, iconEl('trash'), 'Clear'),
      h('button', { class: 'btn btn-sm', onclick: () => scene() }, '🏝️ Example scene'),
      h('div', { class: 'grow' }), h('span', { class: 'muted' }, 'Brush'), sizeInput, h('span', { class: 'muted' }, 'Speed'), speedInput, countEl),
    pal, canvas,
    h('div', { class: 'muted', style: { fontSize: '12px', textAlign: 'center' } }, 'Click and drag to pour. Right-click erases. Try lava on water, fire on oil and wood, seeds on wet sand, ice in water…')));

  const paint = (cx, cy, erase) => {
    for (let dy = -brush; dy <= brush; dy++) for (let dx = -brush; dx <= brush; dx++) {
      if (dx * dx + dy * dy > brush * brush) continue;
      const x = cx + dx, y = cy + dy; if (!world.in(x, y)) continue;
      if (erase) { world.set(x, y, E.EMPTY); continue; }
      const solid = DEF[sel].solid;
      if (!solid && Math.random() > 0.45) continue;
      if (world.get(x, y) !== E.EMPTY && !solid) continue;
      world.set(x, y, sel, sel === E.FIRE ? 60 + Math.random() * 80 : sel === E.STEAM || sel === E.SMOKE ? 100 + Math.random() * 80 : sel === E.PLANT ? 5 : 0);
    }
  };
  const cell = (e) => { const r = canvas.getBoundingClientRect(); return { x: Math.floor(((e.clientX - r.left) / r.width) * GW), y: Math.floor(((e.clientY - r.top) / r.height) * GH) }; };
  let erasing = false;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => { down = true; erasing = e.button === 2 || eraser; canvas.setPointerCapture(e.pointerId); last = cell(e); paint(last.x, last.y, erasing); });
  canvas.addEventListener('pointermove', (e) => {
    if (!down) return;
    const p = cell(e); const steps = Math.max(Math.abs(p.x - last.x), Math.abs(p.y - last.y), 1);
    for (let s = 1; s <= steps; s++) paint(Math.round(last.x + ((p.x - last.x) * s) / steps), Math.round(last.y + ((p.y - last.y) * s) / steps), erasing);
    last = p;
  });
  const up = () => { down = false; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function scene() {
    world.t.fill(0);
    for (let x = 0; x < GW; x++) { const hgt = 18 + Math.round(Math.sin(x / 19) * 7 + Math.sin(x / 7) * 2); for (let y = GH - hgt; y < GH; y++) world.set(x, y, y > GH - 6 ? E.STONE : E.SAND); }
    for (let x = 90; x < 150; x++) for (let y = GH - 34; y < GH - 14; y++) if (world.get(x, y) === E.EMPTY) world.set(x, y, E.WATER);
    for (let y = GH - 60; y < GH - 22; y++) for (let x = 40; x < 44; x++) world.set(x, y, E.WOOD);
    for (let x = 180; x < 230; x++) world.set(x, 60, E.STONE);
    for (let x = 190; x < 220; x++) for (let y = 48; y < 60; y++) world.set(x, y, E.OIL);
    for (let i = 0; i < 12; i++) world.set(60 + i * 3, GH - 30, E.SEED);
    ctx.sfx('reveal');
  }

  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (down && !erasing) paint(last.x, last.y, false);
    if (!paused) for (let s = 0; s < speed; s++) world.step();
    const d = img.data, dark = document.documentElement.dataset.theme !== 'light';
    const bg = dark ? [14, 16, 26] : [244, 246, 250];
    let n = 0;
    for (let i = 0; i < GW * GH; i++) {
      const t = world.t[i], o = i * 4;
      if (!t) { d[o] = bg[0]; d[o + 1] = bg[1]; d[o + 2] = bg[2]; d[o + 3] = 255; continue; }
      n++;
      const df = DEF[t], s = (world.shade[i] / 255 - 0.5) * df.v;
      let [r, gg, b] = df.c;
      if (t === E.FIRE) { const f = world.life[i] / 140; r = 255; gg = 60 + f * 180 + s; b = 20 + s; }
      else if (t === E.LAVA) { gg = 60 + ((world.shade[i] + world.frame * 3) % 255) / 6; }
      else if (t === E.SMOKE || t === E.STEAM) { const a = Math.min(1, world.life[i] / 120); r = bg[0] + (r - bg[0]) * a; gg = bg[1] + (gg - bg[1]) * a; b = bg[2] + (b - bg[2]) * a; }
      d[o] = r + s; d[o + 1] = gg + s; d[o + 2] = b + s; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    if (world.frame % 30 === 0) countEl.textContent = `${n.toLocaleString()} particles`;
  };
  mark(); scene(); loop();
  return { destroy() { cancelAnimationFrame(raf); } };
}
