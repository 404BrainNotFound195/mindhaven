/** Math Reasoning — generated word problems: a 90-second sprint or an explained practice set. */
import { h, clear } from '../../core/dom.js';
import { pill } from '../../core/ui.js';
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Returns {q, a (number|string), e, kind} */
export function problem(rng, level = 2) {
  const gens = [
    () => { const p = rng.pick([5, 10, 15, 20, 25, 30, 40, 75]), n = rng.int(2, 30) * 20; return { q: `What is ${p}% of ${n}?`, a: (p * n) / 100, e: `${p}% of ${n} = ${n} × ${p}/100 = <b>${fmt((p * n) / 100)}</b>.` }; },
    () => { const price = rng.int(4, 40) * 5, off = rng.pick([10, 20, 25, 30, 40, 50]); return { q: `A $${price} jacket is ${off}% off. What is the sale price?`, a: price * (1 - off / 100), e: `Discount = ${off}% × $${price} = $${fmt((price * off) / 100)}. Sale price = $${price} − $${fmt((price * off) / 100)} = <b>$${fmt(price * (1 - off / 100))}</b>.` }; },
    () => { const v = rng.int(4, 24) * 5, t = rng.pick([1.5, 2, 2.5, 3, 4]); return { q: `A train travels ${fmt(v * t)} km in ${t} hours. What is its average speed in km/h?`, a: v, e: `Speed = distance ÷ time = ${fmt(v * t)} ÷ ${t} = <b>${v} km/h</b>.` }; },
    () => { const [a, b] = rng.pick([[6, 3], [4, 12], [3, 6], [10, 15], [12, 6], [20, 30], [6, 12]]); const t = (a * b) / (a + b); return { q: `Tap A fills a tank in ${a} hours; tap B fills it in ${b} hours. How many hours to fill it with both taps open?`, a: t, e: `Rates add: 1/${a} + 1/${b} = ${fmt(1 / a + 1 / b)} tank per hour, so time = 1 ÷ that = <b>${fmt(t)} hours</b>.` }; },
    () => { const age = rng.int(14, 40), k = rng.int(3, 8), m = 2; const past = age - (age + k) / m; if (past <= 0 || !Number.isInteger(past)) return null; return { q: `In ${k} years, Sam will be twice as old as he was ${fmt(past)} years ago. How old is Sam now?`, a: age, e: `Let Sam be x: x + ${k} = 2(x − ${fmt(past)}) ⇒ x + ${k} = 2x − ${fmt(2 * past)} ⇒ x = <b>${age}</b>.` }; },
    () => { const avg = rng.int(10, 30), n = 4, xs = [rng.int(5, 35), rng.int(5, 35), rng.int(5, 35)]; const last = avg * n - xs.reduce((s, x) => s + x, 0); if (last <= 0) return null; return { q: `The average of four numbers is ${avg}. Three of them are ${xs.join(', ')}. What is the fourth?`, a: last, e: `Total = ${avg} × 4 = ${avg * 4}. Fourth = ${avg * 4} − (${xs.join(' + ')}) = <b>${last}</b>.` }; },
    () => { const [x, y] = rng.pick([[3, 5], [2, 3], [1, 4], [4, 5], [3, 7], [2, 5]]), unit = rng.int(5, 20), total = unit * (x + y); return { q: `$${total} is shared in the ratio ${x}:${y}. How much is the larger share?`, a: unit * y, e: `${x} + ${y} = ${x + y} parts, so one part = $${total} ÷ ${x + y} = $${unit}. Larger share = ${y} × $${unit} = <b>$${unit * y}</b>.` }; },
    () => { const x = rng.int(2, 15), a = rng.int(2, 9), b = rng.int(1, 30); return { q: `Solve for x: ${a}x + ${b} = ${a * x + b}`, a: x, e: `Subtract ${b}: ${a}x = ${a * x}. Divide by ${a}: x = <b>${x}</b>.` }; },
    () => { const from = rng.int(4, 20) * 10, pct = rng.pick([10, 20, 25, 30, 50, -10, -20, -25, -40]); const to = from * (1 + pct / 100); return { q: `A price changes from $${from} to $${fmt(to)}. What is the percentage change?`, a: pct, display: `${pct}%`, e: `Change = ${fmt(to - from)} ÷ ${from} × 100 = <b>${pct > 0 ? '+' : ''}${pct}%</b>.` }; },
    () => { const a = rng.int(3, 12), b = rng.int(2, 9), c = rng.int(2, 9), d = rng.int(2, 6) * 2, e2 = 2; return { q: `Calculate: ${a} + ${b} × ${c} − ${d} ÷ ${e2}`, a: a + b * c - d / e2, e: `Multiplication and division first: ${b} × ${c} = ${b * c}, ${d} ÷ ${e2} = ${d / e2}. Then ${a} + ${b * c} − ${d / e2} = <b>${a + b * c - d / e2}</b>.` }; },
    () => { const s = rng.pick([7, 6, 8, 5, 9, 4, 10]); const ways = 6 - Math.abs(7 - s); const g = gcd(ways, 36); return { q: `Two fair dice are rolled. What is the probability that the total is ${s}?`, a: `${ways / g}/${36 / g}`, isFrac: true, e: `There are 36 equally likely outcomes, and ${ways} of them sum to ${s}. So the probability is ${ways}/36 = <b>${ways / g}/${36 / g}</b>.` }; },
    () => { const n = rng.int(12, 49), m = rng.int(3, 9); return { q: `Mental maths: ${n} × ${m}`, a: n * m, e: `${n} × ${m} = ${Math.floor(n / 10) * 10} × ${m} + ${n % 10} × ${m} = ${Math.floor(n / 10) * 10 * m} + ${(n % 10) * m} = <b>${n * m}</b>.` }; },
    () => { const w = rng.int(2, 8), l = rng.int(w + 1, 15); return { q: `A rectangle has a perimeter of ${2 * (w + l)} cm and a width of ${w} cm. What is its area in cm²?`, a: w * l, e: `Length = ${2 * (w + l)}/2 − ${w} = ${l} cm. Area = ${w} × ${l} = <b>${w * l} cm²</b>.` }; },
  ];
  for (;;) { const p = rng.pick(gens)(); if (p) return p; }
}

function asChoices(rng, p) {
  if (p.isFrac) {
    const [n, d] = p.a.split('/').map(Number);
    const opts = new Set([p.a]);
    for (const alt of [`${n + 1}/${d}`, `${Math.max(1, n - 1)}/${d}`, `${n}/${d * 2}`, `${n}/36`, `1/6`, `1/12`]) { if (opts.size >= 4) break; opts.add(alt); }
    const choices = rng.shuffle([...opts]);
    return { choices, answer: choices.indexOf(p.a) };
  }
  const a = p.a, opts = new Set([a]);
  const deltas = rng.shuffle([1, -1, 2, -2, 5, -5, 10, -10, a * 0.1, -a * 0.1, a * 0.5]);
  for (const d of deltas) { if (opts.size >= 4) break; const v = Math.round((a + d) * 100) / 100; if (v !== a && (a < 0 || v >= 0)) opts.add(v); }
  const choices = rng.shuffle([...opts]);
  const label = (v) => (p.display ? `${v}%` : fmt(v));
  return { choices: choices.map(label), answer: choices.indexOf(a) };
}

export function mount(root, ctx) {
  let inner = null;
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  const menu = () => {
    inner?.destroy?.(); clear(root);
    root.appendChild(h('div', { class: 'mode-pick' },
      h('button', { class: 'mode-card', onclick: () => sprint() }, h('div', { class: 'mode-emoji' }, '⚡'), h('h3', null, 'Sprint'), h('p', null, 'Solve as many problems as you can in 90 seconds. Mistakes are reviewed at the end.')),
      h('button', { class: 'mode-card', onclick: () => practice() }, h('div', { class: 'mode-emoji' }, '📘'), h('h3', null, 'Practice'), h('p', null, '10 problems with a full worked explanation after each answer.'))));
  };
  const practice = () => {
    clear(root);
    inner = runQuiz(root, ctx, { total: 10, next: () => { const p = problem(rng); return { title: 'Math reasoning', prompt: `<p>${p.q}</p>`, ...asChoices(rng, p), explanation: p.e }; } });
  };
  const sprint = () => {
    clear(root);
    let timeLeft = 90, score = 0, wrong = [], current, timerId, done = false, total = 0;
    const timePill = pill('⏱', '90'), scorePill = pill('Correct', '0');
    const card = h('div', { class: 'quiz-card sprint-card' });
    root.appendChild(h('div', { class: 'quiz-stage g-stage', style: { margin: '0 auto' } }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, timePill, scorePill), card));
    const next = () => {
      current = problem(rng); const { choices, answer } = asChoices(rng, current);
      clear(card);
      card.appendChild(h('div', { class: 'quiz-prompt' }, current.q));
      const grid = h('div', { class: 'quiz-choices' });
      choices.forEach((c, i) => grid.appendChild(h('button', { class: 'quiz-choice', onclick: () => pick(i === answer, c, choices[answer]) }, h('span', { class: 'qc-key' }, 'ABCD'[i]), c)));
      card.appendChild(grid);
      card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    };
    const pick = (ok, chosen, correct) => {
      if (done) return;
      total++;
      if (ok) { score++; ctx.sfx('correct'); card.classList.add('flash-good'); }
      else { wrong.push({ ...current, chosen, correct }); ctx.sfx('wrong'); card.classList.add('flash-bad'); }
      scorePill.set(score);
      setTimeout(() => card.classList.remove('flash-good', 'flash-bad'), 250);
      next();
    };
    const onKey = (e) => { if (done || document.querySelector('.modal-overlay')) return; const k = 'abcd1234'.indexOf(e.key.toLowerCase()); if (k >= 0) card.querySelectorAll('.quiz-choice')[k % 4]?.click(); };
    document.addEventListener('keydown', onKey);
    timerId = setInterval(async () => {
      if (document.hidden || document.querySelector('.modal-overlay')) return;
      timeLeft--; timePill.set(timeLeft);
      if (timeLeft <= 5 && timeLeft > 0) ctx.sfx('tick');
      if (timeLeft <= 0) {
        done = true; clearInterval(timerId); document.removeEventListener('keydown', onKey);
        const review = wrong.slice(0, 6).map((w) => `<p><b>${w.q}</b><br>You chose ${w.chosen}; correct: <b>${w.correct}</b>. ${w.e}</p>`).join('');
        const choice = await ctx.finish({ result: score >= 8 ? 'complete' : 'fail', score, detail: { correct: score, total, mode: 'sprint' }, title: score >= 15 ? 'Lightning brain!' : 'Time!', emoji: '⚡', message: `You solved <b>${score}</b> problems in 90 seconds (${total ? Math.round((score / total) * 100) : 0}% accuracy).`, stats: [{ label: 'Correct', value: score }, { label: 'Attempted', value: total }], explanation: review ? `<b>Review your mistakes</b>${review}` : 'No mistakes — flawless sprint! 🎯' });
        if (choice === 'again') sprint(); else if (ctx.alive) menu();
      }
    }, 1000);
    inner = { destroy() { clearInterval(timerId); document.removeEventListener('keydown', onKey); } };
    ctx.onLeave(() => !done);
    next();
  };
  if (ctx.daily) sprint(); else menu();
  return { destroy() { inner?.destroy?.(); } };
}
