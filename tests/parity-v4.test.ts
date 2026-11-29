// Parity gate for kit v4 (the mob style): every robot is drawn by basquiat's reference mob layer
// (reference/basquiat-v3/src/styles/mob.ts over his kit v3 generator, a read-only snapshot) and by ours (kit v4 through
// src/render.ts draw()), and the SVG bytes must be identical. The one expected difference is the root data-kit
// attribute ("4" here, "3" in the reference, whose mob layer draws kit v3 robots); it is normalized before comparing.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import * as REF from '../reference/basquiat-v3/src/generator';
import { composeMob as refMob, mobPick as refPick } from '../reference/basquiat-v3/src/styles/mob';
import { pickForId, resolve, robotForCrew, robotForId, robotsForGroup, type Pick } from '../src/generator';
import { getKit } from '../src/kits';
import { draw } from '../src/render';
import { composeMob, mobPick, MOB_BALL_ANTENNAS, MOB_GRAY, MOB_ROUNDED } from '../src/styles/mob';
import * as REFLOOK from '../reference/basquiat-v3/src/styles/archetypes';
import { LOOK_IDS } from '../src/kit-source';
import { SEED, mulberry32, rng } from './seed';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const V3 = getKit('v3', { includeDrafts: true })!, V4 = getKit('v4', { includeDrafts: true })!;
const norm = (s: string) => s.replace(/^(<svg [^>]*?) data-kit="4"/, '$1 data-kit="3"');
const FIXED_IDS = (() => {
  const r = mulberry32(0x40b);
  const chars = Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:.@ é🤖ß/');
  const ids = ['andrew', 'basquiat', 'datboi', 'quincy', 'orbit-orbit-59', 'ember-patch-24', 'agent-8e0da9', 'agent-000061', 'tap:0xb2f38b95', '', 'café', '🤖🤖🤖', 'x'.repeat(256)];
  while (ids.length < 1000) ids.push(Array.from({ length: 1 + Math.floor(r() * 40) }, () => chars[Math.floor(r() * chars.length)]).join(''));
  return ids;
})();
const HELDOUT_IDS = (() => { const r = rng(4, 'parity-mob'); return Array.from({ length: 300 }, () => r.id()); })();
// what the API serves (kit defaults: 35% weight, light fix on) plus the reference's other weights
const OPTS = [{}, { mode: 'avatar' as const }, { mode: 'avatar' as const, size: 48, background: true }, { size: 512, background: true }];
const WEIGHTS = [{ weight: 1 }, { weight: 0.5 }, { weight: 0.35, lightFix: false }];
function checker() {
  let compared = 0; const bad: string[] = [];
  return {
    eq(ours: string, ref: string, what: string) { compared++; if (norm(ours) !== ref) bad.push(`${what}\n  ours ${sha(ours).slice(0, 12)} ref ${sha(ref).slice(0, 12)}`); },
    done(min: number) { expect(bad, `${bad.length} mismatches of ${compared} (SEED=${SEED})\n${bad.slice(0, 20).join('\n')}`).toEqual([]); expect(compared).toBeGreaterThanOrEqual(min); return compared; },
  };
}
let TOTAL = 0;

// The mob drawing is the 'boss' look (draw(robot, { look: 'boss' })); the default look is kits/v4 style.defaultLook.
describe('kit v4 · byte parity with the reference mob layer', () => {
  it('kit v4 is kit v3\'s robot for every id: same pick and key', () => {
    for (const id of FIXED_IDS) { expect(pickForId(V4, id), id).toEqual(pickForId(V3, id)); expect(robotForId(V4, id).key, id).toBe(robotForId(V3, id).key); }
  });
  it('1,000 fixed IDs x 4 crops at the kit defaults, plus 3 other weights on 200 of them: same mob pick and SVG bytes', () => {
    const c = checker();
    for (const [i, id] of FIXED_IDS.entries()) {
      const ours = robotForId(V4, id), ref = REF.robotForId(id, 3);
      const a = mobPick(ours), b = refPick(ref);
      expect({ ...a, antenna: a.antenna.id, hat: a.hat?.id }, id).toEqual({ ...b, antenna: b.antenna.id, hat: b.hat?.id });
      for (const o of OPTS) c.eq(draw(ours, { ...o, look: 'boss' }), refMob(ref, o), `id=${JSON.stringify(id)} ${JSON.stringify(o)}`);
      if (i < 200) for (const w of WEIGHTS) c.eq(composeMob(ours, { mode: 'avatar', ...w }), refMob(ref, { mode: 'avatar', ...w }), `id=${JSON.stringify(id)} ${JSON.stringify(w)}`);
    }
    TOTAL += c.done(FIXED_IDS.length * OPTS.length + 200 * WEIGHTS.length);
  });
  it('300 held-out IDs from this run\'s SEED x every ?mood= (and an unknown one) x 2 crops', () => {
    const c = checker(), moods = [undefined, ...V3.extras!.moods.map((m) => m.id), 'not-a-mood'];
    for (const id of HELDOUT_IDS) for (const mood of moods) {
      const ours = robotForId(V4, id, { mood }), ref = REF.robotForId(id, 3, { mood });
      for (const o of OPTS.slice(0, 2)) c.eq(draw(ours, { ...o, look: 'boss' }), refMob(ref, o), `held-out id=${JSON.stringify(id)} mood=${mood} ${JSON.stringify(o)} SEED=${SEED}`);
    }
    TOTAL += c.done(HELDOUT_IDS.length * moods.length * 2);
  });
  it('crew mode (300) and group mode (60 groups)', () => {
    const c = checker(), r = mulberry32(0xc4e);
    const models = ['atlas-large', 'orca-7', 'GPT', ' Mixed Case ', 'é🤖'], roles = ['designer', 'builder', 'reviewer', ''];
    for (let i = 0; i < 300; i++) {
      const m = models[i % models.length], ro = roles[Math.floor(i / models.length) % roles.length], member = String(Math.floor(r() * 1000));
      c.eq(draw(robotForCrew(V4, m, ro, member), { mode: 'avatar', look: 'boss' }), refMob(REF.robotForCrew(m, ro, member, 3), { mode: 'avatar' }), `crew ${m}|${ro}|${member}`);
    }
    for (let g = 0; g < 60; g++) {
      const ids = Array.from({ length: 1 + Math.floor(r() * 30) }, () => FIXED_IDS[Math.floor(r() * FIXED_IDS.length)]);
      const ours = robotsForGroup(V4, ids), ref = REF.robotsForGroup(ids, 3);
      ours.forEach((rb, i) => c.eq(draw(rb, { look: 'boss' }), refMob(ref[i]), `group#${g} ${JSON.stringify(ids[i])}`));
    }
    TOTAL += c.done(360);
  });
  it('every head x proportion x accessory (16x5x12) cycling eyes, bodies, moods, decals and colorways (all 21, so every gray x rounded head), both crops', () => {
    const c = checker(), X = V3.extras!, P = V3.proportions!.length, A = X.accessories.length + 1, D = X.decals.length;
    let i = 0;
    for (let h = 0; h < V3.parts.head.length; h++) for (let pr = 0; pr < P; pr++) for (let ac = 0; ac < A; ac++) {
      const pick: Pick = { head: h, proportion: pr, accessory: ac, eyes: i % 8, mouth: (i * 3) % 8, antenna: (i * 5) % 8, body: i % 4, colorway: (i * 7) % 21,
        mood: i % 8, decalCount: i % 4, decalA: (i * 3) % D, decalB: (i * 5) % (D - 1), panel: (i * 13) % 100 };
      const ours = resolve(V4, pick), ref = REF.resolve(pick, 3);
      for (const o of OPTS.slice(0, 2)) c.eq(draw(ours, { ...o, look: 'boss' }), refMob(ref, o), `sweep ${JSON.stringify(pick)} ${JSON.stringify(o)}`);
      i++;
    }
    TOTAL += c.done(V3.parts.head.length * P * A * 2);
  });
  it('reports the total', () => {
    console.log(`[parity-v4] ${TOTAL} mob renderings compared byte-for-byte against the reference (SEED=${SEED})`);
    expect(TOTAL).toBeGreaterThan(0);
  });
});

// The looks layer (basquiat's src/styles/archetypes.ts): every look, sealed or not, both crops, must match the reference
// composeLook at the kit's weight and light fix. One deliberate difference: our Plain look keeps the kit v4 anti-Bender
// rule, and basquiat's Plain draws the raw v3 antenna. So a Plain robot may differ only when the rule fires (gray
// colorway, rounded head, round-tip antenna), and then the only change is the antenna.
describe('kit v4 · looks: byte parity with the reference archetypes layer', () => {
  const LOOK_IDS_REF = REFLOOK.ARCH_ORDER;
  it('the look list and order match the reference', () => {
    expect([...LOOK_IDS]).toEqual(LOOK_IDS_REF);
  });
  it('400 fixed + 100 held-out IDs x 8 looks x seal on/off x 2 crops (Plain: identical unless the anti-Bender rule fires)', () => {
    const c = checker(); let plainFired = 0, plainSame = 0;
    const ids = [...FIXED_IDS.slice(0, 400), ...HELDOUT_IDS.slice(0, 100)];
    for (const id of ids) {
      const ours = robotForId(V4, id), ref = REF.robotForId(id, 3);
      const fires = MOB_GRAY.includes(ours.colorway.id) && MOB_ROUNDED.includes(ours.parts.head.id) && MOB_BALL_ANTENNAS.includes(ours.parts.antenna.id);
      for (const look of LOOK_IDS) for (const seal of [false, true]) for (const o of OPTS.slice(0, 2)) {
        const a = draw(ours, { ...o, look, seal }), b = REFLOOK.composeLook(ref, null, { ...o, archetype: look, verified: seal, weight: 0.35, lightFix: true });
        if (look === 'plain' && fires) {
          if (norm(a) === b) plainSame++; else plainFired++;
          // the only change is the antenna: the reference Plain pick with the reference's own anti-Bender antenna
          // (mobPick's) swapped in gives exactly our bytes
          const pick = { ...REFLOOK.lookPick(ref, 'plain', seal), antenna: refPick(ref).antenna };
          c.eq(a, refMob(ref, { ...o, pick, weight: 0.35, lightFix: true }), `plain+antiBender id=${JSON.stringify(id)} seal=${seal} ${JSON.stringify(o)}`);
          continue;
        }
        c.eq(a, b, `look=${look} seal=${seal} id=${JSON.stringify(id)} ${JSON.stringify(o)} SEED=${SEED}`);
      }
    }
    expect(plainFired + plainSame).toBeGreaterThan(0);
    TOTAL += c.done(ids.length * 8 * 2 * 2);
    console.log(`[parity-v4] looks: ${plainFired} Plain renders differ by the anti-Bender antenna, ${plainSame} rule hits render the same (antenna hidden)`);
  });
  it('the default (no ?look=) is the kit\'s style.defaultLook', () => {
    for (const id of FIXED_IDS.slice(0, 50)) { const r = robotForId(V4, id); expect(draw(r)).toBe(draw(r, { look: V4.style!.defaultLook })); }
  });
});
