/** Text Adventure — "The Clockwork Lighthouse": a branching story with inventory, flags, puzzles and multiple endings. */
import { h, clear } from '../../core/dom.js';
import { confirmDialog } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const ITEMS = { lantern: '🏮 Brass lantern', key: '🗝️ Iron key', gear: '⚙️ Golden gear', rope: '🪢 Coil of rope', note: '📜 Keeper’s note', oil: '🛢️ Flask of oil', shell: '🐚 Singing shell', bread: '🍞 Loaf of bread' };

/* choice: { t: text, go: node, need?: item|[items], needFlag?, notFlag?, give?: item|[...], take?: item, set?: flag, hideIfHave?: item } */
export const STORY = {
  start: { title: 'The Shore', text: 'A storm drove your little boat onto the rocks of Gull Island. The lighthouse above you is dark — for the first time in a hundred years, the villagers say. Without its light, the fishing fleet out in the storm will never find the harbour. Rain hammers the shingle. A path climbs to the lighthouse; a wrecked fishing hut sits by the water.',
    choices: [{ t: 'Search the wrecked hut', go: 'hut' }, { t: 'Climb the path to the lighthouse', go: 'door' }, { t: 'Explore the tide pools', go: 'pools' }] },
  hut: { title: 'The Fisher’s Hut', text: 'Inside the hut, nets hang from the rafters. A brass lantern sits on a shelf beside a coil of rope and a stale loaf of bread.',
    choices: [{ t: 'Take the lantern', go: 'hut', give: 'lantern', hideIfHave: 'lantern', say: 'You take the lantern. It still has a little wick.' }, { t: 'Take the rope', go: 'hut', give: 'rope', hideIfHave: 'rope', say: 'You sling the rope over your shoulder.' }, { t: 'Take the bread', go: 'hut', give: 'bread', hideIfHave: 'bread', say: 'Stale, but it might be useful.' }, { t: 'Go back to the shore', go: 'start' }] },
  pools: { title: 'The Tide Pools', text: 'Among the rocks, something glimmers: a spiral shell that hums softly when the wind passes over it. Further along, a cave mouth breathes cold air.',
    choices: [{ t: 'Pick up the humming shell', go: 'pools', give: 'shell', hideIfHave: 'shell', say: 'The shell sings a single clear note in your hand.' }, { t: 'Enter the sea cave', go: 'cave' }, { t: 'Return to the shore', go: 'start' }] },
  cave: { title: 'The Sea Cave', text: 'It is pitch black. You hear dripping water, and deeper in, the clank of something mechanical.',
    choices: [{ t: 'Light the lantern and go deeper', go: 'cave2', need: 'lantern' }, { t: 'Feel your way forward in the dark', go: 'fall' }, { t: 'Back out to the pools', go: 'pools' }] },
  fall: { title: 'A Misstep', text: 'Your foot finds nothing. You slide down a slick slope and land hard in a pool of seawater. Bruised but unbroken, you scramble back towards the cave mouth. Better not try that again without light.',
    choices: [{ t: 'Crawl back out', go: 'pools' }] },
  cave2: { title: 'The Smuggler’s Workshop', text: 'Lantern light reveals an old workshop: tools on hooks, a workbench, and a rusted iron box. Ropes once lowered goods from a shaft high above. On the bench lies a note in shaky handwriting.',
    choices: [{ t: 'Read the note', go: 'cave2', give: 'note', hideIfHave: 'note', say: '“The light runs on clockwork. If it ever stops, the GOLDEN GEAR has slipped. I hid the spare where the gulls cannot reach it. — Keeper Morrow”' }, { t: 'Force open the iron box', go: 'box' }, { t: 'Climb the shaft with your rope', go: 'shaft', need: 'rope' }, { t: 'Leave the cave', go: 'pools' }] },
  box: { title: 'The Iron Box', text: 'The lid creaks open. Inside: a flask of lamp oil and an iron key on a ring.',
    choices: [{ t: 'Take the oil and the key', go: 'cave2', give: ['oil', 'key'], hideIfHave: 'key', say: 'You pocket the key and the flask of oil.' }, { t: 'Close it and step back', go: 'cave2' }] },
  shaft: { title: 'The Shaft', text: 'You tie the rope to a hook and climb. The shaft opens into the lighthouse cellar — dry, dusty and silent.',
    choices: [{ t: 'Climb the cellar stairs', go: 'hall' }] },
  door: { title: 'The Lighthouse Door', text: 'The heavy oak door is locked. A gull watches you from a window ledge high above, a glint of gold in its nest.',
    choices: [{ t: 'Unlock the door with the iron key', go: 'hall', need: 'key', set: 'doorOpen', notFlag: 'doorOpen' }, { t: 'Go inside', go: 'hall', needFlag: 'doorOpen' }, { t: 'Knock loudly', go: 'knock', notFlag: 'doorOpen' }, { t: 'Offer the gull some bread', go: 'gull', need: 'bread', notFlag: 'gullFed' }, { t: 'Go back down to the shore', go: 'start' }] },
  knock: { title: 'Nobody Answers', text: 'Your knocks echo inside. Nobody comes. The gull laughs at you, as gulls do.', choices: [{ t: 'Step back', go: 'door' }] },
  gull: { title: 'A Fair Trade', text: 'You toss the bread onto the ledge. The gull hops down to eat — and knocks its nest loose. Something golden falls at your feet: a small gear, perfectly cut.',
    choices: [{ t: 'Take the golden gear', go: 'door', give: 'gear', take: 'bread', set: 'gullFed', say: '“Where the gulls cannot reach it,” the keeper wrote. The gull had found it anyway.' }] },
  hall: { title: 'The Keeper’s Hall', text: 'A cold hearth, a rocking chair, and a portrait of a stern woman holding a spyglass: Keeper Morrow. A spiral staircase winds upward into darkness. A door leads to a small study.',
    choices: [{ t: 'Climb the staircase', go: 'stairs' }, { t: 'Search the study', go: 'study' }, { t: 'Unbolt the front door and step outside', go: 'door', set: 'doorOpen' }] },
  study: { title: 'The Study', text: 'Logbooks fill the shelves. The last entry reads: “The great lens sings when it turns true. If the mechanism sticks, oil the spindle and listen for the note.” A strange wooden box with a shell-shaped hollow sits on the desk.',
    choices: [{ t: 'Place the singing shell in the box', go: 'musicbox', need: 'shell', notFlag: 'boxOpen' }, { t: 'Return to the hall', go: 'hall' }] },
  musicbox: { title: 'The Music Box', text: 'The shell fits perfectly. The box chimes in harmony with it and springs open: inside lies a second golden gear, wrapped in velvet — the keeper’s true spare.',
    choices: [{ t: 'Take the gear', go: 'study', give: 'gear', set: 'boxOpen', hideIfHave: 'gear' }, { t: 'Leave the gear and go back', go: 'study', set: 'boxOpen' }] },
  stairs: { title: 'The Spiral Stairs', text: 'Two hundred steps wind upward. Halfway up, a section of the stair has collapsed, leaving a gap over the long drop.',
    choices: [{ t: 'Tie off the rope and swing across', go: 'lamproom', need: 'rope' }, { t: 'Try to jump the gap', go: 'jump' }, { t: 'Go back down', go: 'hall' }] },
  jump: { title: 'The Leap', text: 'You take a running start and leap. Your fingertips catch the far step… and hold. Heart pounding, you haul yourself up. That was far too close.',
    choices: [{ t: 'Keep climbing', go: 'lamproom' }] },
  lamproom: { title: 'The Lamp Room', text: 'At the top, the great glass lens towers over you, silent and dark. Beneath it, a clockwork mechanism of brass wheels has stopped. There is an empty socket where a gear should be, and the spindle is crusted with salt. Through the windows, you can just see the lights of the fishing boats, lost in the storm.',
    choices: [{ t: 'Fit the golden gear into the socket', go: 'fitgear', need: 'gear', notFlag: 'gearIn' }, { t: 'Oil the salty spindle', go: 'oiled', need: 'oil', notFlag: 'oiled' }, { t: 'Wind the mechanism', go: 'wind', needFlag: 'gearIn' }, { t: 'Hold up your lantern to signal the boats', go: 'signal', need: 'lantern' }, { t: 'Go back down', go: 'stairs' }] },
  fitgear: { title: 'Click', text: 'The gear slides into place with a satisfying click. The wheels shudder, but do not move.', choices: [{ t: 'Continue', go: 'lamproom', take: 'gear', set: 'gearIn' }] },
  oiled: { title: 'A Drop of Oil', text: 'You pour the oil along the spindle. Salt crust dissolves; the metal gleams again.', choices: [{ t: 'Continue', go: 'lamproom', take: 'oil', set: 'oiled' }] },
  wind: { title: 'The Mechanism Turns', text: 'You throw your weight against the winding lever.', choices: [{ t: 'Keep going…', go: 'end_best', needFlag: 'oiled' }, { t: 'Keep going…', go: 'end_grind', notFlag: 'oiled' }] },
  signal: { title: 'A Small Light', text: 'You swing the little lantern back and forth in the window. Its flame is tiny against the storm, but one boat turns towards you… then another.',
    choices: [{ t: 'Keep signalling through the night', go: 'end_lantern' }, { t: 'Stop and try to fix the great lamp instead', go: 'lamproom' }] },
  end_best: { title: 'The Light Returns', ending: 'best', text: 'The wheels turn smoothly. The lens begins to rotate, and as it turns true, it sings — the same clear note as the shell. A beam of brilliant light sweeps across the sea. One by one, the fishing boats find their way home. At dawn, the villagers climb the hill to thank you, and an old woman with a spyglass smiles from the crowd. Keeper Morrow had been waiting for someone worthy to take her place.' },
  end_grind: { title: 'Grinding Gears', ending: 'good', text: 'The mechanism groans and screeches, salt grinding in the spindle, but you force it round. The lens turns in jerky lurches, the light stuttering across the waves. It is enough: the boats limp home one by one. The lighthouse will need repairs — but tonight, nobody was lost.' },
  end_lantern: { title: 'The Little Lantern', ending: 'okay', text: 'All night you swing the lantern until your arms ache. Some boats follow your light home; others shelter in a distant bay. By morning the storm has passed and everyone is safe — though the villagers still wonder why the great light never shone.' },
};
const ENDINGS = { best: { e: '🌟', n: 'The Light Returns' }, good: { e: '⚙️', n: 'Grinding Gears' }, okay: { e: '🏮', n: 'The Little Lantern' } };

export function mount(root, ctx) {
  let state = ctx.store.get('save', null) || fresh();
  let flash = '';
  const page = h('div', { class: 'adv-page' }), invEl = h('div', { class: 'adv-inv' }), endEl = h('div', { class: 'adv-ends' });
  root.appendChild(h('div', { class: 'g-layout' }, h('div', { class: 'g-stage' }, page),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Inventory'), invEl),
      h('div', { class: 'side-card' }, h('h4', null, 'Endings found'), endEl),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-sm', style: { width: '100%' }, onclick: async () => { if (await confirmDialog('Restart adventure?', 'Your current progress will be lost (endings stay unlocked).', 'Restart')) { state = fresh(); flash = ''; render(); } } }, iconEl('refresh'), 'Restart story'),
        h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '8px' } }, 'Progress saves automatically. Press 1–9 to choose.')))));
  function fresh() { return { node: 'start', inv: [], flags: [], steps: 0 }; }
  const has = (i) => state.inv.includes(i);
  const visible = (c) => (!c.hideIfHave || !has(c.hideIfHave)) && (!c.needFlag || state.flags.includes(c.needFlag)) && (!c.notFlag || !state.flags.includes(c.notFlag));
  const met = (c) => !c.need || [].concat(c.need).every(has);
  function choose(c) {
    if (!met(c)) { ctx.sfx('error'); ctx.toast(`You need: ${[].concat(c.need).map((i) => ITEMS[i]).join(', ')}`, { icon: '🎒' }); return; }
    [].concat(c.give || []).forEach((i) => { if (!has(i)) { state.inv.push(i); ctx.sfx('pop'); } });
    if (c.take) state.inv = state.inv.filter((i) => i !== c.take);
    if (c.set && !state.flags.includes(c.set)) state.flags.push(c.set);
    flash = c.say || ''; state.node = c.go; state.steps++;
    ctx.sfx('click'); render();
  }
  function render() {
    const node = STORY[state.node];
    clear(page); clear(invEl); clear(endEl);
    page.classList.remove('turn'); void page.offsetWidth; page.classList.add('turn');
    page.appendChild(h('div', { class: 'adv-kicker' }, '🗼 The Clockwork Lighthouse'));
    page.appendChild(h('h2', { class: 'adv-title' }, node.title));
    if (flash) page.appendChild(h('div', { class: 'adv-flash' }, flash));
    page.appendChild(h('p', { class: 'adv-text' }, node.text));
    if (node.ending) {
      const found = ctx.store.get('endings', []);
      const isNew = !found.includes(node.ending);
      if (isNew) ctx.store.set('endings', [...found, node.ending]);
      ctx.store.del('save');
      page.appendChild(h('div', { class: 'adv-end' }, `${ENDINGS[node.ending].e} Ending: ${ENDINGS[node.ending].n}`));
      ctx.finish({ result: 'complete', score: { best: 3, good: 2, okay: 1 }[node.ending], detail: { ending: node.ending, steps: state.steps, endings: ctx.store.get('endings', []).length },
        title: node.title, emoji: ENDINGS[node.ending].e, message: `You reached an ending in ${state.steps} choices.${isNew ? ' <b>New ending discovered!</b>' : ''}`,
        stats: [{ label: 'Endings found', value: `${ctx.store.get('endings', []).length}/3` }],
        explanation: node.ending === 'best' ? 'You found the best ending! 🌟' : 'There are other endings to find. Hint: the keeper left more than one clue, and the mechanism needs more than a gear…', againLabel: 'Play again' })
        .then((ch) => { if (ch === 'again') { state = fresh(); flash = ''; render(); } });
    } else {
      const list = h('div', { class: 'adv-choices' });
      node.choices.filter(visible).forEach((c, i) => list.appendChild(h('button', { class: `adv-choice ${met(c) ? '' : 'locked'}`, onclick: () => choose(c) },
        h('span', { class: 'qc-key' }, String(i + 1)), h('span', null, c.t), c.need && h('span', { class: 'adv-need' }, [].concat(c.need).map((x) => ITEMS[x].split(' ')[0]).join(' ')))));
      page.appendChild(list);
      ctx.store.set('save', state);
    }
    if (!state.inv.length) invEl.appendChild(h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Empty pockets.'));
    state.inv.forEach((i) => invEl.appendChild(h('div', { class: 'adv-item' }, ITEMS[i])));
    const found = ctx.store.get('endings', []);
    Object.entries(ENDINGS).forEach(([k, v]) => endEl.appendChild(h('div', { class: `adv-item ${found.includes(k) ? '' : 'muted'}` }, found.includes(k) ? `${v.e} ${v.n}` : '❔ ???')));
  }
  const onKey = (e) => { if (document.querySelector('.modal-overlay')) return; const n = +e.key; if (n >= 1 && n <= 9) page.querySelectorAll('.adv-choice')[n - 1]?.click(); };
  document.addEventListener('keydown', onKey);
  render();
  return { destroy() { document.removeEventListener('keydown', onKey); } };
}
