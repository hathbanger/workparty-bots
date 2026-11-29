// Client-side example handles for the home hero "New robot" button.
// Shape is word-word-NN, like the earlier sample names, but these are random
// and never written into the typed input or the URL until the visitor follows
// the card label or "Use this".

export const HANDLE_WORDS = [
  'amber', 'anvil', 'atlas', 'bark', 'beacon', 'bolt', 'brass', 'brick',
  'canvas', 'cedar', 'clover', 'cobalt', 'comet', 'copper', 'ember', 'fern',
  'field', 'finch', 'flint', 'forge', 'geyser', 'glacier', 'grove', 'harbor',
  'hatch', 'iris', 'ivy', 'kettle', 'kite', 'lantern', 'maple', 'marble',
  'meadow', 'moss', 'nickel', 'nova', 'oak', 'orchid', 'pebble', 'petal',
  'pine', 'pixel', 'plume', 'pond', 'quartz', 'raven', 'ridge', 'rivet',
  'rover', 'sage', 'seed', 'spark', 'spruce', 'steel', 'stone', 'thistle',
  'tide', 'timber', 'violet', 'willow', 'wind', 'zinc',
] as const;

/** A unit interval in [0, 1). Tests can pass a stub; the page uses the CSPRNG. */
export type UnitRandom = () => number;

function unitRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

function pick(rand: UnitRandom, n: number): number {
  const x = rand();
  if (!Number.isFinite(x) || x < 0) return 0;
  if (x >= 1) return n - 1;
  return Math.floor(x * n);
}

/** A plausible handle such as maple-kite-07. Two different words plus 00–99. */
export function randomHandle(rand: UnitRandom = unitRandom): string {
  const n = HANDLE_WORDS.length;
  const i = pick(rand, n);
  let j = pick(rand, n);
  if (j === i) j = (i + 1) % n;
  const nn = String(pick(rand, 100)).padStart(2, '0');
  return `${HANDLE_WORDS[i]}-${HANDLE_WORDS[j]}-${nn}`;
}
