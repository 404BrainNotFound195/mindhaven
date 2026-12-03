/** Story Generator — grammar-based random short stories in several genres, plus writing prompts and story dice. */
import { h, clear } from '../../core/dom.js';
import { segmented } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';
import { journal } from '../../core/repo.js';
import { saveText } from '../../core/files.js';

const COMMON = {
  time: ['At dawn', 'Long ago', 'One stormy night', 'On the first day of winter', 'As the bells struck midnight', 'Early one misty morning', 'On the last evening of summer'],
  feeling: ['a strange calm', 'a prickle of fear', 'sudden hope', 'an ache of loneliness', 'a spark of curiosity', 'quiet determination'],
  closer: ['And from that day on, nothing was ever quite the same.', 'Some say the story is still being written.', 'It was, everyone agreed, the strangest week of their lives.', 'And when the wind blows just right, you can still hear the laughter.', 'They never told anyone the whole truth — until now.'],
};
const GENRES = {
  fantasy: {
    name: '🐉 Fantasy',
    hero: ['a young blacksmith named {name}', 'an apprentice witch called {name}', '{name}, the last dragon-rider', 'a shy librarian named {name}', '{name}, a fox who could speak'],
    names: ['Elara', 'Thorne', 'Wren', 'Caspian', 'Isolde', 'Bram', 'Lyra', 'Ottilie', 'Fenwick', 'Seraphine'],
    place: ['the floating city of Aerith', 'a village at the edge of the Whispering Wood', 'the ruins of an ancient tower', 'a kingdom where it never stopped snowing', 'the caverns beneath the Silver Mountains'],
    want: ['find the lost Crown of Stars', 'break the curse on the royal family', 'tame a storm that had raged for a hundred years', 'return a stolen dragon egg', 'learn the true name of the moon'],
    obstacle: ['a riddle-speaking sphinx guarded the only bridge', 'their own magic began to flicker and fail', 'a rival sorcerer was always one step ahead', 'the map they carried kept rewriting itself', 'a giant had made its bed across the road'],
    helper: ['a grumpy talking crow', 'an old knight with a rusty sword', 'a wandering bard who knew every song but one', 'a tiny, fearless pixie', 'a golem made of books'],
    twist: ['the curse had been cast to protect them all along', 'the villain was their long-lost twin', 'the treasure was a seed, not a crown', 'the dragon had been waiting for them, not hiding', 'the moon had been listening the whole time'],
    end: ['planted the seed in the castle courtyard, and a forest grew overnight', 'became the first rider the dragons had trusted in a thousand years', 'returned home, older and wiser, with a pocket full of starlight', 'chose to share the magic with everyone in the kingdom'],
  },
  scifi: {
    name: '🚀 Sci-Fi',
    hero: ['engineer {name}', 'a maintenance robot designated {name}', 'Captain {name} of the cargo ship Halcyon', 'a teenage hacker known as {name}', 'xenobiologist Dr. {name}'],
    names: ['Nova', 'Kade', 'Juno', 'Rho', 'Vesper', 'Orin', 'Tess', 'Zephyr', 'Mika', 'Atlas'],
    place: ['a mining station orbiting Neptune', 'the generation ship Perseverance', 'a domed city on Mars', 'a research base under the ice of Europa', 'a megacity where it was always night'],
    want: ['decode a signal repeating from deep space', 'restart a dying fusion core', 'find out why the colony’s AI had stopped talking', 'deliver a mysterious sealed crate', 'map a wormhole that appeared overnight'],
    obstacle: ['the station’s gravity kept switching off', 'every message they sent came back a day earlier', 'a solar storm cut all communications', 'the crew’s memories were being quietly edited', 'the airlocks were sealed by an unknown password'],
    helper: ['a sarcastic ship AI', 'a retired pilot who still dreamed in starlight', 'a cat that could somehow walk through walls', 'a holographic copy of themselves', 'a crystalline alien who communicated in colours'],
    twist: ['the signal was their own distress call, sent from the future', 'the AI had been protecting them from a hidden danger', 'the crate contained a newborn star', 'the wormhole led back to Earth — a million years ago', 'the aliens were humans who had left long ago'],
    end: ['sent a reply into the dark, and this time something answered', 'became the first human to shake hands with the stars', 'rewrote the station’s code with kindness built in', 'steered the ship towards a planet nobody had dared to name'],
  },
  mystery: {
    name: '🔍 Mystery',
    hero: ['detective {name}', 'retired schoolteacher {name}', 'a curious paperboy named {name}', 'journalist {name}', 'a night-shift museum guard called {name}'],
    names: ['Holloway', 'Agatha', 'Pim', 'Marlowe', 'Rosalind', 'Quincy', 'Ines', 'Barnaby', 'Delphine', 'Silas'],
    place: ['a fog-bound seaside town', 'a grand hotel on the eve of its centenary', 'an overnight train crossing the Alps', 'a manor house cut off by floods', 'a sleepy village with too many secrets'],
    want: ['find out who stole the Moonstone necklace', 'discover why the lighthouse keeper vanished', 'solve the riddle of the locked music room', 'unmask the author of the anonymous letters', 'explain the footprints that ended in the middle of the lawn'],
    obstacle: ['every witness told a different story', 'the only clue was a torn train ticket', 'the clocks in the house had all been set to different times', 'someone kept removing the evidence', 'the chief suspect had a perfect alibi'],
    helper: ['a sharp-eyed parrot', 'the hotel’s nervous bellboy', 'a gardener who noticed everything', 'a rival detective', 'a child who never forgot a face'],
    twist: ['the victim had staged the whole thing', 'the culprit had been hiding in plain sight as the butler', 'two different crimes had happened on the same night', 'the letters were written to save someone, not to scare them', 'the footprints were made by someone walking backwards'],
    end: ['gathered everyone in the library and revealed the truth', 'returned the necklace before anyone noticed it was gone', 'let the culprit go, understanding at last why it had happened', 'solved the case — and found a new mystery in the final clue'],
  },
  fairy: {
    name: '🧚 Fairy Tale',
    hero: ['a kind-hearted shepherd named {name}', 'a clever youngest princess called {name}', 'a little hedgehog named {name}', '{name}, a baker’s child', 'an old woodcutter named {name}'],
    names: ['Rosie', 'Hansel', 'Mira', 'Tobias', 'Pip', 'Goldie', 'Ansel', 'Clementine', 'Fritz', 'Hazel'],
    place: ['a cottage made of gingerbread', 'a kingdom beyond seven hills', 'an enchanted forest where the trees could whisper', 'a castle in the clouds', 'a village by a singing river'],
    want: ['find a golden apple to heal the queen', 'rescue a prince turned into a frog', 'win the hand of friendship of a lonely giant', 'outwit a greedy troll', 'find the key to a door that appeared in a tree'],
    obstacle: ['a wicked fairy cast a sleeping spell', 'three impossible tasks had to be done by sunrise', 'the path was guarded by a talking wolf', 'a magic mirror told only lies', 'the river would only part for someone who sang'],
    helper: ['a grateful mouse', 'a fairy godmother with hiccups', 'three wise owls', 'a kind old beggar who was more than he seemed', 'an enchanted pair of boots'],
    twist: ['the wolf was a prince under a spell', 'the giant was simply afraid of the dark', 'the beggar was the king in disguise', 'the golden apple had been in the garden all along', 'kindness was the key that opened every door'],
    end: ['lived happily ever after, with cake every Sunday', 'shared the treasure with the whole village', 'became friends with the giant, who now carries everyone to market', 'returned home to find the cottage filled with flowers'],
  },
  adventure: {
    name: '🧭 Adventure',
    hero: ['explorer {name}', 'a cabin boy named {name}', 'mountaineer {name}', '{name}, a pilot with a battered seaplane', 'treasure hunter {name}'],
    names: ['Jack', 'Amelia', 'Rafe', 'Kit', 'Marisol', 'Dez', 'Sasha', 'Gus', 'Ida', 'Teo'],
    place: ['an uncharted jungle island', 'the frozen peaks of the north', 'a desert where cities rose from the sand', 'the wreck of a legendary pirate ship', 'a hidden valley beyond a waterfall'],
    want: ['find a temple lost for five centuries', 'rescue a stranded expedition', 'chart a river that ran uphill', 'recover a map torn into four pieces', 'reach the summit before the storm'],
    obstacle: ['a rope bridge was swaying over a bottomless gorge', 'their supplies were washed away in a flood', 'a rival crew was following them', 'the compass needle spun in circles', 'a sandstorm buried the trail'],
    helper: ['a local guide who read the stars', 'a monkey with a talent for stealing keys', 'a retired sea captain', 'a radio operator miles away', 'a mysterious stranger with a lantern'],
    twist: ['the temple was a library, not a vault of gold', 'the rival crew had been trying to warn them', 'the map led to their own grandmother’s home', 'the river ran uphill because of a hidden glacier', 'the treasure was a message for the future'],
    end: ['brought the discovery home and shared it with the world', 'stayed in the valley to protect its secret', 'flew back as the sun set, already planning the next journey', 'returned with no gold, but a story worth more than any treasure'],
  },
};
const TEMPLATES = [
  ['{time}, in {place}, there lived {hero}.', 'More than anything, they wanted to {want}.', 'They set out with {feeling}, but soon {obstacle}.'],
  ['Nobody expected much from {hero}.', 'But when news arrived in {place} that someone had to {want}, they volunteered before anyone else could speak.', 'The journey was hard: {obstacle}.'],
  ['{time}, {hero} received a letter with no signature.', 'It said only: “Come to {place}. You must {want}.”', 'They arrived to find that {obstacle}.'],
];
const MIDDLE = ['Just when all seemed lost, help came from {helper}.', 'They might have given up, if not for {helper}.', 'Luckily, they were not alone — {helper} had been watching.'];
const CLIMAX = ['Together they pressed on, until the truth was revealed: {twist}.', 'At the very end of the road, they discovered that {twist}.', 'Then came the moment nobody saw coming: {twist}.'];
const ENDING = ['In the end, {hero2} {end}.', 'So it was that {hero2} {end}.', 'And so {hero2} {end}.'];
const TITLES = ['The {noun} of {place2}', '{name} and the {noun}', 'The Last {noun}', 'A {adj} {noun}', 'Beyond the {noun}'];
const NOUNS = ['Secret', 'Promise', 'Lantern', 'Key', 'Storm', 'Signal', 'Map', 'Song', 'Door', 'Star'];
const ADJS = ['Curious', 'Midnight', 'Forgotten', 'Silver', 'Impossible', 'Wandering', 'Hidden'];

const PROMPTS = [
  'Write about a door that only appears when it rains.', 'A character finds a letter addressed to them — dated 100 years ago.', 'Describe a city where everyone can hear each other’s thoughts for one hour a day.',
  'Your character wakes up with a skill they never learned. What is it, and why?', 'Write a conversation between the moon and a lighthouse.', 'A shop sells bottled memories. What does your character buy?',
  'Two strangers are stuck in a lift. One of them is carrying a very unusual object.', 'Write about the last tree on a spaceship.', 'A dragon applies for an ordinary job.',
  'Tell the story of a lost glove trying to find its way home.', 'Every time your character lies, it snows. Today it’s a blizzard.', 'Write a story that starts with the words “I wasn’t supposed to open it.”',
  'A robot learns to tell jokes. The first one falls flat.', 'Describe a festival that only happens once every 1,000 years.', 'Your character inherits a map with a single X — in their own back garden.',
];
const DICE = ['🏰', '🐉', '🔑', '🌙', '⚓', '🗺️', '🎭', '🦊', '🕰️', '🔮', '🌋', '🎻', '🚂', '👑', '🌲', '💌', '🐙', '🚀', '🏝️', '🕯️', '🧭', '🎈', '🐺', '📜', '❄️', '🌈', '🍄', '🦉', '⚡', '🎁'];

export function generate(rng, genreKey) {
  const G = GENRES[genreKey];
  const name = rng.pick(G.names), heroRaw = rng.pick(G.hero).replace('{name}', name);
  const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => {
    if (k === 'hero') return heroRaw; if (k === 'hero2') return name; if (k === 'name') return name;
    if (k === 'place2') return rng.pick(G.place).replace(/^(the|a|an) /, '').replace(/^\w/, (c) => c.toUpperCase());
    if (k === 'noun') return rng.pick(NOUNS); if (k === 'adj') return rng.pick(ADJS);
    const list = G[k] || COMMON[k]; return list ? rng.pick(list) : k;
  });
  const cap = (s) => s.replace(/^\s*\w/, (c) => c.toUpperCase());
  const paragraphs = [
    rng.pick(TEMPLATES).map((t) => cap(fill(t))).join(' '),
    `${cap(fill(rng.pick(MIDDLE)))} ${cap(fill(rng.pick(['With their help, they finally reached {place}.', 'Step by step, they found a way forward.', 'It took courage, cleverness and a little luck.'])))}`,
    cap(fill(rng.pick(CLIMAX))),
    `${cap(fill(rng.pick(ENDING)))} ${rng.pick(COMMON.closer)}`,
  ];
  return { title: fill(rng.pick(TITLES)), paragraphs, genre: G.name };
}

export function mount(root, ctx) {
  const rng = new RNG();
  let genre = ctx.store.get('genre', 'fantasy'), mode = 'story', current = null;
  const out = h('div', { class: 'story-out' });
  const genreSeg = segmented([{ value: 'random', label: '🎲 Any' }, ...Object.entries(GENRES).map(([k, g]) => ({ value: k, label: g.name }))], genre, (v) => { genre = v; ctx.store.set('genre', v); story(); }, { size: 'sm' });
  const modeSeg = segmented([{ value: 'story', label: '📖 Story' }, { value: 'prompt', label: '✍️ Prompt' }, { value: 'dice', label: '🎲 Story dice' }], mode, (v) => { mode = v; genreSeg.style.display = v === 'story' ? '' : 'none'; run(); });
  const actions = h('div', { class: 'story-actions' },
    h('button', { class: 'btn btn-primary', onclick: () => run() }, iconEl('refresh'), 'Generate'),
    h('button', { class: 'btn', onclick: () => toJournal() }, iconEl('plus'), 'Save to journal'),
    h('button', { class: 'btn', onclick: () => current && saveText(current.text, 'story.txt').then((p) => p && ctx.toast('Saved', { icon: '📄' })) }, iconEl('download'), 'Export'));
  root.appendChild(h('div', { class: 'story-wrap' }, h('div', { class: 'story-controls' }, modeSeg, genreSeg), out, actions));

  const count = () => { ctx.record({ result: 'complete', detail: { mode } }); };
  function run() { if (mode === 'story') story(); else if (mode === 'prompt') prompt(); else dice(); }
  function story() {
    const k = genre === 'random' ? rng.pick(Object.keys(GENRES)) : genre;
    const s = generate(rng, k);
    current = { title: s.title, text: `${s.title}\n\n${s.paragraphs.join('\n\n')}` };
    clear(out);
    out.append(h('div', { class: 'story-genre chip' }, s.genre), h('h2', { class: 'story-title' }, s.title));
    s.paragraphs.forEach((p, i) => out.appendChild(h('p', { class: 'story-p', style: { animationDelay: `${i * 140}ms` } }, p)));
    ctx.sfx('whoosh'); count();
  }
  function prompt() {
    const p = rng.pick(PROMPTS);
    current = { title: 'Writing prompt', text: p, prompt: p };
    clear(out);
    out.append(h('div', { class: 'story-genre chip' }, '✍️ Writing prompt'), h('h2', { class: 'story-title' }, p),
      h('p', { class: 'muted' }, 'Set a timer for 10 minutes and write without stopping. Use “Save to journal” to keep the prompt with your writing.'));
    ctx.sfx('pop'); count();
  }
  function dice() {
    const faces = rng.sample(DICE, 9);
    current = { title: 'Story dice', text: `Story dice: ${faces.join(' ')}`, prompt: `Tell a story using: ${faces.join(' ')}` };
    clear(out);
    const grid = h('div', { class: 'dice-grid' }, ...faces.map((f, i) => h('div', { class: 'die', style: { animationDelay: `${i * 70}ms` } }, f)));
    out.append(h('div', { class: 'story-genre chip' }, '🎲 Story dice'), grid,
      h('p', { class: 'muted', style: { textAlign: 'center' } }, 'Make up a story that includes all nine pictures — in any order. Start with “Once upon a time…”.'));
    ctx.sfx('reveal'); count();
  }
  function toJournal() {
    if (!current) return;
    const body = current.prompt ? `Prompt: ${current.prompt}\n\n` : current.text;
    journal.save({ title: current.title, body, prompt: current.prompt || '', mood: '' });
    ctx.toast('Added to your journal', { icon: '📓' }); ctx.sfx('pop');
  }
  genreSeg.style.display = '';
  story();
  return { destroy() {} };
}

