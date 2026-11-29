// Parity gate for kit v3 (and a cross-check for v1 and v2): every robot is rendered through basquiat's
// reference generator (reference/basquiat-v3/, a read-only snapshot) and through ours, and the SVG bytes must
// be identical. Covers 1,000 fixed IDs plus 300 held-out IDs drawn from this run's SEED, every ?mood= override,
// full and avatar crops, crew mode, group mode, an exhaustive head x proportion x accessory sweep with every
// mood and decal pair, and the reference fixtures (golden-v1/v2/v3.json).
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import * as REF from '../reference/basquiat-v3/src/generator';
import { KITS as REF_KITS } from '../reference/basquiat-v3/src/kits';
import G1 from '../reference/basquiat-v3/fixtures/golden-v1.json';
import G2 from '../reference/basquiat-v3/fixtures/golden-v2.json';
import G3 from '../reference/basquiat-v3/fixtures/golden-v3.json';
import { compose, pickForCrew, pickForId, resolve, robotForCrew, robotForId, robotsForGroup, type Pick } from '../src/generator';
import { getKit, type Kit } from '../src/kits';
import { SEED, mulberry32, rng } from './seed';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const kitOf = (v: number) => getKit(`v${v}`, { includeDrafts: true })!;
const V3 = kitOf(3);
const FIXED_IDS = (() => {
  const r = mulberry32(0x7b3c0de);
  const chars = Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:.@ é🤖ß/');
  const ids = ['andrew', 'basquiat', 'datboi', 'quincy', '', 'a', 'Agent-007', 'café', 'cafe\u0301', '🤖🤖🤖', ' spaced ', 'x'.repeat(256)];
  while (ids.length < 1000) ids.push(Array.from({ length: 1 + Math.floor(r() * 40) }, () => chars[Math.floor(r() * chars.length)]).join(''));
  return ids;
})();
const HELDOUT_IDS = (() => { const r = rng(3, 'parity'); return Array.from({ length: 300 }, () => r.id()); })();

/** Compares one rendering; collects mismatches instead of failing on the first so the report shows them all. */
function checker() {
  let compared = 0; const bad: string[] = [];
  return {
    eq(ours: string, ref: string, what: string) { compared++; if (ours !== ref && bad.length < 20) bad.push(`${what}\n  ours ${sha(ours).slice(0, 12)} ref ${sha(ref).slice(0, 12)}`); else if (ours !== ref) bad.push(what); },
    done(min: number) { expect(bad, `${bad.length} mismatches of ${compared} (SEED=${SEED})\n${bad.slice(0, 20).join('\n')}`).toEqual([]); expect(compared).toBeGreaterThanOrEqual(min); return compared; },
  };
}
const CROPS = [{}, { mode: 'avatar' as const }, { mode: 'avatar' as const, size: 48, background: true }, { size: 512, background: true }];
let TOTAL = 0;

for (const v of [1, 2, 3]) describe(`kit v${v} · byte parity with the reference generator`, () => {
  const K: Kit = kitOf(v);
  const moods = v === 3 ? [undefined, ...V3.extras!.moods.map((m) => m.id), 'not-a-mood'] : [undefined];

  it(`1,000 fixed IDs${v === 3 ? ' x 10 mood settings' : ''} x 4 crops: same pick, key and SVG bytes`, () => {
    const c = checker();
    for (const id of FIXED_IDS) {
      expect(pickForId(K, id), id).toEqual(REF.pickForId(id, v));
      for (const mood of moods) {
        const ours = robotForId(K, id, { mood }), ref = REF.robotForId(id, v, { mood });
        expect(ours.key, `${id} mood=${mood}`).toBe(ref.key);
        for (const o of CROPS) c.eq(compose(ours, o), REF.compose(ref, o), `v${v} id=${JSON.stringify(id)} mood=${mood} ${JSON.stringify(o)}`);
      }
    }
    TOTAL += c.done(FIXED_IDS.length * moods.length * CROPS.length);
  });

  it(`300 held-out IDs from this run's SEED${v === 3 ? ' x 10 mood settings' : ''} x 4 crops`, () => {
    const c = checker();
    for (const id of HELDOUT_IDS) for (const mood of moods) {
      const ours = robotForId(K, id, { mood }), ref = REF.robotForId(id, v, { mood });
      for (const o of CROPS) c.eq(compose(ours, o), REF.compose(ref, o), `v${v} held-out id=${JSON.stringify(id)} mood=${mood} ${JSON.stringify(o)} SEED=${SEED}`);
    }
    TOTAL += c.done(HELDOUT_IDS.length * moods.length * CROPS.length);
  });

  it('crew mode: 400 model x role x member combinations, both crops', () => {
    const c = checker(), r = mulberry32(0xc0e + v);
    const models = ['atlas-large', 'orca-7', 'kestrel-pro', 'GPT', ' Mixed Case ', 'é🤖'], roles = ['designer', 'builder', 'reviewer', 'tester', 'You are a helpful assistant.', ''];
    for (let i = 0; i < 400; i++) {
      const m = models[i % models.length], ro = roles[Math.floor(i / models.length) % roles.length], member = String(Math.floor(r() * 1000));
      expect(pickForCrew(K, m, ro, member)).toEqual(REF.pickForCrew(m, ro, member, v));
      const ours = robotForCrew(K, m, ro, member), ref = REF.robotForCrew(m, ro, member, v);
      for (const o of CROPS.slice(0, 2)) c.eq(compose(ours, o), REF.compose(ref, o), `v${v} crew ${m}|${ro}|${member}`);
    }
    TOTAL += c.done(800);
  });

  it('group mode: 150 groups of 1-40 IDs (with duplicates), every member, with and without ?mood=', () => {
    const c = checker(), r = mulberry32(0x9a0 + v);
    for (let g = 0; g < 150; g++) {
      const n = 1 + Math.floor(r() * 40);
      const ids = Array.from({ length: n }, () => (r() < 0.1 ? 'dup' : FIXED_IDS[Math.floor(r() * FIXED_IDS.length)]));
      const mood = v === 3 && g % 3 === 0 ? V3.extras!.moods[g % 8].id : undefined;
      const ours = robotsForGroup(K, ids, { mood }), ref = REF.robotsForGroup(ids, v, { mood });
      ours.forEach((rb, i) => c.eq(compose(rb), REF.compose(ref[i]), `v${v} group#${g} member ${JSON.stringify(ids[i])}`));
    }
    TOTAL += c.done(150);
  });

  it('reference fixtures: keys and SVG sha256 match', () => {
    const fx = (v === 1 ? G1 : v === 2 ? G2 : G3) as { id: string; key: string; sha256: string }[];
    expect(fx.length).toBeGreaterThan(0);
    for (const f of fx) {
      const ours = robotForId(K, f.id);
      expect(ours.key, f.id).toBe(f.key);
      expect(sha(compose(ours)), f.id).toBe(f.sha256);
    }
  });
});

describe('kit v3 · exhaustive modifier sweep vs the reference', () => {
  const X = V3.extras!, P = V3.proportions!.length, A = X.accessories.length + 1, D = X.decals.length;
  it(`every head x proportion x accessory (${V3.parts.head.length}x${P}x${A}), cycling eyes, bodies, moods, decal sets and colorways, guarded and unguarded, both crops`, () => {
    const c = checker();
    let i = 0;
    for (let h = 0; h < V3.parts.head.length; h++) for (let pr = 0; pr < P; pr++) for (let ac = 0; ac < A; ac++) {
      const pick: Pick = {
        head: h, proportion: pr, accessory: ac, eyes: i % 8, mouth: (i * 3) % 8, antenna: (i * 5) % 8, body: i % 4, colorway: (i * 7) % 21,
        mood: i % 8, decalCount: i % 4, decalA: (i * 3) % D, decalB: (i * 5) % (D - 1), panel: (i * 13) % 100,
      };
      for (const guard of [true, false]) {
        const ours = resolve(V3, pick, { guard }), ref = REF.resolve(pick, 3, { guard });
        expect(ours.key).toBe(ref.key);
        for (const o of CROPS.slice(0, 2)) c.eq(compose(ours, o), REF.compose(ref, o), `sweep ${JSON.stringify(pick)} guard=${guard} ${JSON.stringify(o)}`);
      }
      i++;
    }
    TOTAL += c.done(V3.parts.head.length * P * A * 4);
  });
  it('every mood on every eyes part, every decal pair (count 2) and every panel value', () => {
    const c = checker();
    const base: Pick = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 6, proportion: 0, accessory: 0, decalCount: 0, decalA: 0, decalB: 0, mood: 0, panel: 7 };
    for (let e = 0; e < 8; e++) for (let m = 0; m < 8; m++) for (let b = 0; b < 4; b++) {
      const p = { ...base, eyes: e, mood: m, body: b, head: (e + m) % 16, proportion: m % P };
      c.eq(compose(resolve(V3, p, { guard: false })), REF.compose(REF.resolve(p, 3, { guard: false })), `mood ${JSON.stringify(p)}`);
    }
    for (let a = 0; a < D; a++) for (let b = 0; b < D - 1; b++) for (const head of [0, 8, 13, 15]) {
      const p = { ...base, decalCount: 3, decalA: a, decalB: b, head, panel: (a * 10 + b * 7) % 100 };
      c.eq(compose(resolve(V3, p)), REF.compose(REF.resolve(p, 3)), `decals ${JSON.stringify(p)}`);
    }
    const panel = X.decals.findIndex((d) => d.id === 'panel-number');
    for (let n = 0; n < 100; n++) { const p = { ...base, decalCount: 1, decalA: panel, panel: n }; c.eq(compose(resolve(V3, p)), REF.compose(REF.resolve(p, 3)), `panel ${n}`); }
    TOTAL += c.done(256 + D * (D - 1) * 4 + 100);
  });
  it('kit data matches the reference manifests (hash order, colorways, proportions, moods)', () => {
    const R = REF_KITS[3];
    for (const s of ['head', 'eyes', 'mouth', 'antenna', 'body'] as const) expect(V3.parts[s].map((p) => p.id), s).toEqual(R.parts[s].map((p) => p.id));
    for (const s of ['head', 'eyes', 'mouth', 'antenna', 'body'] as const) for (const [i, p] of V3.parts[s].entries()) expect(p.source, p.file).toBe(R.parts[s][i].source);
    expect(V3.colorways).toEqual(R.colorways);
    expect(V3.proportions).toEqual(R.proportions);
    expect(X.accessories.map((a) => [a.id, a.anchor, a.z, a.inner])).toEqual(R.extras!.accessories.map((a) => [a.id, a.anchor, a.z, a.inner]));
    expect(X.decals.map((d) => [d.id, d.target, d.spot, d.inner])).toEqual(R.extras!.decals.map((d) => [d.id, d.target, d.spot, d.inner]));
    expect(X.moods).toEqual(JSON.parse(JSON.stringify(R.extras!.moods)));
  });
  it(`reports the total compared`, () => {
    console.log(`[parity] ${TOTAL} renderings compared byte-for-byte against the reference (SEED=${SEED})`);
    expect(TOTAL).toBeGreaterThan(0);
  });
});
