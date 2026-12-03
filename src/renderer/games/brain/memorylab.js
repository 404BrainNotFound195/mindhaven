/** Memory Lab — short-term memory tests: Digit Span, Echo (Simon-style colour/tone sequence) and Corsi block tapping. */
import { h, clear, sleep } from '../../core/dom.js';
import { pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';
import { audioCtx, masterOut } from '../../core/sound.js';

const SCIENCE = 'Most adults can hold about <b>7 ± 2</b> digits in short-term memory (Miller, 1956). Chunking helps: group digits into pairs or triples, like a phone number, and rehearse them silently.';

function tone(freq, dur = 0.35) {
  const c = audioCtx(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(masterOut()); o.start(); o.stop(c.currentTime + dur + 0.05);
}

export function mount(root, ctx) {
  let token = 0; // invalidates running sequences on leave/restart
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  const cleanups = [];
  const cleanup = () => { token++; while (cleanups.length) cleanups.pop()(); };
  const sfxOn = () => ctx.settings?.get?.('sfx') !== false;

  const menu = () => {
    cleanup(); clear(root);
    const best = (k) => ctx.store.get(`best_${k}`, 0);
    const card = (emoji, title, text, k, fn) => h('button', { class: 'mode-card', onclick: fn }, h('div', { class: 'mode-emoji' }, emoji), h('h3', null, title), h('p', null, text), h('div', { class: 'chip', style: { marginTop: '10px' } }, `Best span: ${best(k) || '—'}`));
    root.appendChild(h('div', { class: 'mode-pick' },
      card('🔢', 'Digit Span', 'Digits flash one at a time. Type them back in order. Each success adds a digit.', 'digits', digits),
      card('🎵', 'Echo', 'Watch and listen to a sequence of coloured pads, then repeat it. It grows by one each round.', 'echo', echo),
      card('🟦', 'Corsi Blocks', 'Blocks light up in a sequence. Tap them in the same order to test your spatial memory.', 'corsi', corsi)));
  };
  const backBtn = () => h('button', { class: 'btn btn-sm btn-ghost', onclick: menu }, iconEl('back'), 'Tests');
  const end = async (k, span, title, extra) => {
    const prev = ctx.store.get(`best_${k}`, 0); if (span > prev) ctx.store.set(`best_${k}`, span);
    const ch = await ctx.finish({ result: span >= 5 ? 'complete' : 'fail', score: span, detail: { test: k, span, levelId: Math.min(5, Math.max(1, span - 3)), levelCount: 5 },
      title, emoji: '🧠', message: `Your span: <b>${span}</b>${span > prev && prev ? ' — a new personal best!' : ''}`,
      stats: [{ label: 'Span', value: span }, { label: 'Personal best', value: Math.max(prev, span) }], explanation: extra });
    if (ch === 'again') ({ digits, echo, corsi })[k](); else if (ctx.alive) menu();
  };

  /* ---------- Digit span ---------- */
  function digits() {
    cleanup(); clear(root);
    const my = token;
    let len = 3, fails = 0, bestOk = 0;
    const lenPill = pill('Length', '3'), livesPill = pill('Lives', '❤❤');
    const display = h('div', { class: 'span-display' }, 'Ready?');
    const input = h('input', { class: 'input quiz-input span-input', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Type the digits…', disabled: true });
    const submit = h('button', { class: 'btn btn-primary', disabled: true, onclick: () => check() }, 'Submit');
    const status = h('div', { class: 'muted', style: { minHeight: '22px', textAlign: 'center' } });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value) check(); });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); });
    root.appendChild(h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), h('div', { class: 'grow' }), lenPill, livesPill),
      h('div', { class: 'quiz-card span-card' }, display, h('div', { class: 'quiz-input-row' }, input, submit), status)));
    let seq = '';
    const round = async () => {
      lenPill.set(len); livesPill.set('❤'.repeat(2 - fails) || '—');
      seq = Array.from({ length: len }, () => rng.int(0, 9)).join('');
      input.value = ''; input.disabled = true; submit.disabled = true; status.textContent = 'Memorise…';
      display.textContent = ''; await sleep(600);
      for (const d of seq) {
        if (my !== token) return;
        display.textContent = d; display.classList.remove('pulse'); void display.offsetWidth; display.classList.add('pulse');
        if (sfxOn()) tone(330 + +d * 40, 0.2);
        await sleep(800); display.textContent = ''; await sleep(200);
      }
      if (my !== token) return;
      display.textContent = '?'; status.textContent = `Type the ${len} digits in order`;
      input.disabled = false; submit.disabled = false; input.focus();
    };
    const check = async () => {
      if (input.disabled) return;
      input.disabled = true; submit.disabled = true;
      const ok = input.value === seq;
      display.innerHTML = `<span class="${ok ? 'good' : 'bad'}">${seq}</span>`;
      if (ok) { ctx.sfx('correct'); bestOk = len; len++; fails = 0; status.textContent = 'Correct! One more digit…'; }
      else { ctx.sfx('wrong'); fails++; status.textContent = `You typed ${input.value || 'nothing'}.`; }
      await sleep(1300); if (my !== token) return;
      if (fails >= 2 || len > 14) return end('digits', bestOk, bestOk >= 7 ? 'Impressive memory!' : 'Digit span measured', SCIENCE);
      round();
    };
    ctx.onLeave(() => bestOk > 0);
    round();
  }

  /* ---------- Echo (Simon) ---------- */
  function echo() {
    cleanup(); clear(root);
    const my = token;
    const PADS = [{ c: '#22c55e', f: 392 }, { c: '#ef4444', f: 329.6 }, { c: '#f59e0b', f: 261.6 }, { c: '#3b82f6', f: 196 }];
    let seq = [], pos = 0, accepting = false;
    const roundPill = pill('Sequence', '0');
    const status = h('div', { class: 'echo-status' }, 'Watch closely…');
    const pads = PADS.map((p, i) => h('button', { class: 'echo-pad', style: { '--pad': p.c }, onpointerdown: () => press(i) }));
    root.appendChild(h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), h('div', { class: 'grow' }), roundPill),
      h('div', { class: 'echo-board' }, ...pads, h('div', { class: 'echo-center' }, status)),
      h('p', { class: 'muted', style: { margin: 0 } }, 'Keys 1–4 also work (top-left, top-right, bottom-left, bottom-right).')));
    const flash = async (i, ms) => { pads[i].classList.add('lit'); if (sfxOn()) tone(PADS[i].f, ms / 1000); await sleep(ms); pads[i].classList.remove('lit'); };
    const play = async () => {
      accepting = false; status.textContent = 'Watch…'; roundPill.set(seq.length);
      await sleep(700);
      const speed = Math.max(260, 560 - seq.length * 20);
      for (const i of seq) { if (my !== token) return; await flash(i, speed); await sleep(120); }
      if (my !== token) return;
      pos = 0; accepting = true; status.textContent = 'Your turn!';
    };
    const press = async (i) => {
      if (!accepting) return;
      flash(i, 220);
      if (i !== seq[pos]) {
        accepting = false; ctx.sfx('wrong'); status.textContent = 'Oops!';
        pads[seq[pos]].classList.add('hint'); await sleep(900); pads[seq[pos]].classList.remove('hint');
        if (my !== token) return;
        return end('echo', seq.length - 1, 'Echo complete', `You repeated a sequence of <b>${seq.length - 1}</b>. Combining colour <i>and</i> sound uses two memory channels (visual and auditory), which is why Echo spans are often longer than digit spans. Try naming the colours silently as they play.`);
      }
      pos++;
      if (pos === seq.length) { accepting = false; status.textContent = '✓ Nice!'; seq.push(rng.int(0, 3)); await sleep(500); if (my === token) play(); }
    };
    const onKey = (e) => { if ('1234'.includes(e.key) && !document.querySelector('.modal-overlay')) press(+e.key - 1); };
    document.addEventListener('keydown', onKey); cleanups.push(() => document.removeEventListener('keydown', onKey));
    ctx.onLeave(() => seq.length > 3 && accepting);
    seq = [rng.int(0, 3), rng.int(0, 3)]; play();
  }

  /* ---------- Corsi blocks ---------- */
  function corsi() {
    cleanup(); clear(root);
    const my = token;
    // classic-ish irregular layout (percent coordinates)
    const POS = [[12, 18], [44, 8], [76, 20], [26, 44], [60, 38], [86, 52], [10, 74], [42, 70], [72, 80]];
    let len = 2, fails = 0, bestOk = 0, seq = [], input = [], accepting = false;
    const lenPill = pill('Length', '2'), livesPill = pill('Lives', '❤❤');
    const status = h('div', { class: 'echo-status', style: { textAlign: 'center' } }, 'Watch the blocks…');
    const blocks = POS.map(([x, y], i) => h('button', { class: 'corsi-block', style: { left: `${x}%`, top: `${y}%` }, onpointerdown: () => tap(i) }));
    root.appendChild(h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), h('div', { class: 'grow' }), lenPill, livesPill),
      h('div', { class: 'corsi-board' }, ...blocks), status));
    const round = async () => {
      lenPill.set(len); livesPill.set('❤'.repeat(2 - fails) || '—');
      seq = rng.sample([...Array(9).keys()], Math.min(9, len)); input = []; accepting = false;
      status.textContent = 'Watch…'; await sleep(800);
      for (const i of seq) {
        if (my !== token) return;
        blocks[i].classList.add('lit'); if (sfxOn()) tone(520, 0.15); await sleep(650); blocks[i].classList.remove('lit'); await sleep(200);
      }
      if (my !== token) return;
      accepting = true; status.textContent = `Tap the ${seq.length} blocks in order`;
    };
    const tap = async (i) => {
      if (!accepting) return;
      blocks[i].classList.add('tapped'); setTimeout(() => blocks[i].classList.remove('tapped'), 220);
      input.push(i);
      const k = input.length - 1;
      if (input[k] !== seq[k]) {
        accepting = false; ctx.sfx('wrong'); fails++; status.textContent = 'Not quite — here was the sequence';
        for (const j of seq) { blocks[j].classList.add('hint'); await sleep(350); blocks[j].classList.remove('hint'); }
        if (my !== token) return;
        if (fails >= 2) return end('corsi', bestOk, 'Spatial memory measured', `Your Corsi span is <b>${bestOk}</b>. The typical adult span is about <b>5–6 blocks</b>, a little lower than for digits, because spatial sequences are harder to rehearse in words. Try tracing the path as a shape.`);
        await sleep(400); round(); return;
      }
      ctx.sfx('pop');
      if (input.length === seq.length) {
        accepting = false; ctx.sfx('correct'); bestOk = seq.length; fails = 0; status.textContent = '✓ Correct!';
        len++; await sleep(700);
        if (my !== token) return;
        if (len > 9) return end('corsi', bestOk, 'Perfect spatial memory!', 'You recalled all nine blocks — the maximum on this board!');
        round();
      }
    };
    ctx.onLeave(() => bestOk > 2);
    round();
  }

  if (ctx.daily) digits(); else menu();
  return { destroy() { cleanup(); } };
}
