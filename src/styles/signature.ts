// TAP signature chest plate (option 1 of basquiat's SIGNATURE.md; Andrew 2026-11-29 11:48 AM: "Build the chest plate").
// Ported from basquiat's generator src/styles/signature.ts (sha256 b66c10fd7f12dfb8, snapshot 2026-11-29 11:5x MST): the
// plate, the cut pattern (sigBars) and the 3x5 date stamp are his code unchanged. Port changes:
// - option 1 only: no signature color band (no new palette colors) and no antenna light;
// - colors come from the robot's kit palette (kit v2's palette has chromeLight/chromeShade; v5 draws kit v2's robots);
// - withPlate() takes the already drawn v5 SVG (src/render.ts draw()), so the plate is a render layer over the exact
//   v5 bytes, and the robot itself (parts, colors, key) still comes from the id.
// The marks come from sha256('wp-sig/v1/' + fingerprint). The fingerprint is never read from a URL: the API passes only a
// claim it looked up on workparty.dev (src/claims.ts). Keep the v1 prefix frozen; a new drawing is a new prefix.
import { sha256 } from '@noble/hashes/sha2.js';
import type { ComposeOptions, Robot } from '../generator';
import { shapeBox, type Box } from './geom';

const f2 = (v: number) => +v.toFixed(2);
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];

export type Signature = { fingerprint: string; /** ISO date, shown as a tiny stamp on the plate (full body) */ signedAt?: string };
const sigHash = (fp: string) => sha256(new TextEncoder().encode(`wp-sig/v1/${fp.trim().toLowerCase()}`));
/** The key's machine-cut pattern: 12 bars, each 0 = gap, 1 = notch (short), 2 = full, 3 = double width. */
export function sigBars(fp: string, n = 12): number[] {
  const h = sigHash(fp); const out: number[] = [];
  for (let i = 0; i < n; i++) out.push((h[1 + (i >> 1)] >> ((i & 1) * 4)) & 3);
  if (!out.some((b) => b >= 2)) out[0] = 2;
  return out;
}

// ---------- tiny stamp digits (3x5 cells, no font needed) ----------
const DIG: Record<string, string> = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', '-': '000000111000000' };
function stamp(text: string, x: number, y: number, c: number, fill: string): string {
  let o = '', cx = x;
  for (const ch of text) { const g = DIG[ch]; if (!g) { cx += c * 2; continue; } for (let i = 0; i < 15; i++) if (g[i] === '1') o += `M${f2(cx + (i % 3) * c)} ${f2(y + Math.floor(i / 3) * c)}h${c}v${c}h-${c}z`; cx += c * 4; }
  return `<path d="${o}" fill="${fill}"/>`;
}

type PlateColors = { ink: string; pewter: string; pewter700: string; chromeLight: string; chromeShade: string };
function plateColors(palette: Record<string, string>): PlateColors {
  const out = {} as PlateColors;
  for (const k of ['ink', 'pewter', 'pewter700', 'chromeLight', 'chromeShade'] as const) {
    if (!palette[k]) throw new Error(`signature plate: kit palette has no ${k}`);
    out[k] = palette[k];
  }
  return out;
}

const torsoBox = (inner: string): Box | null => { let best: Box | null = null, area = 0; for (const m of inner.matchAll(SHAPE_RE)) if (at(m[2], 'fill') === '@body') { const b = shapeBox(m[1], m[2]); if (b && (b.x1 - b.x0) * (b.y1 - b.y0) > area) { area = (b.x1 - b.x0) * (b.y1 - b.y0); best = b; } } return best; };
/** A square-cornered plate. Signed: bright metal, four rivets, the key's cut pattern in ink, notches cut in the top edge.
 *  Unsigned: a dull blank plate (darker metal, two rivets). */
export function plate(P: PlateColors, sig: Signature | null, x: number, y: number, w: number, h: number, opts: { stamp?: boolean; bars?: number } = {}): string {
  const ow = f2(Math.max(1.4, w / 26));
  if (!sig) return `<g data-slot="sig-plate" data-signed="0"><rect x="${f2(x)}" y="${f2(y)}" width="${w}" height="${h}" fill="${P.pewter}" stroke="${P.ink}" stroke-width="${ow}"/>` +
    [x + 3.2, x + w - 3.2].map((rx) => `<circle cx="${f2(rx)}" cy="${f2(y + h / 2)}" r="${f2(w / 34)}" fill="${P.pewter700}"/>`).join('') + `</g>`;
  const bars = sigBars(sig.fingerprint, opts.bars ?? 12), pad = w * 0.14, bw = (w - 2 * pad) / bars.length;
  const top = y + h * 0.2, full = h * (opts.stamp ? 0.5 : 0.6);
  let cut = '';
  bars.forEach((b, i) => { if (!b) return; const bx = x + pad + i * bw, wd = bw * (b === 3 ? 0.9 : 0.55), hh = b === 1 ? full * 0.55 : full; cut += `M${f2(bx)} ${f2(top + (b === 1 ? full - hh : 0))}h${f2(wd)}v${f2(hh)}h${f2(-wd)}z`; });
  // notches in the top edge at the key's double bars
  let notch = `M${f2(x)} ${f2(y)}`;
  bars.forEach((b, i) => { if (b === 3) { const nx = x + pad + i * bw; notch += `L${f2(nx)} ${f2(y)}L${f2(nx)} ${f2(y + h * 0.1)}L${f2(nx + bw * 0.9)} ${f2(y + h * 0.1)}L${f2(nx + bw * 0.9)} ${f2(y)}`; } });
  notch += `L${f2(x + w)} ${f2(y)}L${f2(x + w)} ${f2(y + h)}L${f2(x)} ${f2(y + h)}Z`;
  const r = f2(w / 40), rv = [[x + 2.4, y + 2.4 + h * 0.1], [x + w - 2.4, y + 2.4 + h * 0.1], [x + 2.4, y + h - 2.4], [x + w - 2.4, y + h - 2.4]];
  const st = opts.stamp && sig.signedAt ? stamp(sig.signedAt.slice(2, 10), x + pad, y + h * 0.76, f2(Math.min(0.9, (w - 2 * pad) / 34)), P.pewter700) : '';
  return `<g data-slot="sig-plate" data-signed="1"><path d="${notch}" fill="${P.chromeLight}" stroke="${P.ink}" stroke-width="${ow}" stroke-linejoin="miter"/>` +
    `<path d="M${f2(x + ow)} ${f2(y + h - ow * 1.2)}L${f2(x + w - ow)} ${f2(y + h - ow * 1.2)}" stroke="${P.chromeShade}" stroke-width="${ow}"/>` +
    `<path d="${cut}" fill="${P.ink}"/>${rv.map(([a, b]) => `<circle cx="${f2(a)}" cy="${f2(b)}" r="${r}" fill="${P.chromeShade}"/>`).join('')}${st}</g>`;
}

/** Top-level children of an SVG body (from basquiat's src/styles/index.ts). */
export function topLevel(body: string): string[] {
  const out: string[] = []; let depth = 0, start = 0;
  const re = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g; let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    if (m[1]) depth--; else if (!m[3]) depth++;
    if (depth === 0) { out.push(body.slice(start, re.lastIndex)); start = re.lastIndex; }
  }
  return out;
}
const slotOf = (el: string) => el.match(/^<g data-slot="([^"]+)"/)?.[1] ?? '';

export type PlateOptions = ComposeOptions & { stamp?: boolean };
/**
 * The plate layer over an already drawn v5 robot (`svg` = draw(robot, opts)). sig = null: the dull blank plate.
 * Full body: the plate on the chest, after the body and before the head. Avatar: a wider plate (44 x 20, first 8 bars)
 * on the collar, after the shoulders. The root gets data-sig="plate" (signed) or "unsigned".
 */
export function withPlate(svg: string, robot: Robot, sig: Signature | null, opts: PlateOptions = {}): string {
  const P = plateColors(robot.kit.palette);
  const avatar = (opts.mode ?? 'full') === 'avatar';
  const open = svg.match(/^<svg[^>]*>/)![0];
  const kids = topLevel(svg.slice(open.length, -'</svg>'.length));
  let pl: string;
  if (avatar) pl = plate(P, sig, 106, 147, 44, 20, { bars: 8 });
  else {
    const b = torsoBox(robot.parts.body.inner) ?? { x0: 88, y0: 156, x1: 168, y1: 214 };
    const w = Math.min(40, (b.x1 - b.x0) * 0.5), h = f2(w * 0.6), y = f2(b.y0 + (b.y1 - b.y0) * 0.42 - h / 2);
    pl = plate(P, sig, f2(128 - w / 2), y, f2(w), h, { stamp: opts.stamp });
  }
  const i = kids.findIndex((k) => slotOf(k) === (avatar ? 'shoulders' : 'body'));
  if (i < 0) throw new Error('signature plate: no body/shoulders layer');
  kids.splice(i + 1, 0, pl);
  return (open + kids.join('') + '</svg>').replace('<svg ', `<svg data-sig="${sig ? 'plate' : 'unsigned'}" `);
}

/** SAMPLE fingerprints for tests and mocks (basquiat's sampleFingerprint): fake hex, never a real key. */
export const sampleFingerprint = (label: string) => Array.from(sha256(new TextEncoder().encode(`sample-key/${label}`)).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
