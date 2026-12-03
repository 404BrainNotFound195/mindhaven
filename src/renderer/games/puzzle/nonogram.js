/** Nonograms (picture logic) — handcrafted pictures and random boards. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

export const PICTURES = {
  Heart: ['.##...##..', '####.####.', '#########.', '#########.', '.#######..', '..#####...', '...###....', '....#.....', '..........', '..........'],
  House: ['....##....', '...####...', '..######..', '.########.', '##########', '.#......#.', '.#.##.#.#.', '.#.##.#.#.', '.#.##....#', '.########.'],
  Cat: ['#.......#.', '##.....##.', '#########.', '#.##.##.#.', '#########.', '###.#.###.', '.#######..', '..#####...', '.#######..', '##.###.##.'],
  Tree: ['....#.....', '...###....', '..#####...', '.#######..', '...###....', '..#####...', '.#######..', '#########.', '....#.....', '...###....'],
  Star: ['....#.....', '....#.....', '...###....', '##########', '.########.', '..######..', '..######..', '.###..###.', '.##....##.', '#........#'],
  Note: ['...######.', '...######.', '...#....#.', '...#....#.', '...#....#.', '...#....#.', '.###..###.', '####.####.', '####.####.', '.##...##..'],
  Cup: ['.#..#..#..', '..#..#..#.', '.#..#..#..', '########..', '#######.##', '#######..#', '#######.##', '.#####....', '..###.....', '#######...'],
  Fish: ['..........', '....###...', '..######.#', '.########.', '##.######.', '#########.', '.########.', '..######.#', '....###...', '..........'],
  Smiley: ['..######..', '.#......#.', '#..#..#..#', '#..#..#..#', '#........#', '#.#....#.#', '#..####..#', '#........#', '.#......#.', '..######..'],
  Umbrella: ['....##....', '..######..', '.########.', '##########', '#.#.##.#.#', '....##....', '....##....', '....##....', '.#..##....', '..###.....'],
  Key: ['.###......', '#...#.....', '#...######', '#...#.#.#.', '.###..#.#.', '..........', '..........', '..........', '..........', '..........'],
  Rocket: ['....##....', '...####...', '...#..#...', '...####...', '...####...', '..######..', '.##.##.##.', '.#..##..#.', '....##....', '...#..#...'],
  Anchor: ['....##....', '...#..#...', '....##....', '..######..', '....##....', '....##....', '#...##...#', '##..##..##', '.########.', '...####...'],
  Mushroom: ['...####...', '.########.', '##.####.##', '##########', '#.######.#', '..........', '...####...', '...####...', '...####...', '..######..'],
};
const LEVELS = [{ id: 1, name: 'Mini 5×5', n: 5 }, { id: 2, name: 'Picture 10×10', n: 10 }, { id: 3, name: 'Random 10×10', n: 10 }, { id: 4, name: 'Large 15×15', n: 15 }];

export function clues(line) { const out = []; let run = 0; for (const v of line) { if (v) run++; else if (run) { out.push(run); run = 0; } } if (run) out.push(run); return out.length ? out : [0]; }

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? Math.min(3, ctx.adaptive(4) + 1);
  let N, sol, grid, name, done, mode = 1, hints, mistakes;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));
  const board = h('div', { class: 'ng-board' });
  const timePill = pill('⏱', '0:00'), namePill = pill('Puzzle', '');
  const status = h('div', { class: 'g-status' });
  const modeSeg = segmented([{ value: 1, label: '⬛ Fill' }, { value: 2, label: '✕ Mark empty' }], mode, (v) => { mode = v; });
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, namePill, ctx.settings.get('showTimers') ? timePill : null, modeSeg,
      h('button', { class: 'btn btn-sm', onclick: hint }, iconEl('bulb'), 'Hint')), h('div', { class: 'ng-scroll' }, board), status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Puzzle type'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); }),
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => newGame() }, iconEl('refresh'), 'New puzzle')),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, h('h4', null, 'Rules'), 'The numbers show the lengths of filled runs in each row and column, in order, with at least one gap between runs. Left-click (or drag) to fill, right-click to mark a cell as empty.'))));

  function newGame() {
    const L = LEVELS[level - 1]; N = L.n;
    const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
    if (level === 2) { name = rng.pick(Object.keys(PICTURES)); sol = PICTURES[name].join('').split('').map((c) => (c === '#' ? 1 : 0)); }
    else { name = 'Mystery'; sol = Array.from({ length: N * N }, () => (rng.next() < 0.58 ? 1 : 0)); }
    grid = new Array(N * N).fill(0); done = false; hints = 0; mistakes = 0;
    namePill.set(level === 2 ? '??? picture' : `${N}×${N}`);
    status.textContent = level === 2 ? 'Reveal the hidden picture!' : 'Fill the grid to match all clues.'; status.className = 'g-status';
    timer.reset(); timer.start(); render();
  }
  const rowOf = (arr, r) => arr.slice(r * N, r * N + N).map((v) => (v === 1 ? 1 : 0));
  const colOf = (arr, c) => Array.from({ length: N }, (_, r) => (arr[r * N + c] === 1 ? 1 : 0));
  function render() {
    clear(board);
    board.style.setProperty('--n', N);
    board.style.setProperty('--cell', N > 10 ? '26px' : N > 5 ? '34px' : '52px');
    board.appendChild(h('div', { class: 'ng-corner' }));
    for (let c = 0; c < N; c++) {
      const ok = clues(colOf(grid, c)).join() === clues(colOf(sol, c)).join();
      board.appendChild(h('div', { class: `ng-clue col ${ok ? 'ok' : ''}` }, clues(colOf(sol, c)).map((n) => h('span', null, n))));
    }
    for (let r = 0; r < N; r++) {
      const ok = clues(rowOf(grid, r)).join() === clues(rowOf(sol, r)).join();
      board.appendChild(h('div', { class: `ng-clue row ${ok ? 'ok' : ''}` }, clues(rowOf(sol, r)).map((n) => h('span', null, n))));
      for (let c = 0; c < N; c++) {
        const i = r * N + c, v = grid[i];
        board.appendChild(h('div', { class: `ng-cell ${v === 1 ? 'fill' : v === 2 ? 'x' : ''} ${c % 5 === 4 && c < N - 1 ? 'br' : ''} ${r % 5 === 4 && r < N - 1 ? 'bb' : ''}`, dataset: { i } }));
      }
    }
  }
  let painting = null;
  board.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.ng-cell'); if (!cell || done) return;
    e.preventDefault();
    const i = Number(cell.dataset.i);
    const want = e.button === 2 ? 2 : mode;
    painting = { value: grid[i] === want ? 0 : want };
    apply(i); board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!painting) return;
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('.ng-cell');
    if (cell && board.contains(cell)) apply(Number(cell.dataset.i));
  });
  board.addEventListener('pointerup', () => { painting = null; check(); });
  board.addEventListener('contextmenu', (e) => e.preventDefault());
  function apply(i) {
    if (grid[i] === painting.value) return;
    grid[i] = painting.value; ctx.sfx(painting.value === 1 ? 'tick' : 'click');
    const el = board.querySelector(`.ng-cell[data-i="${i}"]`);
    el.className = el.className.replace(/\b(fill|x)\b/g, '').trim() + (grid[i] === 1 ? ' fill' : grid[i] === 2 ? ' x' : '');
  }
  function check() {
    render();
    let ok = true;
    for (let k = 0; k < N && ok; k++) if (clues(rowOf(grid, k)).join() !== clues(rowOf(sol, k)).join() || clues(colOf(grid, k)).join() !== clues(colOf(sol, k)).join()) ok = false;
    if (ok) finish();
  }
  function hint() {
    if (done) return;
    const wrong = grid.map((v, i) => ((v === 1) !== (sol[i] === 1) && !(v === 2 && !sol[i]) ? i : -1)).filter((i) => i >= 0);
    if (!wrong.length) return;
    hints++;
    const i = wrong[Math.floor(Math.random() * wrong.length)];
    grid[i] = sol[i] ? 1 : 2; ctx.sfx('reveal');
    status.textContent = `💡 Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1} should be ${sol[i] ? 'filled' : 'empty'}.`;
    check();
  }
  async function finish() {
    done = true; timer.stop();
    board.classList.add('solved'); setTimeout(() => board.classList.remove('solved'), 1200);
    status.textContent = level === 2 ? `It's a ${name.toLowerCase()}! 🎉` : 'Solved! 🎉'; status.className = 'g-status good';
    const choice = await ctx.finish({ result: 'complete', time: timer.seconds, detail: { levelId: level, levelCount: 4, hints }, title: level === 2 ? `It's a ${name}!` : 'Solved!', message: `Nonogram completed${hints ? ` with ${hints} hint${hints > 1 ? 's' : ''}` : ' without hints'}.`, stats: [{ label: 'Hints', value: hints }], againLabel: 'Next puzzle' });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !done && grid.some(Boolean));
  newGame();
  return { destroy() { timer.stop(); } };
}
