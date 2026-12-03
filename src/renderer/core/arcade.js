/**
 * Shared real-time engine for action games.
 * - Fixed logical resolution canvas, letterboxed + crisp on HiDPI
 * - rAF loop with clamped delta time, auto-pause when hidden / window blurred
 * - Keyboard + pointer input in logical coordinates
 * - Start / pause / game-over overlays, particles, screen shake, floating text
 *
 * Usage:
 *   const arc = createArcade(root, ctx, { w, h, title, help, levels, side });
 *   arc.setGame({ reset(level), update(dt, arc), draw(g, arc) });
 *   inside update: arc.over({ score, ... }) to end the run.
 */
import { h, clear } from './dom.js';
import { segmented, pill } from './ui.js';

export function createArcade(root, ctx, opts) {
  const W = opts.w || 960, H = opts.h || 600;
  const canvas = h('canvas', { class: 'arc-canvas', tabindex: 0 });
  const g = canvas.getContext('2d');
  const overlay = h('div', { class: 'arc-overlay' });
  const stage = h('div', { class: 'arc-stage', style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc((100vh - 230px) * ${(W / H).toFixed(4)}))` } }, canvas, overlay);
  const bestPill = pill('Best', '0');
  const scorePill = pill('Score', '0');
  let level = opts.levels ? (ctx.store.get('level', null) ?? Math.min(opts.levels.length, ctx.adaptive(opts.levels.length) + 1)) : 1;
  const levelSeg = opts.levels && segmented(opts.levels.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); arc.toMenu(); });

  root.appendChild(h('div', { class: 'g-layout arc-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, scorePill, bestPill,
      h('button', { class: 'btn btn-sm', onclick: () => arc.togglePause() }, '⏯ Pause (P)')), stage),
    h('div', { class: 'g-side' },
      opts.levels && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), levelSeg),
      h('div', { class: 'side-card' }, h('h4', null, 'Controls'), h('div', { class: 'arc-controls', html: opts.controls || '' })),
      opts.side)));

  const keys = new Set();
  const pressed = new Set(); // keys pressed this frame
  const pointer = { x: W / 2, y: H / 2, down: false, clicked: false, active: false };
  let game = null, state = 'menu', raf = 0, last = 0, shake = 0, destroyed = false;
  const particles = [], texts = [];
  let best = ctx.store.get(`best-${level}`, 0);
  bestPill.set(best);

  // HiDPI sizing
  const resize = () => {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  const toLogical = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  canvas.addEventListener('pointermove', (e) => { Object.assign(pointer, toLogical(e)); pointer.active = true; });
  canvas.addEventListener('pointerdown', (e) => { Object.assign(pointer, toLogical(e)); pointer.down = true; pointer.clicked = true; pointer.active = true; canvas.focus(); canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointerup', () => { pointer.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Space']);
  const onKeyDown = (e) => {
    if (e.target.closest('input,textarea,select') || document.querySelector('.modal-overlay')) return;
    if (GAME_KEYS.has(e.key) && state !== 'menu-blocked') e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if ((k === 'p' || k === 'Escape') && (state === 'playing' || state === 'paused')) arc.togglePause();
    else if ((k === ' ' || k === 'Enter') && (state === 'menu' || state === 'paused')) { e.preventDefault(); state === 'menu' ? arc.start() : arc.togglePause(); }
  };
  const onKeyUp = (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); };
  const onBlur = () => { keys.clear(); if (state === 'playing') arc.pause(); };
  const onVis = () => { if (document.hidden && state === 'playing') arc.pause(); };
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVis);

  function showOverlay(content) { clear(overlay); overlay.appendChild(content); overlay.classList.add('show'); }
  function hideOverlay() { overlay.classList.remove('show'); }

  const arc = {
    W, H, g, keys, pressed, pointer, ctx,
    get level() { return level; },
    get state() { return state; },
    score: 0,
    time: 0,
    setGame(gm) { game = gm; arc.toMenu(); },
    key(...names) { return names.some((n) => keys.has(n)); },
    hit(...names) { return names.some((n) => pressed.has(n)); },
    addScore(n) { arc.score += n; scorePill.set(Math.floor(arc.score)); },
    setScore(n) { arc.score = n; scorePill.set(Math.floor(n)); },
    shake(amount = 8) { if (ctx.settings.get('animations')) shake = Math.max(shake, amount); },
    burst(x, y, color, n = 16, speed = 220, life = 0.6, size = 3) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color, size: size * (0.5 + Math.random()) });
      }
    },
    float(x, y, text, color = '#fff') { texts.push({ x, y, text, color, life: 0.9 }); },
    sfx: (n) => ctx.sfx(n),

    toMenu() {
      state = 'menu';
      arc.score = 0; scorePill.set(0);
      best = ctx.store.get(`best-${level}`, 0); bestPill.set(best);
      particles.length = 0; texts.length = 0;
      game?.reset(level, arc);
      showOverlay(h('div', { class: 'arc-panel' },
        h('div', { class: 'arc-title' }, opts.title),
        h('p', null, opts.tagline || ''),
        opts.levels && h('div', { class: 'chip accent', style: { marginBottom: '12px' } }, `Difficulty: ${opts.levels[level - 1].name}`),
        h('button', { class: 'btn btn-primary btn-lg', onclick: () => arc.start() }, '▶  Play'),
        h('div', { class: 'arc-hint' }, 'Press Space or Enter to start')));
      draw();
    },
    start() {
      game.reset(level, arc);
      arc.score = 0; arc.time = 0; scorePill.set(0);
      particles.length = 0; texts.length = 0;
      state = 'playing'; hideOverlay(); canvas.focus();
      last = performance.now();
      ctx.sfx('whoosh');
    },
    pause() {
      if (state !== 'playing') return;
      state = 'paused';
      showOverlay(h('div', { class: 'arc-panel' }, h('div', { class: 'arc-title' }, 'Paused'),
        h('button', { class: 'btn btn-primary btn-lg', onclick: () => arc.togglePause() }, '▶  Resume'),
        h('button', { class: 'btn btn-ghost', style: { marginTop: '8px' }, onclick: () => arc.toMenu() }, 'Quit to menu')));
    },
    togglePause() {
      if (state === 'playing') arc.pause();
      else if (state === 'paused') { state = 'playing'; hideOverlay(); last = performance.now(); canvas.focus(); }
    },
    /** End the run. extra: {result, title, message, stats, detail} */
    async over(extra = {}) {
      if (state !== 'playing') return;
      state = 'over';
      const score = Math.floor(arc.score);
      const isBest = score > best;
      if (isBest) { best = score; ctx.store.set(`best-${level}`, best); bestPill.set(best); }
      draw();
      await new Promise((r) => setTimeout(r, 650));
      if (destroyed) return;
      showOverlay(h('div', { class: 'arc-panel' }, h('div', { class: 'arc-title' }, extra.title || 'Game over'),
        h('div', { class: 'arc-big' }, score), h('p', null, isBest ? '🎉 New personal best!' : `Best: ${best}`)));
      const choice = await ctx.finish({
        result: extra.result || 'complete', score, time: arc.time,
        title: extra.title || (isBest ? 'New high score!' : 'Game over'), emoji: extra.emoji || (isBest ? '🏆' : '🎮'),
        message: extra.message || `You scored <b>${score}</b> points.`,
        stats: [{ label: 'Score', value: score }, { label: 'Best', value: best }, ...(extra.stats || [])],
        detail: { levelId: level, levelCount: opts.levels?.length || 1, ...(extra.detail || {}) },
      });
      if (destroyed) return;
      if (choice === 'again') arc.start(); else arc.toMenu();
    },
  };

  function update(dt) {
    arc.time += dt;
    game.update(dt, arc);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.y -= 40 * dt; t.life -= dt; if (t.life <= 0) texts.splice(i, 1); }
    shake = Math.max(0, shake - dt * 30);
  }

  function draw() {
    if (!game) return;
    const sx = canvas.width / W, sy = canvas.height / H;
    g.setTransform(sx, 0, 0, sy, 0, 0);
    if (shake > 0) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    game.draw(g, arc);
    for (const p of particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
    g.textAlign = 'center'; g.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    for (const t of texts) { g.globalAlpha = Math.max(0, t.life); g.fillStyle = t.color; g.fillText(t.text, t.x, t.y); }
    g.globalAlpha = 1;
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (state === 'playing') update(dt);
    else if (state === 'menu' && game?.idle) game.idle(dt, arc);
    if (state !== 'paused') draw();
    pressed.clear(); pointer.clicked = false;
  }
  raf = requestAnimationFrame((t) => { last = t; frame(t); });

  ctx.onLeave(() => state === 'playing' || state === 'paused');

  arc.destroy = () => {
    destroyed = true; cancelAnimationFrame(raf); ro.disconnect();
    document.removeEventListener('keydown', onKeyDown); document.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onVis);
  };
  return arc;
}

// ---- small helpers shared by action games
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
export function rectsOverlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
export function roundRect(g, x, y, w, hh, r) { g.beginPath(); g.roundRect(x, y, w, hh, r); }
export function starfield(n, W, H) { return Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2 })); }
export function hud(g, text, x, y, align = 'left', size = 18, color = 'rgba(255,255,255,.9)') {
  g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(text, x, y);
}
