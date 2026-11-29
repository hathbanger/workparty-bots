// Ported from basquiat's reference suite (generator/tests/mob.test.ts, snapshot 2026-11-29 09:33 MST). The mob style is
// kit v4 here: robots come from kit v4 (= the kit v3 robot for the same id). Adaptations are marked 'port:'.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { compose, robotForId as robotForIdK, svgForId as svgForIdK } from '../src/generator';
import { getKit, type Kit } from '../src/kits';
import { composeMob, mobPick, MOB_BALL_ANTENNAS, MOB_GRAY, MOB_ROUNDED, NO_CIGAR_HEADS } from '../src/styles/mob';

// port: our generator takes the kit first; basquiat's robotForId(id, kit = 3) and svgForId(id, opts, kit)
const KIT = (v: number): Kit => getKit(`v${v}`, { includeDrafts: true })!;
const robotForId = (id: string, kit = 4) => robotForIdK(KIT(kit), id);
const svgForId = (id: string, opts: Parameters<typeof svgForIdK>[2], kit: number) => svgForIdK(KIT(kit), id, opts);
const PALETTE_HEX = KIT(4).paletteHex; // port: kit v4's palette (= kit v3's)

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const IDS = Array.from({ length: 400 }, (_, i) => `agent-${(i * 7919).toString(16).padStart(6, '0')}`).concat(['orbit-orbit-59', 'datboi', 'basquiat']);

describe('mob style (kit v4)', () => {
  it('leaves unstyled output byte-identical', () => {
    for (const kit of [1, 2, 3]) for (const id of IDS.slice(0, 40)) {
      const before = sha(svgForId(id, { background: true }, kit));
      const r = robotForId(id, kit);
      if (kit === 3) { composeMob(r); composeMob(r, { mode: 'avatar', size: 48 }); composeMob(robotForId(id)); }
      expect(sha(compose(r, { background: true }))).toBe(before);
    }
  });
  it('is deterministic and palette-only', () => {
    for (const id of IDS.slice(0, 120)) for (const mode of ['full', 'avatar'] as const) {
      const a = composeMob(robotForId(id), { mode });
      expect(a).toBe(composeMob(robotForId(id), { mode }));
      expect(a).not.toMatch(/@[A-Za-z]|undefined|<text|<image|gradient|pattern|filter/i);
      for (const [hex] of a.matchAll(/#[0-9A-Fa-f]{6}/g)) expect(PALETTE_HEX.has(hex.toUpperCase()), `${id} ${hex}`).toBe(true);
    }
  });
  it('follows the likeness rules', () => {
    for (const id of IDS) {
      const r = robotForId(id), p = mobPick(r), gray = MOB_GRAY.includes(r.colorway.id);
      if (gray && MOB_ROUNDED.includes(r.parts.head.id)) expect(MOB_BALL_ANTENNAS).not.toContain(p.antenna.id);
      if (p.prop === 'cigar') { expect(gray).toBe(false); expect(r.parts.eyes.id.startsWith('visor-')).toBe(false); expect(NO_CIGAR_HEADS).not.toContain(r.parts.head.id); }
    }
    expect(mobPick(robotForId('orbit-orbit-59')).antenna.id).toBe('spring-coil');
  });
});

describe('mob line weight (kit v4)', () => {
  const strip = (s: string) => s.replace(/ stroke-width="[\d.]+"/g, '');
  it('35% is the default; every weight (with or without the light fix) changes only stroke widths, with floors; lighter weights change only stroke widths, with floors', () => {
    for (const id of IDS.slice(0, 60)) for (const mode of ['full', 'avatar'] as const) {
      const r = robotForId(id), base = composeMob(r, { mode, weight: 1 });
      expect(composeMob(r, { mode })).toBe(composeMob(r, { mode, weight: 0.35 }));
      for (const w of [0.7, 0.5, 0.35]) {
        const t = composeMob(r, { mode, weight: w });
        expect(strip(t)).toBe(strip(base));
        expect(strip(composeMob(r, { mode, weight: w, lightFix: false }))).toBe(strip(base));
        for (const m of t.matchAll(/stroke="#111018"[^>]*?stroke-width="([\d.]+)"|stroke-width="([\d.]+)"[^>]*?stroke="#111018"/g)) expect(Number(m[1] ?? m[2])).toBeGreaterThanOrEqual(0.9);
      }
    }
  });
});
