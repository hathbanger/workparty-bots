// Held-out gate (spec T7): gates 2 and 4 rerun on a sample drawn from a fresh SEED every run, so a part
// can't be tuned to the fixed public samples. The seed is printed at the start of every run; replay a
// failure with SEED=<n> npm test. Runs for every kit, released and draft.
import { describe, expect, it } from 'vitest';
import { pickForId, resolve, type Pick } from '../src/generator';
import { SLOTS, type Slot } from '../src/kit';
import { KITS, type Kit } from '../src/kits';
import { bbox, raster } from './raster';
import { fullRaster } from './helpers';
import { EYE_BOX, LEGIBILITY, MOUTH_BOX, ORNAMENT_BOX, edgeDensity, meanAbsDiff, stats, toAvatar } from './legibility-metrics';
import { SEED, rng } from './seed';
import { draw } from '../src/render';

const randomPick = (kit: Kit, int: (n: number) => number): Pick => ({
  head: int(kit.parts.head.length), eyes: int(kit.parts.eyes.length), mouth: int(kit.parts.mouth.length),
  antenna: int(kit.parts.antenna.length), body: int(kit.parts.body.length), colorway: int(kit.colorways.length),
});
const tag = (p: Pick) => `${JSON.stringify(p)} SEED=${SEED}`;

for (const kit of KITS) describe(`held-out SEED=${SEED} · kit ${kit.name} (${kit.status})`, () => {
  const paletteOnly = (svg: string, what: string) => {
    expect(svg, what).not.toMatch(/@[A-Za-z]/);
    for (const hex of svg.match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []) expect(kit.paletteHex.has(hex.toUpperCase()), `${hex} in ${what}`).toBe(true);
  };

  describe('gate 2 (composition), seeded sample', () => {
    it('400 random slot pairs in random colorways keep a 2px margin, palette only', () => {
      const r = rng(kit.version, 'pairs');
      const pairs: [Slot, Slot][] = [];
      SLOTS.forEach((a, i) => SLOTS.slice(i + 1).forEach((b) => pairs.push([a, b])));
      for (let k = 0; k < 400; k++) {
        const [a, b] = pairs[r.int(pairs.length)];
        const base = randomPick(kit, r.int);
        const pick = { ...base, [a]: r.int(kit.parts[a].length), [b]: r.int(kit.parts[b].length) };
        const svg = draw(resolve(kit, pick, { guard: false }));
        paletteOnly(svg, tag(pick));
        const bb = bbox(raster(svg));
        expect(bb.x0 >= 2 && bb.y0 >= 2 && bb.x1 <= 254 && bb.y1 <= 254, tag(pick)).toBe(true);
      }
    });
    it('2,000 random full robots are palette-only; 500 of them stay inside a 1px margin at 128px', () => {
      const r = rng(kit.version, 'full');
      for (let k = 0; k < 2000; k++) {
        const pick = randomPick(kit, r.int);
        const svg = draw(resolve(kit, pick, { guard: false }));
        paletteOnly(svg, tag(pick));
        if (k % 4 === 0) {
          const bb = bbox(raster(svg, 128));
          expect(bb.x0 >= 1 && bb.y0 >= 1 && bb.x1 <= 127 && bb.y1 <= 127, tag(pick)).toBe(true);
        }
      }
    });
    it('300 random agent IDs render clean full and avatar crops', () => {
      const r = rng(kit.version, 'ids');
      for (let k = 0; k < 300; k++) {
        const id = r.id(), pick = pickForId(kit, id);
        const full = draw(resolve(kit, pick)), avatar = draw(resolve(kit, pick), { mode: 'avatar' }); // ID path: guard on, as served
        paletteOnly(full, `${JSON.stringify(id)} ${tag(pick)}`); paletteOnly(avatar, `${JSON.stringify(id)} avatar`);
        const bb = bbox(raster(full, 128));
        expect(bb.x0 >= 1 && bb.y0 >= 1 && bb.x1 <= 127 && bb.y1 <= 127, `${JSON.stringify(id)} ${tag(pick)}`).toBe(true);
      }
    });
  });

  describe('gate 4 (32px legibility), seeded sample', () => {
    it('1,000 random-ID avatars at 32px are not noise', () => {
      const r = rng(kit.version, 'noise');
      for (let k = 0; k < 1000; k++) {
        const id = r.id(), pick = resolve(kit, pickForId(kit, id)).pick;
        expect(edgeDensity(fullRaster(kit, pick, 'avatar', 32)), `${JSON.stringify(id)} ${tag(pick)}`).toBeLessThanOrEqual(LEGIBILITY.maxEdgeDensity);
      }
    });
    it('300 random full robots at 32px have enough contrast and ink, and a readable eye zone', () => {
      const r = rng(kit.version, 'contrast');
      for (let k = 0; k < 300; k++) {
        const pick = randomPick(kit, r.int);
        const img = fullRaster(kit, pick, 'avatar', 32);
        const s = stats(img);
        expect(s.std, `contrast ${tag(pick)}`).toBeGreaterThanOrEqual(LEGIBILITY.minRmsContrast);
        expect(s.ink, `ink ${tag(pick)}`).toBeGreaterThanOrEqual(LEGIBILITY.inkShare[0]);
        expect(s.ink, `ink ${tag(pick)}`).toBeLessThanOrEqual(LEGIBILITY.inkShare[1]);
        expect(stats(img, toAvatar(EYE_BOX, 32)).std, `eye zone ${tag(pick)}`).toBeGreaterThanOrEqual(LEGIBILITY.minEyeContrast);
      }
    });
    it('parts stay distinguishable in 6 random contexts per slot (eyes/heads/antennas at 32px, mouths at 48px)', () => {
      const r = rng(kit.version, 'distinct');
      const pairwise = (slot: Slot, ctx: Pick, size: number, box: Parameters<typeof meanAbsDiff>[2]) => {
        const imgs = kit.parts[slot].map((_, i) => fullRaster(kit, { ...ctx, [slot]: i }, 'avatar', size));
        for (let i = 0; i < imgs.length; i++) for (let j = i + 1; j < imgs.length; j++) {
          expect(meanAbsDiff(imgs[i], imgs[j], box), `${slot} ${kit.parts[slot][i].id} vs ${kit.parts[slot][j].id} ${tag(ctx)}`).toBeGreaterThanOrEqual(LEGIBILITY.minPartDistance);
        }
      };
      for (let k = 0; k < 6; k++) {
        pairwise('eyes', randomPick(kit, r.int), 32, toAvatar(EYE_BOX, 32));
        pairwise('mouth', randomPick(kit, r.int), 48, toAvatar(MOUTH_BOX, 48));
        pairwise('head', randomPick(kit, r.int), 32, undefined);
        pairwise('antenna', randomPick(kit, r.int), 32, toAvatar(ORNAMENT_BOX, 32));
      }
    });
  });
});
