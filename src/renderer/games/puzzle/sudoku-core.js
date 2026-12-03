/** Sudoku generator / solver (unique-solution puzzles) + explained hints. */
import { RNG } from '../../core/rng.js';

export const peers = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9), c = i % 9, br = r - (r % 3), bc = c - (c % 3), set = new Set();
  for (let k = 0; k < 9; k++) { set.add(r * 9 + k); set.add(k * 9 + c); }
  for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) set.add((br + dr) * 9 + bc + dc);
  set.delete(i);
  return [...set];
});

export function candidates(grid, i) {
  if (grid[i]) return [];
  const used = new Set(peers[i].map((p) => grid[p]));
  const out = [];
  for (let d = 1; d <= 9; d++) if (!used.has(d)) out.push(d);
  return out;
}

/** Count solutions up to `limit` (backtracking with MRV). Optionally returns first solution. */
export function solve(grid, limit = 2, rng = null) {
  const g = grid.slice();
  let count = 0, first = null;
  const rec = () => {
    let best = -1, bestC = null;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const c = candidates(g, i);
      if (!c.length) return false;
      if (!bestC || c.length < bestC.length) { best = i; bestC = c; if (c.length === 1) break; }
    }
    if (best < 0) { count++; if (!first) first = g.slice(); return count >= limit; }
    const order = rng ? rng.shuffle(bestC) : bestC;
    for (const d of order) { g[best] = d; if (rec()) return true; }
    g[best] = 0;
    return false;
  };
  rec();
  return { count, solution: first };
}

export const DIFFICULTIES = [
  { id: 1, name: 'Easy', clues: 42 },
  { id: 2, name: 'Medium', clues: 34 },
  { id: 3, name: 'Hard', clues: 29 },
  { id: 4, name: 'Expert', clues: 25 },
];

export function generate(levelId = 2, seed) {
  const rng = new RNG(seed ?? undefined);
  const solution = solve(new Array(81).fill(0), 1, rng).solution;
  const puzzle = solution.slice();
  const target = DIFFICULTIES.find((d) => d.id === levelId)?.clues ?? 34;
  let filled = 81;
  // Remove symmetric pairs while the solution stays unique.
  for (const i of rng.shuffle([...Array(41).keys()])) {
    if (filled <= target) break;
    const j = 80 - i;
    const a = puzzle[i], b = puzzle[j];
    puzzle[i] = 0; puzzle[j] = 0;
    if (solve(puzzle, 2).count !== 1) { puzzle[i] = a; puzzle[j] = b; }
    else filled -= i === j ? 1 : 2;
  }
  return { puzzle, solution };
}

const cellName = (i) => `row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}`;
/** Find a logical next step with a human-friendly explanation. */
export function findHint(grid) {
  // Naked single
  for (let i = 0; i < 81; i++) {
    if (grid[i]) continue;
    const c = candidates(grid, i);
    if (c.length === 1) return { cell: i, value: c[0], text: `Look at ${cellName(i)}: every other digit already appears in its row, column or 3×3 box, so it must be <b>${c[0]}</b>.` };
  }
  // Hidden single in a unit
  const units = [];
  for (let k = 0; k < 9; k++) {
    units.push({ name: `row ${k + 1}`, cells: [...Array(9).keys()].map((x) => k * 9 + x) });
    units.push({ name: `column ${k + 1}`, cells: [...Array(9).keys()].map((x) => x * 9 + k) });
    const br = Math.floor(k / 3) * 3, bc = (k % 3) * 3;
    units.push({ name: `box ${k + 1}`, cells: [...Array(9).keys()].map((x) => (br + Math.floor(x / 3)) * 9 + bc + (x % 3)) });
  }
  for (const u of units) {
    for (let d = 1; d <= 9; d++) {
      if (u.cells.some((i) => grid[i] === d)) continue;
      const spots = u.cells.filter((i) => !grid[i] && candidates(grid, i).includes(d));
      if (spots.length === 1) return { cell: spots[0], value: d, text: `In ${u.name}, the digit <b>${d}</b> can only go in one place: ${cellName(spots[0])}.` };
    }
  }
  return null;
}
