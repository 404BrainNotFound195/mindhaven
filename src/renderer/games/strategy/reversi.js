/** Reversi (Othello) with a positional alpha-beta AI. */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const N = 8;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const W = [
  120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5, 15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5, 20, -5, 15, 3, 3, 15, -5, 20, -20, -40, -5, -5, -5, -5, -40, -20, 120, -20, 20, 5, 5, 20, -20, 120];
const LEVELS = [{ id: 1, name: 'Easy', depth: 1 }, { id: 2, name: 'Medium', depth: 3 }, { id: 3, name: 'Hard', depth: 5 }];

export function initial() { const b = new Array(64).fill(0); b[27] = 2; b[28] = 1; b[35] = 1; b[36] = 2; return b; }
export function flips(b, i, p) {
  if (b[i]) return [];
  const r0 = Math.floor(i / N), c0 = i % N, out = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === 3 - p) { line.push(r * N + c); r += dr; c += dc; }
    if (line.length && r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === p) out.push(...line);
  }
  return out;
}
export function validMoves(b, p) { const m = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, p).length) m.push(i); return m; }
export function apply(b, i, p) { const f = flips(b, i, p); const nb = b.slice(); nb[i] = p; f.forEach((x) => (nb[x] = p)); return nb; }
const count = (b, p) => b.reduce((a, v) => a + (v === p), 0);

function evaluate(b, me) {
  const opp = 3 - me;
  let s = 0;
  for (let i = 0; i < 64; i++) if (b[i] === me) s += W[i]; else if (b[i] === opp) s -= W[i];
  const mm = validMoves(b, me).length, om = validMoves(b, opp).length;
  s += 6 * (mm - om);
  const empties = b.filter((v) => !v).length;
  if (empties < 12) s += 4 * (count(b, me) - count(b, opp));
  return s;
}
export function aiChoose(b, me, depth) {
  const nm = (board, turn, d, alpha, beta, passed) => {
    const moves = validMoves(board, turn);
    if (!moves.length) {
      if (passed) { const diff = count(board, me) - count(board, 3 - me); return (turn === me ? 1 : -1) * diff * 1000; }
      return -nm(board, 3 - turn, d, -beta, -alpha, true);
    }
    if (d === 0) return turn === me ? evaluate(board, me) : -evaluate(board, me);
    let best = -Infinity;
    moves.sort((a, c) => W[c] - W[a]);
    for (const m of moves) {
      const s = -nm(apply(board, m, turn), 3 - turn, d - 1, -beta, -alpha, false);
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  };
  const moves = validMoves(b, me);
  let best = moves[0], bestS = -Infinity;
  for (const m of moves) {
    const s = -nm(apply(b, m, me), 3 - me, depth - 1, -Infinity, Infinity, false) + (depth === 1 ? Math.random() * 30 : 0);
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let board, turn, over, last, timer, showHints = true;
  const HUMAN = 1, AI = 2;
  const grid = h('div', { class: 'rv-board' });
  const status = h('div', { class: 'g-status' });
  const pB = pill('⚫ You', '2'), pW = pill('⚪ AI', '2');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, pB, pW), grid, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('h4', null, 'Options'), h('label', { class: 'kv-row', style: { cursor: 'pointer' } }, h('span', null, 'Show valid moves'),
        (() => { const c = h('input', { type: 'checkbox', checked: true }); c.onchange = () => { showHints = c.checked; render(); }; return c; })())),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Place a disc to outflank your opponent; every disc you sandwich flips to your colour. Corners are gold!')))));

  function newGame() { clearTimeout(timer); board = initial(); turn = HUMAN; over = false; last = -1; render(); }
  function render(flipped = []) {
    clear(grid);
    const valid = turn === HUMAN && !over ? validMoves(board, HUMAN) : [];
    for (let i = 0; i < 64; i++) {
      const v = board[i];
      const cell = h('div', { class: `rv-cell ${valid.includes(i) ? 'valid' : ''} ${showHints ? '' : 'nohint'}`, onclick: () => humanMove(i) });
      if (v) cell.appendChild(h('div', { class: `rv-disc ${v === 1 ? 'black' : 'white'} ${flipped.includes(i) ? 'flip' : ''} ${i === last ? 'last' : ''}` }));
      grid.appendChild(cell);
    }
    pB.set(count(board, 1)); pW.set(count(board, 2));
    if (!over) status.textContent = turn === HUMAN ? 'Your turn (black)' : 'AI is thinking…';
  }
  function move(i, p) {
    const f = flips(board, i, p);
    if (!f.length) return false;
    board = apply(board, i, p); last = i;
    ctx.sfx('flip');
    const next = 3 - p;
    if (validMoves(board, next).length) turn = next;
    else if (validMoves(board, p).length) { turn = p; ctx.toast(`${next === HUMAN ? 'You have' : 'The AI has'} no valid moves — turn passes.`, { icon: '⏭️' }); }
    else { render(f); return end(); }
    render(f);
    if (turn === AI) timer = setTimeout(aiMove, 520);
    return true;
  }
  function humanMove(i) { if (over || turn !== HUMAN) return; if (!move(i, HUMAN)) ctx.sfx('error'); }
  function aiMove() { if (over) return; move(aiChoose(board, AI, LEVELS[level - 1].depth), AI); }
  async function end() {
    over = true;
    const me = count(board, 1), ai = count(board, 2);
    const result = me > ai ? 'win' : me < ai ? 'loss' : 'draw';
    status.textContent = `Game over — ${me} : ${ai}`;
    await new Promise((r) => setTimeout(r, 600));
    const choice = await ctx.finish({ result, score: me, detail: { levelId: level, levelCount: 3 }, message: `Final score <b>${me} – ${ai}</b> on ${LEVELS[level - 1].name}.`, stats: [{ label: 'Your discs', value: me }, { label: 'AI discs', value: ai }] });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !over && board.some((v, i) => v && ![27, 28, 35, 36].includes(i)));
  newGame();
  return { destroy() { clearTimeout(timer); } };
}
