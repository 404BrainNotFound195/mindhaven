/**
 * Reusable quiz runner used by many brain-training activities.
 * A source provides questions: { prompt: string|Node, choices?: string[], answer: number|string,
 *   input?: 'number'|'text', accept?: (value)=>boolean, explanation: string(html), difficulty?: number, title?: string }
 * Each answer is followed by an explanation, and the session ends with a summary recorded via ctx.finish.
 */
import { h, clear, fmtClock } from './dom.js';
import { pill, segmented } from './ui.js';
import { iconEl } from './icons.js';

/**
 * @param {HTMLElement} root
 * @param {object} ctx  host ctx
 * @param {object} cfg
 *   cfg.total            number of questions per session
 *   cfg.next(state)      returns the next question; state = {index, correct, streak, level, history}
 *   cfg.levels           optional [{id,name}] shown as a selector (state.level)
 *   cfg.adaptive         if true, state.level moves up/down with performance (1..levels.length)
 *   cfg.timePerQuestion  optional seconds per question (0 = untimed)
 *   cfg.intro            optional html shown above the first question
 *   cfg.resultTitle(pct) optional
 *   cfg.side             optional extra side panel node
 */
export function runQuiz(root, ctx, cfg) {
  const levels = cfg.levels || null;
  let level = levels ? (ctx.daily ? Math.ceil(levels.length / 2) : ctx.store.get('level', null) ?? Math.min(levels.length, ctx.adaptive(levels.length) + 1)) : 1;
  let state, current, answered, qTimer, qTimeLeft, sessionStart;
  const card = h('div', { class: 'quiz-card' });
  const progress = h('div', { class: 'quiz-progress' }, h('div'));
  const scorePill = pill('Score', '0'), qPill = pill('Question', '1'), streakPill = pill('🔥 Streak', '0'), timePill = pill('⏱', '');
  const levelSeg = levels && segmented(levels.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); start(); });

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage quiz-stage' },
      h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, qPill, scorePill, streakPill, cfg.timePerQuestion ? timePill : null),
      progress, card),
    h('div', { class: 'g-side' },
      levels && !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, cfg.adaptive ? 'Starting difficulty' : 'Difficulty'), levelSeg,
        cfg.adaptive && h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '8px' } }, 'Adaptive: questions get harder as you answer correctly and easier after mistakes.')),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-sm', style: { width: '100%' }, onclick: () => start() }, iconEl('refresh'), 'Restart session')),
      cfg.side)));

  function start() {
    clearInterval(qTimer);
    state = { index: 0, correct: 0, streak: 0, bestStreak: 0, level, history: [], seen: new Set() };
    sessionStart = performance.now();
    nextQuestion();
  }

  function nextQuestion() {
    clearInterval(qTimer);
    if (state.index >= cfg.total) return finish();
    current = cfg.next(state);
    answered = false;
    render();
    if (cfg.timePerQuestion) {
      qTimeLeft = cfg.timePerQuestion; timePill.set(`${qTimeLeft}s`);
      qTimer = setInterval(() => {
        if (document.hidden || document.querySelector('.modal-overlay')) return;
        qTimeLeft--; timePill.set(`${qTimeLeft}s`);
        if (qTimeLeft <= 3 && qTimeLeft > 0) ctx.sfx('tick');
        if (qTimeLeft <= 0) { clearInterval(qTimer); answer(null, true); }
      }, 1000);
    }
  }

  function render() {
    qPill.set(`${state.index + 1}/${cfg.total}`); scorePill.set(state.correct); streakPill.set(state.streak);
    progress.firstChild.style.width = `${(state.index / cfg.total) * 100}%`;
    clear(card);
    card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    if (current.title) card.appendChild(h('div', { class: 'quiz-kicker' }, current.title));
    if (state.index === 0 && cfg.intro) card.appendChild(h('div', { class: 'quiz-intro', html: cfg.intro }));
    const prompt = typeof current.prompt === 'string' ? h('div', { class: 'quiz-prompt', html: current.prompt }) : h('div', { class: 'quiz-prompt' }, current.prompt);
    card.appendChild(prompt);
    if (current.choices) {
      const grid = h('div', { class: `quiz-choices ${current.choices.length > 4 || current.choices.some((c) => String(c).length > 38) ? 'single' : ''} ${current.choiceClass || ''}` });
      current.choices.forEach((c, i) => grid.appendChild(h('button', { class: 'quiz-choice', onclick: () => answer(i) },
        h('span', { class: 'qc-key' }, 'ABCDEFGH'[i]), typeof c === 'string' || typeof c === 'number' ? h('span', { html: String(c) }) : c)));
      card.appendChild(grid);
    } else {
      const input = h('input', { class: 'input quiz-input', type: current.input === 'number' ? 'text' : 'text', inputmode: current.input === 'number' ? 'numeric' : 'text', placeholder: 'Your answer', autocomplete: 'off', spellcheck: 'false' });
      const go = h('button', { class: 'btn btn-primary', onclick: () => answer(input.value) }, 'Submit');
      const skip = h('button', { class: 'btn btn-ghost', onclick: () => answer(null) }, 'Reveal answer');
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) answer(input.value); });
      card.appendChild(h('div', { class: 'quiz-input-row' }, input, go, skip));
      setTimeout(() => input.focus(), 60);
    }
    card.appendChild(h('div', { class: 'quiz-feedback' }));
  }

  function isCorrect(val) {
    if (val == null) return false;
    if (current.choices) return val === current.answer;
    if (current.accept) return current.accept(String(val));
    const norm = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9.\-/]/g, '');
    return norm(val) === norm(current.answer);
  }

  function answer(val, timedOut = false) {
    if (answered) return;
    answered = true; clearInterval(qTimer);
    const ok = isCorrect(val);
    state.history.push({ ok, difficulty: current.difficulty ?? state.level });
    if (ok) { state.correct++; state.streak++; state.bestStreak = Math.max(state.bestStreak, state.streak); ctx.sfx('correct'); }
    else { state.streak = 0; ctx.sfx('wrong'); }
    if (cfg.adaptive && levels) {
      const recent = state.history.slice(-2);
      if (ok && recent.length === 2 && recent.every((r) => r.ok)) state.level = Math.min(levels.length, state.level + 1);
      if (!ok) state.level = Math.max(1, state.level - 1);
    }
    scorePill.set(state.correct); streakPill.set(state.streak);
    if (current.choices) {
      [...card.querySelectorAll('.quiz-choice')].forEach((b, i) => {
        b.disabled = true;
        if (i === current.answer) b.classList.add('correct');
        else if (i === val) b.classList.add('wrong');
      });
    } else {
      card.querySelectorAll('.quiz-input-row input, .quiz-input-row button').forEach((x) => (x.disabled = true));
    }
    const fb = card.querySelector('.quiz-feedback');
    const answerText = current.displayAnswer ?? (current.choices ? (typeof current.choices[current.answer] === 'object' ? `option ${'ABCDEFGH'[current.answer]}` : current.choices[current.answer]) : current.answer);
    fb.appendChild(h('div', { class: `qf-verdict ${ok ? 'ok' : 'bad'}` }, ok ? '✅ Correct!' : timedOut ? '⏰ Time is up!' : '❌ Not quite.',
      !ok && h('span', { html: ` The answer is <b>${answerText}</b>.` })));
    if (current.explanation) fb.appendChild(h('div', { class: 'explain', html: current.explanation }));
    const nextBtn = h('button', { class: 'btn btn-primary', style: { marginTop: '14px' }, onclick: () => { state.index++; nextQuestion(); } }, state.index + 1 >= cfg.total ? 'See results' : 'Next question →');
    fb.appendChild(nextBtn);
    setTimeout(() => nextBtn.focus(), 30);
    state.index + 1 >= cfg.total && (progress.firstChild.style.width = '100%');
  }

  async function finish() {
    const total = cfg.total, correct = state.correct;
    const pct = Math.round((correct / total) * 100);
    const time = (performance.now() - sessionStart) / 1000;
    const result = pct >= (cfg.passPct ?? 50) ? 'complete' : 'fail';
    clear(card);
    card.appendChild(h('div', { class: 'quiz-prompt', style: { textAlign: 'center' } }, `Session complete — ${correct}/${total}`));
    const choice = await ctx.finish({
      result, score: correct, time,
      detail: { correct, total, levelId: state.level, levelCount: levels?.length || 1, bestStreak: state.bestStreak },
      title: cfg.resultTitle ? cfg.resultTitle(pct) : pct === 100 ? 'Perfect score!' : pct >= 70 ? 'Great thinking!' : pct >= 50 ? 'Nice work!' : 'Keep practising!',
      emoji: pct === 100 ? '💎' : pct >= 70 ? '🧠' : pct >= 50 ? '👍' : '🌱',
      message: `You answered <b>${correct} of ${total}</b> correctly (${pct}%).`,
      stats: [{ label: 'Correct', value: `${correct}/${total}` }, { label: 'Best streak', value: state.bestStreak }, ...(levels ? [{ label: 'Final level', value: levels[state.level - 1].name }] : [])],
      againLabel: 'New session',
    });
    if (choice === 'again') start();
  }

  const onKey = (e) => {
    if (document.querySelector('.modal-overlay') || e.target.closest('input,textarea')) return;
    if (!answered && current?.choices) {
      const i = 'abcdefgh'.indexOf(e.key.toLowerCase());
      const j = '12345678'.indexOf(e.key);
      const k = i >= 0 ? i : j;
      if (k >= 0 && k < current.choices.length) answer(k);
    }
  };
  document.addEventListener('keydown', onKey);
  ctx.onLeave(() => state && state.index > 0 && state.index < cfg.total);
  start();
  return { destroy() { clearInterval(qTimer); document.removeEventListener('keydown', onKey); }, restart: start };
}
