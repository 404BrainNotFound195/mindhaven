/** Journal — private local diary with daily prompts, moods, search, streak calendar and export. */
import { h, clear, todayKey } from '../../core/dom.js';
import { confirmDialog } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { journal } from '../../core/repo.js';
import { hashString } from '../../core/rng.js';
import { saveText } from '../../core/files.js';

export const PROMPTS = [
  'What made you smile today?', 'Describe a small win from this week.', 'What is something you’re looking forward to?', 'Write about a place where you feel completely calm.',
  'What did you learn today — about the world or yourself?', 'Who is someone you’re grateful for, and why?', 'What would you tell yourself from one year ago?',
  'Describe your perfect lazy Sunday.', 'What is a challenge you’re facing, and one small step you could take?', 'List three things you can hear right now.',
  'What is a habit you’d like to build? What’s stopping you?', 'Write about a memory that smells like something.', 'If today had a title, what would it be?',
  'What is something you’ve changed your mind about?', 'Describe a person who inspires you in three words — then explain.', 'What would you do with a completely free day?',
  'What are you proud of that nobody else knows about?', 'Write a letter to your future self.', 'What drained your energy today, and what recharged it?',
  'Name a book, song or film that changed how you see things.', 'What does “home” mean to you?', 'Describe today’s weather as if it were a feeling.',
  'What is a kind thing someone did for you recently?', 'If you could master any skill instantly, what would it be?', 'What are three things you love about where you live?',
  'Write about a time you were braver than you expected.', 'What would make tomorrow 1% better?', 'What is a question you’d love to know the answer to?',
  'Describe your ideal morning routine.', 'What’s something you want to let go of?', 'Write about your favourite meal and who you’d share it with.',
];
const MOODS = [['😄', 'Great'], ['🙂', 'Good'], ['😐', 'Okay'], ['😔', 'Low'], ['😫', 'Stressed'], ['😴', 'Tired'], ['🤩', 'Excited'], ['😌', 'Calm']];
export const promptOfDay = (day = todayKey()) => PROMPTS[Math.abs(hashString(`journal-${day}`)) % PROMPTS.length];

export function mount(root, ctx) {
  let current = null, query = '', saveTimer = null;
  const listEl = h('div', { class: 'jr-list' });
  const editor = h('div', { class: 'jr-editor' });
  const calEl = h('div', { class: 'jr-cal' });
  const search = h('input', { class: 'input', placeholder: 'Search entries…', oninput: (e) => { query = e.target.value.toLowerCase(); renderList(); } });
  root.appendChild(h('div', { class: 'jr-layout' },
    h('div', { class: 'jr-side' },
      h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => openNew() }, iconEl('plus'), 'New entry'),
      search, listEl,
      h('div', { class: 'side-card' }, h('h4', null, 'Last 5 weeks'), calEl),
      h('button', { class: 'btn btn-sm btn-ghost', onclick: exportAll }, iconEl('download'), 'Export all entries')),
    editor));

  function renderCal() {
    clear(calEl);
    const days = new Set(journal.days());
    const today = new Date(); today.setHours(12);
    for (let i = 34; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const k = todayKey(d);
      calEl.appendChild(h('div', { class: `jr-day ${days.has(k) ? 'on' : ''} ${i === 0 ? 'today' : ''}`, title: k }));
    }
  }
  function renderList() {
    clear(listEl);
    const all = journal.list().filter((e) => !query || `${e.title} ${e.body}`.toLowerCase().includes(query));
    if (!all.length) listEl.appendChild(h('div', { class: 'muted', style: { fontSize: '13px', padding: '8px' } }, query ? 'No matching entries.' : 'No entries yet — your first one is a click away.'));
    all.forEach((e) => listEl.appendChild(h('button', { class: `jr-item ${current?.id === e.id ? 'on' : ''}`, onclick: () => open(e.id) },
      h('div', { class: 'jr-item-top' }, h('span', null, e.mood ? e.mood.split(' ')[0] : '📝'), h('b', null, e.title || 'Untitled'), h('span', { class: 'jr-date' }, new Date(e.created).toLocaleDateString())),
      h('div', { class: 'jr-snip' }, (e.body || '').slice(0, 80)))));
  }
  function openNew(prompt = promptOfDay()) {
    current = { id: null, title: '', body: '', mood: '', prompt };
    renderEditor(); renderList();
  }
  function open(id) { flush(); current = { ...journal.get(id) }; renderEditor(); renderList(); }
  function flush() {
    clearTimeout(saveTimer);
    if (!current || (!current.body.trim() && !current.title.trim())) return;
    const isNew = !current.id;
    current.id = journal.save(current);
    if (isNew) { ctx.record({ result: 'complete', detail: { words: current.body.split(/\s+/).filter(Boolean).length } }); renderCal(); }
    renderList();
  }
  const schedule = (status) => { status.textContent = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(() => { flush(); status.textContent = `Saved · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; }, 700); };
  function renderEditor() {
    clear(editor);
    const status = h('span', { class: 'muted', style: { fontSize: '12px' } }, current.id ? 'Saved' : 'New entry');
    const words = h('span', { class: 'muted', style: { fontSize: '12px' } });
    const title = h('input', { class: 'jr-title', placeholder: 'Title', value: current.title, oninput: (e) => { current.title = e.target.value; schedule(status); } });
    const body = h('textarea', { class: 'jr-body', placeholder: 'Start writing… (saved automatically)', oninput: (e) => { current.body = e.target.value; countWords(); schedule(status); } });
    body.value = current.body || '';
    const countWords = () => { words.textContent = `${current.body.split(/\s+/).filter(Boolean).length} words`; };
    const moods = h('div', { class: 'jr-moods' }, ...MOODS.map(([e, n]) => h('button', { class: `jr-mood ${current.mood === `${e} ${n}` ? 'on' : ''}`, title: n, onclick: (ev) => { current.mood = current.mood === `${e} ${n}` ? '' : `${e} ${n}`; editor.querySelectorAll('.jr-mood').forEach((b) => b.classList.remove('on')); if (current.mood) ev.currentTarget.classList.add('on'); schedule(status); } }, e)));
    const promptBox = h('div', { class: 'jr-prompt' }, h('span', null, '💭'), h('span', { class: 'jr-prompt-text' }, current.prompt || 'Free writing'),
      h('button', { class: 'btn btn-sm btn-ghost', title: 'Another prompt', onclick: () => { current.prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)]; promptBox.querySelector('.jr-prompt-text').textContent = current.prompt; if (current.id) schedule(status); } }, iconEl('refresh')));
    editor.append(
      h('div', { class: 'jr-head' }, h('div', { class: 'muted', style: { fontSize: '13px' } }, current.id ? new Date(current.created).toLocaleString() : new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })), h('div', { class: 'grow' }), status,
        current.id && h('button', { class: 'icon-btn', title: 'Delete', onclick: async () => { if (await confirmDialog('Delete entry?', 'This entry will be permanently deleted.', 'Delete', 'danger')) { journal.remove(current.id); current = null; renderList(); renderCal(); openNew(); } } }, iconEl('trash'))),
      promptBox, title, h('div', { class: 'jr-mood-row' }, h('span', { class: 'muted' }, 'Mood'), moods), body, h('div', { class: 'jr-foot' }, words, h('span', { class: 'muted', style: { fontSize: '12px' } }, '🔒 Stored only on this computer')));
    countWords();
    setTimeout(() => (current.id ? body : body).focus(), 50);
  }
  async function exportAll() {
    const all = journal.list();
    if (!all.length) return ctx.toast('Nothing to export yet', { icon: '📓' });
    const txt = all.map((e) => `# ${e.title || 'Untitled'}\n${new Date(e.created).toLocaleString()}${e.mood ? ` · ${e.mood}` : ''}${e.prompt ? `\nPrompt: ${e.prompt}` : ''}\n\n${e.body}\n`).join('\n---\n\n');
    if (await saveText(txt, 'journal.md')) ctx.toast('Journal exported', { icon: '📄' });
  }
  renderCal(); openNew(); renderList();
  return { destroy() { flush(); } };
}

