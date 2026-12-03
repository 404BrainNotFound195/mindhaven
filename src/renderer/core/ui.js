/** Shared UI widgets: toasts, modals, confetti, segmented controls, etc. */
import { h, clear } from './dom.js';
import { settings } from './repo.js';

let toastHost = null;
export function toast(message, { icon = 'ℹ️', kind = 'info', timeout = 2800, title = null } = {}) {
  if (!toastHost) { toastHost = h('div', { class: 'toast-host' }); document.body.appendChild(toastHost); }
  const el = h('div', { class: `toast toast-${kind}` },
    h('div', { class: 'toast-icon' }, icon),
    h('div', { class: 'toast-body' }, title && h('div', { class: 'toast-title' }, title), h('div', { class: 'toast-msg' }, message)));
  toastHost.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, timeout);
}

/**
 * Generic modal. `content` may be a Node or string. Returns {close, el, result:Promise}.
 * buttons: [{label, value, kind:'primary'|'ghost'|'danger'}]
 */
export function modal({ title, content, buttons = [{ label: 'OK', value: true, kind: 'primary' }], dismissable = true, wide = false, className = '' }) {
  let resolve;
  const result = new Promise((r) => (resolve = r));
  const close = (value) => {
    overlay.classList.remove('show');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(() => overlay.remove(), 220);
    resolve(value);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissable) { e.stopPropagation(); close(null); }
  };
  const body = typeof content === 'string' ? h('div', { class: 'modal-text', html: content }) : content;
  const dialog = h('div', { class: `modal ${wide ? 'modal-wide' : ''} ${className}`, role: 'dialog' },
    title && h('div', { class: 'modal-head' }, h('h2', null, title),
      dismissable && h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: () => close(null) }, '✕')),
    h('div', { class: 'modal-body' }, body),
    buttons.length > 0 && h('div', { class: 'modal-foot' }, buttons.map((b) =>
      h('button', { class: `btn btn-${b.kind || 'ghost'}`, onclick: () => close(b.value) }, b.label))));
  const overlay = h('div', { class: 'modal-overlay', onmousedown: (e) => { if (e.target === overlay && dismissable) close(null); } }, dialog);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => overlay.classList.add('show'));
  setTimeout(() => dialog.querySelector('.btn-primary')?.focus(), 50);
  return { close, el: dialog, result };
}

export async function confirmDialog(title, message, okLabel = 'Confirm', kind = 'primary') {
  const m = modal({ title, content: `<p>${message}</p>`, buttons: [{ label: 'Cancel', value: false }, { label: okLabel, value: true, kind }] });
  return !!(await m.result);
}

export async function promptDialog(title, label, value = '') {
  const input = h('input', { class: 'input', value, maxlength: 60 });
  const m = modal({ title, content: h('label', { class: 'field' }, h('span', null, label), input),
    buttons: [{ label: 'Cancel', value: null }, { label: 'Save', value: 'ok', kind: 'primary' }] });
  setTimeout(() => input.focus(), 60);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') m.close('ok'); });
  return (await m.result) === 'ok' ? input.value.trim() : null;
}

/** Confetti burst rendered on a temporary full-screen canvas. */
export function confetti(duration = 1800) {
  if (!settings.get('animations')) return;
  const canvas = h('canvas', { class: 'confetti' });
  document.body.appendChild(canvas);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  const c = canvas.getContext('2d'); c.scale(dpr, dpr);
  const colors = ['#8b5cf6', '#22d3ee', '#f472b6', '#facc15', '#34d399', '#fb923c'];
  const parts = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight / 2.5,
    vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 3,
    rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  const frame = (now) => {
    const t = now - start;
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.38; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      c.globalAlpha = Math.max(0, 1 - t / duration);
      c.fillStyle = p.color; c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); c.restore();
    }
    if (t < duration) requestAnimationFrame(frame); else canvas.remove();
  };
  requestAnimationFrame(frame);
}

/** Segmented control. options: [{value,label}] */
export function segmented(options, value, onChange, { size = '' } = {}) {
  const el = h('div', { class: `seg ${size}`, role: 'tablist' });
  const render = () => {
    clear(el);
    for (const o of options) {
      el.appendChild(h('button', {
        class: `seg-btn ${o.value === value ? 'active' : ''}`, title: o.title || null,
        onclick: () => { if (o.value !== value) { value = o.value; render(); onChange(value); } },
      }, o.label));
    }
  };
  render();
  el.setValue = (v) => { value = v; render(); };
  return el;
}

export function select(options, value, onChange) {
  const el = h('select', { class: 'select', onchange: () => onChange(el.value) },
    options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
  return el;
}

export function toggle(checked, onChange) {
  const input = h('input', { type: 'checkbox', checked, onchange: () => onChange(input.checked) });
  return h('label', { class: 'switch' }, input, h('span', { class: 'slider' }));
}

export function stat(label, value, sub) {
  return h('div', { class: 'mini-stat' }, h('div', { class: 'mini-stat-v' }, value), h('div', { class: 'mini-stat-l' }, label), sub && h('div', { class: 'mini-stat-s' }, sub));
}

/** A small "pill" readout used in game toolbars (e.g. time / score). */
export function pill(label, initial = '') {
  const v = h('b', null, initial);
  const el = h('div', { class: 'pill' }, h('span', null, label), v);
  el.set = (x) => { v.textContent = x; };
  return el;
}
