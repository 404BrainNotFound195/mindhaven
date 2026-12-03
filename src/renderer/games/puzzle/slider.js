/** Sliding Puzzle — classic 8/15/24 tile puzzle with an A* hint for 3×3. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

const LEVELS = [{ id: 1, name: '3×3', n: 3 }, { id: 2, name: '4×4', n: 4 }, { id: 3, name: '5×5', n: 5 }];

/** Greedy best-first / A* (with Manhattan) from state to goal; returns next tile index to move. */
export function solveNext(tiles, n, maxNodes = 60000) {
  const goal = [...Array(n * n - 1).keys()].map((x) => x + 1).concat(0).join(',');
  const man = (t) => t.reduce((a, v, i) => (v ? a + Math.abs(Math.floor(i / n) - Math.floor((v - 1) / n)) + Math.abs((i % n) - ((v - 1) % n)) : a), 0);
  const start = tiles.join(',');
  if (start === goal) return -1;
  const open = [{ t: tiles, g: 0, f: man(tiles), first: -1 }];
  const seen = new Set([start]);
  let nodes = 0;
  while (open.length && nodes++ < maxNodes) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const z = cur.t.indexOf(0), zr = Math.floor(z / n), zc = z % n;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r = zr + dr, c = zc + dc; if (r < 0 || r >= n || c < 0 || c >= n) continue;
      const k = r * n + c, nt = cur.t.slice(); nt[z] = nt[k]; nt[k] = 0;
      const key = nt.join(',');
      if (seen.has(key)) continue; seen.add(key);
      const first = cur.first < 0 ? k : cur.first;
      if (key === goal) return first;
      open.push({ t: nt, g: cur.g + 1, f: cur.g + 1 + man(nt) * 1.2, first });
    }
  }
  return -1;
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? Math.min(2, ctx.adaptive(3) + 1);
  let N, tiles, moves, done, hints;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));
  const boardEl = h('div', { class: 'sl-board' });
  const timePill = pill('⏱', '0:00'), movePill = pill('Moves', '0');
  const status = h('div', { class: 'g-status' });
  const hintBtn = h('button', { class: 'btn btn-sm', onclick: hint }, iconEl('bulb'), 'Hint');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, movePill, ctx.settings.get('showTimers') ? timePill : null, hintBtn), boardEl, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Size'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); }),
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => newGame() }, iconEl('refresh'), 'Shuffle')),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, h('h4', null, 'How to play'), 'Click a tile next to the gap (or use the arrow keys) to slide it. Arrange the numbers in order with the gap in the bottom-right corner.'))));

  function newGame() {
    N = LEVELS[level - 1].n;
    tiles = [...Array(N * N - 1).keys()].map((x) => x + 1).concat(0);
    const rng = new RNG();
    let prev = -1;
    for (let k = 0; k < N * N * 25; k++) {
      const z = tiles.indexOf(0), opts = neighbors(z).filter((x) => x !== prev);
      const m = rng.pick(opts); tiles[z] = tiles[m]; tiles[m] = 0; prev = z;
    }
    moves = 0; done = false; hints = 0; timer.reset();
    hintBtn.style.display = N === 3 ? '' : 'none';
    status.textContent = ''; status.className = 'g-status';
    render();
  }
  function neighbors(z) { const r = Math.floor(z / N), c = z % N, out = []; if (r > 0) out.push(z - N); if (r < N - 1) out.push(z + N); if (c > 0) out.push(z - 1); if (c < N - 1) out.push(z + 1); return out; }
  function render(hl = -1) {
    clear(boardEl);
    boardEl.style.setProperty('--n', N);
    tiles.forEach((v, i) => {
      if (!v) return;
      const r = Math.floor(i / N), c = i % N, home = v - 1 === i;
      boardEl.appendChild(h('button', { class: `sl-tile ${home ? 'home' : ''} ${i === hl ? 'hint' : ''}`, style: { '--r': r, '--c': c, '--hue': ((v - 1) / (N * N)) * 280 + 200 }, onclick: () => move(i) }, v));
    });
    movePill.set(moves);
  }
  function move(i) {
    if (done) return;
    const z = tiles.indexOf(0);
    if (!neighbors(z).includes(i)) return ctx.sfx('error');
    if (!timer.running) timer.start();
    tiles[z] = tiles[i]; tiles[i] = 0; moves++; ctx.sfx('move'); render();
    if (tiles.every((v, k) => (k === tiles.length - 1 ? v === 0 : v === k + 1))) finish();
  }
  function hint() {
    if (done || N !== 3) return;
    const k = solveNext(tiles.slice(), N);
    if (k >= 0) { hints++; render(k); status.textContent = `💡 Slide tile ${tiles[k]}.`; }
  }
  async function finish() {
    done = true; timer.stop(); status.textContent = 'Solved!'; status.className = 'g-status good';
    const choice = await ctx.finish({ result: 'complete', time: timer.seconds, score: moves, lowerIsBetter: true, detail: { levelId: level, levelCount: 3, hints }, message: `${N}×${N} puzzle solved in <b>${moves}</b> moves.`, stats: [{ label: 'Moves', value: moves }] });
    if (choice === 'again') newGame();
  }
  const onKey = (e) => {
    if (document.querySelector('.modal-overlay') || e.target.closest('input,textarea')) return;
    const z = tiles.indexOf(0), r = Math.floor(z / N), c = z % N;
    const map = { ArrowUp: r < N - 1 ? z + N : -1, ArrowDown: r > 0 ? z - N : -1, ArrowLeft: c < N - 1 ? z + 1 : -1, ArrowRight: c > 0 ? z - 1 : -1 };
    if (e.key in map) { e.preventDefault(); if (map[e.key] >= 0) move(map[e.key]); }
  };
  document.addEventListener('keydown', onKey);
  ctx.onLeave(() => !done && moves > 0);
  newGame();
  return { destroy() { timer.stop(); document.removeEventListener('keydown', onKey); } };
}
