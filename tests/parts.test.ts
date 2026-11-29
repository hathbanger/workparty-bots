// Gate 1: every part file is a valid, palette-safe SVG that respects its slot contract.
import { describe, expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ALLOWED_ELEMENTS, FACE_ZONES, HEAD_MUST_COVER, ORNAMENT_LINE, ROLES, SLOT_BOUNDS, SLOTS, STROKE_WIDTHS, VIEWBOX } from '../src/kit';
import { KITS } from '../src/kits';
import { alpha, bbox } from './raster';
import { elements, parseSvg, soloRaster as solo } from './helpers';
import { ALLOWED_ATTRS } from './validate';
const MIN_PARTS = { head: 6, eyes: 6, mouth: 6, antenna: 6, body: 4 } as const;

// style kits (v4) have no part files of their own; tests/kit-v4.test.ts covers them
for (const kit of KITS.filter((k) => !k.style)) describe(`kit ${kit.name} (${kit.status})`, () => {
  const PARTS = kit.parts;
  const soloRaster = (p: (typeof kit.all)[number]) => solo(kit, p);
  describe('kit inventory', () => {
    it('meets the minimum part counts', () => {
      for (const s of SLOTS) expect(PARTS[s].length, s).toBeGreaterThanOrEqual(MIN_PARTS[s]);
    });
    it('has no stray files and contiguous NN- numbering per slot', () => {
      for (const s of SLOTS) {
        const files = readdirSync(join('kits', kit.name, 'parts', s));
        for (const f of files) expect(f, `${s}/${f}`).toMatch(/^\d{2}-[a-z0-9]+(-[a-z0-9]+)*\.svg$/);
        // without a manifest, hash order is file order, so NN- must count 1, 2, 3...; with a manifest (kit v3+)
        // the files keep the NN- they were drawn with and the manifest sets the order (tests/manifest.test.ts)
        if (!kit.manifest) expect(PARTS[s].map((p) => p.order)).toEqual(PARTS[s].map((_, i) => i + 1));
        else expect(new Set(files.map((f) => f.slice(0, 2))).size, `${s}: duplicate NN- prefix`).toBe(files.length);
      }
    });
    it('part ids are unique within a slot', () => {
      for (const s of SLOTS) expect(new Set(PARTS[s].map((p) => p.id)).size).toBe(PARTS[s].length);
    });
  });

  describe.each(kit.all.map((p) => [p.file, p] as const))('%s', (_file, part) => {
    const root = parseSvg(part.source);

    it('is well-formed SVG with the kit viewBox and matching metadata', () => {
      expect(root.tagName).toBe('svg');
      expect(root.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg');
      expect(root.getAttribute('viewBox')).toBe(VIEWBOX);
      // data-kit records the kit the part was first drawn for: 1..this kit's version.
      expect(root.getAttribute('data-kit')).toMatch(/^[1-9]\d*$/);
      expect(part.since).toBeGreaterThanOrEqual(1);
      expect(part.since).toBeLessThanOrEqual(kit.version);
      expect(root.getAttribute('data-slot')).toBe(part.slot);
      expect(root.getAttribute('data-part')).toBe(part.id);
      expect(root.getAttribute('data-name')?.length).toBeGreaterThan(2);
      expect(statSync(part.file).size).toBeLessThan(8192);
    });

    it('uses only allowed elements and attributes (no scripts, images, text, ids, transforms, opacity)', () => {
      for (const el of elements(root)) {
        expect(ALLOWED_ELEMENTS, el.tagName).toContain(el.tagName);
        for (const a of Array.from(el.attributes as ArrayLike<{ name: string }>)) expect(ALLOWED_ATTRS.has(a.name), `${el.tagName}[${a.name}]`).toBe(true);
      }
    });

    it('paints only with color-role tokens, and draws a bold ink outline', () => {
      let boldInk = false;
      for (const el of elements(root)) {
        for (const attr of ['fill', 'stroke']) {
          const v = el.getAttribute(attr);
          if (!v || v === 'none') continue;
          expect(v, `${el.tagName} ${attr}`).toMatch(/^@[A-Za-z]+$/);
          expect(ROLES as readonly string[]).toContain(v.slice(1));
        }
        if (el.getAttribute('stroke')) {
          const w = Number(el.getAttribute('stroke-width'));
          expect(STROKE_WIDTHS.has(w), `stroke-width ${w}`).toBe(true);
          if (el.getAttribute('stroke') === '@ink' && w >= 4) boldInk = true;
        }
      }
      if (part.slot !== 'mouth') expect(boldInk).toBe(true);
    });

    it('stays inside its slot bounds', () => {
      const b = bbox(soloRaster(part));
      const s = SLOT_BOUNDS[part.slot];
      expect(b.x0, 'left').toBeGreaterThanOrEqual(s.x0);
      expect(b.y0, 'top').toBeGreaterThanOrEqual(s.y0);
      expect(b.x1, 'right').toBeLessThanOrEqual(s.x1);
      expect(b.y1, 'bottom').toBeLessThanOrEqual(s.y1);
    });

    if (part.slot === 'head') {
      it('covers the face zones and stalk/neck points, and stays below the ornament line', () => {
        const r = soloRaster(part);
        for (const z of FACE_ZONES) for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++) {
          if (alpha(r, x, y) !== 255) throw new Error(`face zone hole at ${x},${y}`);
        }
        for (const p of HEAD_MUST_COVER) expect(alpha(r, p.x, p.y), `${p.x},${p.y}`).toBe(255);
        expect(bbox(r).y0).toBeGreaterThanOrEqual(ORNAMENT_LINE);
      });
    }
    if (part.slot === 'antenna') {
      it('has an ornament above the line and a stalk that ends hidden inside the face zone', () => {
        const r = soloRaster(part);
        const b = bbox(r);
        expect(b.y0).toBeLessThan(ORNAMENT_LINE);
        expect(b.y1).toBeGreaterThanOrEqual(84);
        const z = FACE_ZONES[0];
        for (let y = 60; y < 256; y++) for (let x = 0; x < 256; x++) {
          if (alpha(r, x, y) > 8 && (x < z.x0 || x >= z.x1)) throw new Error(`stalk outside face zone at ${x},${y}`);
        }
      });
    }
  });
});
