/** Chess AI runs in a Web Worker so the UI never freezes while the engine thinks. */
import { Position, Searcher, LEVELS, START_FEN } from './engine.js';

const searcher = new Searcher();
self.onmessage = (e) => {
  const { id, fen = START_FEN, moves = [], level = 3, timeMs } = e.data;
  try {
    const pos = new Position(fen);
    for (const u of moves) {
      const m = pos.moveFromUci(u);
      if (m == null) throw new Error('Illegal move in history: ' + u);
      pos.make(m);
    }
    const cfg = LEVELS.find((l) => l.id === level) || LEVELS[2];
    const opts = { ...cfg.opts };
    if (timeMs) { opts.timeMs = timeMs; opts.maxDepth = 64; delete opts.noise; delete opts.blunder; }
    const r = searcher.bestMove(pos, opts);
    self.postMessage({ id, move: r ? pos.uci(r.move) : null, score: r?.score ?? 0, depth: r?.depth ?? 0 });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) });
  }
};
