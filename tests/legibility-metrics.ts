import { AVATAR_VIEWBOX, FACE_ZONES, ORNAMENT_LINE } from '../src/kit';
import { lum, type Raster } from './raster';

/** Gate 4 thresholds, calibrated on kit v1 (worst case measured, then ~20-30% headroom). */
export const LEGIBILITY = {
  minRmsContrast: 0.25, // whole 32px avatar, luminance std (v1 worst 0.349)
  inkShare: [0.04, 0.3] as const, // share of near-ink pixels at 32px (v1 0.052-0.131)
  minEyeContrast: 0.04, // luminance std inside the eye zone at 32px (v1 worst 0.050)
  maxEdgeDensity: 0.32, // hard luminance jumps between neighbours at 32px; noise is ~0.5 (v1 max 0.251)
  minPartDistance: 0.025, // mean abs pixel difference between two parts of a slot, inside that slot's zone
};

export type Box = { x0: number; y0: number; x1: number; y1: number };
export function stats(r: Raster, box?: Box) {
  const b = box ?? { x0: 0, y0: 0, x1: r.w, y1: r.h };
  let s = 0, s2 = 0, ink = 0, n = 0;
  for (let y = Math.floor(b.y0); y < Math.ceil(b.y1); y++) for (let x = Math.floor(b.x0); x < Math.ceil(b.x1); x++) {
    const l = lum(r, y * r.w + x); s += l; s2 += l * l; n++; if (l < 0.03) ink++;
  }
  const mean = s / n;
  return { mean, std: Math.sqrt(Math.max(0, s2 / n - mean * mean)), ink: ink / n };
}
/** Map a 256-space box into avatar pixel space at a given size. */
export function toAvatar(z: Box, size: number): Box {
  const k = size / AVATAR_VIEWBOX.w;
  return { x0: (z.x0 - AVATAR_VIEWBOX.x) * k, y0: (z.y0 - AVATAR_VIEWBOX.y) * k, x1: (z.x1 - AVATAR_VIEWBOX.x) * k, y1: (z.y1 - AVATAR_VIEWBOX.y) * k };
}
export const EYE_BOX = FACE_ZONES[0];
export const MOUTH_BOX = FACE_ZONES[1];
export const ORNAMENT_BOX = { x0: 84, y0: 0, x1: 172, y1: ORNAMENT_LINE + 4 };
export function meanAbsDiff(a: Raster, b: Raster, box?: Box) {
  const bx = box ?? { x0: 0, y0: 0, x1: a.w, y1: a.h };
  let d = 0, n = 0;
  for (let y = Math.floor(bx.y0); y < Math.ceil(bx.y1); y++) for (let x = Math.floor(bx.x0); x < Math.ceil(bx.x1); x++) {
    const i = (y * a.w + x) * 4;
    d += (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2])) / 3; n++;
  }
  return d / n / 255;
}
/** Share of neighbouring pixel pairs with a hard luminance jump. Noise and hairline clutter push this up. */
export function edgeDensity(r: Raster, jump = 0.25) {
  let e = 0, n = 0;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = y * r.w + x, l = lum(r, i);
    if (x + 1 < r.w) { n++; if (Math.abs(l - lum(r, i + 1)) > jump) e++; }
    if (y + 1 < r.h) { n++; if (Math.abs(l - lum(r, i + r.w)) > jump) e++; }
  }
  return e / n;
}
