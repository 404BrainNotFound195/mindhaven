/** Detective mysteries — read the case, weigh the clues, name the culprit. */
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';
import { drawIndex } from '../../core/bank.js';
import { MYSTERIES } from '../../data/mysteries.js';

export function mount(root, ctx) {
  const rng = new RNG();
  return runQuiz(root, ctx, {
    total: 3, passPct: 60,
    intro: 'Each case has exactly one culprit. Look for contradictions between statements and evidence.',
    resultTitle: (pct) => (pct === 100 ? 'Master detective!' : pct >= 60 ? 'Case closed!' : 'The trail went cold…'),
    next: () => {
      const m = MYSTERIES[drawIndex(ctx, 'mysteries', MYSTERIES.length, rng)];
      return {
        title: `Case file · ${m.title}`,
        prompt: `<p>${m.story}</p><div class="case-clues"><b>🔎 Evidence</b><ul>${m.clues.map((c) => `<li>${c}</li>`).join('')}</ul></div>
          <div class="case-suspects">${m.suspects.map((s) => `<div class="suspect"><b>${s.name}</b><span>${s.says}</span></div>`).join('')}</div><p><b>Who is the culprit?</b></p>`,
        choices: m.suspects.map((s) => s.name), answer: m.answer, explanation: m.explanation,
      };
    },
  });
}
