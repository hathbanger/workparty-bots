// Gate 3: the same input always gives the same, byte-identical robot.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isVisor, pickForCrew as crewK, pickForId as pickK, reachableCombinations, resolve, svgForId as svgK, robotForId as robotK } from '../src/generator';
import { KITS, getKit } from '../src/kits';

const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');


for (const kit of KITS) describe(`kit ${kit.name} (${kit.status})`, () => {
  const PARTS = kit.parts, COLORWAYS = kit.colorways;
  const svgForId = (id: string, o?: Parameters<typeof svgK>[2]) => svgK(kit, id, o);
  const robotForId = (id: string) => robotK(kit, id);
  const pickForId = (id: string) => pickK(kit, id);
  const pickForCrew = (m: string, r: string, x?: string) => crewK(kit, m, r, x);
  describe('determinism', () => {
    it('same id gives byte-identical SVG (1,000 ids, full and avatar)', () => {
      for (let i = 0; i < 1000; i++) {
        const id = `agent-${i}-${(i * 2654435761) >>> 0}`;
        expect(svgForId(id)).toBe(svgForId(id));
        expect(svgForId(id, { mode: 'avatar', size: 32 })).toBe(svgForId(id, { mode: 'avatar', size: 32 }));
      }
    });
    if (existsSync(`kits/${kit.name}/golden/sha256.json`)) it(`matches basquiat's frozen sha256 fixtures (kits/${kit.name}/golden/sha256.json)`, () => {
      const golden = JSON.parse(readFileSync(`kits/${kit.name}/golden/sha256.json`, 'utf8')) as { id: string; key: string; sha256: string }[];
      expect(golden.length).toBeGreaterThanOrEqual(12);
      for (const g of golden) {
        expect(robotForId(g.id).key, g.id).toBe(g.key);
        expect(sha(svgForId(g.id)), g.id).toBe(g.sha256);
      }
    });
    it('normalizes Unicode (NFC) but is otherwise exact: case and whitespace matter', () => {
      expect(svgForId('caf\u00e9')).toBe(svgForId('cafe\u0301'));
      expect(robotForId('Agent-7').key === robotForId('agent-7').key && robotForId('agent-7 ').key === robotForId('agent-7').key).toBe(false);
    });
    it('output contains no randomness, timestamps or ids that could vary', () => {
      // kits without extras emit no ids at all; kit v3 masks and lid clips use ids derived only from part ids
      for (const s of [svgForId('x'), ...Array.from({ length: 200 }, (_, i) => svgForId(`ids${i}`))]) {
        if (!kit.extras) expect(s).not.toMatch(/\sid="/);
        for (const m of s.matchAll(/\sid="([^"]*)"/g)) expect(m[1]).toMatch(/^wp[km]-[a-z0-9-]+$/);
      }
      const s = svgForId('x');
      expect(s).not.toMatch(/\d{10,}/);
    });
  });

  describe('hash-to-slot mapping', () => {
    it('spreads 24,000 ids roughly evenly across every part and colorway (before the guard)', () => {
      const N = 24000;
      const counts: Record<string, number[]> = { head: [], eyes: [], mouth: [], antenna: [], body: [], colorway: [] };
      const sizes: Record<string, number> = { head: PARTS.head.length, eyes: PARTS.eyes.length, mouth: PARTS.mouth.length, antenna: PARTS.antenna.length, body: PARTS.body.length, colorway: COLORWAYS.length };
      for (const k of Object.keys(counts)) counts[k] = Array(sizes[k]).fill(0);
      for (let i = 0; i < N; i++) { const p = pickForId(`id:${i}`); for (const k of Object.keys(counts)) counts[k][(p as any)[k]]++; }
      for (const [k, arr] of Object.entries(counts)) for (const c of arr) {
        const expected = N / arr.length;
        expect(Math.abs(c - expected) / expected, `${k}`).toBeLessThan(0.12);
      }
    });
    it('slots are independent (head choice does not predict eyes)', () => {
      const N = 16000, h = PARTS.head.length, e = PARTS.eyes.length;
      const m = Array.from({ length: h }, () => Array(e).fill(0));
      for (let i = 0; i < N; i++) { const p = pickForId(`ind:${i}`); m[p.head][p.eyes]++; }
      let chi = 0; const exp = N / (h * e);
      for (const row of m) for (const c of row) chi += (c - exp) ** 2 / exp;
      const df = (h - 1) * (e - 1);
      expect(chi).toBeLessThan(df + 5 * Math.sqrt(2 * df)); // ~5 sigma (110 for an 8x8 kit, df 49), as in basquiat's v3 suite
    });
    it('produces many distinct robots (no collisions beyond birthday odds in 2,000 ids)', () => {
      const keys = new Set(Array.from({ length: 2000 }, (_, i) => robotForId(`u${i}`).key));
      const R = reachableCombinations(kit);
      expect(keys.size).toBeGreaterThan(R * (1 - Math.exp(-2000 / R)) - 20);
    });
  });

  describe('crew mode (Proposed)', () => {
    it('one model shares head + base colorway; one role shares eyes + antenna', () => {
      const roles = ['designer', 'builder', 'reviewer', 'tester'];
      const a = roles.map((r) => pickForCrew('model-a', r));
      expect(new Set(a.map((p) => `${p.head}.${p.colorway}`)).size).toBe(1);
      const b = ['model-a', 'model-b', 'model-c'].map((m) => pickForCrew(m, 'builder'));
      expect(new Set(b.map((p) => `${p.eyes}.${p.antenna}`)).size).toBe(1);
    });
    it('is deterministic and case/whitespace-insensitive for model and role names', () => {
      expect(pickForCrew(' Model-A ', 'Builder')).toEqual(pickForCrew('model-a', 'builder'));
    });
  });

  describe('kit manifest', () => {
    it('lists real parts, no duplicates, at least 6 per face slot and 4 bodies', () => {
      for (const [sl, list] of Object.entries(PARTS)) {
        expect(new Set(list.map((p) => p.id)).size, sl).toBe(list.length);
        expect(list.length).toBeGreaterThanOrEqual(sl === 'body' ? 4 : 6);
      }
    });
  });

  if (kit.likenessGuard) describe('likeness guard', () => {
    const g = kit.likenessGuard!;
    it('no reachable robot pairs a gray colorway with a visor (exhaustive eyes x colorway)', () => {
      PARTS.eyes.forEach((_, e) => COLORWAYS.forEach((_, c) => {
        const r = resolve(kit, { head: 0, eyes: e, mouth: 0, antenna: 0, body: 0, colorway: c });
        expect(isVisor(kit, r.parts.eyes) && g.grayColorways.includes(r.colorway.id), `${r.parts.eyes.id}/${r.colorway.id}`).toBe(false);
      }));
    });
    it('20,000 hashed ids never land on gray + visor, and the guard is deterministic', () => {
      for (let i = 0; i < 20000; i++) {
        const r = robotForId(`g${i}`);
        expect(isVisor(kit, r.parts.eyes) && g.grayColorways.includes(r.colorway.id)).toBe(false);
      }
      expect(robotForId('g42').key).toBe(robotForId('g42').key);
    });
    it('every banned visor head + antenna pair is unreachable on every colorway', () => {
      const pairs = g.visorBannedPairs ?? g.visorTallHeads!.flatMap((head) => g.visorBallAntennas!.map((antenna) => ({ head, antenna })));
      expect(pairs.length).toBeGreaterThan(0);
      for (const b of pairs) {
        const h = PARTS.head.findIndex((p) => p.id === b.head);
        if (h < 0) continue;
        PARTS.eyes.forEach((_, e) => PARTS.antenna.forEach((_, a) => COLORWAYS.forEach((_, c) => {
          const r = resolve(kit, { head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: c });
          expect(isVisor(kit, r.parts.eyes) && r.parts.antenna.id === b.antenna).toBe(false);
        })));
      }
    });
  });

  it('no part is named or shaped as a cigar', () => {
    for (const p of kit.all) expect(p.id + p.name).not.toMatch(/cigar|bender/i);
  });
});

describe('kit v1 is immutable (basquiat fixtures)', () => {
  const v1 = getKit('v1', { includeDrafts: true })!;
  it('every v1 part file is byte-identical to the frozen manifest', () => {
    const m = JSON.parse(readFileSync('tests/fixtures/v1-parts.sha256.json', 'utf8')) as Record<string, string>;
    expect(Object.keys(m).length).toBe(36);
    for (const [f, h] of Object.entries(m)) expect(sha(readFileSync(f)), f).toBe(h);
  });
  it('later kits keep the v1 colorways first, in order, values unchanged', () => {
    for (const k of KITS.filter((k) => k.version > 1)) expect(k.colorways.slice(0, v1.colorways.length)).toEqual(v1.colorways);
  });
});
