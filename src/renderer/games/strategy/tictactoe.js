/** Tic-Tac-Toe with a perfect minimax AI (and softer levels). */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LEVELS = [{ id: 1, name: 'Easy', optimal: 0.25 }, { id: 2, name: 'Medium', optimal: 0.7 }, { id: 3, name: 'Unbeatable', optimal: 1 }];

export function winner(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { player: b[l[0]], line: l };
  return b.every(Boolean) ? { player: null, line: null } : null;
}

/** Returns the best move index for `me` using minimax with depth preference. */
export function bestMove(b, me) {
  const opp = me === 'X' ? 'O' : 'X';
  const mm = (board, turn, depth) => {
    const w = winner(board);
    if (w) return w.player === me ? 10 - depth : w.player === opp ? depth - 10 : 0;
    let best = turn === me ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;
      board[i] = turn;
      const s = mm(board, turn === me ? opp : me, depth + 1);
      board[i] = null;
      best = turn === me ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  };
  let bestScore = -Infinity, moves = [];
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = me; const s = mm(b, opp, 1); b[i] = null;
    if (s > bestScore) { bestScore = s; moves = [i]; } else if (s === bestScore) moves.push(i);
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let board, turn, player = 'X', over, starter = 'X', aiTimer;
  const score = { you: 0, draw: 0, ai: 0 };
  const grid = h('div', { class: 'ttt-grid' });
  const status = h('div', { class: 'g-status' });
  const pYou = pill('You', '0'), pDraw = pill('Draws', '0'), pAi = pill('AI', '0');

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, pYou, pDraw, pAi), grid, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newRound(); })),
      h('div', { class: 'side-card' }, h('h4', null, 'Your symbol'), segmented([{ value: 'X', label: '✕ X' }, { value: 'O', label: '◯ O' }], player, (v) => { player = v; newRound(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newRound() }, iconEl('refresh'), 'New round'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Starting player alternates every round. Can you hold the Unbeatable AI to a draw?')))));

  function newRound() {
    clearTimeout(aiTimer);
    board = Array(9).fill(null); over = false; turn = starter; starter = starter === 'X' ? 'O' : 'X';
    render();
    if (turn !== player) aiTimer = setTimeout(aiMove, 450);
  }
  function render(line) {
    clear(grid);
    board.forEach((v, i) => grid.appendChild(h('button', {
      class: `ttt-cell ${v ? 'filled ' + v.toLowerCase() : ''} ${line?.includes(i) ? 'win' : ''}`,
      disabled: !!v || over || turn !== player, onclick: () => place(i, player),
    }, v === 'X' ? '✕' : v === 'O' ? '◯' : '')));
    if (!over) status.textContent = turn === player ? `Your turn (${player})` : 'AI is thinking…';
    pYou.set(score.you); pDraw.set(score.draw); pAi.set(score.ai);
  }
  function place(i, who) {
    if (board[i] || over) return;
    board[i] = who; ctx.sfx('place');
    const w = winner(board);
    if (w) return end(w);
    turn = who === 'X' ? 'O' : 'X';
    render();
    if (turn !== player) aiTimer = setTimeout(aiMove, 380);
  }
  function aiMove() {
    if (over) return;
    const ai = player === 'X' ? 'O' : 'X';
    const lv = LEVELS[level - 1];
    const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    const i = Math.random() < lv.optimal ? bestMove(board.slice(), ai) : empty[Math.floor(Math.random() * empty.length)];
    place(i, ai);
  }
  async function end(w) {
    over = true;
    const result = w.player === null ? 'draw' : w.player === player ? 'win' : 'loss';
    score[result === 'win' ? 'you' : result === 'loss' ? 'ai' : 'draw']++;
    render(w.line);
    status.textContent = result === 'win' ? 'You win! 🎉' : result === 'loss' ? 'The AI wins this round.' : "It's a draw.";
    const choice = await ctx.finish({
      result, detail: { levelId: level, levelCount: 3 },
      title: result === 'win' ? 'You win!' : result === 'loss' ? 'AI wins' : 'Draw!',
      message: level === 3 && result === 'draw' ? 'A perfect AI can never be beaten — a draw is the best possible result!' : `Difficulty: <b>${LEVELS[level - 1].name}</b>`,
      stats: [{ label: 'You', value: score.you }, { label: 'Draws', value: score.draw }, { label: 'AI', value: score.ai }],
      againLabel: 'Next round',
    });
    if (choice === 'again') newRound();
  }
  newRound();
  return { destroy() { clearTimeout(aiTimer); } };
}
