/** Pixel Art studio — grid editor with pencil, eraser, fill, mirror mode, palettes, gallery and PNG export. */
import { h, clear } from '../../core/dom.js';
import { segmented, select, confirmDialog, promptDialog } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { saveImage } from '../../core/files.js';

const PALETTES = {
  'Sweetie 16': ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57'],
  'Retro 8': ['#000000', '#ffffff', '#880000', '#aaffee', '#cc44cc', '#00cc55', '#0000aa', '#eeee77'],
  Pastel: ['#fbf8cc', '#fde4cf', '#ffcfd2', '#f1c0e8', '#cfbaf0', '#a3c4f3', '#90dbf4', '#8eecf5', '#98f5e1', '#b9fbc0', '#ffffff', '#5b5f97'],
  Forest: ['#0b1d13', '#1f3b2d', '#2d5a3d', '#4a7c59', '#8fb339', '#c5d86d', '#f7f0c6', '#a47148', '#6b4226', '#3d2b1f', '#87ceeb', '#ffffff'],
};
const SIZES = [16, 24, 32];

export function mount(root, ctx) {
  let n = ctx.store.get('size', 16), palName = ctx.store.get('palette', 'Sweetie 16'), color = PALETTES[palName][2];
  let tool = 'pencil', mirror = false, grid, painting = false, history = [], future = [], showGrid = true, changed = 0;
  const board = h('div', { class: 'px-board' });
  const preview = h('canvas', { class: 'px-preview', width: 128, height: 128 });
  const palEl = h('div', { class: 'swatches px-pal' });
  const gallery = h('div', { class: 'px-gallery' });
  const toolSeg = segmented([{ value: 'pencil', label: '✏️ Pencil' }, { value: 'eraser', label: '🧽 Eraser' }, { value: 'fill', label: '🪣 Fill' }, { value: 'pick', label: '💧 Pick' }], tool, (v) => (tool = v), { size: 'sm' });
  const mirrorBtn = h('button', { class: 'btn btn-sm', onclick: () => { mirror = !mirror; mirrorBtn.classList.toggle('btn-primary', mirror); } }, '🪞 Mirror');
  const gridBtn = h('button', { class: 'btn btn-sm btn-primary', onclick: () => { showGrid = !showGrid; board.classList.toggle('nogrid', !showGrid); gridBtn.classList.toggle('btn-primary', showGrid); } }, '▦ Grid');
  const sizeSel = select(SIZES.map((s) => ({ value: s, label: `${s}×${s}` })), n, async (v) => {
    if (changed && !(await confirmDialog('Change canvas size?', 'This starts a new blank canvas.', 'Start new'))) { sizeSel.value = n; return; }
    n = +v; ctx.store.set('size', n); newCanvas();
  });
  const palSel = select(Object.keys(PALETTES).map((p) => ({ value: p, label: p })), palName, (v) => { palName = v; ctx.store.set('palette', v); color = PALETTES[v][0]; renderPalette(); });

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' },
      h('div', { class: 'g-toolbar' }, toolSeg, mirrorBtn, gridBtn, h('div', { class: 'grow' }),
        h('button', { class: 'btn btn-sm', onclick: undoFn, title: 'Ctrl+Z' }, iconEl('undo'), 'Undo'),
        h('button', { class: 'btn btn-sm', onclick: async () => { if (await confirmDialog('Clear canvas?', 'Erase every pixel?', 'Clear', 'danger')) { push(); grid.fill(null); render(); } } }, iconEl('trash'))),
      board),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Palette'), palSel, h('div', { style: { height: '10px' } }), palEl,
        h('div', { class: 'row-gap' }, h('input', { type: 'color', class: 'color-input', oninput: (e) => { color = e.target.value; renderPalette(); } }), h('span', { class: 'muted' }, 'Custom colour'))),
      h('div', { class: 'side-card' }, h('h4', null, 'Canvas'), sizeSel, h('div', { class: 'px-prev-wrap' }, preview),
        h('div', { class: 'row-gap', style: { marginTop: '10px', flexWrap: 'wrap' } },
          h('button', { class: 'btn btn-sm btn-primary', onclick: saveToGallery }, iconEl('plus'), 'Save to gallery'),
          h('button', { class: 'btn btn-sm', onclick: exportPng }, iconEl('download'), 'Export PNG'))),
      h('div', { class: 'side-card' }, h('h4', null, 'Gallery'), gallery))));

  function renderPalette() {
    clear(palEl);
    const cols = [...PALETTES[palName]]; if (!cols.includes(color)) cols.push(color);
    cols.forEach((c) => palEl.appendChild(h('button', { class: `sw ${c === color ? 'on' : ''}`, style: { background: c }, title: c, onclick: () => { color = c; if (tool === 'eraser' || tool === 'pick') { tool = 'pencil'; toolSeg.setValue('pencil'); } renderPalette(); } })));
  }
  function newCanvas(data) {
    grid = data ? [...data] : Array(n * n).fill(null); history = []; future = []; changed = 0;
    clear(board); board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    for (let i = 0; i < n * n; i++) board.appendChild(h('div', { class: 'px', dataset: { i } }));
    render();
  }
  function render() {
    const cells = board.children;
    for (let i = 0; i < n * n; i++) cells[i].style.background = grid[i] || '';
    const g = preview.getContext('2d'); g.clearRect(0, 0, 128, 128); const s = 128 / n;
    grid.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect((i % n) * s, Math.floor(i / n) * s, Math.ceil(s), Math.ceil(s)); } });
    ctx.store.set('current', { n, grid });
  }
  const push = () => { history.push([...grid]); if (history.length > 60) history.shift(); future = []; };
  function undoFn() { if (!history.length) return; future.push([...grid]); grid = history.pop(); render(); ctx.sfx('click'); }
  function paint(i) {
    const val = tool === 'eraser' ? null : color;
    const set = (k) => { if (grid[k] !== val) { grid[k] = val; changed++; } };
    set(i);
    if (mirror) { const x = i % n, y = Math.floor(i / n); set(y * n + (n - 1 - x)); }
  }
  function fill(i) {
    const target = grid[i], val = color; if (target === val) return;
    const st = [i], seen = new Set();
    while (st.length) {
      const k = st.pop(); if (seen.has(k) || grid[k] !== target) continue; seen.add(k); grid[k] = val; changed++;
      const x = k % n; if (x > 0) st.push(k - 1); if (x < n - 1) st.push(k + 1); if (k >= n) st.push(k - n); if (k < n * n - n) st.push(k + n);
    }
  }
  const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el?.classList.contains('px') && board.contains(el) ? +el.dataset.i : -1; };
  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e); if (i < 0) return;
    if (tool === 'pick') { if (grid[i]) { color = grid[i]; tool = 'pencil'; toolSeg.setValue('pencil'); renderPalette(); ctx.sfx('pop'); } return; }
    push();
    if (tool === 'fill') { fill(i); ctx.sfx('pop'); render(); return; }
    painting = true; board.setPointerCapture(e.pointerId); paint(i); render();
  });
  board.addEventListener('pointermove', (e) => { if (!painting) return; const i = cellAt(e); if (i >= 0) { paint(i); render(); } });
  const stop = () => { painting = false; };
  board.addEventListener('pointerup', stop); board.addEventListener('pointercancel', stop);
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  function toPng(scale = 16) {
    const c = document.createElement('canvas'); c.width = c.height = n * scale; const g = c.getContext('2d');
    grid.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect((i % n) * scale, Math.floor(i / n) * scale, scale, scale); } });
    return c.toDataURL('image/png');
  }
  async function exportPng() { if (!grid.some(Boolean)) return ctx.toast('Draw something first!', { icon: '🎨' }); if (await saveImage(toPng(), `pixel-art-${n}x${n}.png`)) { ctx.toast('Exported', { icon: '🖼️' }); ctx.record({ result: 'complete', detail: { size: n } }); } }
  async function saveToGallery() {
    if (!grid.some(Boolean)) return ctx.toast('Draw something first!', { icon: '🎨' });
    const name = await promptDialog('Save to gallery', 'Name your artwork', `Artwork ${(ctx.store.get('gallery', []).length || 0) + 1}`);
    if (name == null) return;
    const gal = ctx.store.get('gallery', []); gal.unshift({ name: name || 'Untitled', n, grid, at: Date.now() }); ctx.store.set('gallery', gal.slice(0, 24));
    ctx.record({ result: 'complete', detail: { size: n } }); ctx.sfx('achievement'); ctx.toast(`“${name}” saved to your gallery`, { icon: '🖼️' });
    changed = 0; renderGallery();
  }
  function renderGallery() {
    clear(gallery);
    const gal = ctx.store.get('gallery', []);
    if (!gal.length) { gallery.appendChild(h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Saved artworks appear here.')); return; }
    gal.forEach((art, idx) => {
      const c = h('canvas', { width: 64, height: 64 }); const g = c.getContext('2d'); const s = 64 / art.n;
      art.grid.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect((i % art.n) * s, Math.floor(i / art.n) * s, Math.ceil(s), Math.ceil(s)); } });
      gallery.appendChild(h('div', { class: 'px-thumb', title: art.name },
        h('button', { class: 'px-thumb-img', onclick: async () => { if (changed && !(await confirmDialog('Open artwork?', 'Unsaved changes on the current canvas will be lost.', 'Open'))) return; n = art.n; sizeSel.value = n; newCanvas(art.grid); } }, c),
        h('div', { class: 'px-thumb-name' }, art.name),
        h('button', { class: 'px-del', title: 'Delete', onclick: async () => { if (await confirmDialog('Delete artwork?', `Delete “${art.name}”?`, 'Delete', 'danger')) { const g2 = ctx.store.get('gallery', []); g2.splice(idx, 1); ctx.store.set('gallery', g2); renderGallery(); } } }, '×')));
    });
  }
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest?.('input')) { e.preventDefault(); undoFn(); } };
  document.addEventListener('keydown', onKey);

  const cur = ctx.store.get('current', null);
  if (cur && SIZES.includes(cur.n)) { n = cur.n; sizeSel.value = n; newCanvas(cur.grid); } else newCanvas();
  renderPalette(); renderGallery();
  return { destroy() { document.removeEventListener('keydown', onKey); } };
}
