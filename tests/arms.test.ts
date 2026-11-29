// Ported from basquiat's reference suite (generator/tests/arms.test.ts, snapshot 2026-11-29 10:10 MST). The mob style is
// kit v4 here: robots come from kit v4 (= the kit v3 robot for the same id). Adaptations are marked 'port:'.
// mob arm types: deterministic, palette-only, no clamp hands, v1/v2/v3 untouched, avatar crop unchanged.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path'; // port: tmpdir instead of /tmp
import { compose, robotForId as robotForIdK, svgForId as svgForIdK } from '../src/generator';
import { getKit, type Kit } from '../src/kits';
import { ARMS, ARM_TABLE } from '../src/styles/arms';
import { composeMob, mobPick, NO_CIGAR_HEADS, MOB_GRAY } from '../src/styles/mob';

// port: our generator takes the kit first; basquiat's robotForId(id, kit = 3) and svgForId(id, opts, kit)
const KIT = (v: number): Kit => getKit(`v${v}`, { includeDrafts: true })!;
const robotForId = (id: string, kit = 4) => robotForIdK(KIT(kit), id);
const svgForId = (id: string, opts: Parameters<typeof svgForIdK>[2], kit: number) => svgForIdK(KIT(kit), id, opts);
const PALETTE_HEX = KIT(4).paletteHex; // port: kit v4's palette (= kit v3's)

const IDS = Array.from({ length: 600 }, (_, i) => `agent-${(i * 7919).toString(16).padStart(6, '0')}`).concat(['orbit-orbit-59', 'datboi', 'basquiat']);
const HANDS_OK = new Set(['mitt', 'three', 'claw', 'point', 'cigar']);

describe('mob arms (kit v4)', () => {
  it('has the v3 arms plus 10 new types, all reachable from the pick table', () => {
    expect(ARMS[0].id).toBe('stock');
    expect(ARMS.length).toBe(11);
    expect(new Set(ARM_TABLE.map((i) => ARMS[i].id)).size).toBe(11);
    for (const a of ARMS) for (const h of a.hands) expect(HANDS_OK.has(h)).toBe(true);
    expect(JSON.stringify(ARMS)).not.toMatch(/clamp|pincer|donbot|joey|bender/i);
  });
  it('picks arms and hands deterministically and every type shows up', () => {
    const seen = new Map<string, number>();
    for (const id of IDS) {
      const p = mobPick(robotForId(id));
      expect(mobPick(robotForId(id))).toEqual(p);
      seen.set(p.arms, (seen.get(p.arms) ?? 0) + 1);
      const r = robotForId(id), cigarOk = !MOB_GRAY.includes(r.colorway.id) && !NO_CIGAR_HEADS.includes(r.parts.head.id);
      if (p.hands.includes('cigar')) { expect(cigarOk).toBe(true); expect(p.prop).not.toBe('cigar'); }
    }
    expect(seen.size).toBe(11);
    writeFileSync(join(tmpdir(), 'arms-dist.json'), JSON.stringify(Object.fromEntries(seen)));
  });
  it('every arm type renders palette-only, for each body', () => {
    for (const a of ARMS) for (const id of IDS.slice(0, 40)) {
      const s = composeMob(robotForId(id), { arms: a.id });
      expect(s).toBe(composeMob(robotForId(id), { arms: a.id }));
      expect(s).not.toMatch(/@[A-Za-z]|undefined|NaN|<text|<image|gradient|pattern/i);
      for (const [hex] of s.matchAll(/#[0-9A-Fa-f]{6}/g)) expect(PALETTE_HEX.has(hex.toUpperCase()), `${a.id} ${id} ${hex}`).toBe(true);
      if (['crossed', 'hip', 'pockets'].includes(a.id)) expect(s).toContain('data-slot="mob-arms"');
    }
  });
  it('does not change the avatar crop', () => {
    for (const a of ARMS) for (const id of IDS.slice(0, 40)) expect(composeMob(robotForId(id), { mode: 'avatar', size: 48, arms: a.id })).toBe(composeMob(robotForId(id), { mode: 'avatar', size: 48, arms: 'stock' }));
  });
  it('leaves v1/v2/v3 output byte-identical', () => {
    for (const kit of [1, 2, 3]) for (const id of IDS.slice(0, 30)) {
      const before = svgForId(id, { background: true }, kit);
      if (kit === 3) for (const a of ARMS) composeMob(robotForId(id), { arms: a.id }); // port: robotForId defaults to kit 4
      expect(compose(robotForId(id, kit), { background: true })).toBe(before);
    }
  });
  it('dumps a cigar-hand example for review', () => {
    const BIG = Array.from({ length: 6000 }, (_, i) => `agent-${(i * 104729).toString(16).padStart(6, '0')}`);
    const hip = BIG.filter((id) => mobPick(robotForId(id)).arms === 'hip');
    const ex = BIG.find((id) => mobPick(robotForId(id)).hands.includes('cigar'));
    writeFileSync(join(tmpdir(), 'arms-cigar.json'), JSON.stringify({ hip: hip.length, hipCigarOk: hip.filter((id) => { const r = robotForId(id); return !MOB_GRAY.includes(r.colorway.id) && !NO_CIGAR_HEADS.includes(r.parts.head.id); }).length, ex, pick: ex && mobPick(robotForId(ex)) }));
    expect(ex).toBeTruthy();
  });
});
