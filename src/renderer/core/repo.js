/** High-level data access: stats, sessions, favorites, achievements, journal, daily, settings. */
import { database as db } from './db.js';
import { todayKey } from './dom.js';

export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));

const DEFAULT_SETTINGS = {
  theme: 'dark',
  accent: 'violet',
  name: '',
  sfx: true,
  sfxVolume: 0.6,
  music: false,
  musicVolume: 0.35,
  musicStyle: 'calm',
  animations: true,
  showTimers: true,
  confirmLeave: true,
  musicFolder: '',
};

let settingsCache = null;

export const settings = {
  all() {
    if (!settingsCache) {
      settingsCache = { ...DEFAULT_SETTINGS };
      for (const r of db.all('SELECT key,value FROM settings')) {
        try { settingsCache[r.key] = JSON.parse(r.value); } catch { /* ignore bad value */ }
      }
    }
    return settingsCache;
  },
  get(key) { return this.all()[key]; },
  set(key, value) {
    this.all()[key] = value;
    db.run('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [key, JSON.stringify(value)]);
    emit('settings', { key, value });
  },
  resetCache() { settingsCache = null; },
};

export const kv = {
  get(key, fallback = null) {
    const r = db.get('SELECT value FROM kv WHERE key=?', [key]);
    if (!r) return fallback;
    try { return JSON.parse(r.value); } catch { return fallback; }
  },
  set(key, value) { db.run('INSERT OR REPLACE INTO kv(key,value) VALUES(?,?)', [key, JSON.stringify(value)]); },
  del(key) { db.run('DELETE FROM kv WHERE key=?', [key]); },
};

function ensureStats(gameId) {
  db.run('INSERT OR IGNORE INTO game_stats(game_id) VALUES(?)', [gameId]);
}

export const stats = {
  get(gameId) {
    ensureStats(gameId);
    return db.get('SELECT * FROM game_stats WHERE game_id=?', [gameId]);
  },
  all() { return db.all('SELECT * FROM game_stats ORDER BY last_played DESC'); },

  /**
   * Record a finished game.
   * @param {string} gameId
   * @param {{result:'win'|'loss'|'draw'|'complete'|'fail', score?:number, time?:number,
   *          lowerIsBetter?:boolean, detail?:object}} r
   * @returns {{newBestScore:boolean,newBestTime:boolean,stats:object}}
   */
  record(gameId, r) {
    const s = this.get(gameId);
    const now = Date.now();
    const success = r.result === 'win' || r.result === 'complete';
    const col = { win: 'wins', loss: 'losses', draw: 'draws', complete: null, fail: null }[r.result];
    let newBestScore = false, newBestTime = false;
    let bestScore = s.best_score, bestTime = s.best_time;
    if (typeof r.score === 'number' && isFinite(r.score)) {
      if (bestScore == null || (r.lowerIsBetter ? r.score < bestScore : r.score > bestScore)) {
        newBestScore = bestScore != null || r.score > 0; bestScore = r.score;
      }
    }
    if (success && typeof r.time === 'number' && r.time > 0) {
      if (bestTime == null || r.time < bestTime) { newBestTime = bestTime != null; bestTime = r.time; }
    }
    const streak = success ? s.streak + 1 : r.result === 'draw' ? s.streak : 0;
    // Simple Elo-like rating used by the adaptive difficulty system.
    const level = r.detail?.level ?? 0.5; // 0 (easy) .. 1 (hard)
    const expected = 1 / (1 + Math.pow(10, ((800 + level * 800) - s.rating) / 400));
    const actual = success ? 1 : r.result === 'draw' ? 0.5 : 0;
    const rating = Math.max(400, Math.min(2400, s.rating + 40 * (actual - expected)));

    db.run(`UPDATE game_stats SET plays=plays+1, completions=completions+?, ${col ? `${col}=${col}+1,` : ''}
      best_score=?, best_time=?, last_played=?, rating=?, streak=?, best_streak=max(best_streak, ?) WHERE game_id=?`,
      [success ? 1 : 0, bestScore, bestTime, now, rating, streak, streak, gameId]);
    db.run('INSERT INTO sessions(game_id,ts,day,duration,result,score,detail) VALUES(?,?,?,?,?,?,?)',
      [gameId, now, todayKey(), r.time ?? null, r.result, r.score ?? null, JSON.stringify(r.detail || {})]);
    const updated = this.get(gameId);
    emit('recorded', { gameId, result: r, stats: updated, newBestScore, newBestTime });
    return { newBestScore, newBestTime, stats: updated };
  },

  addPlaytime(gameId, seconds) {
    if (!(seconds > 0.5)) return;
    ensureStats(gameId);
    db.run('UPDATE game_stats SET total_time=total_time+?, last_played=? WHERE game_id=?', [seconds, Date.now(), gameId]);
    db.run('INSERT INTO playtime(day,seconds) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET seconds=seconds+excluded.seconds', [todayKey(), seconds]);
    emit('playtime', { gameId, seconds });
  },

  touch(gameId) {
    ensureStats(gameId);
    db.run('UPDATE game_stats SET last_played=? WHERE game_id=?', [Date.now(), gameId]);
  },

  totals() {
    const t = db.get(`SELECT COALESCE(SUM(plays),0) plays, COALESCE(SUM(completions),0) completions,
      COALESCE(SUM(wins),0) wins, COALESCE(SUM(losses),0) losses, COALESCE(SUM(draws),0) draws,
      COALESCE(SUM(total_time),0) time, COUNT(CASE WHEN plays>0 OR total_time>30 THEN 1 END) distinct_games FROM game_stats`);
    return t;
  },
  recent(limit = 6) {
    return db.all('SELECT game_id, last_played FROM game_stats WHERE last_played IS NOT NULL ORDER BY last_played DESC LIMIT ?', [limit]);
  },
  sessions(limit = 50, gameId = null) {
    return gameId
      ? db.all('SELECT * FROM sessions WHERE game_id=? ORDER BY ts DESC LIMIT ?', [gameId, limit])
      : db.all('SELECT * FROM sessions ORDER BY ts DESC LIMIT ?', [limit]);
  },
  playtimeByDay(days = 14) {
    const rows = db.all('SELECT day, seconds FROM playtime ORDER BY day DESC LIMIT ?', [days * 2]);
    const map = Object.fromEntries(rows.map((r) => [r.day, r.seconds]));
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = todayKey(d);
      out.push({ day: k, seconds: map[k] || 0 });
    }
    return out;
  },
  sessionsToday() { return db.get('SELECT COUNT(*) n FROM sessions WHERE day=?', [todayKey()]).n; },
  countResults(gameIds, results) {
    const gq = gameIds.map(() => '?').join(','), rq = results.map(() => '?').join(',');
    return db.get(`SELECT COUNT(*) n FROM sessions WHERE game_id IN (${gq}) AND result IN (${rq})`, [...gameIds, ...results]).n;
  },
  maxDetail(gameId, field) {
    let best = 0;
    for (const r of db.all('SELECT detail FROM sessions WHERE game_id=?', [gameId])) {
      try { const v = JSON.parse(r.detail)[field]; if (typeof v === 'number' && v > best) best = v; } catch { /* skip */ }
    }
    return best;
  },
};

export const favorites = {
  list() { return db.all('SELECT game_id FROM favorites ORDER BY added DESC').map((r) => r.game_id); },
  has(id) { return !!db.get('SELECT 1 x FROM favorites WHERE game_id=?', [id]); },
  toggle(id) {
    const on = !this.has(id);
    if (on) db.run('INSERT OR REPLACE INTO favorites(game_id,added) VALUES(?,?)', [id, Date.now()]);
    else db.run('DELETE FROM favorites WHERE game_id=?', [id]);
    emit('favorites', { id, on });
    return on;
  },
};

export const achievementsRepo = {
  unlocked() { return Object.fromEntries(db.all('SELECT id, unlocked_at FROM achievements').map((r) => [r.id, r.unlocked_at])); },
  unlock(id) {
    if (db.get('SELECT 1 x FROM achievements WHERE id=?', [id])) return false;
    db.run('INSERT INTO achievements(id,unlocked_at) VALUES(?,?)', [id, Date.now()]);
    return true;
  },
};

export const journal = {
  list() { return db.all('SELECT * FROM journal ORDER BY created DESC'); },
  get(id) { return db.get('SELECT * FROM journal WHERE id=?', [id]); },
  save(entry) {
    const now = Date.now();
    if (entry.id) {
      db.run('UPDATE journal SET title=?, body=?, mood=?, prompt=?, updated=? WHERE id=?',
        [entry.title || '', entry.body || '', entry.mood || '', entry.prompt || '', now, entry.id]);
      return entry.id;
    }
    db.run('INSERT INTO journal(created,updated,day,title,body,mood,prompt) VALUES(?,?,?,?,?,?,?)',
      [now, now, todayKey(), entry.title || '', entry.body || '', entry.mood || '', entry.prompt || '']);
    emit('journal', {});
    return db.get('SELECT last_insert_rowid() id').id;
  },
  remove(id) { db.run('DELETE FROM journal WHERE id=?', [id]); },
  count() { return db.get('SELECT COUNT(*) n FROM journal').n; },
  days() { return db.all('SELECT DISTINCT day FROM journal ORDER BY day DESC').map((r) => r.day); },
};

export const daily = {
  get(day = todayKey()) { return db.get('SELECT * FROM daily WHERE day=?', [day]); },
  complete(day, gameId, score) {
    if (this.get(day)?.completed_at) return false;
    db.run('INSERT OR REPLACE INTO daily(day,game_id,completed_at,score) VALUES(?,?,?,?)', [day, gameId, Date.now(), score ?? null]);
    emit('daily', { day });
    return true;
  },
  history(limit = 60) { return db.all('SELECT * FROM daily WHERE completed_at IS NOT NULL ORDER BY day DESC LIMIT ?', [limit]); },
  /** Current streak of consecutive completed days (today or yesterday must be complete). */
  streak() {
    const days = new Set(this.history(400).map((r) => r.day));
    let streak = 0;
    const d = new Date();
    if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
    return streak;
  },
  bestStreak() {
    const days = this.history(2000).map((r) => r.day).sort();
    let best = 0, cur = 0, prev = null;
    for (const day of days) {
      if (prev) {
        const diff = (new Date(day + 'T00:00:00') - new Date(prev + 'T00:00:00')) / 86400000;
        cur = Math.round(diff) === 1 ? cur + 1 : 1;
      } else cur = 1;
      best = Math.max(best, cur); prev = day;
    }
    return best;
  },
  total() { return db.get('SELECT COUNT(*) n FROM daily WHERE completed_at IS NOT NULL').n; },
};
