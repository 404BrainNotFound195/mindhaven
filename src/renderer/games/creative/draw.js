/** Drawing Board — brushes, shapes, flood fill, undo/redo, autosave and PNG export. */
import { h } from '../../core/dom.js';
import { segmented, confirmDialog } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { saveImage } from '../../core/files.js';

const PALETTE = ['#111827', '#ffffff', '#9ca3af', '#ef4444', '#f97316', '#f59e0b', '#facc15', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#7c2d12', '#fde68a'];
const TOOLS = [
  { value: 'brush', label: '🖌️', title: 'Brush (B)' }, { value: 'marker', label: '🖍️', title: 'Soft marker (M)' }, { value: 'spray', label: '💨', title: 'Spray (S)' },
  { value: 'eraser', label: '🧽', title: 'Eraser (E)' }, { value: 'line', label: '📏', title: 'Line (L)' }, { value: 'rect', label: '▭', title: 'Rectangle (R)' },
  { value: 'ellipse', label: '◯', title: 'Ellipse (O)' }, { value: 'fill', label: '🪣', title: 'Fill (F)' }, { value: 'pick', label: '💧', title: 'Colour picker (I)' },
];
const W = 1280, H = 800;

export function floodFill(img, x, y, rgba, tol = 32) {
  const { data, width, height } = img;
  const i0 = (y * width + x) * 4, t = [data[i0], data[i0 + 1], data[i0 + 2], data[i0 + 3]];
  if (t.every((v, i) => Math.abs(v - rgba[i]) <= 2)) return 0;
  const match = (i) => Math.abs(data[i] - t[0]) <= tol && Math.abs(data[i + 1] - t[1]) <= tol && Math.abs(data[i + 2] - t[2]) <= tol && Math.abs(data[i + 3] - t[3]) <= tol;
  const seen = new Uint8Array(width * height), stack = [x, y]; let n = 0;
  while (stack.length) {
    const cy = stack.pop(), cx = stack.pop();
    let lx = cx; while (lx >= 0 && !seen[cy * width + lx] && match((cy * width + lx) * 4)) lx--;
    lx++;
    let upOpen = false, downOpen = false;
    for (let px = lx; px < width && !seen[cy * width + px] && match((cy * width + px) * 4); px++) {
      const p = cy * width + px, i = p * 4; seen[p] = 1; n++;
      data[i] = rgba[0]; data[i + 1] = rgba[1]; data[i + 2] = rgba[2]; data[i + 3] = rgba[3];
      for (const [ny, flagName] of [[cy - 1, 'u'], [cy + 1, 'd']]) {
        if (ny < 0 || ny >= height) continue;
        const ok = !seen[ny * width + px] && match((ny * width + px) * 4);
        if (flagName === 'u') { if (ok && !upOpen) { stack.push(px, ny); upOpen = true; } else if (!ok) upOpen = false; }
        else { if (ok && !downOpen) { stack.push(px, ny); downOpen = true; } else if (!ok) downOpen = false; }
      }
    }
  }
  return n;
}
const hexToRgba = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];

export function mount(root, ctx) {
  let tool = 'brush', color = ctx.store.get('color', '#8b5cf6'), size = ctx.store.get('size', 8), opacity = 1;
  const canvas = h('canvas', { class: 'draw-canvas', width: W, height: H });
  const overlay = h('canvas', { class: 'draw-overlay', width: W, height: H });
  const g = canvas.getContext('2d', { willReadFrequently: true }), og = overlay.getContext('2d');
  const undo = [], redo = [];
  let drawing = false, start = null, last = null, dirty = false, strokes = 0;

  const toolSeg = segmented(TOOLS.map((t) => ({ value: t.value, label: t.label })), tool, (v) => { tool = v; updateCursor(); });
  toolSeg.querySelectorAll('button').forEach((b, i) => (b.title = TOOLS[i].title));
  const swatches = h('div', { class: 'swatches' });
  const colorInput = h('input', { type: 'color', value: color, class: 'color-input', oninput: (e) => setColor(e.target.value) });
  const sizeInput = h('input', { type: 'range', min: 1, max: 80, value: size, oninput: (e) => { size = +e.target.value; sizeLbl.textContent = `${size}px`; ctx.store.set('size', size); } });
  const sizeLbl = h('span', { class: 'muted' }, `${size}px`);
  const opInput = h('input', { type: 'range', min: 5, max: 100, value: 100, oninput: (e) => { opacity = +e.target.value / 100; opLbl.textContent = `${e.target.value}%`; } });
  const opLbl = h('span', { class: 'muted' }, '100%');
  const setColor = (c) => { color = c; colorInput.value = c; ctx.store.set('color', c); swatches.querySelectorAll('.sw').forEach((s) => s.classList.toggle('on', s.dataset.c === c)); };
  PALETTE.forEach((c) => swatches.appendChild(h('button', { class: 'sw', style: { background: c }, dataset: { c }, title: c, onclick: () => setColor(c) })));

  root.appendChild(h('div', { class: 'draw-wrap' },
    h('div', { class: 'draw-bar' }, toolSeg, h('div', { class: 'grow' }),
      h('button', { class: 'btn btn-sm', title: 'Undo (Ctrl+Z)', onclick: doUndo }, iconEl('undo'), 'Undo'),
      h('button', { class: 'btn btn-sm', title: 'Redo (Ctrl+Y)', onclick: doRedo }, h('span', { style: { transform: 'scaleX(-1)', display: 'inline-flex' } }, iconEl('undo')), 'Redo'),
      h('button', { class: 'btn btn-sm', onclick: clearAll }, iconEl('trash'), 'Clear'),
      h('button', { class: 'btn btn-sm btn-primary', onclick: exportPng }, iconEl('download'), 'Save PNG')),
    h('div', { class: 'draw-main' },
      h('div', { class: 'draw-side' },
        h('div', { class: 'side-card' }, h('h4', null, 'Colour'), swatches, h('div', { class: 'row-gap' }, colorInput, h('span', { class: 'muted' }, 'Custom'))),
        h('div', { class: 'side-card' }, h('h4', null, 'Brush size'), h('div', { class: 'row-gap' }, sizeInput, sizeLbl), h('h4', { style: { marginTop: '12px' } }, 'Opacity'), h('div', { class: 'row-gap' }, opInput, opLbl)),
        h('div', { class: 'side-card muted', style: { fontSize: '12px' } }, 'Shortcuts: B brush · M marker · S spray · E eraser · L line · R rect · O ellipse · F fill · I picker · [ ] size · Ctrl+Z / Ctrl+Y. Hold Shift for straight lines, squares and circles.')),
      h('div', { class: 'draw-stage' }, canvas, overlay))));

  function snapshot() { undo.push(g.getImageData(0, 0, W, H)); if (undo.length > 40) undo.shift(); redo.length = 0; }
  function doUndo() { if (!undo.length) return; redo.push(g.getImageData(0, 0, W, H)); g.putImageData(undo.pop(), 0, 0); dirty = true; ctx.sfx('click'); }
  function doRedo() { if (!redo.length) return; undo.push(g.getImageData(0, 0, W, H)); g.putImageData(redo.pop(), 0, 0); dirty = true; ctx.sfx('click'); }
  function paper() { g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore(); }
  async function clearAll() { if (!(await confirmDialog('Clear canvas?', 'This wipes the whole drawing (you can still undo).', 'Clear', 'danger'))) return; snapshot(); paper(); dirty = true; }
  async function exportPng() {
    const path = await saveImage(canvas.toDataURL('image/png'), `drawing-${new Date().toISOString().slice(0, 10)}.png`);
    if (path) { ctx.toast('Drawing saved', { icon: '🖼️' }); ctx.record({ result: 'complete', detail: { strokes } }); }
  }
  function updateCursor() { overlay.style.cursor = tool === 'fill' ? 'cell' : tool === 'pick' ? 'copy' : 'crosshair'; }
  const pt = (e) => { const r = overlay.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  function stroke(target, a, b) {
    target.save();
    target.lineCap = 'round'; target.lineJoin = 'round';
    if (tool === 'eraser') { target.globalCompositeOperation = 'source-over'; target.strokeStyle = '#ffffff'; target.globalAlpha = 1; }
    else { target.strokeStyle = color; target.globalAlpha = tool === 'marker' ? opacity * 0.35 : opacity; }
    target.lineWidth = tool === 'marker' ? size * 1.6 : size;
    target.beginPath(); target.moveTo(a.x, a.y); target.lineTo(b.x, b.y); target.stroke(); target.restore();
  }
  function spray(p) {
    g.save(); g.fillStyle = color; g.globalAlpha = opacity;
    const n = Math.round(size * 1.5);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * size * 1.6; g.fillRect(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1.6, 1.6); }
    g.restore();
  }
  function shape(target, a, b, shift) {
    let w = b.x - a.x, hh = b.y - a.y;
    if (shift && tool !== 'line') { const m = Math.max(Math.abs(w), Math.abs(hh)); w = Math.sign(w || 1) * m; hh = Math.sign(hh || 1) * m; }
    if (shift && tool === 'line') { const ang = Math.round(Math.atan2(hh, w) / (Math.PI / 4)) * (Math.PI / 4), len = Math.hypot(w, hh); w = Math.cos(ang) * len; hh = Math.sin(ang) * len; }
    target.save(); target.strokeStyle = color; target.globalAlpha = opacity; target.lineWidth = size; target.lineCap = 'round'; target.lineJoin = 'round';
    target.beginPath();
    if (tool === 'line') { target.moveTo(a.x, a.y); target.lineTo(a.x + w, a.y + hh); }
    else if (tool === 'rect') target.rect(a.x, a.y, w, hh);
    else target.ellipse(a.x + w / 2, a.y + hh / 2, Math.abs(w / 2), Math.abs(hh / 2), 0, 0, Math.PI * 2);
    target.stroke(); target.restore();
  }
  overlay.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = pt(e);
    if (tool === 'pick') { const d = g.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data; setColor(`#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`); ctx.sfx('pop'); return; }
    snapshot();
    if (tool === 'fill') {
      const img = g.getImageData(0, 0, W, H);
      if (floodFill(img, Math.floor(p.x), Math.floor(p.y), hexToRgba(color))) { g.putImageData(img, 0, 0); ctx.sfx('pop'); dirty = true; strokes++; } else undo.pop();
      return;
    }
    overlay.setPointerCapture(e.pointerId);
    drawing = true; start = p; last = p;
    if (tool === 'spray') spray(p);
    else if (['brush', 'marker', 'eraser'].includes(tool)) stroke(g, p, { x: p.x + 0.01, y: p.y });
  });
  overlay.addEventListener('pointermove', (e) => {
    const p = pt(e);
    og.clearRect(0, 0, W, H);
    if (!drawing) {
      if (!['fill', 'pick'].includes(tool)) { og.save(); og.strokeStyle = 'rgba(0,0,0,.4)'; og.lineWidth = 1; og.beginPath(); og.arc(p.x, p.y, Math.max(1, size / 2), 0, Math.PI * 2); og.stroke(); og.restore(); }
      return;
    }
    if (['brush', 'marker', 'eraser'].includes(tool)) {
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ce of events) { const q = pt(ce); stroke(g, last, q); last = q; }
    } else if (tool === 'spray') spray(p);
    else shape(og, start, p, e.shiftKey);
  });
  const up = (e) => {
    if (!drawing) return;
    drawing = false; og.clearRect(0, 0, W, H);
    if (['line', 'rect', 'ellipse'].includes(tool)) shape(g, start, pt(e), e.shiftKey);
    dirty = true; strokes++;
  };
  overlay.addEventListener('pointerup', up);
  overlay.addEventListener('pointercancel', up);
  overlay.addEventListener('pointerleave', () => { if (!drawing) og.clearRect(0, 0, W, H); });

  const keyMap = { b: 'brush', m: 'marker', s: 'spray', e: 'eraser', l: 'line', r: 'rect', o: 'ellipse', f: 'fill', i: 'pick' };
  const onKey = (e) => {
    if (e.target.closest?.('input, textarea') || document.querySelector('.modal-overlay')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (keyMap[k]) { tool = keyMap[k]; toolSeg.setValue(tool); updateCursor(); }
    if (k === '[') { size = Math.max(1, size - 2); sizeInput.value = size; sizeLbl.textContent = `${size}px`; }
    if (k === ']') { size = Math.min(80, size + 2); sizeInput.value = size; sizeLbl.textContent = `${size}px`; }
  };
  document.addEventListener('keydown', onKey);

  // restore autosave
  paper();
  const saved = ctx.store.get('autosave', null);
  if (saved) { const img = new Image(); img.onload = () => g.drawImage(img, 0, 0); img.src = saved; }
  const autosave = setInterval(() => { if (dirty) { ctx.store.set('autosave', canvas.toDataURL('image/png')); dirty = false; } }, 8000);
  setColor(color); updateCursor();

  return {
    destroy() {
      clearInterval(autosave); document.removeEventListener('keydown', onKey);
      if (dirty) ctx.store.set('autosave', canvas.toDataURL('image/png'));
      if (strokes >= 20) ctx.record({ result: 'complete', detail: { strokes } });
    },
  };
}
