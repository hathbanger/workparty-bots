// Gate 2: parts compose cleanly with every other part.
import { describe, expect, it } from 'vitest';
import { compose, resolve, type Pick } from '../src/generator';
import { ORNAMENT_LINE, SLOTS, type Slot } from '../src/kit';
import { KITS } from '../src/kits';
import { alpha, bbox, raster } from './raster';
import { BASE, soloRaster as solo } from './helpers';

const MARGIN = 2; // composed robot keeps 2px of paper on every edge

function overlap(a: ReturnType<typeof solo>, b: ReturnType<typeof solo>, pred: (x: number, y: number) => boolean) {
  let n = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if (pred(x, y) && alpha(a, x, y) > 8 && alpha(b, x, y) > 8) n++;
  return n;
}

for (const kit of KITS) describe(`kit ${kit.name} (${kit.status})`, () => {
  const PARTS = kit.parts, COLORWAYS = kit.colorways;
  const soloRaster = (p: (typeof kit.all)[number]) => solo(kit, p);
  describe('pairwise composition', () => {
    const pairs: [Slot, Slot][] = [];
    SLOTS.forEach((a, i) => SLOTS.slice(i + 1).forEach((b) => pairs.push([a, b])));
    for (const [a, b] of pairs) {
      it(`${a} x ${b}: every pair renders inside the canvas with a ${MARGIN}px margin, palette only`, () => {
        let n = 0;
        PARTS[a].forEach((_, i) => PARTS[b].forEach((_, j) => {
          const pick: Pick = { ...BASE, [a]: i, [b]: j, colorway: (i + j) % COLORWAYS.length };
          const svg = compose(resolve(kit, pick, { guard: false }));
          expect(svg).not.toMatch(/@[A-Za-z]/);
          for (const hex of svg.match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []) expect(kit.paletteHex.has(hex.toUpperCase())).toBe(true);
          const bb = bbox(raster(svg));
          expect(bb.x0).toBeGreaterThanOrEqual(MARGIN); expect(bb.y0).toBeGreaterThanOrEqual(MARGIN);
          expect(bb.x1).toBeLessThanOrEqual(256 - MARGIN); expect(bb.y1).toBeLessThanOrEqual(256 - MARGIN);
          n++;
        }));
        expect(n).toBe(PARTS[a].length * PARTS[b].length);
      });
    }
  });

  describe('layer contracts', () => {
    it('eyes and mouths land entirely on every head (head x eyes x mouth)', () => {
      for (const h of PARTS.head) {
        const hr = soloRaster(h);
        for (const f of [...PARTS.eyes, ...PARTS.mouth]) {
          const fr = soloRaster(f);
          for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
            if (alpha(fr, x, y) > 8 && alpha(hr, x, y) < 255) throw new Error(`${f.id} leaves ${h.id} at ${x},${y}`);
          }
        }
      }
    });
    it('antenna ornaments never collide with any head', () => {
      for (const h of PARTS.head) for (const a of PARTS.antenna) {
        expect(overlap(soloRaster(h), soloRaster(a), (_x, y) => y < ORNAMENT_LINE), `${a.id} on ${h.id}`).toBe(0);
      }
    });
    it('eyes and mouths never collide with each other', () => {
      for (const e of PARTS.eyes) for (const m of PARTS.mouth) expect(overlap(soloRaster(e), soloRaster(m), () => true), `${e.id}+${m.id}`).toBe(0);
    });
    it('raised hands and arms never touch a head (only neck and shoulders tuck under, below y 144)', () => {
      for (const h of PARTS.head) for (const b of PARTS.body) {
        expect(overlap(soloRaster(h), soloRaster(b), (x, y) => y < 144 && (x < 112 || x > 144)), `${b.id} vs ${h.id}`).toBe(0);
      }
    });
  });

  describe('sampled full combinations', () => {
    it('2,000 seeded random robots render inside the canvas with palette colors only', () => {
      let s = 0x9e3779b9;
      const rnd = (n: number) => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; };
      for (let k = 0; k < 2000; k++) {
        const pick: Pick = { head: rnd(PARTS.head.length), eyes: rnd(PARTS.eyes.length), mouth: rnd(PARTS.mouth.length), antenna: rnd(PARTS.antenna.length), body: rnd(PARTS.body.length), colorway: rnd(COLORWAYS.length) };
        const svg = compose(resolve(kit, pick, { guard: false }));
        const colors = new Set(svg.match(/#[0-9A-Fa-f]{6}\b/g));
        for (const c of colors) expect(kit.paletteHex.has(c.toUpperCase())).toBe(true);
        if (k % 4 === 0) {
          const bb = bbox(raster(svg, 128));
          expect(bb.x0 >= 1 && bb.y0 >= 1 && bb.x1 <= 127 && bb.y1 <= 127, JSON.stringify(pick)).toBe(true);
        }
      }
    });
    it('every colorway resolves every role to a palette color', () => {
      for (const cw of COLORWAYS) for (const v of Object.values(cw.roles)) expect(kit.paletteHex.has(v.toUpperCase()), `${cw.id} ${v}`).toBe(true);
    });
  });
});
