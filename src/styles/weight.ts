// Stroke-weight pass shared by style kits. Copied verbatim from basquiat's generator src/styles/mob.ts
// ("stroke-weight control": WEIGHT, TAG_RE, LIGHT_SLOTS, isLight, applyWeight; snapshot 2026-11-29 10:52 MST) plus
// the helpers it uses (f2 and at from mob.ts, contrast from src/moods.ts). Only the imports differ. Kit v5 ("thin")
// runs kit v2's drawing through it; the mob slot names in LIGHT_SLOTS are kept so the pass stays byte-identical
// to the reference (they never occur in a v2 drawing).
import { PALETTE } from '../kit';

const f2 = (v: number) => +v.toFixed(2);
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const luminance = (h: string) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast ratio. */
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Line weight. weight 1 without the light fix = the input, byte for byte. Below 1, every ink stroke scales:
 *  outlines (>= 5 units) by w, interior detail by w * INTERIOR, each with a floor so nothing vanishes. Ink "tubes" (an ink stroke
 *  under a same-path colored stroke: noodle limbs, claws, antenna stalks) keep their colored core and
 *  thin only the ink edge. Brows are shapes, not lines, so they keep their size. Fills and geometry never change. */
export const WEIGHT = { outlineAt: 5, interior: 0.8, minOutline: 1.8, minInterior: 1.2, minEdge: 0.9, minEdgeFixed: 1.4,
  /** light fix: outlines around a light fill (WCAG contrast vs paper under `lightContrast`) get `lightBoost`x, at least `minLightOutline` */
  lightContrast: 1.8, lightBoost: 1.7, minLightOutline: 3 };
/** Andrew picked 35%, 2026-11-29. */
export const DEFAULT_WEIGHT = 0.35;
const TAG_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)(\/?)>/g;
const LIGHT_SLOTS = new Set(['head', 'body', 'shoulders', 'antenna', 'accessory', 'mob-neck', 'head-group', 'decal', 'mob-wardrobe', 'mob-arms', 'look-body', 'look-face']);
const isLight = (hex?: string) => !!hex && /^#[0-9A-Fa-f]{6}$/.test(hex) && contrast(hex, PALETTE.paper) < WEIGHT.lightContrast;
export function applyWeight(svg: string, w: number, lightFix = true): string {
  if (w === 1 && !lightFix) return svg;
  const tags = [...svg.matchAll(TAG_RE)];
  const slots = [...svg.matchAll(/data-slot="([^"]+)"/g)];
  const slotAt = (pos: number) => { let s = ''; for (const m of slots) { if (m.index! > pos) break; s = m[1]; } return s; };
  const geomOf = (a: string) => a.replace(/\s(fill|stroke[a-z-]*|data-[a-z-]+|transform|mask|clip-path|fill-rule)="[^"]*"/g, '').trim();
  const fillOf = (i: number) => {
    const own = at(tags[i][2], 'fill');
    if (own && own !== 'none') return own;
    const g = geomOf(tags[i][2]);
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) { const f = at(tags[j][2], 'fill'); if (f && f !== 'none' && geomOf(tags[j][2]) === g) return f; }
    return undefined;
  };
  const repl = new Map<number, string>();
  tags.forEach((m, i) => {
    const a = m[2];
    if (at(a, 'stroke') !== PALETTE.ink || a.includes('data-brow')) return;
    const sw = Number(at(a, 'stroke-width') ?? 1);
    const nx = tags[i + 1];
    let nw: number;
    const core = nx && nx.index === m.index! + m[0].length && geomOf(nx[2]) === geomOf(a) && at(nx[2], 'stroke') && at(nx[2], 'stroke') !== PALETTE.ink ? Number(at(nx[2], 'stroke-width') ?? 0) : 0;
    if (core && core < sw) nw = core + 2 * Math.max(lightFix ? WEIGHT.minEdgeFixed : Math.min(WEIGHT.minEdge, (sw - core) / 2), ((sw - core) / 2) * w);
    else if (sw >= WEIGHT.outlineAt) {
      nw = Math.max(WEIGHT.minOutline, sw * w);
      if (lightFix && LIGHT_SLOTS.has(slotAt(m.index!)) && isLight(fillOf(i))) nw = Math.min(sw, Math.max(WEIGHT.minLightOutline, nw * WEIGHT.lightBoost));
    } else nw = Math.min(sw, Math.max(WEIGHT.minInterior, sw * w * WEIGHT.interior));
    if (nw === sw) return;
    repl.set(m.index!, m[0].replace(/stroke-width="[\d.]+"/, `stroke-width="${f2(nw)}"`).replace(/^(<[a-z]+)(?![^>]*stroke-width)/, `$1 stroke-width="${f2(nw)}"`));
  });
  let out = '', last = 0;
  for (const m of tags) if (repl.has(m.index!)) { out += svg.slice(last, m.index!) + repl.get(m.index!)!; last = m.index! + m[0].length; }
  return out + svg.slice(last);
}
