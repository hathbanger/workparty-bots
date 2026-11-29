// Gate 3: the same input always gives the same, byte-identical robot.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pickForCrew, pickForId, svgForId, robotForId, totalCombinations } from '../src/generator';
import { COLORWAYS } from '../src/kit';
import { PARTS } from '../src/parts';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const golden = JSON.parse(readFileSync('tests/fixtures/golden.json', 'utf8')) as { id: string; key: string; sha256: string }[];

describe('determinism', () => {
  it('same id gives byte-identical SVG (1,000 ids, full and avatar)', () => {
    for (let i = 0; i < 1000; i++) {
      const id = `agent-${i}-${(i * 2654435761) >>> 0}`;
      expect(svgForId(id)).toBe(svgForId(id));
      expect(svgForId(id, { mode: 'avatar', size: 32 })).toBe(svgForId(id, { mode: 'avatar', size: 32 }));
    }
  });
  it('matches the frozen golden fixtures (kit v1)', () => {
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
    const s = svgForId('x');
    expect(s).not.toMatch(/\sid="/);
    expect(s).not.toMatch(/\d{10,}/);
  });
});

describe('hash-to-slot mapping', () => {
  it('spreads 24,000 ids roughly evenly across every part and colorway', () => {
    const N = 24000;
    const counts: Record<string, number[]> = { head: [], eyes: [], mouth: [], antenna: [], body: [], colorway: [] };
    const sizes: Record<string, number> = { head: PARTS.head.length, eyes: PARTS.eyes.length, mouth: PARTS.mouth.length, antenna: PARTS.antenna.length, body: PARTS.body.length, colorway: COLORWAYS.length };
    for (const k of Object.keys(counts)) counts[k] = Array(sizes[k]).fill(0);
    for (let i = 0; i < N; i++) { const p = pickForId(`id:${i}`); for (const k of Object.keys(counts)) counts[k][(p as any)[k]]++; }
    for (const [k, arr] of Object.entries(counts)) for (const c of arr) {
      const expected = N / arr.length;
      expect(Math.abs(c - expected) / expected, `${k}`).toBeLessThan(0.1);
    }
  });
  it('slots are independent (head choice does not predict eyes)', () => {
    const N = 16000, h = PARTS.head.length, e = PARTS.eyes.length;
    const m = Array.from({ length: h }, () => Array(e).fill(0));
    for (let i = 0; i < N; i++) { const p = pickForId(`ind:${i}`); m[p.head][p.eyes]++; }
    let chi = 0; const exp = N / (h * e);
    for (const row of m) for (const c of row) chi += (c - exp) ** 2 / exp;
    expect(chi).toBeLessThan(110); // df = 49, p ~ 1e-6 cutoff
  });
  it('produces many distinct robots (no collisions beyond birthday odds in 2,000 ids)', () => {
    const keys = new Set(Array.from({ length: 2000 }, (_, i) => robotForId(`u${i}`).key));
    const expectedUnique = totalCombinations() * (1 - Math.exp(-2000 / totalCombinations()));
    expect(keys.size).toBeGreaterThan(expectedUnique - 20);
  });
});

describe('crew mode (Proposed)', () => {
  it('one model shares head + colorway; one role shares eyes + antenna', () => {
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
