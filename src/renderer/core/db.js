/**
 * SQLite persistence (sql.js / WebAssembly).
 * The database lives in memory and is flushed to disk (via the Electron main process)
 * shortly after every change and synchronously when the window closes.
 * When running in a plain browser (tests / dev), localStorage is used as the backing file.
 */
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';

const SCHEMA_VERSION = 1;
const LS_KEY = 'mindhaven.sqlite.b64';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS game_stats(
  game_id TEXT PRIMARY KEY, plays INTEGER DEFAULT 0, completions INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, draws INTEGER DEFAULT 0,
  best_score REAL, best_time REAL, total_time REAL DEFAULT 0, last_played INTEGER,
  rating REAL DEFAULT 1000, streak INTEGER DEFAULT 0, best_streak INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(
  id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT, ts INTEGER, day TEXT,
  duration REAL, result TEXT, score REAL, detail TEXT);
CREATE INDEX IF NOT EXISTS idx_sessions_game ON sessions(game_id);
CREATE TABLE IF NOT EXISTS favorites(game_id TEXT PRIMARY KEY, added INTEGER);
CREATE TABLE IF NOT EXISTS achievements(id TEXT PRIMARY KEY, unlocked_at INTEGER);
CREATE TABLE IF NOT EXISTS journal(
  id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER, updated INTEGER, day TEXT,
  title TEXT, body TEXT, mood TEXT, prompt TEXT);
CREATE TABLE IF NOT EXISTS daily(day TEXT PRIMARY KEY, game_id TEXT, completed_at INTEGER, score REAL);
CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS playtime(day TEXT PRIMARY KEY, seconds REAL DEFAULT 0);
`;

function b64encode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64decode(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class Database {
  constructor() { this.db = null; this._timer = null; this.dirty = false; this.bridge = globalThis.window?.mindhaven?.db || null; }

  async open() {
    const SQL = await initSqlJs({ locateFile: (f) => f.replace('sql-wasm-browser.wasm', 'sql-wasm.wasm') });
    let bytes = null;
    try {
      if (this.bridge) bytes = await this.bridge.load();
      else { const s = localStorage.getItem(LS_KEY); if (s) bytes = b64decode(s); }
    } catch (err) { console.error('Could not read saved data', err); }

    try {
      this.db = bytes ? new SQL.Database(bytes) : new SQL.Database();
      this.db.exec('SELECT count(*) FROM sqlite_master');
    } catch (err) {
      console.error('Saved database is corrupt; starting fresh', err);
      this.db = new SQL.Database();
    }
    this.db.exec(SCHEMA);
    this.run('INSERT OR IGNORE INTO meta(key,value) VALUES(?,?)', ['schema', String(SCHEMA_VERSION)]);
    this.run('INSERT OR IGNORE INTO meta(key,value) VALUES(?,?)', ['created', String(Date.now())]);
    window.addEventListener('beforeunload', () => this.flushSync());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    return this;
  }

  run(sql, params = []) {
    this.db.run(sql, params);
    this._schedule();
  }

  all(sql, params = []) {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally { stmt.free(); }
  }

  get(sql, params = []) { return this.all(sql, params)[0] || null; }

  _schedule() {
    this.dirty = true;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 700);
  }

  async flush() {
    if (!this.dirty || !this.db) return;
    this.dirty = false;
    clearTimeout(this._timer);
    const bytes = this.db.export();
    try {
      if (this.bridge) await this.bridge.save(bytes);
      else localStorage.setItem(LS_KEY, b64encode(bytes));
    } catch (err) { console.error('Save failed', err); this.dirty = true; }
  }

  flushSync() {
    if (!this.dirty || !this.db) return;
    const bytes = this.db.export();
    try {
      if (this.bridge) this.bridge.saveSync(bytes);
      else localStorage.setItem(LS_KEY, b64encode(bytes));
      this.dirty = false;
    } catch (err) { console.error('Save failed', err); }
  }

  /** Wipe everything (Settings → Reset progress). */
  reset() {
    for (const t of ['settings', 'game_stats', 'sessions', 'favorites', 'achievements', 'journal', 'daily', 'kv', 'playtime']) {
      this.db.run(`DELETE FROM ${t}`);
    }
    this._schedule();
    return this.flush();
  }
}

export const database = new Database();
