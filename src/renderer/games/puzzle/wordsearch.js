/** Word Search — themed, three difficulty levels, drag to select. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';
import { THEMES } from '../../data/wordthemes.js';

const LEVELS = [
  { id: 1, name: 'Easy', size: 10, words: 8, dirs: [[0, 1], [1, 0]] },
  { id: 2, name: 'Medium', size: 12, words: 11, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]] },
  { id: 3, name: 'Hard', size: 15, words: 15, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] },
];
const COLORS = ['#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#3b82f6', '#84cc16', '#f97316', '#14b8a6', '#a855f7', '#eab308', '#22c55e', '#e11d48', '#0ea5e9'];

export function buildPuzzle(level, theme, rng) {
  const N = level.size;
  for (let attempt = 0; attempt < 30; attempt++) {
    const grid = Array.from({ length: N }, () => Array(N).fill(''));
    const pool = rng.shuffle(THEMES[theme].filter((w) => w.length <= N));
    const placed = [];
    for (const word of pool) {
      if (placed.length >= level.words) break;
      let ok = false;
      for (let t = 0; t < 150 && !ok; t++) {
        const [dr, dc] = rng.pick(level.dirs);
        const r0 = rng.int(0, N - 1), c0 = rng.int(0, N - 1);
        const r1 = r0 + dr * (word.length - 1), c1 = c0 + dc * (word.length - 1);
        if (r1 < 0 || r1 >= N || c1 < 0 || c1 >= N) continue;
        let fits = true;
        for (let k = 0; k < word.length; k++) { const ch = grid[r0 + dr * k][c0 + dc * k]; if (ch && ch !== word[k]) { fits = false; break; } }
        if (!fits) continue;
        for (let k = 0; k < word.length; k++) grid[r0 + dr * k][c0 + dc * k] = word[k];
        placed.push({ word, r0, c0, dr, dc }); ok = true;
      }
    }
    if (placed.length < Math.min(level.words, 6)) continue;
    const letters = 'EEEAAAIIOOTNRSLCUDPMHGBFYWKVXZJQ';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) grid[r][c] = rng.pick([...letters]);
    return { grid, placed };
  }
  throw new Error('Could not build word search');
}

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let theme, puzzle, found, done, hintsUsed, sel = null;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));
  const gridEl = h('div', { class: 'ws-grid' });
  const overlay = h('svg', { __svg: true, class: 'ws-lines' });
  const gridWrap = h('div', { class: 'ws-wrap' }, gridEl, overlay);
  const listEl = h('div', { class: 'ws-list' });
  const timePill = pill('⏱', '0:00'), foundPill = pill('Found', '0');
  const themeTitle = h('div', { class: 'ws-theme' });
  const status = h('div', { class: 'g-status' });
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, themeTitle, foundPill, ctx.settings.get('showTimers') ? timePill : null), gridWrap, status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); }),
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => newGame() }, iconEl('refresh'), 'New puzzle')),
      h('div', { class: 'side-card' }, h('h4', null, 'Words to find'), listEl,
        h('button', { class: 'btn btn-sm', style: { marginTop: '12px', width: '100%' }, onclick: hint }, iconEl('bulb'), 'Hint')))));

  function newGame() {
    const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
    theme = rng.pick(Object.keys(THEMES));
    puzzle = buildPuzzle(LEVELS[level - 1], theme, rng);
    found = []; done = false; hintsUsed = 0; sel = null;
    themeTitle.textContent = `Theme: ${theme}`;
    status.textContent = LEVELS[level - 1].id === 3 ? 'Words may run in any direction, including backwards.' : LEVELS[level - 1].id === 2 ? 'Words run across, down and diagonally.' : 'Words run across and down.';
    timer.reset(); timer.start(); render();
  }
  function cellsOf(p) { return Array.from({ length: p.word.length }, (_, k) => [p.r0 + p.dr * k, p.c0 + p.dc * k]); }
  function render() {
    const N = puzzle.grid.length;
    gridEl.style.setProperty('--n', N);
    clear(gridEl);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) gridEl.appendChild(h('div', { class: 'ws-cell', dataset: { r, c } }, puzzle.grid[r][c]));
    clear(listEl);
    puzzle.placed.forEach((p) => listEl.appendChild(h('span', { class: `ws-word ${found.includes(p.word) ? 'found' : ''}`, style: found.includes(p.word) ? { '--wc': COLORS[found.indexOf(p.word) % COLORS.length] } : null }, p.word)));
    foundPill.set(`${found.length}/${puzzle.placed.length}`);
    drawLines();
  }
  function drawLines(extra) {
    const N = puzzle.grid.length;
    overlay.setAttribute('viewBox', `0 0 ${N} ${N}`);
    clear(overlay);
    const line = (r0, c0, r1, c1, color, cls) => overlay.appendChild(h('line', { __svg: true, x1: c0 + 0.5, y1: r0 + 0.5, x2: c1 + 0.5, y2: r1 + 0.5, stroke: color, class: cls }));
    found.forEach((w, i) => { const p = puzzle.placed.find((x) => x.word === w); const cs = cellsOf(p); line(cs[0][0], cs[0][1], cs.at(-1)[0], cs.at(-1)[1], COLORS[i % COLORS.length], 'found'); });
    if (extra) line(extra.r0, extra.c0, extra.r1, extra.c1, 'var(--accent)', 'active');
  }
  const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.ws-cell'); return el && gridEl.contains(el) ? [Number(el.dataset.r), Number(el.dataset.c)] : null; };
  function snap(r0, c0, r1, c1) {
    const dr = r1 - r0, dc = c1 - c0;
    if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) return [r1, c1];
    // snap to nearest of the 8 directions
    if (Math.abs(dr) > Math.abs(dc) * 2) return [r1, c0];
    if (Math.abs(dc) > Math.abs(dr) * 2) return [r0, c1];
    const m = Math.min(Math.abs(dr), Math.abs(dc));
    return [r0 + Math.sign(dr) * m, c0 + Math.sign(dc) * m];
  }
  gridEl.addEventListener('pointerdown', (e) => {
    if (done) return; const p = cellAt(e); if (!p) return;
    sel = { r0: p[0], c0: p[1], r1: p[0], c1: p[1] }; gridEl.setPointerCapture(e.pointerId); drawLines(sel);
  });
  gridEl.addEventListener('pointermove', (e) => {
    if (!sel) return; const p = cellAt(e); if (!p) return;
    const [r1, c1] = snap(sel.r0, sel.c0, p[0], p[1]);
    if (r1 !== sel.r1 || c1 !== sel.c1) { sel.r1 = r1; sel.c1 = c1; drawLines(sel); }
  });
  gridEl.addEventListener('pointerup', () => {
    if (!sel) return;
    const s = sel; sel = null;
    const dr = Math.sign(s.r1 - s.r0), dc = Math.sign(s.c1 - s.c0), len = Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0)) + 1;
    let str = '';
    for (let k = 0; k < len; k++) str += puzzle.grid[s.r0 + dr * k][s.c0 + dc * k];
    const rev = [...str].reverse().join('');
    const match = puzzle.placed.find((p) => !found.includes(p.word) && (p.word === str || p.word === rev) && len > 1);
    if (match) { found.push(match.word); ctx.sfx('correct'); render(); if (found.length === puzzle.placed.length) finish(); }
    else { if (len > 1) ctx.sfx('wrong'); drawLines(); }
  });
  function hint() {
    if (done) return;
    const p = puzzle.placed.find((x) => !found.includes(x.word)); if (!p) return;
    hintsUsed++;
    const idx = p.r0 * puzzle.grid.length + p.c0;
    const el = gridEl.children[idx];
    el.classList.add('hint'); setTimeout(() => el.classList.remove('hint'), 2400);
    status.textContent = `💡 “${p.word}” starts at the highlighted letter.`;
  }
  async function finish() {
    done = true; timer.stop();
    const choice = await ctx.finish({ result: 'complete', time: timer.seconds, score: timer.seconds, lowerIsBetter: true, detail: { levelId: level, levelCount: 3, theme, hints: hintsUsed }, message: `All ${puzzle.placed.length} ${theme.toLowerCase()} words found!`, stats: [{ label: 'Words', value: puzzle.placed.length }, { label: 'Hints', value: hintsUsed }], againLabel: 'New puzzle' });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !done && found.length > 0);
  newGame();
  return { destroy() { timer.stop(); } };
}
