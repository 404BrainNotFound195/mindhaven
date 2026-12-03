/** Tiny DOM helpers used across the app (no framework needed). */
export function h(tag, props, ...children) {
  const el = tag === 'svg' || props?.__svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false || k === '__svg') continue;
      if (k === 'class' || k === 'className') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
  if (hh) return `${hh}h ${mm}m`;
  if (mm) return `${mm}m ${String(ss).padStart(2, '0')}s`;
  return `${ss}s`;
}
export function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dayDiff(a, b) {
  const pa = new Date(a + 'T00:00:00'), pb = new Date(b + 'T00:00:00');
  return Math.round((pb - pa) / 86400000);
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A timer helper that games can use; it auto-pauses when the window is hidden. */
export class Stopwatch {
  constructor(onTick) { this.elapsed = 0; this.running = false; this.onTick = onTick; this._last = 0; this._id = null; }
  start() {
    if (this.running) return;
    this.running = true; this._last = performance.now();
    this._id = setInterval(() => this._tick(), 250);
  }
  _tick() {
    const now = performance.now();
    if (!document.hidden) this.elapsed += (now - this._last) / 1000;
    this._last = now;
    this.onTick?.(this.elapsed);
  }
  stop() { if (this.running) { this._tick(); clearInterval(this._id); this.running = false; } }
  reset() { this.stop(); this.elapsed = 0; this.onTick?.(0); }
  get seconds() { return Math.floor(this.elapsed); }
}
