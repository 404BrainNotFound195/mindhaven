/** Lights Out — switch every light off. Each press toggles a light and its neighbours. */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

const LEVELS = [{ id: 1, name: 'Easy', n: 5, presses: 4 }, { id: 2, name: 'Medium', n: 5, presses: 8 }, { id: 3, name: 'Hard', n: 6, presses: 12 }, { id: 4, name: 'Expert', n: 7, presses: 18 }];

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? ctx.adaptive(4) + 1;
  let N, lights, solution, moves, hints, done, rng;
  const gridEl = h('div', { class: 'lo-grid' });
  const movePill = pill('Moves', '0'), parPill = pill('Par', '0');
  const status = h('div', { class: 'g-status' });
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, movePill, parPill,
      h('button', { class: 'btn btn-sm', onclick: hint }, iconEl('bulb'), 'Hint'), h('button', { class: 'btn btn-sm', onclick: () => restart() }, iconEl('undo'), 'Reset')), gridEl, status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); }),
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => newGame() }, iconEl('refresh'), 'New puzzle')),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, h('h4', null, 'Rules'), 'Pressing a light toggles it and its four neighbours. Turn every light off! Tip: pressing a light twice undoes it, and the order of presses doesn’t matter.'))));

  let start;
  function newGame() {
    const L = LEVELS[level - 1]; N = L.n; rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
    solution = new Set();
    while (solution.size < L.presses) solution.add(rng.int(0, N * N - 1));
    start = new Array(N * N).fill(0);
    for (const i of solution) toggle(start, i);
    if (start.every((v) => !v)) return newGame();
    restart();
  }
  function restart() { lights = start.slice(); moves = 0; hints = 0; done = false; pressed = new Set(); status.textContent = 'Turn all the lights off.'; status.className = 'g-status'; render(); }
  let pressed = new Set();
  function toggle(arr, i) {
    const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < N && cc >= 0 && cc < N) arr[rr * N + cc] ^= 1; }
  }
  function render(hl = -1) {
    gridEl.style.setProperty('--n', N);
    clear(gridEl);
    lights.forEach((v, i) => gridEl.appendChild(h('button', { class: `lo-cell ${v ? 'on' : ''} ${i === hl ? 'hint' : ''}`, onclick: () => press(i) })));
    movePill.set(moves); parPill.set(solution.size);
  }
  function press(i) {
    if (done) return;
    toggle(lights, i); moves++; pressed.has(i) ? pressed.delete(i) : pressed.add(i);
    ctx.sfx('flip'); render();
    if (lights.every((v) => !v)) finish();
  }
  function hint() {
    if (done) return;
    // Remaining presses = generated solution XOR what the player has pressed (presses commute & cancel).
    const remaining = [...new Set([...solution].filter((x) => !pressed.has(x)).concat([...pressed].filter((x) => !solution.has(x))))];
    if (!remaining.length) return;
    hints++;
    const i = remaining[Math.floor(Math.random() * remaining.length)];
    render(i);
    status.textContent = `💡 Press the highlighted light. ${remaining.length} press${remaining.length > 1 ? 'es' : ''} remaining.`;
  }
  async function finish() {
    done = true; status.textContent = 'All lights out! 🌙'; status.className = 'g-status good';
    const par = solution.size;
    const choice = await ctx.finish({ result: 'complete', score: moves, lowerIsBetter: true, detail: { levelId: level, levelCount: 4, hints }, message: `Solved in <b>${moves}</b> moves (par ${par})${moves <= par ? ' — perfect efficiency!' : '.'}`, stats: [{ label: 'Moves', value: moves }, { label: 'Par', value: par }, { label: 'Hints', value: hints }], againLabel: 'Next puzzle' });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !done && moves > 0);
  newGame();
  return {};
}
