/** Helpers for content banks: non-repeating draws (persisted) and shuffled choices. */
export function drawIndex(ctx, name, size, rng) {
  let rem = ctx.store.get(`deck-${name}`, null);
  if (!Array.isArray(rem) || !rem.length || rem.some((i) => i >= size)) rem = rng.shuffle([...Array(size).keys()]);
  const i = rem.pop();
  ctx.store.set(`deck-${name}`, rem);
  return i;
}
/** c[0] is the correct answer; returns {choices, answer}. */
export function shuffleChoices(c, rng) {
  const order = rng.shuffle(c.map((_, i) => i));
  return { choices: order.map((i) => c[i]), answer: order.indexOf(0) };
}
