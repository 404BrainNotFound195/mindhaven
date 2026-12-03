/** Pattern Hunt — spot the one tile that breaks the pattern, against the clock. */
import { h, clear } from '../../core/dom.js';
import { pill, segmented } from '../../core/ui.js';
import { RNG } from '../../core/rng.js';

const SHAPES = ['●', '■', '▲', '◆', '★', '⬟', '♥', '✚'];
const LEVELS = [{ id: 1, name: 'Easy', time: 60, startDiff: 40 }, { id: 2, name: 'Medium', time: 60, startDiff: 28 }, { id: 3, name: 'Hard', time: 50, startDiff: 18 }];

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let round, score, timeLeft, timerId, playing, odd, kind, wrongs;
  const gridEl = h('div', { class: 'ph-grid' });
  const scorePill = pill('Found', '0'), timePill = pill('⏱', '60'), roundPill = pill('Grid', '2×2');
  const status = h('div', { class: 'g-status' });
  const startBtn = h('button', { class: 'btn btn-primary btn-lg', onclick: () => start() }, '▶ Start');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, scorePill, timePill, roundPill), gridEl, status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); idle(); })),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, h('h4', null, 'How to play'), 'Every grid contains exactly one tile that is different — a slightly different colour, shape, size or rotation. Find it as fast as you can. Grids get bigger and differences get subtler. Wrong taps cost 3 seconds.'))));
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);

  function idle() { clearInterval(timerId); playing = false; clear(gridEl); gridEl.style.setProperty('--n', 1); gridEl.appendChild(h('div', { class: 'ph-start' }, startBtn)); status.textContent = 'Ready when you are.'; timePill.set(LEVELS[level - 1].time); }
  function start() {
    round = 0; score = 0; wrongs = 0; timeLeft = LEVELS[level - 1].time; playing = true;
    clearInterval(timerId);
    timerId = setInterval(() => { if (document.hidden || document.querySelector('.modal-overlay')) return; timeLeft--; timePill.set(timeLeft); if (timeLeft <= 5 && timeLeft > 0) ctx.sfx('tick'); if (timeLeft <= 0) end(); }, 1000);
    next();
  }
  function next() {
    round++;
    const n = Math.min(8, 2 + Math.floor(round / 2));
    const diff = Math.max(5, LEVELS[level - 1].startDiff - round * 1.6);
    kind = rng.pick(round < 3 ? ['color', 'shape'] : ['color', 'color', 'shape', 'size', 'rotate']);
    const hue = rng.int(0, 359), shape = rng.pick(SHAPES);
    odd = rng.int(0, n * n - 1);
    gridEl.style.setProperty('--n', n);
    clear(gridEl);
    for (let i = 0; i < n * n; i++) {
      const isOdd = i === odd;
      let h2 = hue, sh = shape, scale = 1, rot = 0, light = 55;
      if (isOdd) {
        if (kind === 'color') light = 55 + (rng.chance(0.5) ? diff : -diff) * 0.7;
        if (kind === 'shape') sh = rng.pick(SHAPES.filter((s) => s !== shape));
        if (kind === 'size') scale = 1 - diff / 100;
        if (kind === 'rotate') rot = Math.max(12, diff * 2);
      }
      gridEl.appendChild(h('button', { class: 'ph-tile', onclick: () => pick(i), style: { color: `hsl(${h2}, 70%, ${light}%)`, '--s': scale, '--rot': `${rot}deg` } }, h('span', null, sh)));
    }
    roundPill.set(`${n}×${n}`); scorePill.set(score);
    status.textContent = '';
  }
  function pick(i) {
    if (!playing) return;
    if (i === odd) { score++; ctx.sfx('correct'); next(); }
    else { wrongs++; timeLeft = Math.max(0, timeLeft - 3); timePill.set(timeLeft); ctx.sfx('wrong'); gridEl.children[odd].classList.add('reveal'); status.textContent = `That one matched the others. −3s (the odd tile differed in ${kind}).`; setTimeout(() => playing && next(), 700); }
  }
  async function end() {
    clearInterval(timerId); playing = false;
    const choice = await ctx.finish({ result: score >= 8 ? 'complete' : 'fail', score, detail: { levelId: level, levelCount: 3, wrongs }, title: score >= 15 ? 'Eagle eyes!' : "Time's up!", emoji: '🔍', message: `You spotted <b>${score}</b> odd tiles with ${wrongs} wrong tap${wrongs === 1 ? '' : 's'}.`, stats: [{ label: 'Found', value: score }, { label: 'Wrong taps', value: wrongs }] });
    if (choice === 'again') start(); else idle();
  }
  ctx.onLeave(() => playing);
  idle();
  return { destroy() { clearInterval(timerId); } };
}
