// Contrast check for share-card art (basquiat, redesign/bots-seo/og-build/contrast.mjs): every robot's edge band (the
// pixels a viewer reads as its silhouette) must differ from whatever is directly behind it. Pure TS over RGBA buffers,
// so it runs in the Worker on a resvg-wasm raster. Used by templates.ts pickField() for the agent card background.
export const INK: [number, number, number] = [0x11, 0x10, 0x18];
export const THRESHOLD = 15;        // CIEDE2000; below this two colours read as "the same" at a glance
export const MAX_FAIL_FRAC = 0.012; // reject when more than 1.2% of the non-ink edge band is below THRESHOLD
type Lab = [number, number, number];
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
export function lab([r, g, b]: [number, number, number]): Lab {
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047, y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B, z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function de2000([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (b: number, a: number) => { if (a === 0 && b === 0) return 0; const t = Math.atan2(b, a) / rad; return t < 0 ? t + 360 : t; };
  const h1p = h(b1, a1p), h2p = h(b2, a2p), dL = L2 - L1, dC = C2p - C1p;
  let dh = 0; if (C1p * C2p !== 0) { dh = h2p - h1p; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(dh * rad / 2), Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hb = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hb += h1p + h2p < 360 ? 360 : -360; hb /= 2; }
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
const cache = new Map<number, Lab>();
const labOf = (r: number, g: number, b: number) => { const k = (r << 16) | (g << 8) | b; let v = cache.get(k); if (!v) { if (cache.size > 200000) cache.clear(); cache.set(k, (v = lab([r, g, b]))); } return v; };
const INK_LAB = lab(INK);
export type ContrastResult = { pass: boolean; failFrac: number; p5: number; n: number };
/** fg: RGBA of the robot alone (transparent elsewhere); bg: RGBA of everything behind it; same w,h. band: edge band in px. */
export function checkContrast(fg: Uint8Array, bg: Uint8Array, w: number, h: number, band: number): ContrastResult {
  const N = w * h, dist = new Uint8Array(N).fill(255);
  const q: number[] = [];
  for (let i = 0; i < N; i++) if (fg[i * 4 + 3] < 20) { dist[i] = 0; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], d = dist[i]; if (d >= band) continue;
    const x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
      if (j >= 0 && dist[j] > d + 1) { dist[j] = d + 1; q.push(j); }
  }
  let n = 0, fail = 0; const des: number[] = [];
  for (let i = 0; i < N; i++) {
    if (dist[i] === 0 || dist[i] > band || fg[i * 4 + 3] < 200) continue;
    const L = labOf(fg[i * 4], fg[i * 4 + 1], fg[i * 4 + 2]);
    if (de2000(L, INK_LAB) < 12) continue; // the ink outline itself
    const B = labOf(bg[i * 4], bg[i * 4 + 1], bg[i * 4 + 2]);
    const d = de2000(L, B); n++; if (d < THRESHOLD) fail++; if ((i & 3) === 0) des.push(d);
  }
  des.sort((a, b) => a - b);
  const failFrac = n ? fail / n : 0;
  return { pass: failFrac <= MAX_FAIL_FRAC, failFrac: +failFrac.toFixed(4), p5: +(des[Math.floor(des.length * 0.05)] ?? 0).toFixed(1), n };
}
