// Seeded PRNG for the held-out runs. SEED comes from vitest.config.ts (fresh per run, or SEED=... to replay).
export const SEED = (() => {
  const s = process.env.SEED;
  if (s === undefined || !/^\d+$/.test(s)) throw new Error('SEED is not set; run through vitest (npm test) or pass SEED=<n>');
  return Number(s) >>> 0;
})();

export function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A per-kit, per-purpose stream so adding a test never shifts another test's sample. */
export function rng(kitVersion: number, purpose: string) {
  let h = SEED ^ Math.imul(kitVersion, 0x9e3779b1);
  for (let i = 0; i < purpose.length; i++) h = Math.imul(h ^ purpose.charCodeAt(i), 0x01000193);
  const r = mulberry32(h >>> 0);
  return { float: r, int: (n: number) => Math.floor(r() * n), id: () => randomId(r) };
}
const ALPH = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:.@ é🤖';
function randomId(r: () => number) {
  const chars = Array.from(ALPH);
  const n = 1 + Math.floor(r() * 40);
  return Array.from({ length: n }, () => chars[Math.floor(r() * chars.length)]).join('');
}
