/** Unit tests for game logic and AI (run: npm test). Pure modules only — no DOM required. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, perft, Searcher, START_FEN } from '../src/renderer/games/chess/engine.js';
import { generate, solve } from '../src/renderer/games/puzzle/sudoku-core.js';
import { winner, bestMove } from '../src/renderer/games/strategy/tictactoe.js';
import { search as c4search, COLS } from '../src/renderer/games/strategy/connect4.js';
import { initial as revInit, validMoves, apply as revApply } from '../src/renderer/games/strategy/reversi.js';
import { initialBoard, legalMoves as ckMoves } from '../src/renderer/games/strategy/checkers.js';
import { initial as mancalaInit } from '../src/renderer/games/strategy/mancala.js';
import { slideLine } from '../src/renderer/games/puzzle/g2048.js';
import { PICTURES, clues } from '../src/renderer/games/puzzle/nonogram.js';
import { bfs, jugMoves } from '../src/renderer/games/brain/problemlab.js';
import { makePuzzle } from '../src/renderer/games/brain/visual.js';
import { problem } from '../src/renderer/games/brain/mathreason.js';
import { World, E } from '../src/renderer/games/creative/sandbox.js';
import { STORY } from '../src/renderer/games/creative/adventure.js';
import { RNG } from '../src/renderer/core/rng.js';

test('chess perft matches reference counts', () => {
  assert.equal(perft(new Position(START_FEN), 3), 8902);
  assert.equal(perft(new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 2), 2039); // "Kiwipete": castling, en passant, promotion
  assert.equal(perft(new Position('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 3), 2812);
});

test('chess: checkmate, stalemate and mate-in-one search', () => {
  const mated = new Position('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'); // fool's mate
  assert.equal(mated.status().reason, 'checkmate');
  assert.equal(new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').status().reason, 'stalemate');
  const pos = new Position('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'); // back-rank mate Ra8#
  const { move } = new Searcher().bestMove(pos, { maxDepth: 4, timeMs: 2000 });
  assert.equal(pos.san(move), 'Ra8#');
});

test('sudoku generator produces unique, consistent puzzles', () => {
  for (const lvl of [1, 3]) {
    const { puzzle, solution } = generate(lvl, `test-${lvl}`);
    assert.equal(solve(puzzle.slice(), 2).count, 1, 'unique solution');
    puzzle.forEach((v, i) => { if (v) assert.equal(v, solution[i]); });
  }
  assert.deepEqual(generate(2, 'same-seed').puzzle, generate(2, 'same-seed').puzzle, 'seeded = deterministic');
});

test('tic-tac-toe AI blocks and wins, never loses', () => {
  assert.equal(bestMove(['X', 'X', null, null, 'O', null, null, null, null], 'O'), 2, 'block');
  assert.equal(bestMove(['O', 'O', null, 'X', 'X', null, null, null, 'X'], 'O'), 2, 'win');
  // play out every X reply vs AI-as-O: O must never lose
  const explore = (b, turn) => {
    const w = winner(b); if (w) { assert.notEqual(w.player, 'X'); return; }
    if (turn === 'O') { const nb = b.slice(); nb[bestMove(nb, 'O')] = 'O'; explore(nb, 'X'); return; }
    for (let i = 0; i < 9; i++) if (!b[i]) { const nb = b.slice(); nb[i] = 'X'; explore(nb, 'O'); }
  };
  explore(Array(9).fill(null), 'X');
});

test('connect four AI takes an immediate win and blocks threats', () => {
  const b = new Array(42).fill(0);
  const put = (c, p) => { for (let r = 5; r >= 0; r--) if (!b[r * COLS + c]) { b[r * COLS + c] = p; return; } };
  put(0, 2); put(1, 2); put(2, 2); // AI (2) has three in a row on the bottom
  put(0, 1); put(1, 1);
  assert.equal(c4search(b.slice(), 2, 4).col, 3);
  const b2 = new Array(42).fill(0); b.fill(0);
  [0, 1, 2].forEach((c) => { b2[5 * COLS + c] = 1; }); b2[4 * COLS + 0] = 2;
  assert.equal(c4search(b2, 2, 4).col, 3, 'blocks the open three');
});

test('reversi, checkers and mancala start positions', () => {
  assert.equal(validMoves(revInit(), 1).length, 4);
  assert.equal(revApply(revInit(), validMoves(revInit(), 1)[0], 1).filter((v) => v === 1).length, 4);
  assert.equal(ckMoves(initialBoard(), 1).length + ckMoves(initialBoard(), 2).length, 14);
  assert.equal(mancalaInit().reduce((a, b) => a + b, 0), 48);
});

test('2048 merges once per tile', () => {
  assert.deepEqual(slideLine([2, 2, 2, 2]).out, [4, 4, 0, 0]);
  assert.deepEqual(slideLine([4, 0, 4, 8]).out, [8, 8, 0, 0]);
  assert.equal(slideLine([2, 4, 8, 16]).moved, false);
});

test('nonogram pictures are 10×10 and clues are correct', () => {
  for (const [name, rows] of Object.entries(PICTURES)) {
    assert.equal(rows.length, 10, name);
    rows.forEach((r) => assert.equal(r.length, 10, `${name}: ${r}`));
  }
  assert.deepEqual(clues([1, 1, 0, 1, 0, 0, 1, 1, 1, 0]), [2, 1, 3]);
});

test('problem lab: water-jug BFS finds the classic 6-step solution', () => {
  const path = bfs([0, 0], (s) => s.includes(4), jugMoves([3, 5]));
  assert.equal(path.length, 6);
});

test('visual matrix puzzles always contain the answer among 4 distinct options', () => {
  const rng = new RNG('vis');
  for (let lvl = 1; lvl <= 3; lvl++) for (let i = 0; i < 60; i++) {
    const p = makePuzzle(rng, lvl);
    assert.equal(p.options.length, 4);
    assert.ok(p.options.includes(p.answer));
    assert.equal(new Set(p.options.map((o) => JSON.stringify(o))).size, 4);
  }
});

test('math problems have finite answers and explanations', () => {
  const rng = new RNG('math');
  for (let i = 0; i < 500; i++) {
    const p = problem(rng);
    assert.ok(p.q && p.e);
    if (!p.isFrac) assert.ok(Number.isFinite(p.a), p.q);
  }
});

test('sandbox physics: sand falls, lava + water makes stone', () => {
  const w = new World(10, 10);
  w.set(5, 0, E.SAND);
  for (let i = 0; i < 20; i++) w.step();
  assert.equal(w.get(5, 9), E.SAND);
  const w2 = new World(10, 10);
  for (let x = 0; x < 10; x++) { w2.set(x, 9, E.WATER); w2.set(x, 8, E.WATER); }
  w2.set(5, 2, E.LAVA);
  for (let i = 0; i < 30; i++) w2.step();
  assert.ok(w2.count(E.STONE) >= 1);
});

test('text adventure graph: every link resolves and every ending is reachable', () => {
  const endings = new Set();
  for (const [id, node] of Object.entries(STORY)) {
    if (node.ending) { endings.add(id); continue; }
    for (const c of node.choices) assert.ok(STORY[c.go], `${id} → ${c.go}`);
  }
  // BFS ignoring item/flag gates to confirm connectivity
  const seen = new Set(['start']), q = ['start'];
  while (q.length) { const n = STORY[q.shift()]; for (const c of n.choices || []) if (!seen.has(c.go)) { seen.add(c.go); q.push(c.go); } }
  for (const e of endings) assert.ok(seen.has(e), e);
  assert.equal(endings.size, 3);
});
