/** Minesweeper — safe first click, chording, flags, logical hints. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

const LEVELS = [
  { id: 1, name: 'Beginner', rows: 9, cols: 9, mines: 10 },
  { id: 2, name: 'Intermediate', rows: 16, cols: 16, mines: 40 },
  { id: 3, name: 'Expert', rows: 16, cols: 30, mines: 99 },
];

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let L, mines, revealed, flagged, counts, started, over, hintsUsed;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));
  const gridEl = h('div', { class: 'ms-grid' });
  const status = h('div', { class: 'g-status' });
  const timePill = pill('⏱', '0:00'), minePill = pill('💣', '0');
  const face = h('button', { class: 'btn btn-sm', onclick: () => newGame() }, '🙂 New');
  let flagMode = false;
  const flagBtn = h('button', { class: 'btn btn-sm', onclick: () => { flagMode = !flagMode; flagBtn.classList.toggle('btn-primary', flagMode); } }, '🚩 Flag mode');

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' },
      h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, minePill, face, ctx.settings.get('showTimers') ? timePill : null),
      h('div', { class: 'ms-scroll' }, gridEl), status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('h4', null, 'Tools'), h('div', { class: 'g-toolbar' }, flagBtn, h('button', { class: 'btn btn-sm', onclick: hint }, iconEl('bulb'), 'Safe hint'))),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, 'Left-click to reveal, right-click to flag. Click a number whose flags are all placed to reveal its neighbours (chording). Your first click is always safe.'))));

  const nb = (i) => {
    const r = Math.floor(i / L.cols), c = i % L.cols, out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < L.rows && cc >= 0 && cc < L.cols) out.push(rr * L.cols + cc);
    }
    return out;
  };

  function newGame() {
    L = LEVELS[level - 1];
    const n = L.rows * L.cols;
    mines = new Uint8Array(n); revealed = new Uint8Array(n); flagged = new Uint8Array(n); counts = new Uint8Array(n);
    started = false; over = false; hintsUsed = 0;
    timer.reset(); face.textContent = '🙂 New'; status.textContent = 'Click any cell to begin'; status.className = 'g-status';
    gridEl.style.setProperty('--cols', L.cols);
    gridEl.style.setProperty('--cell', L.cols > 20 ? 'min(28px, calc((100vw - 420px) / 30))' : L.cols > 10 ? '30px' : '42px');
    render();
  }
  function placeMines(safe) {
    const rng = new RNG(ctx.daily ? `${ctx.daily.seed}-${safe}` : undefined);
    const forbidden = new Set([safe, ...nb(safe)]);
    const pool = [...Array(L.rows * L.cols).keys()].filter((i) => !forbidden.has(i));
    for (const i of rng.sample(pool, L.mines)) mines[i] = 1;
    for (let i = 0; i < mines.length; i++) counts[i] = nb(i).reduce((a, j) => a + mines[j], 0);
    started = true; timer.start();
  }
  function render() {
    clear(gridEl);
    for (let i = 0; i < mines.length; i++) {
      const cls = ['ms-cell'];
      let text = '';
      if (revealed[i]) {
        cls.push('open');
        if (mines[i]) { cls.push('mine'); text = '💣'; }
        else if (counts[i]) { text = counts[i]; cls.push(`n${counts[i]}`); }
      } else if (flagged[i]) { cls.push('flag'); text = over && !mines[i] ? '❌' : '🚩'; }
      else if (over && mines[i]) { cls.push('mine-hidden'); text = '💣'; }
      gridEl.appendChild(h('div', { class: cls.join(' '), dataset: { i } }, text));
    }
    minePill.set(L.mines - flagged.reduce((a, b) => a + b, 0));
  }
  function reveal(i) {
    if (revealed[i] || flagged[i]) return;
    const stack = [i];
    while (stack.length) {
      const k = stack.pop();
      if (revealed[k] || flagged[k]) continue;
      revealed[k] = 1;
      if (!mines[k] && counts[k] === 0) stack.push(...nb(k).filter((j) => !revealed[j]));
    }
  }
  function click(i) {
    if (over) return;
    if (flagMode && !revealed[i]) return toggleFlag(i);
    if (!started) placeMines(i);
    if (revealed[i]) {
      // chord
      const ns = nb(i);
      if (counts[i] && ns.filter((j) => flagged[j]).length === counts[i]) ns.forEach((j) => { if (!flagged[j]) reveal(j); });
      else return;
    } else {
      if (flagged[i]) return;
      reveal(i);
    }
    ctx.sfx('reveal');
    checkState();
    render();
  }
  function toggleFlag(i) {
    if (over || revealed[i]) return;
    flagged[i] ^= 1; ctx.sfx('flip'); render();
  }
  function checkState() {
    const hit = mines.findIndex((m, i) => m && revealed[i]);
    if (hit >= 0) return lose(hit);
    const safeLeft = mines.reduce((a, m, i) => a + (!m && !revealed[i] ? 1 : 0), 0);
    if (safeLeft === 0) win();
  }
  async function lose() {
    over = true; timer.stop(); face.textContent = '😵 Retry'; ctx.sfx('boom');
    render();
    status.textContent = 'Boom! You hit a mine.'; status.className = 'g-status bad';
    gridEl.classList.add('shake'); setTimeout(() => gridEl.classList.remove('shake'), 500);
    const opened = revealed.reduce((a, b) => a + b, 0) - 1;
    await new Promise((r) => setTimeout(r, 900));
    const choice = await ctx.finish({ result: 'fail', time: timer.seconds, detail: { levelId: level, levelCount: 3 }, message: `You uncovered ${Math.max(0, opened)} safe cells before hitting a mine.`, againLabel: 'Try again' });
    if (choice === 'again') newGame();
  }
  async function win() {
    over = true; timer.stop(); face.textContent = '😎 New';
    mines.forEach((m, i) => { if (m) flagged[i] = 1; });
    render();
    status.textContent = 'Board cleared!'; status.className = 'g-status good';
    const choice = await ctx.finish({ result: 'complete', time: timer.seconds, score: timer.seconds, lowerIsBetter: true, detail: { levelId: level, levelCount: 3, hints: hintsUsed }, message: `${L.name} board cleared${hintsUsed ? ` with ${hintsUsed} hint${hintsUsed > 1 ? 's' : ''}` : ''}!`, stats: [{ label: 'Hints', value: hintsUsed }] });
    if (choice === 'again') newGame();
  }
  function hint() {
    if (over) return;
    if (!started) { const c = Math.floor(L.rows / 2) * L.cols + Math.floor(L.cols / 2); status.textContent = '💡 Start in the middle — your first click is always safe.'; click(c); return; }
    // Logical deduction: a revealed number whose flagged neighbours already equal its count → other neighbours are safe.
    for (let i = 0; i < mines.length; i++) {
      if (!revealed[i] || !counts[i]) continue;
      const ns = nb(i), hidden = ns.filter((j) => !revealed[j] && !flagged[j]);
      const flags = ns.filter((j) => flagged[j] && mines[j]).length;
      if (hidden.length && flags === counts[i]) { hintsUsed++; status.textContent = `💡 That number already has all ${counts[i]} mine(s) flagged — its other neighbours are safe.`; reveal(hidden[0]); ctx.sfx('reveal'); checkState(); render(); return; }
      const unflaggedMines = counts[i] - flags;
      if (hidden.length && hidden.length === unflaggedMines) { hintsUsed++; flagged[hidden[0]] = mines[hidden[0]] ? 1 : 0; status.textContent = `💡 A ${counts[i]} with exactly ${hidden.length} hidden neighbour(s) left — they must all be mines. Flagged one for you.`; ctx.sfx('flip'); render(); return; }
    }
    const safe = [...mines.keys()].filter((i) => !mines[i] && !revealed[i] && !flagged[i]);
    if (safe.length) { hintsUsed++; const i = safe[Math.floor(Math.random() * safe.length)]; status.textContent = '💡 No certain move found — revealing a safe cell for you.'; reveal(i); ctx.sfx('reveal'); checkState(); render(); }
  }
  gridEl.addEventListener('click', (e) => { const c = e.target.closest('.ms-cell'); if (c) click(Number(c.dataset.i)); });
  gridEl.addEventListener('contextmenu', (e) => { e.preventDefault(); const c = e.target.closest('.ms-cell'); if (c) toggleFlag(Number(c.dataset.i)); });
  gridEl.addEventListener('mousedown', () => { if (!over) face.textContent = '😮 New'; });
  gridEl.addEventListener('mouseup', () => { if (!over) face.textContent = '🙂 New'; });
  ctx.onLeave(() => started && !over);
  newGame();
  return { destroy() { timer.stop(); } };
}
