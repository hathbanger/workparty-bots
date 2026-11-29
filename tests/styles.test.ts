// Ported from basquiat's reference suite (generator/tests/styles.test.ts, snapshot 2026-11-29 09:33 MST). The cel, poster
// and ink styles are a render layer that is ported but not served (only kit v4's mob style is). 'port:' marks adaptations.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { compose, robotForId as robotForIdK, svgForId as svgForIdK } from '../src/generator';
import { getKit, type Kit } from '../src/kits';
import { composeStyled, STYLE_IDS } from '../src/styles';
import { raster } from './raster';

// port: our generator takes the kit first; basquiat's robotForId(id, kit = 3) and svgForId(id, opts, kit)
const KIT = (v: number): Kit => getKit(`v${v}`, { includeDrafts: true })!;
const robotForId = (id: string, kit = 3) => robotForIdK(KIT(kit), id);
const svgForId = (id: string, opts: Parameters<typeof svgForIdK>[2], kit: number) => svgForIdK(KIT(kit), id, opts);
const PALETTE_HEX = KIT(3).paletteHex; // port: kit v3's palette

const IDS = ['datboi', 'basquiat', 'orbit-orbit-59', 'ember-patch-24', 'nova-parser-92', 'rivet-tide-96', 'juniper-scout-57', 'agent-88e4af', 'cobalt-rivet-84', 'tap:0xd557aa41', 'agent-8e0da9', 'pixel-forge-32'];
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('render styles (ported, not served)', () => {
  it('leaves unstyled v1, v2 and v3 output byte-identical and does not mutate robots', () => {
    for (const kit of [1, 2, 3]) for (const id of IDS) {
      const before = sha(svgForId(id, { background: true }, kit));
      const r = robotForId(id, kit);
      if (kit === 3) for (const s of STYLE_IDS) { composeStyled(r, s); composeStyled(r, s, { mode: 'avatar', size: 48 }); }
      expect(sha(compose(r, { background: true }))).toBe(before);
      expect(sha(svgForId(id, { background: true }, kit))).toBe(before);
    }
  });
  it('is deterministic, palette-only, and renders', () => {
    for (const s of STYLE_IDS) for (const id of IDS) for (const mode of ['full', 'avatar'] as const) {
      const a = composeStyled(robotForId(id), s, { mode }), b = composeStyled(robotForId(id), s, { mode });
      expect(a).toBe(b);
      expect(a).not.toMatch(/@[A-Za-z]/);
      expect(a).not.toMatch(/<text|<image|gradient|pattern/i);
      for (const [hex] of a.matchAll(/#[0-9A-Fa-f]{6}/g)) expect(PALETTE_HEX.has(hex.toUpperCase()), `${s} ${id} ${hex}`).toBe(true);
      const r = raster(a, 64);
      let ink = 0; for (let i = 3; i < r.px.length; i += 4) if (r.px[i] > 0) ink++;
      expect(ink).toBeGreaterThan(400);
    }
  });
  it('the three styles draw differently', () => {
    for (const id of IDS) expect(new Set(STYLE_IDS.map((s) => sha(composeStyled(robotForId(id), s)))).size).toBe(3);
  });
});
