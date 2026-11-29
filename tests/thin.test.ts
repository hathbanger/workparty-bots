// Ported from basquiat's generator tests/thin.test.ts (snapshot 2026-11-29 10:52 MST). Kit v2 drawing at 35% line weight
// with the light fix. Port changes: palette-only checks kit v2's palette (base + kit additions); our generator takes the kit first (robotForId(kit, id)); v3 is not on main, so the
// "unchanged" check covers v1 and v2; composeThin is also checked against what kit v5 draws.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { compose, robotForId, svgForId } from '../src/generator';
import { getKit } from '../src/kits';
import { draw } from '../src/render';
import { composeThin } from '../src/styles/thin';

const K = (v: number) => getKit(`v${v}`, { includeDrafts: true })!;
const IDS = Array.from({ length: 120 }, (_, i) => `agent-${(i * 7919).toString(16).padStart(6, '0')}`).concat(['basquiat', 'datboi', 'orbit-orbit-59']);
const noWidths = (s: string) => s.replace(/ stroke-width="[\d.]+"/g, '').replace(' data-style="thin"', '');

describe('v2 thin', () => {
  it('leaves v1/v2 output byte-identical', () => {
    for (const kit of [1, 2]) for (const id of IDS.slice(0, 40)) {
      const before = svgForId(K(kit), id, { background: true });
      composeThin(robotForId(K(kit), id)); composeThin(robotForId(K(kit), id), { mode: 'avatar', size: 48 });
      expect(compose(robotForId(K(kit), id), { background: true })).toBe(before);
    }
  });
  it('changes only stroke widths, never adds an outfit, and is palette-only', () => {
    for (const id of IDS) for (const mode of ['full', 'avatar'] as const) {
      const r = robotForId(K(2), id), a = compose(r, { mode }), t = composeThin(r, { mode });
      expect(t).toBe(composeThin(robotForId(K(2), id), { mode }));
      expect(noWidths(t)).toBe(noWidths(a));
      for (const [hex] of t.matchAll(/#[0-9A-Fa-f]{6}/g)) expect(K(2).paletteHex.has(hex.toUpperCase()), hex).toBe(true);
    }
  });
  const tubeGrow: string[] = [];
  it('every ink stroke gets thinner or stays, with floors so nothing disappears', () => {
    for (const id of IDS) {
      const r = robotForId(K(2), id), a = [...compose(r).matchAll(/<[a-z]+\b[^>]*>/g)].map((m) => m[0]), t = [...composeThin(r).matchAll(/<[a-z]+\b[^>]*>/g)].map((m) => m[0]);
      expect(t.length).toBe(a.length);
      let thinner = 0;
      a.forEach((tagA, i) => {
        const wa = Number(tagA.match(/stroke-width="([\d.]+)"/)?.[1] ?? NaN), wt = Number(t[i].match(/stroke-width="([\d.]+)"/)?.[1] ?? NaN);
        if (!tagA.includes('stroke="#111018"') || Number.isNaN(wa)) return;
        // ink tubes (an ink stroke under a same-path colored core) keep a 1.4-unit ink edge, which can exceed a very thin original edge
        const core = Number(t[i + 1]?.match(/stroke-width="([\d.]+)"/)?.[1] ?? NaN);
        if (wt > wa) { expect(wt).toBeCloseTo(core + 2.8, 5); tubeGrow.push(`${id} ${wa}->${wt}`); }
        else expect(wt).toBeLessThanOrEqual(wa);
        expect(wt).toBeGreaterThanOrEqual(Math.min(wa, 0.9));
        if (wt < wa) thinner++;
      });
      expect(thinner).toBeGreaterThan(5);
    }
    // basquiat's PORTING note: the ball-tall stalk grows on 14 of these 123 robots, nothing else grows
    expect(new Set(tubeGrow.map((s) => s.split(' ')[0])).size).toBe(14);
    if (process.env.THIN_REPORT) writeFileSync(process.env.THIN_REPORT, JSON.stringify(tubeGrow));
  });
  it('kit v5 draws exactly composeThin of the kit v2 robot (apart from the root data-kit)', () => {
    for (const id of IDS) for (const o of [{}, { mode: 'avatar' as const, size: 48 }, { background: true }]) {
      expect(draw(robotForId(K(5), id), o).replace(' data-kit="5"', ' data-kit="2"')).toBe(composeThin(robotForId(K(2), id), o));
    }
  });
});
