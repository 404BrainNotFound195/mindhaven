/** Checkers (American rules: mandatory captures, multi-jumps, kings) with a minimax AI. */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const LEVELS = [{ id: 1, name: 'Easy', depth: 2, noise: 60 }, { id: 2, name: 'Medium', depth: 4, noise: 10 }, { id: 3, name: 'Hard', depth: 6, noise: 0 }, { id: 4, name: 'Expert', depth: 8, noise: 0 }];
const own = (v, p) => v === p || v === p + 2;
const isKing = (v) => v >= 3;

export function initialBoard() {
  const b = new Array(64).fill(0);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if ((r + c) % 2 !== 1) continue;
    if (r < 3) b[r * 8 + c] = 2; else if (r > 4) b[r * 8 + c] = 1;
  }
  return b;
}

function dirsFor(v) {
  if (isKing(v)) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  return v === 1 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
}

/** All legal moves for player p (1 = bottom/human, 2 = top/AI). */
export function legalMoves(b, p) {
  const jumps = [], steps = [];
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!own(v, p)) continue;
    const r = i >> 3, c = i & 7;
    // Jumps (DFS for multi-jumps)
    const dfs = (pos, piece, board, path, caps) => {
      const pr = pos >> 3, pc = pos & 7;
      let extended = false;
      for (const [dr, dc] of dirsFor(piece)) {
        const mr = pr + dr, mc = pc + dc, lr = pr + 2 * dr, lc = pc + 2 * dc;
        if (lr < 0 || lr > 7 || lc < 0 || lc > 7) continue;
        const mid = mr * 8 + mc, land = lr * 8 + lc;
        if (board[land] || !board[mid] || own(board[mid], p) || caps.includes(mid)) continue;
        extended = true;
        const nb = board.slice(); nb[land] = piece; nb[pos] = 0;
        const promote = !isKing(piece) && ((p === 1 && lr === 0) || (p === 2 && lr === 7));
        if (promote) jumps.push({ from: i, to: land, path: [...path, land], captures: [...caps, mid], promote: true });
        else dfs(land, piece, nb, [...path, land], [...caps, mid]);
      }
      if (!extended && caps.length) jumps.push({ from: i, to: pos, path, captures: caps, promote: false });
    };
    dfs(i, v, b, [i], []);
    for (const [dr, dc] of dirsFor(v)) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7 || b[nr * 8 + nc]) continue;
      steps.push({ from: i, to: nr * 8 + nc, path: [i, nr * 8 + nc], captures: [], promote: !isKing(v) && ((p === 1 && nr === 0) || (p === 2 && nr === 7)) });
    }
  }
  return jumps.length ? jumps : steps;
}

export function applyMove(b, m) {
  const nb = b.slice();
  const v = nb[m.from]; nb[m.from] = 0;
  m.captures.forEach((x) => (nb[x] = 0));
  nb[m.to] = m.promote ? v + 2 : v;
  return nb;
}

function evaluate(b, me) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue;
    const r = i >> 3, c = i & 7;
    let val = isKing(v) ? 175 : 100;
    if (!isKing(v)) val += (v === 1 ? 7 - r : r) * 4; // advancement
    if (c >= 2 && c <= 5 && r >= 2 && r <= 5) val += 6; // centre
    if (!isKing(v) && ((v === 1 && r === 7) || (v === 2 && r === 0))) val += 8; // back-rank guard
    s += own(v, me) ? val : -val;
  }
  return s;
}

export function aiChoose(b, me, depth, noise = 0) {
  const nm = (board, turn, d, alpha, beta) => {
    const moves = legalMoves(board, turn);
    if (!moves.length) return -100000 - d;
    if (d === 0) return turn === me ? evaluate(board, me) : -evaluate(board, me);
    let best = -Infinity;
    for (const m of moves) {
      const s = -nm(applyMove(board, m), 3 - turn, d - 1, -beta, -alpha);
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  };
  const moves = legalMoves(b, me);
  let best = moves[0], bestS = -Infinity;
  for (const m of moves) {
    const s = -nm(applyMove(b, m), 3 - me, depth - 1, -Infinity, Infinity) + (Math.random() * 2 - 1) * noise;
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(4) + 1;
  let board, turn, over, selected, lastPath, quietMoves, timer, moveCount;
  const HUMAN = 1, AI = 2;
  const grid = h('div', { class: 'ck-board' });
  const status = h('div', { class: 'g-status' });
  const pY = pill('🔴 You', '12'), pA = pill('⚫ AI', '12');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, pY, pA), grid, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Captures are mandatory and multi-jumps continue automatically. Reach the far side to crown a king, which moves both ways.')))));

  function newGame() { clearTimeout(timer); board = initialBoard(); turn = HUMAN; over = false; selected = -1; lastPath = []; quietMoves = 0; moveCount = 0; render(); }
  function render() {
    clear(grid);
    const moves = turn === HUMAN && !over ? legalMoves(board, HUMAN) : [];
    const movable = new Set(moves.map((m) => m.from));
    const targets = moves.filter((m) => m.from === selected);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1;
      const tgt = targets.find((m) => m.to === i);
      const cell = h('div', { class: `ck-cell ${dark ? 'dark' : 'light'} ${lastPath.includes(i) ? 'last' : ''} ${tgt ? 'target' : ''} ${i === selected ? 'sel' : ''}`, onclick: () => click(i) });
      const v = board[i];
      if (v) cell.appendChild(h('div', { class: `ck-piece ${own(v, 1) ? 'red' : 'black'} ${isKing(v) ? 'king' : ''} ${movable.has(i) ? 'movable' : ''}` }, isKing(v) ? '♛' : ''));
      grid.appendChild(cell);
    }
    const cnt = (p) => board.filter((v) => own(v, p)).length;
    pY.set(cnt(1)); pA.set(cnt(2));
    if (!over) status.textContent = turn === HUMAN ? (moves[0]?.captures.length ? 'You must capture!' : 'Your move') : 'AI is thinking…';
  }
  function click(i) {
    if (over || turn !== HUMAN) return;
    const moves = legalMoves(board, HUMAN);
    const m = moves.find((x) => x.from === selected && x.to === i);
    if (m) return doMove(m, HUMAN);
    if (moves.some((x) => x.from === i)) { selected = i; ctx.sfx('click'); render(); }
    else if (own(board[i], HUMAN)) { ctx.sfx('error'); status.textContent = moves[0]?.captures.length ? 'A capture is available — you must take it.' : 'That piece cannot move.'; }
  }
  function doMove(m, who) {
    board = applyMove(board, m); selected = -1; lastPath = m.path; moveCount++;
    quietMoves = m.captures.length ? 0 : quietMoves + 1;
    ctx.sfx(m.captures.length ? 'capture' : 'move');
    if (m.promote) setTimeout(() => ctx.sfx('pop'), 120);
    turn = 3 - who;
    render();
    if (!legalMoves(board, turn).length) return end(who === HUMAN ? 'win' : 'loss');
    if (quietMoves >= 80) return end('draw');
    if (turn === AI) timer = setTimeout(() => { if (!over) doMove(aiChoose(board, AI, LEVELS[level - 1].depth, LEVELS[level - 1].noise), AI); }, 550);
  }
  async function end(result) {
    over = true; render();
    status.textContent = result === 'win' ? 'You win! The AI has no moves left.' : result === 'loss' ? 'You have no moves left — AI wins.' : 'Draw by 40-move rule.';
    await new Promise((r) => setTimeout(r, 500));
    const choice = await ctx.finish({ result, detail: { levelId: level, levelCount: 4, moves: moveCount }, message: `Difficulty: <b>${LEVELS[level - 1].name}</b>`, stats: [{ label: 'Moves', value: moveCount }] });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !over && moveCount > 0);
  newGame();
  return { destroy() { clearTimeout(timer); } };
}
