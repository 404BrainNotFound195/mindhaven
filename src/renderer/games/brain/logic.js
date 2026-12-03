/** Logical reasoning tests — handwritten questions + generated ordering and syllogism problems. */
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';
import { drawIndex, shuffleChoices } from '../../core/bank.js';
import { LOGIC } from '../../data/logic.js';

const NAMES = ['Ava', 'Ben', 'Chloe', 'Dan', 'Eva', 'Finn', 'Gia', 'Hugo', 'Isla', 'Jay'];
const TRAITS = [['older', 'oldest', 'youngest'], ['taller', 'tallest', 'shortest'], ['faster', 'fastest', 'slowest'], ['richer', 'richest', 'poorest']];
const NOUNS = ['wizards', 'painters', 'robots', 'pilots', 'gardeners', 'dancers', 'chefs', 'poets', 'sailors', 'climbers'];

function ordering(rng, level) {
  const n = level >= 3 ? 5 : 4;
  const people = rng.sample(NAMES, n);
  const [cmp, top, bottom] = rng.pick(TRAITS);
  // people[0] is the most (oldest), people[n-1] the least.
  const facts = [];
  for (let i = 0; i < n - 1; i++) facts.push(rng.chance(0.5) ? `${people[i]} is ${cmp} than ${people[i + 1]}.` : `${people[i + 1]} is not as ${cmp.replace(/er$/, '').replace(/i$/, 'y')} as ${people[i]}.`);
  const askPos = rng.pick(level >= 2 ? ['top', 'bottom', 'second', 'secondLast'] : ['top', 'bottom']);
  const idx = { top: 0, bottom: n - 1, second: 1, secondLast: n - 2 }[askPos];
  const question = { top: `Who is the ${top}?`, bottom: `Who is the ${bottom}?`, second: `Who is the second ${top}?`, secondLast: `Who is the second ${bottom}?` }[askPos];
  const { choices, answer } = shuffleChoices([people[idx], ...people.filter((_, i) => i !== idx)].slice(0, 4), rng);
  return {
    title: 'Ordering', prompt: `<p>${rng.shuffle(facts).join(' ')}</p><p><b>${question}</b></p>`, choices, answer,
    explanation: `Chaining the facts gives the order from ${top} to ${bottom}: <b>${people.join(' → ')}</b>.`,
  };
}

function syllogism(rng) {
  const [A, B, C] = rng.sample(NOUNS, 3);
  const forms = [
    { p: `All ${A} are ${B}. All ${B} are ${C}.`, q: `Are all ${A} ${C}?`, c: ['Yes, necessarily', 'No', 'Only some', 'Cannot be determined'], e: `Every ${A.slice(0, -1)} is a ${B.slice(0, -1)}, and every ${B.slice(0, -1)} is a ${C.slice(0, -1)} — so yes (a valid chain).` },
    { p: `All ${A} are ${B}. Some ${B} are ${C}.`, q: `Must some ${A} be ${C}?`, c: ['Not necessarily', 'Yes, necessarily', 'No, never', 'All of them are'], e: `The ${B} that are ${C} might all be outside the ${A} group, so it doesn’t follow.` },
    { p: `No ${A} are ${B}. All ${C} are ${B}.`, q: `Can any ${C} be ${A}?`, c: ['No', 'Yes', 'Only some', 'Cannot be determined'], e: `Every ${C.slice(0, -1)} is a ${B.slice(0, -1)}, and no ${A.slice(0, -1)} is — so no ${C.slice(0, -1)} can be a ${A.slice(0, -1)}.` },
    { p: `Some ${A} are ${B}. No ${B} are ${C}.`, q: `Which must be true?`, c: [`Some ${A} are not ${C}`, `No ${A} are ${C}`, `All ${A} are ${C}`, `Some ${C} are ${A}`], e: `The ${A} that are ${B} cannot be ${C}, so at least some ${A} are not ${C}. Other ${A} might still be ${C}.` },
    { p: `All ${A} are ${B}.`, q: `Are all ${B} ${A}?`, c: ['Not necessarily', 'Yes', 'No, none are', 'Only if there are few'], e: `“All ${A} are ${B}” doesn’t reverse: there may be ${B} that aren’t ${A} (just as all dogs are animals, but not all animals are dogs).` },
  ];
  const f = rng.pick(forms);
  const { choices, answer } = shuffleChoices(f.c, rng);
  return { title: 'Syllogism', prompt: `<p>${f.p}</p><p><b>${f.q}</b></p>`, choices, answer, explanation: f.e };
}

export function mount(root, ctx) {
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  return runQuiz(root, ctx, {
    total: 8, intro: 'Use only the information given — not real-world knowledge.',
    levels: [{ id: 1, name: 'Easy' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Hard' }], adaptive: true,
    next: (s) => {
      const r = rng.next();
      if (r < 0.45) {
        const item = ctx.daily ? LOGIC[rng.int(0, LOGIC.length - 1)] : LOGIC[drawIndex(ctx, 'logic', LOGIC.length, rng)];
        const { choices, answer } = shuffleChoices(item.c, rng);
        return { title: 'Reasoning', prompt: `<p>${item.q}</p>`, choices, answer, explanation: item.e };
      }
      return r < 0.75 ? ordering(rng, s.level) : syllogism(rng);
    },
  });
}
