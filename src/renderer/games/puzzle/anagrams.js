/** Word Builder — make as many words as possible from a set of letters. */
import { h, clear, fmtClock } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';
import WORDS from '../../data/words.json';

const DICT = new Set(WORDS);
const LEVELS = [{ id: 1, name: 'Easy', len: 6, time: 180 }, { id: 2, name: 'Medium', len: 7, time: 150 }, { id: 3, name: 'Hard', len: 8, time: 120 }];
const counts = (w) => { const m = {}; for (const ch of w) m[ch] = (m[ch] || 0) + 1; return m; };
export function subwords(base) {
  const bc = counts(base);
  return WORDS.filter((w) => w.length >= 3 && w.length <= base.length && (() => { const c = counts(w); return Object.keys(c).every((k) => c[k] <= (bc[k] || 0)); })());
}
const points = (w) => [0, 0, 0, 1, 2, 4, 6, 9, 12, 16][w.length] || 16;

export function mount(root, ctx) {
  let level = ctx.daily ? 2 : ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let base, letters, possible, found, typed, timeLeft, timerId, done, score;
  const tilesEl = h('div', { class: 'ab-tiles' });
  const typedEl = h('div', { class: 'ab-typed' });
  const foundEl = h('div', { class: 'ab-found' });
  const status = h('div', { class: 'g-status' });
  const timePill = pill('⏱', '0:00'), scorePill = pill('Score', '0'), countPill = pill('Words', '0');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' },
      h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, timePill, scorePill, countPill),
      typedEl, tilesEl,
      h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } },
        h('button', { class: 'btn', onclick: () => shuffle() }, '🔀 Shuffle'),
        h('button', { class: 'btn', onclick: () => { typed = []; renderTyped(); } }, 'Clear'),
        h('button', { class: 'btn btn-primary', onclick: () => submit() }, 'Enter ⏎'),
        h('button', { class: 'btn', onclick: () => hint() }, iconEl('bulb'), 'Hint'),
        h('button', { class: 'btn btn-ghost', onclick: () => end() }, iconEl('flag'), 'Finish')),
      status, foundEl),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: `${l.name} · ${l.len}` })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); }),
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => newGame() }, iconEl('refresh'), 'New letters')),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, h('h4', null, 'Scoring'), '3 letters = 1 pt · 4 = 2 · 5 = 4 · 6 = 6 · 7 = 9 · 8 = 12. Find the full-length word for a big bonus! Type on your keyboard or click the tiles.'))));

  function newGame() {
    clearInterval(timerId);
    const L = LEVELS[level - 1];
    const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
    const cands = WORDS.slice(0, 7000).filter((w) => w.length === L.len);
    for (let i = 0; i < 40; i++) { base = rng.pick(cands); possible = subwords(base); if (possible.length >= 10) break; }
    letters = rng.shuffle([...base]);
    found = []; typed = []; done = false; score = 0; timeLeft = L.time;
    status.textContent = `${possible.length} words can be made from these letters.`;
    render();
    timerId = setInterval(() => { if (document.hidden || document.querySelector('.modal-overlay')) return; timeLeft--; timePill.set(fmtClock(timeLeft)); if (timeLeft <= 10 && timeLeft > 0) ctx.sfx('tick'); if (timeLeft <= 0) end(); }, 1000);
  }
  function shuffle() { letters = new RNG().shuffle(letters); typed = []; render(); }
  function render() {
    clear(tilesEl);
    const used = new Set(typed);
    letters.forEach((ch, i) => tilesEl.appendChild(h('button', { class: `ab-tile ${used.has(i) ? 'used' : ''}`, onclick: () => { if (!used.has(i)) { typed.push(i); ctx.sfx('tick'); renderTyped(); } } }, ch.toUpperCase())));
    renderTyped();
    clear(foundEl);
    const byLen = [...found].sort((a, b) => b.length - a.length || a.localeCompare(b));
    byLen.forEach((w) => foundEl.appendChild(h('span', { class: `ab-word ${w.length === base.length ? 'full' : ''}` }, w, h('small', null, `+${points(w)}`))));
    timePill.set(fmtClock(timeLeft)); scorePill.set(score); countPill.set(`${found.length}/${possible.length}`);
  }
  function renderTyped() {
    clear(typedEl);
    typed.forEach((i) => typedEl.appendChild(h('span', null, letters[i].toUpperCase())));
    if (!typed.length) typedEl.appendChild(h('em', null, 'Type or click letters…'));
    const used = new Set(typed);
    [...tilesEl.children].forEach((el, i) => el.classList.toggle('used', used.has(i)));
  }
  function submit() {
    if (done) return;
    const w = typed.map((i) => letters[i]).join('');
    typed = [];
    if (w.length < 3) { status.textContent = 'Words need at least 3 letters.'; ctx.sfx('wrong'); return renderTyped(); }
    if (found.includes(w)) { status.textContent = `“${w}” already found.`; ctx.sfx('wrong'); return renderTyped(); }
    if (!DICT.has(w)) { status.textContent = `“${w}” isn't in the dictionary.`; ctx.sfx('wrong'); typedEl.classList.add('shake'); setTimeout(() => typedEl.classList.remove('shake'), 400); return renderTyped(); }
    found.push(w); score += points(w) + (w.length === base.length ? 10 : 0);
    status.textContent = w.length === base.length ? `🌟 Full word “${w.toUpperCase()}”! +${points(w) + 10}` : `Nice! “${w}” +${points(w)}`;
    ctx.sfx('correct'); render();
    if (found.length === possible.length) end();
  }
  function hint() {
    if (done) return;
    const remaining = possible.filter((w) => !found.includes(w)).sort((a, b) => b.length - a.length);
    const w = remaining[Math.floor(Math.random() * Math.min(remaining.length, 5))];
    if (!w) return;
    timeLeft = Math.max(5, timeLeft - 10);
    status.textContent = `💡 Try a ${w.length}-letter word starting with “${w.slice(0, 2).toUpperCase()}…” (−10s)`;
  }
  async function end() {
    if (done) return;
    done = true; clearInterval(timerId);
    const missed = possible.filter((w) => !found.includes(w)).sort((a, b) => b.length - a.length);
    const pct = Math.round((found.length / possible.length) * 100);
    const choice = await ctx.finish({
      result: found.length >= Math.max(3, Math.ceil(possible.length * 0.25)) ? 'complete' : 'fail', score,
      detail: { levelId: level, levelCount: 3, found: found.length, possible: possible.length },
      title: pct >= 60 ? 'Word wizard!' : 'Time!', emoji: '🔤',
      message: `You found <b>${found.length}</b> of ${possible.length} words (${pct}%). The full word was <b>${base.toUpperCase()}</b>.`,
      stats: [{ label: 'Score', value: score }, { label: 'Words', value: found.length }],
      explanation: missed.length ? `<b>Words you missed:</b> ${missed.slice(0, 40).join(', ')}${missed.length > 40 ? '…' : ''}` : 'You found every possible word! 🏆',
    });
    if (choice === 'again') newGame();
  }
  const onKey = (e) => {
    if (done || document.querySelector('.modal-overlay') || e.target.closest('input,textarea')) return;
    if (e.key === 'Enter') return submit();
    if (e.key === 'Backspace') { typed.pop(); return renderTyped(); }
    if (e.key === ' ') { e.preventDefault(); return shuffle(); }
    if (/^[a-z]$/i.test(e.key)) {
      const ch = e.key.toLowerCase();
      const idx = letters.findIndex((l, i) => l === ch && !typed.includes(i));
      if (idx >= 0) { typed.push(idx); ctx.sfx('tick'); renderTyped(); }
    }
  };
  document.addEventListener('keydown', onKey);
  ctx.onLeave(() => !done && found.length > 0);
  newGame();
  return { destroy() { clearInterval(timerId); document.removeEventListener('keydown', onKey); } };
}
