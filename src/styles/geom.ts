// Ported verbatim from basquiat's generator src/styles/geom.ts (2026-11-29), used by the signature plate (signature.ts).
// Crude geometry for the style layer: bounding boxes of the part shapes (absolute M L Q C A Z paths, rect, circle, ellipse).
export type Box = { x0: number; y0: number; x1: number; y1: number };
const num = (a: string, k: string) => Number(a.match(new RegExp(`\\s${k}="([-\\d.]+)"`))?.[1] ?? 0);
function arcPoints(x1: number, y1: number, rx: number, ry: number, phi: number, fa: number, fs: number, x2: number, y2: number): number[][] {
  // endpoint -> center parametrization (SVG 1.1 F.6.5), sampled
  const p = (phi * Math.PI) / 180, c = Math.cos(p), s = Math.sin(p);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = c * dx + s * dy, yp = -s * dx + c * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const L = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (L > 1) { rx *= Math.sqrt(L); ry *= Math.sqrt(L); }
  const num2 = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp, den = rx * rx * yp * yp + ry * ry * xp * xp;
  const k = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, num2 / den));
  const cxp = (k * rx * yp) / ry, cyp = (-k * ry * xp) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
  const out: number[][] = [];
  for (let i = 0; i <= 24; i++) { const t = t1 + (dt * i) / 24; out.push([cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c]); }
  return out;
}
export function pathBox(d: string): Box | null {
  const toks = d.match(/[MLQCAZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const pts: number[][] = [];
  let i = 0, cmd = 'M', x = 0, y = 0, sx = 0, sy = 0;
  const n = () => Number(toks[i++]);
  while (i < toks.length) {
    if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++].toUpperCase();
    if (cmd === 'Z') { x = sx; y = sy; continue; }
    if (cmd === 'M' || cmd === 'L') { x = n(); y = n(); if (cmd === 'M') { sx = x; sy = y; cmd = 'L'; } pts.push([x, y]); }
    else if (cmd === 'Q') { const a = n(), b = n(), ex = n(), ey = n(); for (let t = 0; t <= 1; t += 0.1) pts.push([(1 - t) ** 2 * x + 2 * (1 - t) * t * a + t * t * ex, (1 - t) ** 2 * y + 2 * (1 - t) * t * b + t * t * ey]); x = ex; y = ey; }
    else if (cmd === 'C') { const a = n(), b = n(), c2 = n(), d2 = n(), ex = n(), ey = n(); for (let t = 0; t <= 1; t += 0.1) { const u = 1 - t; pts.push([u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * c2 + t ** 3 * ex, u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * d2 + t ** 3 * ey]); } x = ex; y = ey; }
    else if (cmd === 'A') { const rx = n(), ry = n(), ph = n(), fa = n(), fs = n(), ex = n(), ey = n(); pts.push(...arcPoints(x, y, rx, ry, ph, fa, fs, ex, ey)); x = ex; y = ey; }
    else i++;
  }
  if (!pts.length) return null;
  return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
}
export function shapeBox(tag: string, a: string): Box | null {
  if (tag === 'circle') { const cx = num(a, 'cx'), cy = num(a, 'cy'), r = num(a, 'r'); return { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r }; }
  if (tag === 'ellipse') { const cx = num(a, 'cx'), cy = num(a, 'cy'), rx = num(a, 'rx'), ry = num(a, 'ry'); return { x0: cx - rx, y0: cy - ry, x1: cx + rx, y1: cy + ry }; }
  if (tag === 'rect') { const x = num(a, 'x'), y = num(a, 'y'); return { x0: x, y0: y, x1: x + num(a, 'width'), y1: y + num(a, 'height') }; }
  if (tag === 'path') { const d = a.match(/\sd="([^"]*)"/)?.[1]; return d ? pathBox(d) : null; }
  if (tag === 'polygon' || tag === 'polyline') { const v = (a.match(/\spoints="([^"]*)"/)?.[1] ?? '').split(/[\s,]+/).filter(Boolean).map(Number); const xs = v.filter((_, k) => k % 2 === 0), ys = v.filter((_, k) => k % 2 === 1); return xs.length ? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } : null; }
  return null;
}
