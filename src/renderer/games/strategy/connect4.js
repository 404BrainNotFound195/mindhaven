/** Connect Four with an alpha-beta AI. */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

export const COLS = 7, ROWS = 6;
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const LEVELS = [{ id: 1, name: 'Easy', depth: 2, random: 0.35 }, { id: 2, name: 'Medium', depth: 4, random: 0.05 }, { id: 3, name: 'Hard', depth: 6, random: 0 }, { id: 4, name: 'Expert', depth: 8, random: 0 }];

export function dropRow(b, c) { for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + c]) return r; return -1; }

export function findWin(b) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const p = b[r * COLS + c]; if (!p) continue;
    for (const [dr, dc] of dirs) {
      const cells = [r * COLS + c];
      for (let k = 1; k < 4; k++) {
        const rr = r + dr * k, cc = c + dc * k;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr * COLS + cc] !== p) break;
        cells.push(rr * COLS + cc);
      }
      if (cells.length === 4) return { player: p, cells };
    }
  }
  return null;
}

function scoreWindow(a, b2, c, d, me) {
  let mine = 0, opp = 0, empty = 0;
  for (const v of [a, b2, c, d]) { if (v === me) mine++; else if (v) opp++; else empty++; }
  if (mine === 3 && empty === 1) return 6;
  if (mine === 2 && empty === 2) return 2;
  if (opp === 3 && empty === 1) return -8;
  if (opp === 2 && empty === 2) return -1;
  return 0;
}
export function evaluate(b, me) {
  let s = 0;
  for (let r = 0; r < ROWS; r++) { if (b[r * COLS + 3] === me) s += 4; else if (b[r * COLS + 3]) s -= 4; }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (c + 3 < COLS) s += scoreWindow(b[r * COLS + c], b[r * COLS + c + 1], b[r * COLS + c + 2], b[r * COLS + c + 3], me);
    if (r + 3 < ROWS) s += scoreWindow(b[r * COLS + c], b[(r + 1) * COLS + c], b[(r + 2) * COLS + c], b[(r + 3) * COLS + c], me);
    if (r + 3 < ROWS && c + 3 < COLS) s += scoreWindow(b[r * COLS + c], b[(r + 1) * COLS + c + 1], b[(r + 2) * COLS + c + 2], b[(r + 3) * COLS + c + 3], me);
    if (r + 3 < ROWS && c - 3 >= 0) s += scoreWindow(b[r * COLS + c], b[(r + 1) * COLS + c - 1], b[(r + 2) * COLS + c - 2], b[(r + 3) * COLS + c - 3], me);
  }
  return s;
}

/** Negamax with alpha-beta. Returns {col, score}. */
export function search(b, me, depth) {
  const opp = 3 - me;
  const nm = (turn, d, alpha, beta) => {
    const w = findWin(b);
    if (w) return w.player === turn ? 100000 + d : -100000 - d;
    if (b.every(Boolean)) return 0;
    if (d === 0) return turn === me ? evaluate(b, me) : -evaluate(b, me);
    let best = -Infinity;
    for (const c of ORDER) {
      const r = dropRow(b, c); if (r < 0) continue;
      b[r * COLS + c] = turn;
      const s = -nm(3 - turn, d - 1, -beta, -alpha);
      b[r * COLS + c] = 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  };
  let best = { col: ORDER.find((c) => dropRow(b, c) >= 0), score: -Infinity };
  for (const c of ORDER) {
    const r = dropRow(b, c); if (r < 0) continue;
    b[r * COLS + c] = me;
    const s = -nm(opp, depth - 1, -Infinity, Infinity);
    b[r * COLS + c] = 0;
    if (s > best.score) best = { col: c, score: s };
  }
  return best;
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(4) + 1;
  let board, turn, over, playerFirst = true, timer, moves;
  const HUMAN = 1, AI = 2;
  const score = { you: 0, ai: 0, draw: 0 };
  const grid = h('div', { class: 'c4-board' });
  const status = h('div', { class: 'g-status' });
  const pYou = pill('🔴 You', '0'), pAi = pill('🟡 AI', '0');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, pYou, pAi), grid, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Drop discs into the columns. Connect four in a row — horizontally, vertically or diagonally. Turns alternate who starts.')))));

  function newGame() {
    clearTimeout(timer);
    board = new Array(COLS * ROWS).fill(0); over = false; moves = 0;
    turn = playerFirst ? HUMAN : AI; playerFirst = !playerFirst;
    render();
    if (turn === AI) timer = setTimeout(aiMove, 500);
  }
  function render(winCells, dropped) {
    clear(grid);
    for (let c = 0; c < COLS; c++) {
      const col = h('div', { class: `c4-col ${!over && turn === HUMAN && dropRow(board, c) >= 0 ? 'playable' : ''}`, onclick: () => humanMove(c) });
      for (let r = 0; r < ROWS; r++) {
        const v = board[r * COLS + c], idx = r * COLS + c;
        col.appendChild(h('div', { class: 'c4-cell' }, v ? h('div', { class: `c4-disc p${v} ${winCells?.includes(idx) ? 'win' : ''} ${dropped === idx ? 'drop' : ''}`, style: dropped === idx ? { '--rows': r + 1 } : null }) : null));
      }
      grid.appendChild(col);
    }
    if (!over) status.textContent = turn === HUMAN ? 'Your turn — pick a column' : 'AI is thinking…';
    pYou.set(score.you); pAi.set(score.ai);
  }
  function place(c, who) {
    const r = dropRow(board, c); if (r < 0) return false;
    board[r * COLS + c] = who; moves++;
    ctx.sfx('place');
    const w = findWin(board);
    if (w || board.every(Boolean)) { render(w?.cells, r * COLS + c); end(w); return true; }
    turn = who === HUMAN ? AI : HUMAN;
    render(null, r * COLS + c);
    if (turn === AI) timer = setTimeout(aiMove, 420);
    return true;
  }
  function humanMove(c) { if (over || turn !== HUMAN) return; place(c, HUMAN); }
  function aiMove() {
    if (over) return;
    const lv = LEVELS[level - 1];
    let col;
    if (Math.random() < lv.random) { const open = ORDER.filter((c) => dropRow(board, c) >= 0); col = open[Math.floor(Math.random() * open.length)]; }
    else col = search(board.slice(), AI, lv.depth).col;
    place(col, AI);
  }
  async function end(w) {
    over = true;
    const result = !w ? 'draw' : w.player === HUMAN ? 'win' : 'loss';
    if (result === 'win') score.you++; else if (result === 'loss') score.ai++; else score.draw++;
    pYou.set(score.you); pAi.set(score.ai);
    status.textContent = result === 'win' ? 'Four in a row — you win!' : result === 'loss' ? 'The AI connected four.' : 'Board full — draw.';
    await new Promise((r) => setTimeout(r, 700));
    const choice = await ctx.finish({ result, detail: { levelId: level, levelCount: 4, moves }, message: `Difficulty: <b>${LEVELS[level - 1].name}</b>`, stats: [{ label: 'Discs played', value: moves }] });
    if (choice === 'again') newGame();
  }
  newGame();
  return { destroy() { clearTimeout(timer); } };
}
