/** Riddles, lateral thinking and decision-making — quiz sessions drawn from local content banks. */
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';
import { drawIndex, shuffleChoices } from '../../core/bank.js';
import { RIDDLES } from '../../data/riddles.js';
import { LATERAL } from '../../data/lateral.js';
import { DECISIONS } from '../../data/decisions.js';

function bankQuiz(root, ctx, { bank, name, total, title, intro }) {
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  return runQuiz(root, ctx, {
    total, intro,
    next: () => {
      const item = ctx.daily ? bank[rng.int(0, bank.length - 1)] : bank[drawIndex(ctx, name, bank.length, rng)];
      const { choices, answer } = shuffleChoices(item.c, rng);
      return { title: item.t ? `${title} · ${item.t}` : title, prompt: `<p>${item.q}</p>`, choices, answer, explanation: item.e };
    },
  });
}

export const riddles = (root, ctx) => bankQuiz(root, ctx, { bank: RIDDLES, name: 'riddles', total: 8, title: 'Riddle', intro: 'Read carefully — riddles love wordplay and double meanings.' });
export const lateral = (root, ctx) => bankQuiz(root, ctx, { bank: LATERAL, name: 'lateral', total: 6, title: 'Lateral thinking', intro: 'These puzzles hide an unexpected explanation. Question your assumptions!' });
export const decisions = (root, ctx) => bankQuiz(root, ctx, { bank: DECISIONS, name: 'decisions', total: 6, title: 'Decision lab', intro: 'Each scenario tests a common thinking trap. Pick the most rational choice.' });
