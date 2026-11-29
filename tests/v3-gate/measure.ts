import type { Part } from './src/parts';
import { soloRaster } from './helpers';
import { alpha } from './raster';
/** Half-width from x=128, top y, and half-width on the ear line (y 124), and hat seat of a head's opaque pixels (alpha > 8), in 256 space. */
export function measureHead(h: Part) {
  const r = soloRaster(h);
  let hw = 0, top = 256, earHw = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if (alpha(r, x, y) > 8) {
    const d = Math.abs(x + 0.5 - 128) + 0.5;
    hw = Math.max(hw, d); if (y < top) top = y;
    if (y === 124) earHw = Math.max(earHw, d);
  }
  // hat seat: first row where the head is solid from x 104 to 152 (a crown 48px wide can rest there)
  let seat = top;
  for (let y = top; y < 140; y++) if ([104, 116, 128, 140, 152].every((x) => alpha(r, x, y) > 8)) { seat = y; break; }
  return { hw, top, earHw, seat };
}
