// PROPOSED mob arm types. Arms are drawn from the shoulder points of the v3 body; the v3 arms ("stock") stay one option.
// Local arm space: shoulder at (0,0), outward is -x, down is +y. The right arm is the left arm mirrored.
// Hands: mitt, three-finger, claw. No clamp hands.
import { shapeBox, type Box } from './geom';

export type Hand = 'mitt' | 'three' | 'claw' | 'cigar' | 'point';
export type ArmDef = { id: string; name: string; hands: Hand[] };
/** Order is the pick order (index 0 = the v3 arms). Append only. */
export const ARMS: ArmDef[] = [
  { id: 'stock', name: 'v3 noodle (stock)', hands: [] },
  { id: 'bellows', name: 'Accordion bellows', hands: ['mitt', 'three'] },
  { id: 'pipe', name: 'Pipe with elbow joints', hands: ['three', 'mitt', 'claw'] },
  { id: 'piston', name: 'Piston', hands: ['claw', 'three'] },
  { id: 'gorilla', name: 'Gorilla', hands: ['mitt'] },
  { id: 'spring', name: 'Spring coil', hands: ['three', 'mitt'] },
  { id: 'telescope', name: 'Telescoping, gesturing', hands: ['point', 'three'] },
  { id: 'cable', name: 'Cable with ball joints', hands: ['claw', 'mitt'] },
  { id: 'crossed', name: 'Arms crossed', hands: ['mitt'] },
  { id: 'hip', name: 'One hand on hip', hands: ['cigar', 'point', 'three'] },
  { id: 'pockets', name: 'Hands in pockets', hands: [] },
];
/** Pick table: stock twice, every new arm once. */
export const ARM_TABLE = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const f2 = (v: number) => +v.toFixed(2);
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
const I = 'stroke="@ink" stroke-linejoin="round" stroke-linecap="round"';
/** ink tube: an ink stroke with a colored core on the same path (the weight pass keeps the core). */
const tube = (d: string, w: number, core: string, edge = 2) => `<path d="${d}" fill="none" stroke="@ink" stroke-width="${f2(w + 2 * edge)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="@${core}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ball = (x: number, y: number, r: number, fill = 'metal') => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="@${fill}" stroke="@ink" stroke-width="3"/>`;

/** A hand at (x,y) in local arm space, pointing along angle a (degrees, 90 = down). */
export function hand(kind: Hand, x: number, y: number, a = 90, big = 1): string {
  const g = (s: string) => `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(a - 90)}) scale(${big})">${s}</g>`;
  if (kind === 'mitt') return g(`<path d="M-7 -3Q-8 9 0 10Q8 9 7 -3Q7 -7 0 -7Q-7 -7 -7 -3Z" fill="@foot" ${I} stroke-width="3"/><path d="M6 -1Q12 -1 11 4Q10 7 6 5" fill="@foot" ${I} stroke-width="3"/><path d="M-3 4L-3 7M1 4.5L1 8" stroke="@ink" stroke-width="2"/>`);
  if (kind === 'three') return g(`${tube('M-4 2L-6 10', 2.5, 'foot', 2)}${tube('M0 3L0 11', 2.5, 'foot', 2)}${tube('M4 2L6 10', 2.5, 'foot', 2)}<circle cx="0" cy="0" r="5.5" fill="@foot" stroke="@ink" stroke-width="3"/>`);
  if (kind === 'claw') return g(`${tube('M0 0Q-9 2 -7 10', 3, 'foot', 2)}${tube('M0 0Q9 2 7 10', 3, 'foot', 2)}<circle cx="0" cy="0" r="5" fill="@foot" stroke="@ink" stroke-width="3"/>`);
  if (kind === 'point') return g(`${tube('M0 2L0 14', 3, 'foot', 2)}${tube('M-4 2L-7 7', 2.5, 'foot', 2)}<circle cx="0" cy="0" r="5.5" fill="@foot" stroke="@ink" stroke-width="3"/>`);
  // cigar hand: a mitt holding a cigar between two fingers, ember out
  return g(`<path d="M-2 6L-22 9" stroke="@ink" stroke-width="9" stroke-linecap="round"/><path d="M-2 6L-22 9" stroke="@rustSpot" stroke-width="5.5" stroke-linecap="round"/><circle cx="-22.5" cy="9" r="2.6" fill="@flame"/>` +
    `<path d="M-7 -3Q-8 9 0 10Q8 9 7 -3Q7 -7 0 -7Q-7 -7 -7 -3Z" fill="@foot" ${I} stroke-width="3"/><path d="M-3 4L-3 8" stroke="@ink" stroke-width="2"/>`);
}

/** One arm in local space. Returns [behind-torso markup, in-front markup]. */
function arm(id: string, h: Hand, side: 'L' | 'R'): [string, string] {
  switch (id) {
    case 'bellows': {
      const N = 7, ex = -22, ey = 44, len = Math.hypot(ex, ey), dx = ex / len, dy = ey / len, nx = -dy, ny = dx;
      const pts = Array.from({ length: N + 1 }, (_, i) => ({ x: dx * len * i / N, y: dy * len * i / N, w: i % 2 ? 9 : 5.5 }));
      const a = pts.map((p) => `${f2(p.x + nx * p.w)} ${f2(p.y + ny * p.w)}`), b = pts.map((p) => `${f2(p.x - nx * p.w)} ${f2(p.y - ny * p.w)}`).reverse();
      const ribs = pts.filter((_, i) => i % 2 === 0 && i > 0 && i < N).map((p) => `M${f2(p.x + nx * 5.5)} ${f2(p.y + ny * 5.5)}L${f2(p.x - nx * 5.5)} ${f2(p.y - ny * 5.5)}`).join('');
      return [`<path d="M${a.join('L')}L${b.join('L')}Z" fill="@limb" ${I} stroke-width="5"/><path d="${ribs}" stroke="@limbShade" stroke-width="2"/>${hand(h, ex - 1, ey + 4, 90 + Math.atan2(-ex, ey) * 57.3 * 0.4)}`, ''];
    }
    case 'pipe':
      return [`${tube('M0 0L-27 16', 7, 'limb')}${tube('M-27 16L-31 44', 7, 'limb')}${ball(0, 0, 5.5)}${ball(-27, 16, 6)}${hand(h, -31, 48, 95)}`, ''];
    case 'piston':
      return [`${tube('M-16 22L-26 46', 5, 'metal')}<g transform="rotate(${f2(Math.atan2(22, -16) * 57.3 - 90)})"><rect x="-6.5" y="-2" width="13" height="26" rx="3" fill="@limbShade" ${I} stroke-width="5"/><path d="M-6.5 8L6.5 8" stroke="@ink" stroke-width="2"/></g>${ball(-16, 22, 4, 'metal')}${hand(h, -27, 49, 100)}`, ''];
    case 'gorilla':
      return [`<path d="M6 -6C-30 -10 -38 30 -30 50L-12 50C-14 30 -10 14 6 10Z" fill="@limb" ${I} stroke-width="5"/><path d="M-6 0C-24 4 -28 22 -26 40" fill="none" stroke="@limbShade" stroke-width="3" stroke-linecap="round"/>${hand('mitt', -21, 53, 90, 1.45)}`, ''];
    case 'spring': {
      let d = 'M0 0', n = 9;
      for (let i = 1; i <= n; i++) { const t = i / n, x = -28 * t, y = 40 * t, o = i === n ? 0 : (i % 2 ? 6 : -6); d += `L${f2(x + o * 0.82)} ${f2(y + o * 0.57)}`; }
      return [`${tube(d, 3, 'limb')}${hand(h, -28, 44, 100)}`, ''];
    }
    case 'telescope':
      return [`<g transform="rotate(-12)"><rect x="-16" y="-6" width="18" height="12" fill="@limb" ${I} stroke-width="5"/><rect x="-30" y="-4.5" width="15" height="9" fill="@metal" ${I} stroke-width="4"/><rect x="-42" y="-3.5" width="13" height="7" fill="@limb" ${I} stroke-width="4"/>${hand(h, -46, -1, side === 'L' ? 30 : 30)}</g>`, ''];
    case 'cable':
      return [`${tube('M0 0C-30 6 -34 28 -24 44', 3, 'limb')}${ball(0, 0, 6)}${ball(-24, 44, 4.5)}${hand(h, -24, 48, 80)}`, ''];
    case 'pockets':
      return [tube('M0 0Q-10 18 4 32', 6, 'limb'), `<path d="M-1 34L17 34L15 39L1 39Z" fill="@shade" ${I} stroke-width="3"/>${tube('M2 31Q4 34 8 34', 6, 'limb', 2)}`];
    case 'hip':
      if (side === 'L') return [tube('M0 0Q-30 8 -4 30', 6, 'limb'), hand('mitt', -2, 30, 20)];
      return [`${tube('M0 0C-16 10 -20 26 -12 40', 6, 'limb')}${hand(h, -12, 44, 95)}`, ''];
  }
  return ['', ''];
}

export type Torso = { box: Box };
/** True for v3 arm elements in a body part: limb/foot tube pairs, claw hubs, outside the leg zone. */
function isArmEl(a: string): boolean {
  const st = at(a, 'stroke'), f = at(a, 'fill');
  const d = at(a, 'd');
  if (d && (st === '@limb' || st === '@foot' || st === '@ink') && (!f || f === 'none')) {
    const m = d.match(/^M([\d.]+) ([\d.]+)/); if (!m) return false;
    const x = +m[1], y = +m[2];
    return x < 98 || x > 158 || y < 195;
  }
  return false;
}
/** Splits a v3 body into [body without its arms, left shoulder, right shoulder]. */
export function stripArms(inner: string): { inner: string; L: [number, number]; R: [number, number] } {
  const shapes = [...inner.matchAll(SHAPE_RE)];
  const drop = new Set<string>();
  let L: [number, number] = [88, 172], R: [number, number] = [168, 172], lx = 999, rx = -1;
  shapes.forEach((m, i) => {
    const a = m[2];
    if (m[1] === 'circle' && at(a, 'fill') === '@foot' && Number(at(a, 'r')) <= 6) { drop.add(m[0]); return; }
    if (m[1] === 'path' && isArmEl(a)) {
      const st = at(a, 'stroke'), nx = shapes[i + 1];
      const paired = st !== '@ink' || (nx && at(nx[2], 'd') === at(a, 'd'));
      if (!paired) return;
      drop.add(m[0]);
      const mm = at(a, 'd')!.match(/^M([\d.]+) ([\d.]+)/)!; const x = +mm[1], y = +mm[2];
      if (st === '@limb' && y < 190) { if (x < 128 && x < lx) { lx = x; L = [x, y]; } if (x > 128 && x > rx) { rx = x; R = [x, y]; } }
    }
  });
  let out = inner;
  for (const s of drop) out = out.replace(s, '');
  return { inner: out, L, R };
}

/** Arms for a body: [behind (goes first in the body part), front (drawn over the torso and wardrobe)]. */
export function drawArms(armId: string, hands: [Hand, Hand], L: [number, number], R: [number, number], torso: Box | null): [string, string] {
  if (armId === 'crossed') {
    const b = torso ?? { x0: 82, y0: 153, x1: 174, y1: 215 }, cx = 128, y = b.y0 + 24;
    const stubs = `${tube(`M${L[0]} ${L[1]}L${L[0] - 4} ${y + 6}`, 7, 'limb')}${tube(`M${R[0]} ${R[1]}L${R[0] + 4} ${y + 6}`, 7, 'limb')}`;
    const fore = (x0: number, x1: number, y0: number, y1: number) => tube(`M${f2(x0)} ${f2(y0)}Q${f2((x0 + x1) / 2)} ${f2(Math.max(y0, y1) + 6)} ${f2(x1)} ${f2(y1)}`, 9, 'limb');
    const front = `${fore(L[0] - 2, cx + 22, y + 6, y - 4)}${hand('mitt', cx + 25, y - 6, 20)}${fore(R[0] + 2, cx - 22, y + 10, y)}${hand('mitt', cx - 25, y - 2, 160)}`;
    return [stubs, front];
  }
  const [lb, lf] = arm(armId, hands[0], 'L');
  const [rb, rf] = arm(armId, hands[1], 'R');
  const at2 = (s: string, p: [number, number], mirror: boolean) => (s ? `<g transform="translate(${p[0]} ${p[1]})${mirror ? ' scale(-1 1)' : ''}">${s}</g>` : '');
  return [at2(lb, L, false) + at2(rb, R, true), at2(lf, L, false) + at2(rf, R, true)];
}
export { shapeBox };
