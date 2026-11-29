// Rasterize SVG strings in Node with resvg (no browser), for geometry and legibility checks.
import { Resvg } from '@resvg/resvg-js';

export type Raster = { w: number; h: number; px: Uint8Array };
export function raster(svg: string, width = 256): Raster {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: 'rgba(0,0,0,0)', font: { loadSystemFonts: false } });
  const img = r.render();
  return { w: img.width, h: img.height, px: new Uint8Array(img.pixels) };
}
export function png(svg: string, width = 256): Buffer {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
}
export const alpha = (r: Raster, x: number, y: number) => r.px[(y * r.w + x) * 4 + 3];
export function bbox(r: Raster, threshold = 8) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (alpha(r, x, y) > threshold) {
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}
export const lum = (r: Raster, i: number) => {
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r.px[i * 4]) + 0.7152 * f(r.px[i * 4 + 1]) + 0.0722 * f(r.px[i * 4 + 2]);
};

/** resvg frees native pixmaps in N-API finalizers, which only run when the event loop turns.
 *  Long sweeps await this between batches so memory stays flat. */
export async function breathe() {
  (globalThis as { gc?: () => void }).gc?.();
  await new Promise((r) => setImmediate(r));
}
