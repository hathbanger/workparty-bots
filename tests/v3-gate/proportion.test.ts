// Ported from basquiat's reference suite (generator/tests/proportion.test.ts), imports pointed at ./src (a shim over
// our kit v3): every check runs on kit v3's 16 heads x 5 proportions.
// Gate 6 (kit v3): every head x proportion keeps faces, antennas, hands and bounds intact.
import { describe, expect, it } from 'vitest';
import { antennaDrop, compose, pickForId, resolve, robotForId, type Pick } from './src/generator';
import { COLORWAYS, ORNAMENT_LINE, type Slot } from './src/kit';
import { PARTS } from './src/parts';
import { ALL_KIT, KITS, MAX_HEAD_HALF_WIDTH, PROPORTIONS_V3 } from './src/kits';
import HEAD_META from './src/head-meta';
import { alpha, bbox, breathe, raster, type Raster } from './raster';
import { BASE, fullRaster } from './helpers';
import { measureHead } from './measure';
import { EYE_BOX, LEGIBILITY, stats, toAvatar } from './legibility-metrics';

const P = PROPORTIONS_V3.length;
const robot = (p: Partial<Pick>) => resolve({ ...BASE, ...p }, ALL_KIT, { guard: false });
const layer = (p: Partial<Pick>, only: Slot[]) => raster(compose(robot(p), { only }));
const cache = new Map<string, Raster>();
const headR = (h: number, pr: number) => { const k = `${h}/${pr}`; if (!cache.has(k)) cache.set(k, layer({ head: h, proportion: pr }, ['head'])); return cache.get(k)!; };
const both = (a: Raster, b: Raster, pred: (x: number, y: number) => boolean) => {
  let n = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if (pred(x, y) && alpha(a, x, y) > 8 && alpha(b, x, y) > 8) n++;
  return n;
};
const combos = () => PARTS.head.flatMap((h, hi) => PROPORTIONS_V3.map((_, pr) => ({ h, hi, pr, tag: `${h.id}.p${pr}` })));

describe('proportion modifier', () => {
  it('kit v3 has 5 proportion steps, standard first, and never stretches taller', () => {
    expect(KITS[3].proportions).toHaveLength(5);
    expect(PROPORTIONS_V3[0]).toMatchObject({ sx: 1, sy: 1 });
    for (const p of PROPORTIONS_V3) expect(p.sy).toBeLessThanOrEqual(1);
    expect(new Set(PROPORTIONS_V3.map((p) => `${p.sx}x${p.sy}`)).size).toBe(5);
  });
  it('kits/v3/kit.json headMeta matches the measured head rasters', () => {
    for (const h of PARTS.head) { const m = (HEAD_META as any)[h.id]; expect({ hw: m.hw, top: m.top, earHw: m.earHw, seat: m.seat }, h.id).toEqual(measureHead(h)); expect(m.sx).toHaveLength(P); m.sx.forEach((v: number, i: number) => expect(v).toBeLessThanOrEqual(PROPORTIONS_V3[i].sx)); }
  });
  it('standard proportion and kits v1/v2 emit no transforms; v3 keys carry the proportion', () => {
    for (let i = 0; i < 200; i++) {
      for (const k of [1, 2]) { const r = robotForId(`t${i}`, k); expect(r.stretch).toBeNull(); expect(compose(r)).not.toMatch(/transform=/); expect(r.key).not.toMatch(/\.p\d$/); }
      const r3 = robotForId(`t${i}`, 3);
      expect(r3.key).toMatch(/\.p[0-4]\./);
      // standard proportion: no head-group transforms (accessories still get their own anchor translate)
      if (r3.stretch!.sx === 1 && r3.stretch!.sy === 1) expect(compose(r3)).not.toMatch(/data-slot="(head|eyes|mouth|antenna|mood|head-group)"[^>]*transform=/);
    }
  });
  it('proportion slice is uniform over 6,000 IDs and independent of the head slice', () => {
    const n = 6000, c = new Array(P).fill(0), hp = new Map<string, number>();
    for (let i = 0; i < n; i++) { const p = pickForId(`prop-${i}`, 3); c[p.proportion!]++; const k = `${p.head}/${p.proportion}`; hp.set(k, (hp.get(k) ?? 0) + 1); }
    const chi = c.reduce((a, v) => a + (v - n / P) ** 2 / (n / P), 0);
    expect(chi).toBeLessThan(4 + 5 * Math.sqrt(8));
    expect(hp.size).toBe(16 * P); // every v3 head appears in every proportion
  });
  it('widening is clamped: no stretched head exceeds the max half-width', () => {
    for (const { hi, pr, tag } of combos().filter((c) => c.pr > 0)) {
      const bb = bbox(headR(hi, pr));
      expect(Math.max(128 - bb.x0, bb.x1 - 128), tag).toBeLessThanOrEqual(MAX_HEAD_HALF_WIDTH + 1);
    }
  });
});

describe('re-anchoring on every head x proportion', () => {
  it('every eyes and mouth part lands entirely on every stretched head', async () => {
    for (const { hi, pr, tag } of combos()) { await breathe();
      const hr = headR(hi, pr);
      for (const [slot, list] of [['eyes', PARTS.eyes], ['mouth', PARTS.mouth]] as const) list.forEach((f, i) => {
        const fr = layer({ head: hi, proportion: pr, [slot]: i }, [slot]);
        let bad = 0;
        for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if (alpha(fr, x, y) > 8 && alpha(hr, x, y) < 250) bad++;
        expect(bad, `${f.id} leaves ${tag}`).toBe(0);
      });
    }
  });
  it('antennas ride the head: ornaments never collide, stalk ends hide behind the head', async () => {
    for (const { h, hi, pr, tag } of combos()) { await breathe();
      const hr = headR(hi, pr), r = robot({ head: hi, proportion: pr });
      const dy = r.stretch && r.stretch.sy !== 1 ? antennaDrop((HEAD_META as any)[h.id].top, r.stretch.sy) : 0;
      PARTS.antenna.forEach((a, ai) => {
        const ar = layer({ head: hi, proportion: pr, antenna: ai }, ['antenna']);
        expect(both(hr, ar, (_x, y) => y < ORNAMENT_LINE + dy), `${a.id} ornament on ${tag}`).toBe(0);
        const bb = bbox(ar);
        let hidden = 0, row = 0;
        for (let x = 0; x < 256; x++) if (alpha(ar, x, bb.y1 - 1) > 8) { row++; if (alpha(hr, x, bb.y1 - 1) >= 250) hidden++; }
        expect(hidden, `${a.id} stalk end floats above ${tag}`).toBe(row);
      });
    }
  });
  it('raised hands and arms never touch any stretched head', async () => {
    for (const { hi, pr, tag } of combos()) { await breathe(); PARTS.body.forEach((b, bi) => {
      expect(both(headR(hi, pr), layer({ body: bi }, ['body']), (x, y) => y < 144 && (x < 112 || x > 144)), `${b.id} vs ${tag}`).toBe(0);
    }); }
  });
  it('full robots stay inside the canvas for every head x proportion x antenna x body', async () => {
    for (const { hi, pr, tag } of combos()) { await breathe(); for (let a = 0; a < PARTS.antenna.length; a++) for (let b = 0; b < PARTS.body.length; b++) {
      const bb = bbox(raster(compose(robot({ head: hi, proportion: pr, antenna: a, body: b, colorway: (a + b) % COLORWAYS.length })), 128));
      expect(bb.x0 >= 1 && bb.y0 >= 1 && bb.x1 <= 127 && bb.y1 <= 127, `${tag} a${a} b${b}`).toBe(true);
    } }
  });
});

describe('32px legibility across proportions', () => {
  it('every head x proportion x eyes x colorway keeps contrast, ink and a readable eye zone', async () => {
    for (const { hi, pr, tag } of combos()) { await breathe(); for (let e = 0; e < PARTS.eyes.length; e++) for (let cw = 0; cw < COLORWAYS.length; cw++) {
      const r = fullRaster({ ...BASE, head: hi, eyes: e, colorway: cw, proportion: pr }, 'avatar', 32);
      const s = stats(r), t = `${tag}+${PARTS.eyes[e].id}/${COLORWAYS[cw].id}`;
      expect(s.std, `${t} contrast`).toBeGreaterThanOrEqual(LEGIBILITY.minRmsContrast);
      expect(s.ink, `${t} ink`).toBeGreaterThanOrEqual(LEGIBILITY.inkShare[0]);
      expect(s.ink, `${t} ink`).toBeLessThanOrEqual(LEGIBILITY.inkShare[1]);
      expect(stats(r, toAvatar(EYE_BOX, 32)).std, `${t} eye zone`).toBeGreaterThanOrEqual(LEGIBILITY.minEyeContrast);
    } }
  });
});
