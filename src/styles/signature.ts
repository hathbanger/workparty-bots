// TAP signature chest plate (option 1 of basquiat's SIGNATURE.md; Andrew 2026-11-29 11:48 AM: "Build the chest plate").
// Plate version 2, color chips (Andrew 2026-11-29 1:34 PM, "Ship the color chips"): mark B of basquiat's generator
// src/styles/signature.ts (sha256 1578cf831608e2e0, 2026-11-29), option mark: 'chips'. The signed plate is 3-5 square
// lamps in a recessed tray, colored from the kit palette, with the YY-MM-DD date stamp under it; the unsigned plate is
// the same tray with four dark unlit sockets. The plate shell, rivets, tray, lamps, stamp and sigChips() are his code
// unchanged. Port changes:
// - chips only: no barcode (v1 plate, retired), hallmark, serial, signature color band or antenna light;
// - colors come from the robot's kit palette (kit v2's palette; v5 draws kit v2's robots), same hex as his PALETTE;
// - withPlate() takes the already drawn v5 SVG (src/render.ts draw()), so the plate is a render layer over the exact
//   v5 bytes, and the robot itself (parts, colors, key) still comes from the id.
// The marks come from sha256('wp-sig/v1/' + fingerprint) (bytes 26-31; his hash, kept so the chips match his). The
// fingerprint is never read from a URL: the API passes only a claim it looked up on workparty.dev (src/claims.ts). The
// plate drawing version is PLATE_VERSION (src/plate-version.ts); URLs carry it as ?pv=2, so cached barcodes stay on old URLs.
import { sha256 } from '@noble/hashes/sha2.js';
import type { ComposeOptions, Robot } from '../generator';
import { shapeBox, type Box } from './geom';
const f2 = (v: number) => +v.toFixed(2);
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];

export type Signature = { fingerprint: string; /** ISO date, shown as a tiny stamp on the plate (full body) */ signedAt?: string };
const sigHash = (fp: string) => sha256(new TextEncoder().encode(`wp-sig/v1/${fp.trim().toLowerCase()}`));
/** Lamp colors, by kit palette name (basquiat's CHIP_COLORS order). */
export const CHIP_NAMES = ['marigold', 'tomato', 'teal', 'cobalt', 'rust', 'olive', 'purple', 'cream'] as const;
/** The key's lamp row: 3-5 palette names, no two neighbors the same (bytes 26-31, his sigChips). */
export function sigChipNames(fp: string): string[] {
  const h = sigHash(fp), n = 3 + (h[26] % 3), out: string[] = [], C = CHIP_NAMES;
  for (let i = 0; i < n; i++) {
    let k = h[27 + i] % C.length, guard = 0;
    while (out.length && out[out.length - 1] === C[k] && guard++ < C.length) k = (k + 1) % C.length;
    out.push(C[k]);
  }
  return out;
}

// ---------- tiny stamp digits (3x5 cells, no font needed) ----------
const DIG: Record<string, string> = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', '-': '000000111000000' };
function stamp(text: string, x: number, y: number, c: number, fill: string): string {
  let o = '', cx = x;
  for (const ch of text) { const g = DIG[ch]; if (!g) { cx += c * 2; continue; } for (let i = 0; i < 15; i++) if (g[i] === '1') o += `M${f2(cx + (i % 3) * c)} ${f2(y + Math.floor(i / 3) * c)}h${c}v${c}h-${c}z`; cx += c * 4; }
  return `<path d="${o}" fill="${fill}"/>`;
}

const PLATE_KEYS = ['ink', 'white', 'pewter', 'pewter700', 'chromeLight', 'chromeShade', 'matte', ...CHIP_NAMES] as const;
type PlateColors = Record<(typeof PLATE_KEYS)[number], string>;
function plateColors(palette: Record<string, string>): PlateColors {
  const out = {} as PlateColors;
  for (const k of PLATE_KEYS) {
    if (!palette[k]) throw new Error(`signature plate: kit palette has no ${k}`);
    out[k] = palette[k];
  }
  return out;
}

const torsoBox = (inner: string): Box | null => { let best: Box | null = null, area = 0; for (const m of inner.matchAll(SHAPE_RE)) if (at(m[2], 'fill') === '@body') { const b = shapeBox(m[1], m[2]); if (b && (b.x1 - b.x0) * (b.y1 - b.y0) > area) { area = (b.x1 - b.x0) * (b.y1 - b.y0); best = b; } } return best; };

function rivets(x: number, y: number, w: number, h: number, fill: string, signed: boolean): string {
  const r = f2(w / 40);
  if (!signed) return [x + 3.2, x + w - 3.2].map((rx) => `<circle cx="${f2(rx)}" cy="${f2(y + h / 2)}" r="${f2(w / 34)}" fill="${fill}"/>`).join('');
  return [[x + 2.4, y + 2.4 + h * 0.1], [x + w - 2.4, y + 2.4 + h * 0.1], [x + 2.4, y + h - 2.4], [x + w - 2.4, y + h - 2.4]]
    .map(([a, b]) => `<circle cx="${f2(a)}" cy="${f2(b)}" r="${r}" fill="${fill}"/>`).join('');
}
function plateShell(P: PlateColors, x: number, y: number, w: number, h: number, ow: number, fill: string, signed: boolean): string {
  const shade = signed
    ? `<path d="M${f2(x + ow)} ${f2(y + h - ow * 1.2)}L${f2(x + w - ow)} ${f2(y + h - ow * 1.2)}" stroke="${P.chromeShade}" stroke-width="${ow}"/>`
    : '';
  return `<rect x="${f2(x)}" y="${f2(y)}" width="${w}" height="${h}" fill="${fill}" stroke="${P.ink}" stroke-width="${ow}"/>` +
    shade + rivets(x, y, w, h, signed ? P.chromeShade : P.pewter700, signed);
}
function dateStamp(P: PlateColors, sig: Signature, x: number, y: number, w: number, h: number, pad: number): string {
  if (!sig.signedAt) return '';
  return stamp(sig.signedAt.slice(2, 10), x + pad, y + h * 0.76, f2(Math.min(0.9, (w - 2 * pad) / 34)), P.pewter700);
}
/** Signed: the key's lamps lit in a recessed tray, the date stamp under them (full body). */
function plateChips(P: PlateColors, sig: Signature, x: number, y: number, w: number, h: number, ow: number, stampDate: boolean): string {
  const chips = sigChipNames(sig.fingerprint).map((k) => P[k as keyof PlateColors]), n = chips.length;
  const trayY = y + h * (stampDate ? 0.14 : 0.22), trayH = h * (stampDate ? 0.5 : 0.56);
  const trayX = x + w * 0.12, trayW = w * 0.76;
  const gap = trayW * 0.08, cw = (trayW - gap * (n - 1)) / n, ch = Math.min(trayH, cw);
  const cy = trayY + (trayH - ch) / 2;
  let lamps = `<rect x="${f2(trayX - 1.2)}" y="${f2(trayY - 0.8)}" width="${f2(trayW + 2.4)}" height="${f2(trayH + 1.6)}" fill="${P.pewter}" stroke="${P.ink}" stroke-width="${f2(Math.max(1.2, ow * 0.7))}"/>`;
  chips.forEach((col, i) => {
    const lx = trayX + i * (cw + gap), gl = Math.max(0.9, cw * 0.22);
    lamps += `<rect x="${f2(lx)}" y="${f2(cy)}" width="${f2(cw)}" height="${f2(ch)}" fill="${col}" stroke="${P.ink}" stroke-width="${f2(Math.max(1.15, ow * 0.7))}"/>`;
    lamps += `<rect x="${f2(lx + cw * 0.14)}" y="${f2(cy + ch * 0.14)}" width="${f2(gl)}" height="${f2(gl)}" fill="${P.white}"/>`;
  });
  const st = stampDate ? dateStamp(P, sig, x, y, w, h, w * 0.14) : '';
  return plateShell(P, x, y, w, h, ow, P.chromeLight, true) + lamps + st;
}
/** Unsigned: dull metal, two rivets, the same tray with four dark unlit sockets. */
function blankTray(P: PlateColors, x: number, y: number, w: number, h: number, ow: number): string {
  const n = 4, trayX = x + w * 0.12, trayW = w * 0.76, trayY = y + h * 0.22, trayH = h * 0.56;
  const gap = trayW * 0.08, cw = (trayW - gap * (n - 1)) / n, ch = Math.min(trayH, cw), cy = trayY + (trayH - ch) / 2;
  let inner = `<rect x="${f2(trayX - 1.2)}" y="${f2(trayY - 0.8)}" width="${f2(trayW + 2.4)}" height="${f2(trayH + 1.6)}" fill="${P.pewter700}" stroke="${P.ink}" stroke-width="${f2(Math.max(1.2, ow * 0.7))}"/>`;
  for (let i = 0; i < n; i++) inner += `<rect x="${f2(trayX + i * (cw + gap))}" y="${f2(cy)}" width="${f2(cw)}" height="${f2(ch)}" fill="${P.matte}" stroke="${P.ink}" stroke-width="${f2(Math.max(1.15, ow * 0.7))}"/>`;
  return plateShell(P, x, y, w, h, ow, P.pewter, false) + inner;
}
/** A square-cornered plate (basquiat's plate(..., { mark: 'chips' })). */
export function plate(P: PlateColors, sig: Signature | null, x: number, y: number, w: number, h: number, opts: { stamp?: boolean } = {}): string {
  const ow = f2(Math.max(1.4, w / 26));
  if (!sig) return `<g data-slot="sig-plate" data-signed="0" data-mark="chips">${blankTray(P, x, y, w, h, ow)}</g>`;
  return `<g data-slot="sig-plate" data-signed="1" data-mark="chips">${plateChips(P, sig, x, y, w, h, ow, !!opts.stamp)}</g>`;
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

export type PlateOptions = ComposeOptions & { stamp?: boolean; /** full body only: move the plate this far in x (kit v7's turned chest). 0/absent: v5's place, byte for byte. */ shiftX?: number };
/**
 * The plate layer over an already drawn v5 robot (`svg` = draw(robot, opts)). sig = null: the unlit tray.
 * Full body: the plate on the chest, after the body and before the head. Avatar: a wider plate (44 x 20, no stamp)
 * on the collar, after the shoulders. The root gets data-sig="plate" (signed) or "unsigned".
 */
export function withPlate(svg: string, robot: Robot, sig: Signature | null, opts: PlateOptions = {}): string {
  const P = plateColors(robot.kit.palette);
  const avatar = (opts.mode ?? 'full') === 'avatar';
  const open = svg.match(/^<svg[^>]*>/)![0];
  const kids = topLevel(svg.slice(open.length, -'</svg>'.length));
  let pl: string;
  if (avatar) pl = plate(P, sig, 106, 147, 44, 20);
  else {
    const b = torsoBox(robot.parts.body.inner) ?? { x0: 88, y0: 156, x1: 168, y1: 214 };
    const w = Math.min(40, (b.x1 - b.x0) * 0.5), h = f2(w * 0.6), y = f2(b.y0 + (b.y1 - b.y0) * 0.42 - h / 2);
    pl = plate(P, sig, f2(128 - w / 2 + (opts.shiftX ?? 0)), y, f2(w), h, { stamp: opts.stamp });
  }
  const i = kids.findIndex((k) => slotOf(k) === (avatar ? 'shoulders' : 'body'));
  if (i < 0) throw new Error('signature plate: no body/shoulders layer');
  kids.splice(i + 1, 0, pl);
  return (open + kids.join('') + '</svg>').replace('<svg ', `<svg data-sig="${sig ? 'plate' : 'unsigned'}" `);
}

/** SAMPLE fingerprints for tests and mocks (basquiat's sampleFingerprint): fake hex, never a real key. */
export const sampleFingerprint = (label: string) => Array.from(sha256(new TextEncoder().encode(`sample-key/${label}`)).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
