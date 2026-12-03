/** MindHaven renderer entry: app shell, routing and the non-game pages. */
import './styles/app.css';
import './styles/games.css';
import { h, clear, qs, fmtTime, todayKey } from './core/dom.js';
import { icon, iconEl } from './core/icons.js';
import { database } from './core/db.js';
import { settings, stats, favorites, daily, bus, achievementsRepo, journal } from './core/repo.js';
import { toast, modal, confirmDialog, segmented, toggle, select, promptDialog } from './core/ui.js';
import { sfx, music, MUSIC_STYLES, ambience } from './core/sound.js';
import { ACHIEVEMENTS, checkAchievements } from './core/achievements.js';
import { createHost } from './core/host.js';
import { GAMES, CATEGORIES, gameById, dailyChallenge } from './registry.js';
import { RNG } from './core/rng.js';

const app = qs('#app');
let currentHost = null;
let contentEl, sidebarEl, topbarEl, searchInput, searchResults;

// ===================================================================== theme
function applyTheme() {
  const s = settings.all();
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.dataset.accent = s.accent;
  document.documentElement.classList.toggle('no-anim', !s.animations);
  const dark = s.theme === 'dark';
  window.mindhaven?.app?.setTitlebar({ color: '#00000000', symbolColor: dark ? '#9aa3b5' : '#4b5466' });
}

// ===================================================================== shell
function buildShell() {
  const navItem = (route, iconName, label, extra) => h('button', { class: 'nav-item', dataset: { route }, onclick: () => go(route) },
    iconEl(iconName), h('span', null, label), extra);
  const eq = h('div', { class: 'eq' }, h('span'), h('span'), h('span'));
  const npTitle = h('div', { class: 'np-title' }, 'Background music');
  const npSub = h('div', { class: 'muted' }, 'Off');
  const npBtn = h('button', { class: 'icon-btn', title: 'Toggle background music', onclick: () => settings.set('music', !settings.get('music')) });
  const syncNp = () => {
    const on = music.playing;
    eq.classList.toggle('on', on);
    npBtn.innerHTML = icon(on ? 'pause' : 'play');
    npSub.textContent = on ? (MUSIC_STYLES.find((m) => m.id === music.style)?.name || 'Playing') : 'Off';
  };
  bus.addEventListener('music', syncNp);
  const themeBtn = h('button', { class: 'btn btn-ghost btn-sm', style: { justifyContent: 'flex-start' }, onclick: () => { settings.set('theme', settings.get('theme') === 'dark' ? 'light' : 'dark'); applyTheme(); syncTheme(); } });
  const syncTheme = () => { themeBtn.innerHTML = icon(settings.get('theme') === 'dark' ? 'sun' : 'moon') + `<span>${settings.get('theme') === 'dark' ? 'Light mode' : 'Dark mode'}</span>`; };
  syncTheme();

  const favCount = h('span', { class: 'nav-count' });
  const updateFavCount = () => { const n = favorites.list().length; favCount.textContent = n; favCount.style.display = n ? '' : 'none'; };
  bus.addEventListener('favorites', updateFavCount); updateFavCount();

  sidebarEl = h('aside', { class: 'sidebar' },
    h('div', { class: 'brand' }, h('div', { class: 'brand-logo', html: icon('logo') }),
      h('div', null, h('div', { class: 'brand-name' }, 'MindHaven'), h('div', { class: 'brand-sub' }, 'Play · Think · Create'))),
    navItem('#/home', 'home', 'Home'),
    h('div', { class: 'nav-label' }, 'Library'),
    ...CATEGORIES.map((c) => navItem(`#/category/${c.id}`, c.nav, c.name, h('span', { class: 'nav-count' }, GAMES.filter((g) => g.category === c.id).length))),
    h('div', { class: 'nav-label' }, 'You'),
    navItem('#/favorites', 'star', 'Favorites', favCount),
    navItem('#/achievements', 'trophy', 'Achievements'),
    navItem('#/stats', 'chart', 'Statistics'),
    navItem('#/settings', 'settings', 'Settings'),
    h('div', { class: 'sidebar-foot' },
      h('div', { class: 'now-playing' }, eq, h('div', { class: 'np-text' }, npTitle, npSub), npBtn),
      themeBtn));
  syncNp();

  searchInput = h('input', { placeholder: 'Search games & activities…', spellcheck: 'false', 'aria-label': 'Search' });
  searchResults = h('div', { class: 'search-results hidden' });
  const search = h('div', { class: 'search' }, iconEl('search'), searchInput, h('kbd', null, 'Ctrl K'), searchResults);
  setupSearch();
  topbarEl = h('header', { class: 'topbar' }, search, h('div', { class: 'spacer' }),
    h('button', { class: 'icon-btn', title: 'Random activity', onclick: () => { const g = new RNG().pick(GAMES); go(`#/play/${g.id}`); } }, '🎲'));
  contentEl = h('main', { class: 'content' });
  contentEl.addEventListener('scroll', () => topbarEl.classList.toggle('scrolled', contentEl.scrollTop > 4), { passive: true });
  app.append(sidebarEl, h('div', { class: 'main' }, topbarEl, contentEl));
}

// ===================================================================== search
function setupSearch() {
  let sel = 0, items = [];
  const close = () => { searchResults.classList.add('hidden'); };
  const render = () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { close(); return; }
    const terms = q.split(/\s+/);
    items = GAMES.map((g) => {
      const hay = `${g.title} ${g.tagline} ${g.desc} ${(g.tags || []).join(' ')} ${g.category}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return null;
      const score = (g.title.toLowerCase().startsWith(q) ? 10 : 0) + (g.title.toLowerCase().includes(q) ? 5 : 0);
      return { g, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).map((x) => x.g);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    clear(searchResults);
    if (!items.length) searchResults.appendChild(h('div', { class: 'search-empty' }, `No activities match “${searchInput.value}”`));
    items.forEach((g, i) => searchResults.appendChild(h('div', { class: `search-item ${i === sel ? 'sel' : ''}`, onmousedown: (e) => { e.preventDefault(); open(g); } },
      h('div', { class: `si-icon cat-${g.category}` }, g.icon),
      h('div', null, h('div', { class: 'si-title' }, g.title), h('div', { class: 'si-sub' }, `${CATEGORIES.find((c) => c.id === g.category).name} · ${g.tagline}`)))));
    searchResults.classList.remove('hidden');
  };
  const open = (g) => { searchInput.value = ''; close(); searchInput.blur(); go(`#/play/${g.id}`); };
  searchInput.addEventListener('input', () => { sel = 0; render(); });
  searchInput.addEventListener('focus', render);
  searchInput.addEventListener('blur', () => setTimeout(close, 120));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter' && items[sel]) open(items[sel]);
    else if (e.key === 'Escape') { searchInput.value = ''; close(); searchInput.blur(); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchInput.focus(); searchInput.select(); }
  });
}

// ===================================================================== routing
function go(route) { if (location.hash !== route) location.hash = route; else route_(); }
let routing = false;
let lastHash = location.hash;
async function route_() {
  if (routing) return;
  routing = true;
  try {
    const hash = location.hash || '#/home';
    if (currentHost) {
      const ok = await currentHost.canLeave();
      if (!ok) { history.replaceState(null, '', lastHash); return; }
      currentHost.destroy(); currentHost = null;
    }
    lastHash = hash;
    const [, page, arg] = hash.split('/');
    const [id, query] = (arg || '').split('?');
    document.querySelectorAll('.nav-item').forEach((n) => {
      const r = n.dataset.route;
      n.classList.toggle('active', r === hash || (page === 'play' && r === `#/category/${gameById(id)?.category}`));
    });
    clear(contentEl);
    contentEl.scrollTop = 0;
    const wrap = h('div', { class: 'page' });
    contentEl.appendChild(wrap);
    switch (page) {
      case 'category': renderCategory(wrap, id); break;
      case 'favorites': renderFavorites(wrap); break;
      case 'achievements': renderAchievements(wrap); break;
      case 'stats': renderStats(wrap); break;
      case 'settings': renderSettings(wrap); break;
      case 'play': {
        const game = gameById(id);
        if (!game) { renderHome(wrap); break; }
        wrap.style.height = '100%';
        const isDaily = query === 'daily';
        const dc = dailyChallenge();
        currentHost = createHost({ game, root: wrap, navigate: go, daily: isDaily && dc.game.id === id ? { day: dc.day, seed: dc.seed } : null });
        break;
      }
      default: renderHome(wrap);
    }
  } finally { routing = false; }
}

// ===================================================================== cards
function gameCard(g) {
  const s = stats.get(g.id);
  const fav = favorites.has(g.id);
  const favBtn = h('button', { class: `icon-btn gc-fav ${fav ? 'on' : ''}`, title: fav ? 'Remove from favorites' : 'Add to favorites', html: icon('star') });
  if (fav) favBtn.querySelector('svg').setAttribute('fill', 'currentColor');
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const on = favorites.toggle(g.id);
    favBtn.classList.toggle('on', on);
    favBtn.querySelector('svg').setAttribute('fill', on ? 'currentColor' : 'none');
    sfx.play('pop');
  });
  const meta = s.plays > 0 ? `${s.plays} played` : s.total_time > 30 ? fmtTime(s.total_time) : 'New';
  return h('div', { class: 'game-card', tabindex: 0, onclick: () => { sfx.play('click'); go(`#/play/${g.id}`); }, onkeydown: (e) => { if (e.key === 'Enter') go(`#/play/${g.id}`); } },
    h('div', { class: `gc-art cat-${g.category}` }, h('div', { class: 'gc-icon' }, g.icon), g.badge && h('div', { class: 'gc-badge' }, g.badge)),
    favBtn,
    h('div', { class: 'gc-body' },
      h('div', { class: 'gc-title' }, g.title),
      h('div', { class: 'gc-desc' }, g.desc),
      h('div', { class: 'gc-meta' }, h('span', null, CATEGORIES.find((c) => c.id === g.category).name), h('span', null, meta))));
}
function compactCard(g, sub) {
  return h('div', { class: 'compact-card', onclick: () => go(`#/play/${g.id}`) },
    h('div', { class: `cc-icon cat-${g.category}` }, g.icon),
    h('div', { style: { minWidth: 0 } }, h('div', { class: 'cc-title' }, g.title), h('div', { class: 'cc-sub' }, sub || g.tagline)));
}
function section(title, action, body) {
  return h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('div', { class: 'section-title' }, title), action), body);
}
function relTime(ts) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return `${Math.floor(d / 86400)} d ago`;
}

// ===================================================================== pages
function renderHome(el) {
  const name = settings.get('name');
  const hr = new Date().getHours();
  const greet = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const totals = stats.totals();
  const day = todayKey();
  const rng = new RNG(`featured-${day}`);
  const featured = rng.sample(GAMES.filter((g) => g.featured !== false), 1)[0];
  const dc = dailyChallenge();
  const dcDone = !!daily.get(dc.day)?.completed_at;
  const streak = daily.streak();

  // Hero
  const hero = h('div', { class: 'hero-main' },
    h('div', null,
      h('div', { class: 'hero-greet' }, `${greet}${name ? ', ' + name : ''}`),
      h('div', { class: 'hero-title' }, totals.plays ? 'Ready for your next challenge?' : 'Welcome to MindHaven'),
      h('p', { class: 'hero-text' }, totals.plays
        ? `Today's featured pick is ${featured.title} — ${featured.tagline.toLowerCase()}.`
        : `${GAMES.length} offline games, puzzles, brain-training challenges and creative tools. No internet, no accounts — just you and your mind.`)),
    h('div', { class: 'hero-actions' },
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => go(`#/play/${featured.id}`) }, iconEl('play'), `Play ${featured.title}`),
      h('button', { class: 'btn btn-lg', onclick: () => go('#/category/brain') }, 'Train your brain')),
    h('div', { class: 'hero-float' }, featured.icon));

  // Daily challenge card with week strip
  const doneDays = new Set(daily.history(14).map((r) => r.day));
  const strip = h('div', { class: 'streak-row' });
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = todayKey(d);
    strip.appendChild(h('div', { class: `streak-dot ${doneDays.has(k) ? 'done' : ''} ${i === 0 ? 'today' : ''}`, title: k }, 'SMTWTFS'[d.getDay()]));
  }
  const dailyCard = h('div', { class: 'daily-card' },
    h('div', { class: 'dc-top' }, h('div', null, h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 600 } }, 'DAILY BRAIN CHALLENGE'), h('div', { class: 'dc-title' }, dc.title)),
      h('span', { class: `chip ${streak ? 'warn' : ''}` }, `🔥 ${streak} day${streak === 1 ? '' : 's'}`)),
    h('div', { class: 'dc-game' }, h('div', { class: `dc-icon cat-${dc.game.category}` }, dc.game.icon),
      h('div', null, h('div', { style: { fontWeight: 650 } }, dc.game.title), h('div', { class: 'muted', style: { fontSize: '12px' } }, dc.desc))),
    strip,
    dcDone
      ? h('button', { class: 'btn', disabled: true }, iconEl('check'), 'Completed today — come back tomorrow!')
      : h('button', { class: 'btn btn-primary', onclick: () => go(`#/play/${dc.game.id}?daily`) }, 'Start daily challenge'));

  el.appendChild(h('div', { class: 'hero' }, hero, dailyCard));

  // Stats tiles
  const tile = (ic, v, l) => h('div', { class: 'stat-tile' }, h('div', { class: 'st-icon' }, ic), h('div', null, h('div', { class: 'st-v' }, v), h('div', { class: 'st-l' }, l)));
  const unlocked = Object.keys(achievementsRepo.unlocked()).length;
  el.appendChild(section('Your progress', h('button', { class: 'link-btn', onclick: () => go('#/stats') }, 'View statistics →'),
    h('div', { class: 'stat-tiles' },
      tile('🎮', totals.plays, 'Games played'),
      tile('✅', totals.completions, 'Wins & completions'),
      tile('⏱️', fmtTime(totals.time), 'Total playtime'),
      tile('🔥', `${streak} / ${daily.bestStreak()}`, 'Daily streak / best'),
      tile('🏆', `${unlocked}/${ACHIEVEMENTS.length}`, 'Achievements'))));

  // Favorites quick access
  const favs = favorites.list().map(gameById).filter(Boolean);
  el.appendChild(section('⭐ Favorites', favs.length ? h('button', { class: 'link-btn', onclick: () => go('#/favorites') }, 'Manage →') : null,
    favs.length ? h('div', { class: 'grid-compact' }, favs.slice(0, 8).map((g) => compactCard(g)))
      : h('div', { class: 'empty-state' }, 'Tap the ☆ on any activity to pin it here for quick access.')));

  // Recently played
  const recent = stats.recent(8).map((r) => ({ g: gameById(r.game_id), ts: r.last_played })).filter((x) => x.g);
  if (recent.length) el.appendChild(section('🕑 Continue playing', null, h('div', { class: 'grid-compact' }, recent.map(({ g, ts }) => compactCard(g, `Played ${relTime(ts)}`)))));

  // Recommended: least-explored activities, rotated daily, balanced across categories
  const played = new Set(stats.all().filter((s) => s.plays > 0 || s.total_time > 60).map((s) => s.game_id));
  const recRng = new RNG(`rec-${day}`);
  const recs = [];
  for (const c of CATEGORIES) {
    const pool = GAMES.filter((g) => g.category === c.id && !played.has(g.id) && g.id !== featured.id);
    const pick = recRng.shuffle(pool.length ? pool : GAMES.filter((g) => g.category === c.id))[0];
    if (pick) recs.push(pick);
  }
  el.appendChild(section('✨ Recommended for you', null, h('div', { class: 'grid-cards' }, recs.map(gameCard))));

  // Featured row per category
  el.appendChild(section('🌟 Featured activities', h('button', { class: 'link-btn', onclick: () => go('#/category/strategy') }, 'Browse all →'),
    h('div', { class: 'row-scroll' }, rng.sample(GAMES, 10).map(gameCard))));
}

function renderCategory(el, catId) {
  const cat = CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0];
  const games = GAMES.filter((g) => g.category === cat.id);
  el.appendChild(h('div', { class: `cat-banner cat-${cat.id}` },
    h('div', { style: { position: 'relative', zIndex: 1 } }, h('h1', null, cat.name), h('p', null, cat.desc)),
    h('div', { class: 'cb-emoji' }, cat.emoji)));
  let sort = 'default';
  const grid = h('div', { class: 'grid-cards' });
  const render = () => {
    clear(grid);
    let list = games.slice();
    if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'played') list.sort((a, b) => stats.get(b.id).plays - stats.get(a.id).plays);
    if (sort === 'new') list = list.filter((g) => !stats.get(g.id).plays).concat(list.filter((g) => stats.get(g.id).plays));
    list.forEach((g) => grid.appendChild(gameCard(g)));
  };
  el.appendChild(h('div', { class: 'filter-row' }, h('span', { class: 'muted' }, `${games.length} activities`), h('div', { style: { flex: 1 } }),
    segmented([{ value: 'default', label: 'Featured' }, { value: 'az', label: 'A–Z' }, { value: 'played', label: 'Most played' }, { value: 'new', label: 'Unplayed' }], sort, (v) => { sort = v; render(); })));
  el.appendChild(grid);
  render();
}

function renderFavorites(el) {
  el.appendChild(h('div', { class: 'page-head' }, h('div', null, h('div', { class: 'page-title' }, 'Favorites'), h('div', { class: 'page-sub' }, 'Your go-to activities, one click away.'))));
  const favs = favorites.list().map(gameById).filter(Boolean);
  if (!favs.length) {
    el.appendChild(h('div', { class: 'empty-state' }, h('div', { class: 'es-icon' }, '⭐'), h('div', null, 'No favorites yet. Click the star on any activity card to add it here.'),
      h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn btn-primary', onclick: () => go('#/category/strategy') }, 'Browse the library'))));
    return;
  }
  el.appendChild(h('div', { class: 'grid-cards' }, favs.map(gameCard)));
}

function renderAchievements(el) {
  const unlocked = achievementsRepo.unlocked();
  const count = Object.keys(unlocked).length;
  const pct = Math.round((count / ACHIEVEMENTS.length) * 100);
  el.appendChild(h('div', { class: 'page-head' },
    h('div', null, h('div', { class: 'page-title' }, 'Achievements'), h('div', { class: 'page-sub' }, `${count} of ${ACHIEVEMENTS.length} badges unlocked`)),
    h('div', { style: { width: '260px' } }, h('div', { class: 'progress' }, h('div', { style: { width: pct + '%' } })), h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px', textAlign: 'right' } }, `${pct}% complete`))));
  let filter = 'all';
  const grid = h('div', { class: 'ach-grid' });
  const render = () => {
    clear(grid);
    const list = ACHIEVEMENTS.slice().sort((a, b) => (unlocked[b.id] ? 1 : 0) - (unlocked[a.id] ? 1 : 0))
      .filter((a) => filter === 'all' || (filter === 'unlocked' ? unlocked[a.id] : !unlocked[a.id]));
    for (const a of list) {
      const u = unlocked[a.id];
      grid.appendChild(h('div', { class: `ach ${u ? 'unlocked' : 'locked'} ${a.tier === 'gold' && u ? 'tier-gold' : ''}` },
        h('div', { class: 'ach-badge' }, a.icon),
        h('div', null, h('div', { class: 'ach-name' }, a.name, a.tier ? h('span', { class: `chip ${a.tier === 'gold' ? 'warn' : ''}`, style: { marginLeft: '8px', padding: '1px 7px', fontSize: '10px' } }, a.tier) : null),
          h('div', { class: 'ach-desc' }, a.desc),
          u && h('div', { class: 'ach-date' }, `Unlocked ${new Date(u).toLocaleDateString()}`))));
    }
  };
  el.appendChild(h('div', { class: 'filter-row' }, segmented([{ value: 'all', label: 'All' }, { value: 'unlocked', label: 'Unlocked' }, { value: 'locked', label: 'Locked' }], filter, (v) => { filter = v; render(); })));
  el.appendChild(grid);
  render();
}

function renderStats(el) {
  const t = stats.totals();
  el.appendChild(h('div', { class: 'page-head' }, h('div', null, h('div', { class: 'page-title' }, 'Statistics'), h('div', { class: 'page-sub' }, 'Everything is stored locally on this computer.'))));
  const tile = (ic, v, l) => h('div', { class: 'stat-tile' }, h('div', { class: 'st-icon' }, ic), h('div', null, h('div', { class: 'st-v' }, v), h('div', { class: 'st-l' }, l)));
  el.appendChild(h('div', { class: 'stat-tiles' },
    tile('🎮', t.plays, 'Games finished'), tile('✅', t.completions, 'Wins & completions'), tile('⏱️', fmtTime(t.time), 'Total playtime'),
    tile('🧭', `${t.distinct_games}/${GAMES.length}`, 'Activities tried'), tile('🔥', daily.bestStreak(), 'Best daily streak'), tile('📅', daily.total(), 'Daily challenges done')));

  // Playtime chart
  const days = stats.playtimeByDay(14);
  const max = Math.max(60, ...days.map((d) => d.seconds));
  const chart = h('div', { class: 'bar-chart' }, days.map((d) => h('div', { class: 'bar-col' },
    h('div', { class: 'bar', style: { height: `${Math.max(2, (d.seconds / max) * 100)}%` }, 'data-tip': `${d.day}: ${fmtTime(d.seconds)}` }),
    h('div', { class: 'bar-l' }, d.day.slice(8)))));

  // Chess record
  const c = stats.get('chess');
  const games = c.wins + c.losses + c.draws;
  const pctOf = (n) => (games ? (n / games) * 100 : 0);
  const chessPanel = h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, '♞ Chess record', h('span', { class: 'chip' }, `Rating ${Math.round(c.rating)}`)),
    h('div', { style: { display: 'flex', gap: '20px', marginBottom: '14px' } },
      h('div', null, h('div', { class: 'st-v', style: { color: 'var(--good)', fontSize: '24px', fontWeight: 700 } }, c.wins), h('div', { class: 'muted' }, 'Wins')),
      h('div', null, h('div', { style: { fontSize: '24px', fontWeight: 700 } }, c.draws), h('div', { class: 'muted' }, 'Draws')),
      h('div', null, h('div', { style: { color: 'var(--bad)', fontSize: '24px', fontWeight: 700 } }, c.losses), h('div', { class: 'muted' }, 'Losses'))),
    h('div', { class: 'wld' }, h('div', { class: 'w', style: { width: pctOf(c.wins) + '%' } }), h('div', { class: 'd', style: { width: pctOf(c.draws) + '%' } }), h('div', { class: 'l', style: { width: pctOf(c.losses) + '%' } })),
    h('div', { class: 'muted', style: { marginTop: '10px', fontSize: '12px' } }, games ? `Win rate ${Math.round(pctOf(c.wins))}% over ${games} games` : 'Play a game of chess to start your record.'));

  // Puzzle completion
  const puzzleIds = GAMES.filter((g) => g.category === 'puzzle' || g.category === 'brain').map((g) => g.id);
  let pPlays = 0, pComp = 0;
  puzzleIds.forEach((id) => { const s = stats.get(id); pPlays += s.plays; pComp += s.completions; });
  const rate = pPlays ? Math.round((pComp / pPlays) * 100) : 0;
  const ringPanel = h('div', { class: 'panel', style: { display: 'flex', gap: '20px', alignItems: 'center' } },
    h('div', { class: 'ring', style: { '--p': rate } }, h('div', null, h('div', null, h('b', null, `${rate}%`), h('span', { class: 'muted', style: { fontSize: '11px' } }, 'solved')))),
    h('div', null, h('div', { class: 'panel-title', style: { marginBottom: '6px' } }, '🧩 Puzzle completion rate'),
      h('div', { class: 'muted' }, `${pComp} of ${pPlays} puzzle & brain sessions completed successfully.`)));

  el.appendChild(h('div', { class: 'stats-grid section' },
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'Playtime — last 14 days', h('span', { class: 'muted', style: { fontWeight: 500, fontSize: '12px' } }, `Today: ${fmtTime(days[days.length - 1].seconds)}`)), chart),
    h('div', { style: { display: 'grid', gap: '18px' } }, chessPanel, ringPanel)));

  // Per-game table (personal records)
  const rows = GAMES.map((g) => ({ g, s: stats.get(g.id) })).filter((x) => x.s.plays || x.s.total_time > 5)
    .sort((a, b) => b.s.total_time - a.s.total_time);
  const table = h('table', { class: 'table' },
    h('thead', null, h('tr', null, ['Activity', 'Played', 'Won / Done', 'W-D-L', 'Best score', 'Best time', 'Time spent', 'Best streak'].map((x) => h('th', null, x)))),
    h('tbody', null, rows.map(({ g, s }) => h('tr', { style: { cursor: 'pointer' }, onclick: () => go(`#/play/${g.id}`) },
      h('td', null, h('div', { class: 't-game' }, h('div', { class: `t-icon cat-${g.category}` }, g.icon), g.title)),
      h('td', null, s.plays), h('td', null, s.completions),
      h('td', null, s.wins + s.losses + s.draws ? `${s.wins}-${s.draws}-${s.losses}` : '—'),
      h('td', null, s.best_score != null ? (g.scoreFormat ? g.scoreFormat(s.best_score) : Math.round(s.best_score * 10) / 10) : '—'),
      h('td', null, s.best_time != null ? fmtTime(s.best_time) : '—'),
      h('td', null, fmtTime(s.total_time)), h('td', null, s.best_streak || '—')))));
  el.appendChild(section('🏅 Personal records', null, rows.length ? h('div', { class: 'panel', style: { padding: '6px 10px', overflowX: 'auto' } }, table)
    : h('div', { class: 'empty-state' }, 'Your personal records will appear here once you start playing.')));

  // Recent sessions
  const sess = stats.sessions(12);
  if (sess.length) {
    const label = { win: ['Win', 'good'], loss: ['Loss', 'bad'], draw: ['Draw', ''], complete: ['Done', 'good'], fail: ['Failed', 'bad'] };
    el.appendChild(section('🕑 Recent sessions', null, h('div', { class: 'panel', style: { padding: '6px 10px' } }, h('table', { class: 'table' },
      h('tbody', null, sess.map((r) => { const g = gameById(r.game_id); if (!g) return null; const [l, k] = label[r.result] || [r.result, ''];
        return h('tr', null, h('td', null, h('div', { class: 't-game' }, h('div', { class: `t-icon cat-${g.category}` }, g.icon), g.title)),
          h('td', null, h('span', { class: `chip ${k}` }, l)), h('td', null, r.score != null ? `Score ${Math.round(r.score * 10) / 10}` : ''),
          h('td', null, r.duration ? fmtTime(r.duration) : ''), h('td', { class: 'muted' }, relTime(r.ts)));
      }))))));
  }
}

function renderSettings(el) {
  const s = settings.all();
  el.appendChild(h('div', { class: 'page-head' }, h('div', null, h('div', { class: 'page-title' }, 'Settings'), h('div', { class: 'page-sub' }, 'Personalise MindHaven. Changes are saved instantly.'))));
  const row = (title, sub, ctrl) => h('div', { class: 'set-row' }, h('div', null, h('div', { class: 'sr-title' }, title), sub && h('div', { class: 'sr-sub' }, sub)), h('div', { class: 'sr-ctrl' }, ctrl));
  const range = (key, after) => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key], style: { width: '160px' } }); r.addEventListener('input', () => { settings.set(key, Number(r.value)); after?.(); }); return r; };
  const nameIn = h('input', { class: 'input', value: s.name, placeholder: 'Your name', maxlength: 24, style: { width: '200px' } });
  nameIn.addEventListener('change', () => settings.set('name', nameIn.value.trim()));
  const accents = { violet: '#8b5cf6', blue: '#3b82f6', emerald: '#10b981', rose: '#f43f5e', amber: '#f59e0b' };
  const sw = h('div', { class: 'swatches' });
  const renderSw = () => { clear(sw); for (const [k, c] of Object.entries(accents)) sw.appendChild(h('button', { class: `swatch ${settings.get('accent') === k ? 'active' : ''}`, style: { background: c }, title: k, onclick: () => { settings.set('accent', k); applyTheme(); renderSw(); } })); };
  renderSw();

  el.appendChild(h('div', { class: 'settings' },
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'Profile & appearance'),
      row('Display name', 'Used for your personal greeting on the dashboard.', nameIn),
      row('Theme', 'Choose between dark and light mode.', segmented([{ value: 'dark', label: '🌙 Dark' }, { value: 'light', label: '☀️ Light' }], s.theme, (v) => { settings.set('theme', v); applyTheme(); })),
      row('Accent colour', null, sw),
      row('Animations', 'Smooth transitions, confetti and motion effects.', toggle(s.animations, (v) => { settings.set('animations', v); applyTheme(); }))),
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'Sound & music'),
      row('Sound effects', 'Clicks, moves and victory sounds.', toggle(s.sfx, (v) => { settings.set('sfx', v); if (v) sfx.play('pop'); })),
      row('Effects volume', null, range('sfxVolume', () => sfx.play('tick'))),
      row('Background music', 'Generative music created live on your computer.', toggle(s.music, (v) => settings.set('music', v))),
      row('Music style', null, select(MUSIC_STYLES.map((m) => ({ value: m.id, label: m.name })), s.musicStyle, (v) => settings.set('musicStyle', v))),
      row('Music volume', null, range('musicVolume'))),
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'Gameplay'),
      row('Show timers', 'Display a running clock in timed puzzles.', toggle(s.showTimers, (v) => settings.set('showTimers', v))),
      row('Confirm before leaving a game', 'Ask before abandoning a game in progress.', toggle(s.confirmLeave, (v) => settings.set('confirmLeave', v)))),
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'Data & privacy'),
      h('p', { class: 'muted', style: { marginTop: 0 } }, 'MindHaven works 100% offline. Your progress, statistics, journal and settings are stored in a local SQLite database on this computer and never leave it.'),
      row('Data folder', 'Open the folder that contains your save file.', h('button', { class: 'btn btn-sm', disabled: !window.mindhaven, onclick: () => window.mindhaven?.app.openDataDir() }, 'Open folder')),
      row('Reset all progress', 'Permanently delete statistics, achievements, favorites, journal and settings.', h('button', { class: 'btn btn-sm btn-danger', onclick: async () => {
        if (await confirmDialog('Reset everything?', 'This permanently deletes all of your progress, achievements, favorites and journal entries. This cannot be undone.', 'Delete everything', 'danger')) {
          await database.reset(); settings.resetCache(); applyTheme(); toast('All progress has been reset.', { icon: '🧹' }); go('#/home');
        }
      } }, 'Reset'))),
    h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, 'About'),
      h('p', { class: 'muted', style: { margin: 0 }, id: 'about-line' }, `MindHaven · ${GAMES.length} activities · Offline edition`))));
  window.mindhaven?.app.info().then((i) => { const a = qs('#about-line'); if (a) a.textContent = `MindHaven v${i.version} · ${GAMES.length} activities · Offline edition · Data: ${i.dataDir}`; });
}

// ===================================================================== boot
async function boot() {
  try {
    await database.open();
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div style="padding:40px;font-family:sans-serif">Could not open the local database.<pre>${String(err)}</pre></div>`;
    return;
  }
  applyTheme();
  buildShell();
  window.addEventListener('hashchange', route_);
  await route_();
  document.body.classList.add('ready');
  // Start background music on the first interaction (browsers require a gesture for audio).
  if (settings.get('music')) {
    const startMusic = () => { music.start(settings.get('musicStyle')); window.removeEventListener('pointerdown', startMusic); };
    window.addEventListener('pointerdown', startMusic);
  }
  setTimeout(() => checkAchievements({ type: 'boot' }), 1500);
  if (!settings.get('name') && !stats.totals().plays) {
    setTimeout(async () => {
      const n = await promptDialog('Welcome to MindHaven 👋', 'What should we call you? (optional)');
      if (n) { settings.set('name', n); if (location.hash === '#/home' || !location.hash) route_(); }
    }, 600);
  }
  window.__mindhaven = { go, GAMES, database, stats, ambience };
}

window.addEventListener('error', (e) => console.error('Uncaught', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('Unhandled', e.reason));
boot();
