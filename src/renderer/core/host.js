/**
 * Game host: renders the activity header and provides each game with a `ctx` object:
 *   ctx.sfx(name)              play a sound effect
 *   ctx.finish(opts)           record a result + show the result dialog → Promise<'again'|'close'|null>
 *   ctx.record(opts)           record a result silently (creative activities)
 *   ctx.toast(msg, opts)
 *   ctx.store.get/set(key)     per-game local storage (SQLite kv)
 *   ctx.daily                  {day, seed} when launched as the daily challenge, else null
 *   ctx.adaptive(count)        recommended difficulty index (0..count-1) from the player's rating
 *   ctx.stats()                current stats row for this game
 *   ctx.onLeave(fn)            register a guard: return true if leaving would lose progress
 */
import { h, clear, fmtTime } from './dom.js';
import { iconEl } from './icons.js';
import { stats, favorites, kv, daily as dailyRepo, settings } from './repo.js';
import { modal, toast, confetti, stat, confirmDialog } from './ui.js';
import { sfx } from './sound.js';
import { checkAchievements } from './achievements.js';

const RESULT_UI = {
  win: { emoji: '🏆', title: 'Victory!', sound: 'win' },
  complete: { emoji: '🎉', title: 'Completed!', sound: 'win' },
  loss: { emoji: '😔', title: 'Defeat', sound: 'lose' },
  fail: { emoji: '💥', title: 'Not this time', sound: 'lose' },
  draw: { emoji: '🤝', title: 'Draw', sound: 'draw' },
};

export function createHost({ game, root, daily, navigate }) {
  let instance = null;
  let leaveGuard = null;
  let activeSince = performance.now();
  let accumulated = 0;
  let destroyed = false;

  const tick = () => {
    const now = performance.now();
    if (!document.hidden) accumulated += (now - activeSince) / 1000;
    activeSince = now;
  };
  const flushTime = () => { tick(); if (accumulated > 1) { stats.addPlaytime(game.id, accumulated); accumulated = 0; } };
  const visHandler = () => tick();
  document.addEventListener('visibilitychange', visHandler);
  const flushTimer = setInterval(flushTime, 60000);
  stats.touch(game.id);

  const ctx = {
    id: game.id,
    game,
    daily,
    sfx: (n) => sfx.play(n),
    toast,
    settings,
    store: {
      get: (k, d = null) => kv.get(`${game.id}:${k}`, d),
      set: (k, v) => kv.set(`${game.id}:${k}`, v),
      del: (k) => kv.del(`${game.id}:${k}`),
    },
    stats: () => stats.get(game.id),
    adaptive(count) {
      const r = stats.get(game.id).rating;
      const idx = Math.round(((r - 850) / 700) * (count - 1));
      return Math.max(0, Math.min(count - 1, idx));
    },
    onLeave(fn) { leaveGuard = fn; },
    record(opts) { return doRecord(opts); },
    finish: (opts) => finish(opts),
    get alive() { return !destroyed; },
  };

  function doRecord(opts) {
    const detail = { ...(opts.detail || {}) };
    if (detail.levelId != null && detail.levelCount) detail.level = (detail.levelId - 1) / Math.max(1, detail.levelCount - 1);
    if (daily) detail.daily = daily.day;
    const res = stats.record(game.id, { ...opts, detail });
    let dailyDone = false;
    if (daily && (opts.result === 'win' || opts.result === 'complete')) dailyDone = dailyRepo.complete(daily.day, game.id, opts.score);
    checkAchievements({ type: 'recorded', gameId: game.id });
    return { ...res, dailyDone };
  }

  /**
   * opts: { result, score, time, lowerIsBetter, detail, title, message, emoji, stats:[{label,value,sub}],
   *         explanation (html), noRecord, againLabel, extraButtons }
   */
  async function finish(opts) {
    if (destroyed) return null;
    const ui = RESULT_UI[opts.result] || RESULT_UI.complete;
    const rec = opts.noRecord ? { newBestScore: false, newBestTime: false } : doRecord(opts);
    sfx.play(ui.sound);
    const success = opts.result === 'win' || opts.result === 'complete';
    if (success) confetti();

    const statNodes = (opts.stats || []).map((s) => stat(s.label, s.value, s.sub));
    if (opts.time != null && !(opts.stats || []).some((s) => s.label === 'Time')) statNodes.push(stat('Time', fmtTime(opts.time), rec.newBestTime ? 'New best!' : null));
    if (rec.newBestScore && opts.score != null) statNodes.push(stat('Personal best', String(opts.score), '🎉 New record'));
    const content = h('div', null,
      h('div', { class: 'result-hero' },
        h('div', { class: 'rh-emoji' }, opts.emoji || ui.emoji),
        h('h3', null, opts.title || ui.title),
        opts.message && h('p', { html: opts.message }),
        rec.dailyDone && h('div', { style: { marginTop: '10px' } }, h('span', { class: 'chip warn' }, '🔥 Daily challenge complete!'))),
      statNodes.length > 0 && h('div', { class: 'result-stats' }, statNodes),
      opts.explanation && h('div', { class: 'explain', html: opts.explanation }));
    const buttons = [
      { label: 'Back to library', value: 'close' },
      ...(opts.extraButtons || []),
      ...(opts.noAgain ? [] : [{ label: opts.againLabel || (daily ? 'Play freely' : 'Play again'), value: 'again', kind: 'primary' }]),
    ];
    const m = modal({ title: '', content, buttons, className: 'result-modal' });
    const choice = await m.result;
    if (choice === 'close') { navigate(daily ? '#/home' : `#/category/${game.category}`); return 'close'; }
    if (choice === 'again' && daily) { navigate(`#/play/${game.id}`); return 'close'; }
    return choice;
  }

  // ---- header
  const favBtn = h('button', { class: `icon-btn ${favorites.has(game.id) ? 'on' : ''}`, title: 'Favorite' }, iconEl('star'));
  favBtn.addEventListener('click', () => {
    const on = favorites.toggle(game.id);
    favBtn.classList.toggle('on', on);
    favBtn.querySelector('svg').setAttribute('fill', on ? 'currentColor' : 'none');
    sfx.play('pop');
    toast(on ? `${game.title} added to favorites` : `${game.title} removed from favorites`, { icon: on ? '⭐' : '☆', timeout: 1800 });
  });
  if (favorites.has(game.id)) favBtn.querySelector('svg').setAttribute('fill', 'currentColor');
  const helpBtn = h('button', { class: 'icon-btn', title: 'How to play' }, iconEl('help'));
  helpBtn.addEventListener('click', () => modal({ title: `How to play: ${game.title}`, content: h('div', { class: 'help-content', html: game.howTo || game.desc }), wide: true }));

  const head = h('div', { class: 'game-head' },
    h('button', { class: 'icon-btn', title: 'Back', onclick: () => history.length > 1 ? history.back() : navigate('#/home') }, iconEl('back')),
    h('div', { class: `gh-icon cat-${game.category}` }, game.icon),
    h('div', null, h('div', { class: 'gh-title' }, game.title), h('div', { class: 'gh-sub' }, game.tagline)),
    h('div', { class: 'gh-actions' }, helpBtn, favBtn));
  const gameRoot = h('div', { class: 'game-root' });
  clear(root);
  root.appendChild(h('div', { class: 'game-host' }, head,
    daily && h('div', { class: 'daily-banner' }, '🔥', `Daily Challenge · ${daily.day} — complete it to extend your streak!`),
    gameRoot));

  try {
    instance = game.mount(gameRoot, ctx) || {};
  } catch (err) {
    console.error(err);
    gameRoot.appendChild(h('div', { class: 'empty-state' }, h('div', { class: 'es-icon' }, '⚠️'), `Something went wrong while starting ${game.title}.`, h('pre', { style: { textAlign: 'left', whiteSpace: 'pre-wrap' } }, String(err?.stack || err))));
  }

  return {
    async canLeave() {
      if (!leaveGuard || !settings.get('confirmLeave')) return true;
      let busy = false;
      try { busy = leaveGuard(); } catch { busy = false; }
      if (!busy) return true;
      return confirmDialog('Leave this game?', 'Your current game is still in progress. Progress in this round will be lost.', 'Leave', 'danger');
    },
    destroy() {
      destroyed = true;
      flushTime();
      clearInterval(flushTimer);
      document.removeEventListener('visibilitychange', visHandler);
      try { instance?.destroy?.(); } catch (err) { console.error(err); }
      checkAchievements({ type: 'leave', gameId: game.id });
    },
  };
}
