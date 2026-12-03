/** Number Sequences — procedurally generated patterns with explanations; adaptive difficulty. */
import { h } from '../../core/dom.js';
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';

const LEVELS = [{ id: 1, name: 'Easy' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Hard' }, { id: 4, name: 'Genius' }];
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

/** Each generator: (rng) => {terms (length n+1; last = answer), why} */
const GENS = {
  1: [
    (r) => { const a = r.int(1, 20), d = r.int(2, 9); return { terms: seq(6, (i) => a + d * i), why: `Add <b>${d}</b> each time.` }; },
    (r) => { const a = r.int(40, 90), d = r.int(2, 8); return { terms: seq(6, (i) => a - d * i), why: `Subtract <b>${d}</b> each time.` }; },
    (r) => { const a = r.int(1, 4), k = r.pick([2, 3]); return { terms: seq(6, (i) => a * k ** i), why: `Multiply by <b>${k}</b> each time.` }; },
    (r) => { const o = r.int(0, 3); return { terms: seq(6, (i) => (i + 1 + o) ** 2), why: `Square numbers: ${1 + o}², ${2 + o}², ${3 + o}², …` }; },
  ],
  2: [
    (r) => { const a = r.int(1, 10), d = r.int(1, 4), s = r.int(1, 3); return { terms: seq(6, (i) => a + d * i + (s * i * (i - 1)) / 2), why: `The differences grow by <b>${s}</b> each time (+${d}, +${d + s}, +${d + 2 * s}, …).` }; },
    (r) => { const a = r.int(1, 5), b = r.int(1, 8); return { terms: fib(a, b, 7), why: 'Each number is the <b>sum of the two before it</b>.' }; },
    (r) => { const x = r.int(2, 6), y = r.int(1, 4); return { terms: alt(r.int(1, 10), x, -y, 7), why: `Alternate <b>+${x}</b> and <b>−${y}</b>.` }; },
    (r) => { const o = r.int(0, 6); return { terms: PRIMES.slice(o, o + 6), why: 'These are consecutive <b>prime numbers</b>.' }; },
    (r) => { const a = r.int(1, 5); return { terms: seq(6, (i) => (a + i) * (a + i + 1) / 2), why: 'Triangular numbers: add 1 more each step (n(n+1)/2).' }; },
  ],
  3: [
    (r) => { const a = r.int(1, 4), m = r.pick([2, 3]), c = r.pick([1, -1, 2]); return { terms: iter(a, 6, (x) => x * m + c), why: `Multiply by <b>${m}</b>, then ${c > 0 ? 'add' : 'subtract'} <b>${Math.abs(c)}</b>.` }; },
    (r) => { const o = r.int(1, 3); return { terms: seq(6, (i) => (i + o) ** 3), why: `Cube numbers: ${o}³, ${o + 1}³, ${o + 2}³, …` }; },
    (r) => { const a = r.int(1, 3); return { terms: iter(a, 6, (x, i) => x * (i + 2)), why: 'Multiply by 2, then 3, then 4, … (the multiplier grows by 1).' }; },
    (r) => { const a = r.int(2, 9), b = r.int(20, 40), d1 = r.int(2, 5), d2 = r.int(2, 5); return { terms: interleave(a, d1, b, -d2, 7), why: `Two interleaved sequences: one goes up by ${d1}, the other goes down by ${d2}.` }; },
    (r) => { const k = r.int(1, 5); return { terms: seq(6, (i) => (i + 1) ** 2 + k), why: `Square numbers plus <b>${k}</b> (n² + ${k}).` }; },
  ],
  4: [
    (r) => { const a = r.int(1, 3), b = r.int(1, 3), c = r.int(2, 4); return { terms: trib(a, b, c, 7), why: 'Each number is the <b>sum of the previous three</b>.' }; },
    (r) => { const a = r.int(2, 5); return { terms: iter(a, 6, (x, i) => x + (i + 1) ** 2), why: 'Add square numbers: +1, +4, +9, +16, …' }; },
    (r) => { return { terms: seq(6, (i) => 2 ** (i + 1) - 1), why: 'Powers of two minus one: 2ⁿ − 1.' }; },
    (r) => { const a = r.int(2, 6); return { terms: iter(a, 6, (x, i) => (i % 2 ? x * 2 : x + 3 + i)), why: 'Alternate between <b>doubling</b> and <b>adding a growing number</b> (+3, +5, +7…).' }; },
    (r) => { const o = r.int(0, 3); return { terms: seq(6, (i) => PRIMES[i + o] * PRIMES[i + o + 1]), why: 'Products of consecutive primes (2×3, 3×5, 5×7, …).' }; },
    (r) => { const o = r.int(1, 2); return { terms: seq(6, (i) => (i + o) ** 2 - (i + o)), why: 'n² − n (pronic numbers): 0, 2, 6, 12, 20, …' }; },
  ],
};
function seq(n, f) { return Array.from({ length: n }, (_, i) => f(i)); }
function fib(a, b, n) { const o = [a, b]; while (o.length < n) o.push(o.at(-1) + o.at(-2)); return o; }
function trib(a, b, c, n) { const o = [a, b, c]; while (o.length < n) o.push(o.at(-1) + o.at(-2) + o.at(-3)); return o; }
function alt(a, x, y, n) { const o = [a]; while (o.length < n) o.push(o.at(-1) + (o.length % 2 ? x : y)); return o; }
function iter(a, n, f) { const o = [a]; while (o.length < n) o.push(f(o.at(-1), o.length - 1)); return o; }
function interleave(a, d1, b, d2, n) { return seq(n, (i) => (i % 2 === 0 ? a + d1 * (i / 2) : b + d2 * ((i - 1) / 2))); }

export function makeQuestion(rng, level) {
  const g = rng.pick(GENS[level]);
  const { terms, why } = g(rng);
  const shown = terms.slice(0, -1), ans = terms.at(-1);
  const opts = new Set([ans]);
  const deltas = [1, -1, 2, -2, 3, 5, -4, 10, Math.round(ans * 0.1) || 7];
  for (const d of rng.shuffle(deltas)) { if (opts.size >= 4) break; if (ans + d !== ans && ans + d >= 0) opts.add(ans + d); }
  const choices = rng.shuffle([...opts]);
  return {
    title: `${LEVELS[level - 1].name} sequence`,
    prompt: h('div', null, h('p', null, 'What number comes next?'), h('div', { class: 'seq-row' }, shown.map((n) => h('div', { class: 'seq-num' }, n)), h('div', { class: 'seq-num q' }, '?'))),
    choices: choices.map(String), answer: choices.indexOf(ans), difficulty: level,
    explanation: `${why}<br>So the sequence continues ${shown.slice(-2).join(', ')}, <b>${ans}</b>.`,
  };
}

export function mount(root, ctx) {
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  return runQuiz(root, ctx, { total: 10, levels: LEVELS, adaptive: true, next: (s) => makeQuestion(rng, s.level), passPct: 60 });
}
