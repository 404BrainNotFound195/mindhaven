/** Sound Studio — ambient soundscape mixer, generative music and a local music-folder player (all offline). */
import { h, clear, fmtClock } from '../../core/dom.js';
import { segmented } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { ambience, AMBIENT_LAYERS, music, MUSIC_STYLES } from '../../core/sound.js';
import { settings, kv } from '../../core/repo.js';

const PRESETS = [
  { name: '☕ Rainy Café', layers: { rain: 0.5, cafe: 0.45 } },
  { name: '🏕️ Campfire Night', layers: { fire: 0.6, crickets: 0.4, wind: 0.2 } },
  { name: '🏖️ Beach Evening', layers: { ocean: 0.65, wind: 0.2 } },
  { name: '🌲 Forest Walk', layers: { forest: 0.55, stream: 0.4, wind: 0.15 } },
  { name: '⛈️ Storm Shelter', layers: { rain: 0.6, thunder: 0.55, fire: 0.3 } },
  { name: '🎧 Deep Focus', layers: { brown: 0.5 } },
];

/** Module-level local player so music keeps playing while you browse other activities. */
const player = { audio: null, tracks: [], index: -1, folder: null, url: null, shuffle: false, listeners: new Set() };
const notify = () => player.listeners.forEach((f) => f());
async function playTrack(i) {
  if (!window.mindhaven?.audio || !player.tracks[i]) return;
  const t = player.tracks[i];
  const data = await window.mindhaven.audio.read(t.path);
  if (!data) return;
  if (!player.audio) {
    player.audio = new Audio();
    player.audio.addEventListener('ended', () => next());
    ['play', 'pause', 'timeupdate', 'loadedmetadata'].forEach((ev) => player.audio.addEventListener(ev, notify));
  }
  if (player.url) URL.revokeObjectURL(player.url);
  player.url = URL.createObjectURL(new Blob([data]));
  player.index = i; player.audio.src = player.url;
  player.audio.volume = kv.get('sounds:localVol', 0.8);
  player.audio.play().catch(() => {});
  notify();
}
function next(dir = 1) {
  if (!player.tracks.length) return;
  const i = player.shuffle ? Math.floor(Math.random() * player.tracks.length) : (player.index + dir + player.tracks.length) % player.tracks.length;
  playTrack(i);
}

export function mount(root, ctx) {
  const levels = ctx.store.get('levels', {});
  let sleepTimer = null, sleepEnd = 0, sleepTick = null, tab = ctx.store.get('tab', 'ambient');
  const body = h('div');
  const tabs = segmented([{ value: 'ambient', label: '🌧️ Soundscapes' }, { value: 'music', label: '🎹 Generative music' }, { value: 'local', label: '📁 My music' }], tab, (v) => { tab = v; ctx.store.set('tab', v); render(); });
  const sleepLbl = h('span', { class: 'muted' });
  const sleepSel = segmented([{ value: 0, label: 'Off' }, { value: 15, label: '15m' }, { value: 30, label: '30m' }, { value: 60, label: '1h' }], 0, (v) => setSleep(+v), { size: 'sm' });
  root.appendChild(h('div', { class: 'snd-wrap' },
    h('div', { class: 'snd-top' }, tabs, h('div', { class: 'grow' }), h('span', { class: 'muted' }, '😴 Sleep timer'), sleepSel, sleepLbl,
      h('button', { class: 'btn btn-sm', onclick: stopEverything }, iconEl('pause'), 'Stop all')),
    body));

  function stopEverything() { ambience.stopAll(); if (music.playing) settings.set('music', false); player.audio?.pause(); render(); }
  function setSleep(min) {
    clearTimeout(sleepTimer); clearInterval(sleepTick); sleepLbl.textContent = '';
    if (!min) return;
    sleepEnd = Date.now() + min * 60000;
    sleepTimer = setTimeout(() => { stopEverything(); ctx.toast('Sleep timer: sounds stopped', { icon: '😴' }); sleepSel.setValue(0); sleepLbl.textContent = ''; }, min * 60000);
    sleepTick = setInterval(() => { sleepLbl.textContent = fmtClock(Math.max(0, (sleepEnd - Date.now()) / 1000)); }, 1000);
  }

  function ambientView() {
    const grid = h('div', { class: 'snd-grid' });
    AMBIENT_LAYERS.forEach((l) => {
      const on = ambience.isOn(l.id), vol = levels[l.id] ?? 0.5;
      const slider = h('input', { type: 'range', min: 0, max: 100, value: Math.round(vol * 100), oninput: (e) => { levels[l.id] = +e.target.value / 100; ctx.store.set('levels', levels); ambience.setVolume(l.id, levels[l.id]); } });
      const tile = h('div', { class: `snd-tile ${on ? 'on' : ''}` },
        h('button', { class: 'snd-toggle', onclick: () => { if (ambience.isOn(l.id)) ambience.stop(l.id); else ambience.start(l.id, levels[l.id] ?? 0.5); tile.classList.toggle('on', ambience.isOn(l.id)); } },
          h('span', { class: 'snd-emoji' }, l.emoji), h('span', null, l.name)), slider);
      grid.appendChild(tile);
    });
    return h('div', null,
      h('div', { class: 'snd-presets' }, ...PRESETS.map((p) => h('button', { class: 'chip snd-preset', onclick: () => { ambience.stopAll(); Object.entries(p.layers).forEach(([id, v]) => { levels[id] = v; ambience.start(id, v); }); ctx.store.set('levels', levels); ctx.sfx('pop'); setTimeout(render, 30); } }, p.name))),
      grid,
      h('p', { class: 'muted', style: { fontSize: '13px', textAlign: 'center' } }, 'Every sound is synthesised live on your computer — no recordings or internet needed. Mix as many layers as you like; they keep playing while you use other activities.'));
  }

  function musicView() {
    const style = settings.get('musicStyle');
    const cards = MUSIC_STYLES.map((m) => {
      const active = music.playing && music.style === m.id;
      return h('button', { class: `mode-card snd-music ${active ? 'on' : ''}`, onclick: () => { if (active) settings.set('music', false); else { settings.set('musicStyle', m.id); if (!music.playing) settings.set('music', true); else music.start(m.id); } setTimeout(render, 50); } },
        h('div', { class: 'mode-emoji' }, { calm: '🎹', dream: '🌌', focus: '🎯' }[m.id] || '🎵'), h('h3', null, m.name), h('p', null, m.desc),
        h('div', { class: 'chip', style: { marginTop: '10px' } }, active ? '⏸ Playing — click to stop' : m.id === style ? '▶ Selected' : '▶ Play'));
    });
    const vol = h('input', { type: 'range', min: 0, max: 100, value: Math.round((settings.get('musicVolume') ?? 0.5) * 100), oninput: (e) => settings.set('musicVolume', +e.target.value / 100) });
    return h('div', null, h('div', { class: 'mode-pick', style: { marginTop: '6px' } }, ...cards),
      h('div', { class: 'snd-vol' }, h('span', { class: 'muted' }, 'Music volume'), vol),
      h('p', { class: 'muted', style: { fontSize: '13px', textAlign: 'center' } }, 'The music is composed in real time by a small generative engine, so it never repeats exactly. It also works as background music across the app (toggle it in the sidebar).'));
  }

  function localView() {
    const wrap = h('div', { class: 'snd-local' });
    if (!window.mindhaven?.audio) {
      wrap.appendChild(h('div', { class: 'empty-state' }, h('div', { style: { fontSize: '40px' } }, '📁'), h('p', null, 'Playing your own music files is available in the desktop app.')));
      return wrap;
    }
    const listEl = h('div', { class: 'snd-tracks' });
    const nowEl = h('div', { class: 'snd-now' });
    const pickBtn = h('button', { class: 'btn btn-primary', onclick: async () => {
      const res = await window.mindhaven.audio.pickFolder(); if (!res) return;
      player.folder = res.folder; player.tracks = res.tracks; settings.set('musicFolder', res.folder); paint();
      if (!res.tracks.length) ctx.toast('No audio files (mp3, wav, ogg, flac, m4a) in that folder', { icon: '📁' });
    } }, iconEl('plus'), 'Choose music folder');
    const paint = () => {
      clear(listEl); clear(nowEl);
      const a = player.audio, t = player.tracks[player.index];
      const shuffleBtn = h('button', { class: `btn btn-sm ${player.shuffle ? 'btn-primary' : ''}`, onclick: () => { player.shuffle = !player.shuffle; paint(); } }, '🔀 Shuffle');
      const seek = h('input', { type: 'range', min: 0, max: 1000, value: a && a.duration ? (a.currentTime / a.duration) * 1000 : 0, class: 'snd-seek', oninput: (e) => { if (a?.duration) a.currentTime = (e.target.value / 1000) * a.duration; } });
      const vol = h('input', { type: 'range', min: 0, max: 100, value: Math.round(kv.get('sounds:localVol', 0.8) * 100), oninput: (e) => { kv.set('sounds:localVol', +e.target.value / 100); if (a) a.volume = +e.target.value / 100; } });
      nowEl.append(
        h('div', { class: 'snd-now-title' }, t ? `🎵 ${t.name}` : player.tracks.length ? 'Pick a track' : 'No folder selected'),
        h('div', { class: 'snd-now-ctrl' },
          h('button', { class: 'icon-btn', title: 'Previous', onclick: () => next(-1) }, '⏮'),
          h('button', { class: 'icon-btn big', title: 'Play / pause', onclick: () => { if (!a || player.index < 0) return playTrack(0); a.paused ? a.play() : a.pause(); } }, iconEl(a && !a.paused ? 'pause' : 'play')),
          h('button', { class: 'icon-btn', title: 'Next', onclick: () => next(1) }, '⏭'), shuffleBtn),
        h('div', { class: 'snd-seek-row' }, h('span', { class: 'muted' }, fmtClock(a?.currentTime || 0)), seek, h('span', { class: 'muted' }, fmtClock(a?.duration || 0))),
        h('div', { class: 'snd-vol' }, h('span', { class: 'muted' }, 'Volume'), vol));
      player.tracks.forEach((tr, i) => listEl.appendChild(h('button', { class: `snd-track ${i === player.index ? 'on' : ''}`, onclick: () => playTrack(i) }, h('span', { class: 'muted' }, String(i + 1).padStart(2, '0')), h('span', null, tr.name))));
      if (player.folder) listEl.prepend(h('div', { class: 'muted', style: { fontSize: '12px', padding: '4px 8px' } }, `${player.folder} · ${player.tracks.length} tracks`));
    };
    let lastPaint = 0;
    const onChange = () => { const now = performance.now(); if (now - lastPaint > 500 || !player.audio || player.audio.paused) { lastPaint = now; if (wrap.isConnected) paint(); } };
    player.listeners.add(onChange); cleanups.push(() => player.listeners.delete(onChange));
    wrap.append(h('div', { class: 'snd-local-head' }, pickBtn, h('span', { class: 'muted', style: { fontSize: '13px' } }, 'Files are read directly from your disk. Nothing is uploaded or copied.')), h('div', { class: 'snd-local-main' }, nowEl, listEl));
    const remembered = settings.get('musicFolder');
    if (!player.tracks.length && remembered) window.mindhaven.audio.listFolder(remembered).then((tr) => { player.folder = remembered; player.tracks = tr || []; paint(); });
    paint();
    return wrap;
  }

  const cleanups = [];
  function render() {
    while (cleanups.length) cleanups.pop()();
    clear(body);
    body.appendChild(tab === 'ambient' ? ambientView() : tab === 'music' ? musicView() : localView());
  }
  render();
  return { destroy() { while (cleanups.length) cleanups.pop()(); clearTimeout(sleepTimer); clearInterval(sleepTick); } };
}
