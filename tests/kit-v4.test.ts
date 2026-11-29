// Kit v4 (the mob style kit): its data, defaults and the anti-Bender rule. The rule (a gray, rounded head never gets
// a round-tip antenna) is kit v4 only: kit v3 robots, which v4 draws, are untouched.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as REFARMS from '../reference/basquiat-v3/src/styles/arms';
import { ARMS, ARM_TABLE } from '../src/styles/arms';
import * as REFMOB from '../reference/basquiat-v3/src/styles/mob';
import { compose, resolve, robotForId, type Pick } from '../src/generator';
import { KIT_SOURCES } from '../src/generated/registry';
import { DEFAULT_KIT, deriveStyleKit, getKit, KITS, SERVED_KITS, UI_KIT } from '../src/kits';
import { draw } from '../src/render';
import { ARCH_ORDER, composeLook, lookPick } from '../src/styles/archetypes';
import { LOOK_IDS } from '../src/kit-source';
import { composeMob, mobAntenna, mobPick, MOB_BALL_ANTENNAS, MOB_GRAY, MOB_ROUNDED, NO_CIGAR_HEADS } from '../src/styles/mob';

const V3 = getKit('v3', { includeDrafts: true })!, V4 = getKit('v4', { includeDrafts: true })!;
const v4json = JSON.parse(readFileSync('kits/v4/kit.json', 'utf8'));
const antennaIn = (svg: string) => svg.match(/<g data-slot="antenna" data-part="([^"]+)"/)?.[1] ?? null;

describe('kit v4 data', () => {
  it('is a draft style kit over kit v3: same hash domain, parts, colorways and modifiers; v2 stays the default', () => {
    expect(V4.status).toBe('draft');
    expect(V3.status).toBe('draft'); // on release, v3 must be released with v4 (v4 draws v3's part files)
    expect(V4.base).toBe(V3);
    expect(V4.hashVersion).toBe(3);
    expect(V4.parts).toBe(V3.parts);
    expect(V4.colorways).toBe(V3.colorways);
    expect(V4.extras).toBe(V3.extras);
    expect(DEFAULT_KIT.name).toBe('v2');
    expect(JSON.parse(readFileSync('kits/config.json', 'utf8')).defaultKit).toBe('v2');
    expect(Object.keys(JSON.parse(readFileSync('kits/lock.json', 'utf8')))).toEqual(['v1', 'v2']);
    expect(KITS.map((k) => k.name)).toEqual(['v1', 'v2', 'v3', 'v4']);
    expect(SERVED_KITS.map((k) => k.name)).toEqual(['v1', 'v2']); // drafts are served only with SERVE_DRAFTS (the preview)
    expect(JSON.parse(readFileSync('kits/config.json', 'utf8')).uiKit).toBe('v2');
    expect(UI_KIT.name).toBe('v2');
  });
  it('defaults: line weight 35% with the light fix on, and that is what draw() serves', () => {
    expect(v4json.style.weight).toBe(0.35);
    expect(v4json.style.lightFix).toBe(true);
    expect(V4.style!.weight).toBe(REFMOB.MOB_DEFAULT_WEIGHT);
    let differs = 0;
    for (let i = 0; i < 40; i++) {
      const r = robotForId(V4, `w${i}`), boss = draw(r, { look: 'boss' });
      expect(boss).toBe(composeMob(r, { weight: 0.35, lightFix: true }));
      expect(boss).toBe(composeMob(r));
      if (boss !== composeMob(r, { weight: 0.35, lightFix: false })) differs++;
      expect(boss).not.toBe(composeMob(r, { weight: 1 }));
      expect(draw(r, { look: 'plain' })).toBe(composeLook(r, null, { archetype: 'plain', weight: 0.35, lightFix: true }));
    }
    expect(differs).toBeGreaterThan(10); // the light fix really is on
  });
});

describe('the look switch (kits/v4/kit.json style.defaultLook)', () => {
  it('is "plain" now: no ?look= draws the Plain look (the v3 robot, no outfit), never the mob', () => {
    expect(v4json.style.defaultLook).toBe('plain');
    for (let i = 0; i < 60; i++) {
      const r = robotForId(V4, `sw${i}`);
      expect(draw(r)).toMatch(/^<svg data-style="look-plain"/);
      expect(draw(r)).toBe(draw(r, { look: 'plain' }));
      expect(draw(r, { mode: 'avatar' })).toBe(draw(r, { mode: 'avatar', look: 'plain' }));
    }
  });
  it('flipping that one line to "boss" makes every unlooked robot the mob drawing, byte for byte', () => {
    const src = KIT_SOURCES.find((s) => s.version === 4)!;
    const mobKit = deriveStyleKit(V3, { ...src, style: { ...src.style!, defaultLook: 'boss' } });
    for (let i = 0; i < 60; i++) {
      const r = robotForId(mobKit, `sw${i}`);
      expect(draw(r)).toBe(composeMob(r));
      expect(draw(r, { mode: 'avatar' })).toBe(composeMob(r, { mode: 'avatar' }));
      expect(draw(r, { look: 'plain' })).toBe(draw(robotForId(V4, `sw${i}`)));
    }
  });
  it('rejects an unknown defaultLook at build time', () => {
    const src = KIT_SOURCES.find((s) => s.version === 4)!;
    expect(() => deriveStyleKit(V3, { ...src, style: { ...src.style!, defaultLook: 'gangster' as never } })).toThrow(/defaultLook/);
  });
  it('the look list equals basquiat\'s ARCH_ORDER and only grows', () => {
    expect([...LOOK_IDS]).toEqual(ARCH_ORDER);
    expect(LOOK_IDS.slice(0, 8)).toEqual(['plain', 'rookie', 'drifter', 'official', 'grinder', 'ace', 'veteran', 'boss']);
  });
  it('Plain keeps the anti-Bender rule (a port change: basquiat\'s Plain uses the raw v3 antenna)', () => {
    let hit = 0;
    for (let i = 0; i < 4000 && hit < 30; i++) {
      const r = robotForId(V4, `pb${i}`);
      if (!(MOB_GRAY.includes(r.colorway.id) && MOB_ROUNDED.includes(r.parts.head.id) && MOB_BALL_ANTENNAS.includes(r.parts.antenna.id))) continue;
      hit++;
      expect(MOB_BALL_ANTENNAS).not.toContain(lookPick(r, 'plain').antenna.id);
      for (const look of LOOK_IDS) expect(MOB_BALL_ANTENNAS).not.toContain(lookPick(r, look).antenna.id);
    }
    expect(hit).toBe(30);
  });
  it('the likeness lists equal basquiat\'s mob.ts constants', () => {
    expect(MOB_GRAY).toEqual(REFMOB.MOB_GRAY);
    expect(MOB_ROUNDED).toEqual(REFMOB.MOB_ROUNDED);
    expect(MOB_BALL_ANTENNAS).toEqual(REFMOB.MOB_BALL_ANTENNAS);
    expect(NO_CIGAR_HEADS).toEqual(REFMOB.NO_CIGAR_HEADS);
  });
  it('a style kit with a bad rule list, its own parts or a style-kit base fails the build', () => {
    const src = KIT_SOURCES.find((s) => s.version === 4)!;
    const st = src.style!;
    const bad = (style: object, extra: object = {}) => () => deriveStyleKit(V3, { ...src, style: { ...st, ...style }, ...extra } as never);
    expect(bad({})).not.toThrow();
    expect(bad({ antiBender: { ...st.antiBender, grayColorways: ['nope'] } })).toThrow(/no colorway "nope"/);
    expect(bad({ antiBender: { ...st.antiBender, roundedHeads: ['nope'] } })).toThrow(/no head "nope"/);
    expect(bad({ antiBender: { ...st.antiBender, roundTipAntennas: V3.parts.antenna.map((p) => p.id) } })).toThrow(/every antenna is round-tipped/);
    expect(bad({ id: 'cel' })).toThrow(/unknown style/);
    expect(bad({}, { parts: [{ file: 'kits/v4/parts/head/01-x.svg', source: '' }] })).toThrow(/no part files of its own/);
    expect(() => deriveStyleKit(V4, src)).toThrow(/itself a style kit/);
  });
});

describe('anti-Bender rule (kit v4 only)', () => {
  const ROUND = new Set(MOB_BALL_ANTENNAS);
  const grayIdx = V3.colorways.map((c, i) => [c.id, i] as const).filter(([id]) => MOB_GRAY.includes(id));
  const roundedIdx = V3.parts.head.map((h, i) => [h.id, i] as const).filter(([id]) => MOB_ROUNDED.includes(id));
  it('every gray colorway x rounded head x hashed antenna x eyes, both crops: never a round-tip antenna (pick or drawing)', () => {
    expect(grayIdx.length).toBe(3);
    expect(roundedIdx.length).toBe(11);
    let checked = 0, triggered = 0, drawnBare = 0;
    for (const [, cw] of grayIdx) for (const [, head] of roundedIdx) for (let antenna = 0; antenna < V3.parts.antenna.length; antenna++) for (let eyes = 0; eyes < V3.parts.eyes.length; eyes++) {
      const pick: Pick = { head, eyes, antenna, colorway: cw, mouth: (antenna + eyes) % 8, body: eyes % 4, proportion: antenna % 5, accessory: 0, decalCount: 0, decalA: 0, decalB: 0, mood: eyes % 8, panel: 0 };
      const r = resolve(V4, pick);
      // the v3 likeness guard may move a visor robot to a non-gray colorway; the rule is about what is drawn
      if (!MOB_GRAY.includes(r.colorway.id) || !MOB_ROUNDED.includes(r.parts.head.id)) continue;
      checked++;
      if (ROUND.has(r.parts.antenna.id)) triggered++;
      expect(ROUND.has(mobPick(r).antenna.id), JSON.stringify(pick)).toBe(false);
      expect(ROUND.has(mobAntenna(r).id), JSON.stringify(pick)).toBe(false);
      for (const mode of ['full', 'avatar'] as const) {
        const a = antennaIn(draw(r, { mode }));
        if (a) { drawnBare++; expect(ROUND.has(a), `${JSON.stringify(pick)} ${mode} draws ${a}`).toBe(false); }
      }
    }
    expect(checked).toBeGreaterThan(700); // 3 x 11 x 8 x 8 picks, less the visor robots the v3 guard moves off gray
    expect(triggered).toBeGreaterThan(300); // the hashed v3 antenna was round-tipped this often, so the rule really ran
    expect(drawnBare).toBeGreaterThan(100); // and a bare (hatless) head drew the replacement antenna this often
  });
  it('the replacement is the next non-round-tip antenna in kit v3\'s hash order, and no other robot\'s antenna changes', () => {
    const ant = V3.parts.antenna.map((p) => p.id);
    for (let i = 0; i < 4000; i++) {
      const r = robotForId(V4, `bender-${i}`), a = mobAntenna(r).id;
      const rule = MOB_GRAY.includes(r.colorway.id) && MOB_ROUNDED.includes(r.parts.head.id);
      if (!rule) { expect(a).toBe(r.parts.antenna.id); continue; }
      let k = ant.indexOf(r.parts.antenna.id);
      while (ROUND.has(ant[k])) k = (k + 1) % ant.length;
      expect(a).toBe(ant[k]);
    }
    expect(mobAntenna(robotForId(V4, 'orbit-orbit-59')).id).toBe('spring-coil'); // basquiat's case: marigold bulb on a gray rounded head
  });
  it('is v4 only: the same picks in kit v3 still draw their round-tip antennas', () => {
    let kept = 0;
    const eyes = V3.parts.eyes.findIndex((e) => !e.id.startsWith('visor-')); // visors never wear gray in v3
    for (const [, cw] of grayIdx) for (const [, head] of roundedIdx) for (let antenna = 0; antenna < V3.parts.antenna.length; antenna++) {
      const pick: Pick = { head, eyes, antenna, colorway: cw, mouth: 0, body: 0, proportion: 0, accessory: 0, decalCount: 0, decalA: 0, decalB: 0, mood: 0, panel: 0 };
      const r3 = resolve(V3, pick);
      if (ROUND.has(r3.parts.antenna.id) && MOB_GRAY.includes(r3.colorway.id)) { kept++; expect(antennaIn(compose(r3))).toBe(r3.parts.antenna.id); }
    }
    expect(kept).toBeGreaterThan(50);
  });
});

describe('masks and clip paths stay a render layer (kit v4)', () => {
  it('the part-file ban is unchanged: mask, clipPath and filter are still forbidden in part files, and no part file has one', async () => {
    const { FORBIDDEN_ELEMENTS } = await import('../src/kit');
    for (const el of ['mask', 'clipPath', 'filter']) expect(FORBIDDEN_ELEMENTS).toContain(el);
    for (const k of KITS) for (const p of [...k.all, ...(k.extras?.accessories ?? []), ...(k.extras?.decals ?? [])]) expect(p.source, p.file).not.toMatch(/<(mask|clipPath|filter)\b/);
    expect(KIT_SOURCES.find((s) => s.version === 4)!.parts).toEqual([]); // kit v4 has no part files at all
  });
  it('the mob layer emits its clip paths and masks at render time, with ids derived from the robot (deterministic, no counters)', () => {
    let clip = 0, mask = 0;
    for (let i = 0; i < 200; i++) for (const mode of ['full', 'avatar'] as const) {
      const r = robotForId(V4, `mask-${i}`), a = draw(r, { mode });
      expect(draw(robotForId(V4, `mask-${i}`), { mode })).toBe(a);
      if (a.includes('<clipPath')) clip++;
      if (a.includes('<mask')) mask++;
      for (const [, id] of a.matchAll(/<(?:clipPath|mask) id="([^"]+)"/g)) expect(id).toMatch(/^(wpmob-[cp]-|wpk-[hb]-|wpm-)/);
      // every reference resolves inside the same SVG
      for (const [, id] of a.matchAll(/url\(#([^)]+)\)/g)) expect(a).toContain(`id="${id}"`);
    }
    expect(clip).toBeGreaterThan(300);
    expect(mask).toBeGreaterThan(20);
  });
});

describe('arm types (kit v4): append only, hashed per robot, no clamp hands', () => {
  // Frozen pick order. A new arm type goes at the END of ARMS (and its index at the end of ARM_TABLE); reordering or
  // removing one would change the arms of robots already drawn, so this list may only grow.
  const FROZEN = ['stock', 'bellows', 'pipe', 'piston', 'gorilla', 'spring', 'telescope', 'cable', 'crossed', 'hip', 'pockets'];
  const FROZEN_TABLE = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it('the 11 arm types keep their order and new ones only append', () => {
    expect(ARMS.slice(0, FROZEN.length).map((a) => a.id)).toEqual(FROZEN);
    expect(ARMS.length).toBe(11);
    expect(ARM_TABLE.slice(0, FROZEN_TABLE.length)).toEqual(FROZEN_TABLE);
    expect(ARMS.map((a) => a.id)).toEqual(REFARMS.ARMS.map((a) => a.id));
    expect(ARM_TABLE).toEqual(REFARMS.ARM_TABLE);
  });
  it('no clamp hands, on any arm', () => {
    const HANDS = new Set(['mitt', 'three', 'claw', 'point', 'cigar']);
    for (const a of ARMS) for (const h of a.hands) expect(HANDS.has(h)).toBe(true);
    expect(JSON.stringify(ARMS)).not.toMatch(/clamp|pincer|pliers|grip/i);
  });
  it('arms come from the robot\'s own style-hash bytes (13-15), served at kit 4', () => {
    const K4 = getKit('4', { includeDrafts: true })!;
    for (let i = 0; i < 300; i++) {
      const r = robotForId(K4, `arm-${i}`), p = mobPick(r);
      const h = createHash('sha256').update('wp-style/mob/' + r.key).digest();
      expect(p.arms).toBe(ARMS[ARM_TABLE[h[13] % ARM_TABLE.length]].id);
      const full = draw(r);
      if (p.arms === 'stock') expect(full).not.toContain('data-slot="mob-arms"');
      expect(draw(r)).toBe(full);
    }
  });
});
