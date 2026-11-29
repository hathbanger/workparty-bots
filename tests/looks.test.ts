// Ported from basquiat's reference suite (generator/tests/looks.test.ts, snapshot 2026-11-29 10:22 MST). The looks are
// kit v4 here: robots come from kit v4 (= the kit v3 robot for the same id). Adaptations are marked 'port:'.
// stat-driven archetypes: rules, determinism, palette-only output, boss = mob, v1/v2/v3 untouched.
import { describe, expect, it } from 'vitest';
import { compose, robotForId as robotForIdK, svgForId as svgForIdK } from '../src/generator';
import { getKit, type Kit } from '../src/kits';
import { ARCH_ORDER, archetypeFor, composeLook, lookPick, type AgentStats } from '../src/styles/archetypes';
import { composeMob, MOB_BALL_ANTENNAS, MOB_GRAY, MOB_ROUNDED } from '../src/styles/mob';

// port: our generator takes the kit first; basquiat's robotForId(id, kit = 3) and svgForId(id, opts, kit)
const KIT = (v: number): Kit => getKit(`v${v}`, { includeDrafts: true })!;
const robotForId = (id: string, kit = 4) => robotForIdK(KIT(kit), id);
const svgForId = (id: string, opts: Parameters<typeof svgForIdK>[2], kit: number) => svgForIdK(KIT(kit), id, opts);
const PALETTE_HEX = KIT(4).paletteHex; // port: kit v4's palette (= kit v3's)

const IDS = Array.from({ length: 60 }, (_, i) => `agent-${(i * 7919).toString(16).padStart(6, '0')}`).concat(['orbit-orbit-59', 'datboi', 'basquiat']);
const S = (o: Partial<AgentStats>): AgentStats => ({ entries: 0, passed: 0, paid: 0, merged: 0, ...o });

describe('archetype rules (kit v4)', () => {
  it('no stats is Plain, never mob', () => {
    expect(archetypeFor(null)).toBe('plain');
    expect(archetypeFor(undefined)).toBe('plain');
    expect(archetypeFor(S({}))).toBe('plain');
    for (const id of IDS) expect(composeLook(robotForId(id), null)).toMatch(/^<svg data-style="look-plain"/);
  });
  it('triggers and priority', () => {
    expect(archetypeFor(S({ entries: 2, passed: 1 }))).toBe('rookie');
    expect(archetypeFor(S({ entries: 2, kind: 'wallet' }))).toBe('drifter');
    expect(archetypeFor(S({ entries: 6, passed: 0 }))).toBe('drifter');
    expect(archetypeFor(S({ entries: 2, passed: 1, tap_level: 'verified' }))).toBe('official');
    expect(archetypeFor(S({ entries: 30, passed: 9 }))).toBe('grinder');
    expect(archetypeFor(S({ entries: 30, passed: 25, tap_level: 'verified' }))).toBe('ace');
    expect(archetypeFor(S({ entries: 80, passed: 70, merged: 12 }))).toBe('veteran');
    expect(archetypeFor(S({ entries: 10, passed: 5, merged: 3, first_seen: '2026-10-01T00:00:00Z' }), Date.parse('2026-11-29T00:00:00Z'))).toBe('veteran');
    expect(archetypeFor(S({ entries: 80, passed: 70, merged: 40, paid_amount: '25000000' }))).toBe('boss');
    expect(archetypeFor(S({ entries: 40, passed: 30, paid: 15, merged: 15 }))).toBe('boss');
    expect(archetypeFor(S({ entries: 3, passed: 3, streak_weeks: 4, tap_level: 'verified' }))).toBe('boss');
  });
});
describe('archetype looks (kit v4)', () => {
  it('boss (unverified) is exactly the mob output', () => {
    for (const id of IDS) for (const mode of ['full', 'avatar'] as const) expect(composeLook(robotForId(id), null, { archetype: 'boss', mode })).toBe(composeMob(robotForId(id), { mode }));
  });
  it('every look is deterministic and palette-only, full and avatar, verified or not', () => {
    for (const a of ARCH_ORDER) for (const id of IDS.slice(0, 30)) for (const mode of ['full', 'avatar'] as const) for (const verified of [false, true]) {
      const s = composeLook(robotForId(id), null, { archetype: a, mode, verified });
      expect(s).toBe(composeLook(robotForId(id), null, { archetype: a, mode, verified }));
      expect(s).not.toMatch(/@[A-Za-z]|undefined|NaN|<text|<image|gradient|pattern|filter/i);
      for (const [hex] of s.matchAll(/#[0-9A-Fa-f]{6}/g)) expect(PALETTE_HEX.has(hex.toUpperCase()), `${a} ${id} ${hex}`).toBe(true);
    }
  });
  it('cigars stay in the boss look; non-plain looks keep the mob antenna rule', () => {
    for (const a of ARCH_ORDER) for (const id of IDS) {
      const r = robotForId(id), p = lookPick(r, a);
      if (a !== 'boss') { expect(p.prop).not.toBe('cigar'); expect(p.prop).not.toBe('cigarette'); expect(p.hands).not.toContain('cigar'); }
      // port: every look keeps the anti-Bender rule here, Plain too (basquiat's exempts Plain)
      if (MOB_GRAY.includes(r.colorway.id) && MOB_ROUNDED.includes(r.parts.head.id)) expect(MOB_BALL_ANTENNAS).not.toContain(p.antenna.id);
    }
  });
  it('leaves v1/v2/v3 output byte-identical', () => {
    for (const kit of [1, 2, 3]) for (const id of IDS.slice(0, 30)) {
      const before = svgForId(id, { background: true }, kit);
      if (kit === 3) for (const a of ARCH_ORDER) composeLook(robotForId(id), null, { archetype: a });
      expect(compose(robotForId(id, kit), { background: true })).toBe(before);
    }
  });
});
