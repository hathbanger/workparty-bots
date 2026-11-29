// Render-style layer: restyles how the v3 parts are drawn; never changes which parts a robot gets. Port of basquiat's
// src/styles/index.ts (generator snapshot 2026-11-29 09:33 MST, PROPOSED, not served: only kit v4's mob style is wired to
// the API, and mob.ts uses this module's markup helpers). Ported verbatim except imports, marked 'port:'.
// v1, v2 and v3 output without a style is untouched: this module only reads the generator, it does not patch it.
import { sha256 } from '@noble/hashes/sha2.js';
import { compose, robotForId, type ComposeOptions, type Robot } from '../generator';
import { AVATAR_VIEWBOX, type Slot } from '../kit';
import type { Kit, Part } from '../kits';
import { contrast } from '../moods';
import { NEUTRALS, PALETTE } from './ref'; // port: kit v3's palette and neutrals (basquiat: module constants in ../kit)
import { shapeBox, type Box } from './geom';

type Lid = [number, number];
export type StyleId = 'cel' | 'poster' | 'ink';
export type StyleDef = {
  id: StyleId; letter: string; name: string; blurb: string;
  outline: number; interior: number; minInterior: number;
  contour: number; contourOffset: [number, number];
  shadow: number; shadowDir: [number, number];
  highlight: 'rim' | 'glint';
  dropLightStripes: boolean; dropDetail: boolean;
  pupil: number; tilt: number; offAxis: number;
  weighted?: { dx: number; dy: number; extra: number };
  wobble?: { freq: number; scale: number };
  neutralLids: [Lid, Lid]; lidStroke: number;
  /** face (eyes + mood marks) scale about the eye line; head squash [sx, sy] about the neck */
  eyeScale: number; squash: [number, number];
};

export const STYLES: Record<StyleId, StyleDef> = {
  cel: {
    id: 'cel', letter: 'A', name: 'Classic cel', blurb: 'Closest to a 2000s TV cel: heavy black contour that thickens on the shadow side, thinner interior lines, one hard shadow side and one rim highlight, small dot pupils under heavy lids, a slight head tilt.',
    outline: 1.0, interior: 0.7, minInterior: 2, contour: 2, contourOffset: [0.8, 1.3],
    shadow: 11, shadowDir: [1, 0.45], highlight: 'rim', dropLightStripes: true, dropDetail: false,
    pupil: 0.72, tilt: 4, offAxis: 2.5, weighted: { dx: 1.2, dy: 1.6, extra: 2 },
    neutralLids: [[0.34, 3], [0.24, -2]], lidStroke: 1.5, eyeScale: 1.08, squash: [1.02, 0.97],
  },
  poster: {
    id: 'poster', letter: 'B', name: 'Chunky poster', blurb: 'Bolder and flatter: a very thick even contour, fewer details (no rivets, seams or stripe highlights), one big shadow block and a single shine spot, big pupils, a flat heavy lid. Built to read at 32px.',
    outline: 1.25, interior: 1.1, minInterior: 3, contour: 4.5, contourOffset: [0, 0.5],
    shadow: 20, shadowDir: [1, 0.3], highlight: 'glint', dropLightStripes: true, dropDetail: true,
    pupil: 1.3, tilt: 1.5, offAxis: 1.5,
    neutralLids: [[0.3, 0], [0.3, 0]], lidStroke: 1.8, eyeScale: 1.12, squash: [1, 1],
  },
  ink: {
    id: 'ink', letter: 'C', name: 'Loose ink', blurb: 'Hand-inked: the whole robot is drawn with a slight wobble, lines swell and thin like a brush, a looser shadow and rim light, droopy asymmetric lids, a bigger slouchy tilt.',
    outline: 1.0, interior: 0.85, minInterior: 1.8, contour: 1.8, contourOffset: [1.4, 2],
    shadow: 12, shadowDir: [1, 0.6], highlight: 'rim', dropLightStripes: false, dropDetail: false,
    pupil: 0.68, tilt: 6, offAxis: 3, weighted: { dx: 1.8, dy: 2.2, extra: 3 }, wobble: { freq: 0.035, scale: 4.5 },
    neutralLids: [[0.4, 5], [0.22, -1]], lidStroke: 1.4, eyeScale: 1.06, squash: [1.04, 0.95],
  },
};
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
export const styleById = (id: string | null | undefined) => (id && (STYLES as Record<string, StyleDef>)[id]) || null;

// ---------- palette steps (existing Workparty palette only) ----------
const P = PALETTE as Record<string, string>;
const STEP: [string, string, string][] = []; // [light, base, shade] by palette name
for (const k of Object.keys(P)) if (P[`${k}Shade`]) STEP.push([P[`${k}Light`] ?? P[k], P[k], P[`${k}Shade`]]);
const SHADE_OF: Record<string, string> = {}, LIGHT_OF: Record<string, string> = {};
for (const [l, b, s] of STEP) { SHADE_OF[b] = s; LIGHT_OF[b] = l; SHADE_OF[l] = b; LIGHT_OF[s] = b; }
Object.assign(SHADE_OF, { [P.purple200]: P.purple400, [P.purple400]: P.purple600, [P.purple600]: P.purple, [P.purple]: P.purple900, [P.pewter300]: P.pewter, [P.pewter]: P.pewter700, [P.pewter700]: P.matteShade, [P.cream]: P.creamShade, [P.paper]: P.creamShade, [P.white]: P.creamShade });
Object.assign(LIGHT_OF, { [P.purple]: P.purple400, [P.purple900]: P.purple600, [P.purple600]: P.purple200, [P.pewter]: P.pewter300, [P.pewter700]: P.pewter, [P.pewter300]: P.chromeLight, [P.cream]: P.white, [P.creamShade]: P.cream });
const SHADOW_TOKENS = new Set(['body', 'trim', 'plate', 'stripe', 'metal', 'limb', 'foot', 'accent', 'glass', 'light', 'felt', 'safety', 'flame', 'tape']);

// ---------- part rewrite (token level, before compose paints) ----------
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const PAINT_RE = /\s(fill|stroke|stroke-width|stroke-linejoin|stroke-linecap|stroke-dasharray|stroke-dashoffset|fill-rule)="[^"]*"/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
const f2 = (v: number) => +v.toFixed(2);
const setAttr = (a: string, k: string, v: string | number) => (at(a, k) !== undefined ? a.replace(new RegExp(`\\s${k}="[^"]*"`), ` ${k}="${v}"`) : `${a} ${k}="${v}"`);
const area = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0);
const BIG = 'x="-128" y="-128" width="512" height="512"';

function restylePart(slot: Slot | 'accessory', id: string, inner: string, S: StyleDef): string {
  const pfx = `wps-${S.id}-${slot}-${id}`;
  let n = 0;
  // the main surface (largest @body fill) of heads and bodies gets the one highlight
  let main: string | null = null;
  if (slot === 'head' || slot === 'body') {
    let best = 0;
    for (const m of inner.matchAll(SHAPE_RE)) if (at(m[2], 'fill') === '@body') { const b = shapeBox(m[1], m[2]); if (b && area(b) > best) { best = area(b); main = m[0]; } }
  }
  const structural = slot === 'head' || slot === 'body' || slot === 'antenna' || slot === 'accessory';
  // noodle limbs (ink tube + color core, claw hubs) are pulled out from under the contour so they stay thin
  const limbs = new Set<string>();
  if (slot === 'body') {
    const shapes = [...inner.matchAll(SHAPE_RE)];
    const filledD = new Set(shapes.filter((m) => at(m[2], 'fill') && at(m[2], 'fill') !== 'none').map((m) => at(m[2], 'd')));
    shapes.forEach((m, i) => {
      const f = at(m[2], 'fill'), st = at(m[2], 'stroke'), d = at(m[2], 'd'), nx = shapes[i + 1];
      if (st === '@ink' && (!f || f === 'none') && d && !filledD.has(d) && nx && at(nx[2], 'd') === d && ['@limb', '@foot'].includes(at(nx[2], 'stroke') ?? '')) { limbs.add(m[0]); limbs.add(nx[0]); }
      if (m[1] === 'circle' && f === '@foot' && Number(at(m[2], 'r')) <= 6) limbs.add(m[0]);
    });
  }
  return inner.replace(SHAPE_RE, (whole, tag: string, a: string) => {
    if (limbs.has(whole)) return `<g data-limb="">${whole}</g>`;
    const fill = at(a, 'fill'), stroke = at(a, 'stroke'), sw = Number(at(a, 'stroke-width') ?? 0);
    const geom = a.replace(PAINT_RE, '');
    const box = shapeBox(tag, a);
    const minDim = box ? Math.min(box.x1 - box.x0, box.y1 - box.y0) : 0;
    // fewer details (poster): rivets, thin seams and stripe highlights go
    if (S.dropLightStripes && (slot === 'head' || slot === 'body') && stroke === '@light' && (!fill || fill === 'none')) return '';
    if (S.dropDetail && (slot === 'head' || slot === 'body') && tag === 'circle' && Number(at(a, 'r')) <= 6.5 && fill !== '@ink') return '';
    if (S.dropDetail && (slot === 'head' || slot === 'body') && stroke === '@ink' && sw <= 3.5 && (!fill || fill === 'none')) return '';
    // pupils: dot size
    if (slot === 'eyes' && tag === 'circle' && fill === '@ink' && Number(at(a, 'r')) <= 6) return `<circle${setAttr(geom, 'r', f2(Number(at(a, 'r')) * S.pupil))} fill="@ink"/>`;
    // line weight: heavy outlines, thinner interior lines
    let out = a;
    if (stroke === '@ink' && sw) out = setAttr(out, 'stroke-width', f2(sw >= 5 ? sw * S.outline : Math.max(S.minInterior, sw * S.interior)));
    const nsw = Number(at(out, 'stroke-width') ?? 0);
    let pre = '', post = '';
    // brush weight: a heavier copy of every outline, nudged to the shadow side, under it
    if (S.weighted && stroke === '@ink' && nsw >= 5) pre = `<${tag}${geom} fill="none" stroke="@ink" stroke-width="${f2(nsw + S.weighted.extra)}" stroke-linejoin="round" stroke-linecap="round" transform="translate(${S.weighted.dx} ${S.weighted.dy})"></${tag}>`;
    const tok = fill?.startsWith('@') ? fill.slice(1) : '';
    if (structural && box && SHADOW_TOKENS.has(tok) && minDim >= 7) {
      // hard cel shadow: the shape minus itself shifted toward the light
      const d = Math.min(S.shadow, minDim * 0.32), id = `${pfx}-s${n++}`;
      const [dx, dy] = S.shadowDir;
      post += `<mask id="${id}" maskUnits="userSpaceOnUse" ${BIG}><${tag}${geom} fill="white"></${tag}><${tag}${geom} fill="black" transform="translate(${f2(-d * dx)} ${f2(-d * dy)})"></${tag}></mask><${tag}${geom} fill="@${tok}~s" mask="url(#${id})"></${tag}>`;
      if (whole === main) {
        const hid = `${pfx}-h${n++}`, b = box!, w = b.x1 - b.x0, h = b.y1 - b.y0;
        const inset = 4.2 * S.outline + 1;
        if (S.highlight === 'rim') {
          // one crisp rim light along the upper-left edge, limited to that quarter
          const cx = b.x0 + w * 0.28, cy = b.y0 + h * 0.3, r = Math.min(w, h) * 0.42, t = 4.5;
          post += `<mask id="${hid}" maskUnits="userSpaceOnUse" ${BIG}><${tag}${geom} fill="white" transform="translate(${f2(inset)} ${f2(inset)})"></${tag}><${tag}${geom} fill="black" transform="translate(${f2(inset + t)} ${f2(inset + t)})"></${tag}>` +
            `<path d="M-128 -128H384V384H-128ZM${f2(cx - r)} ${f2(cy)}A${f2(r)} ${f2(r)} 0 1 0 ${f2(cx + r)} ${f2(cy)}A${f2(r)} ${f2(r)} 0 1 0 ${f2(cx - r)} ${f2(cy)}Z" fill="black" fill-rule="evenodd"></path></mask>` +
            `<${tag}${geom} fill="@${tok}~l" mask="url(#${hid})"></${tag}>`;
        } else {
          // one shine spot: a short bar and a dot, upper left, kept on the surface
          const x = b.x0 + inset + 6, y = b.y0 + inset + 7, len = Math.min(16, h * 0.22);
          post += `<mask id="${hid}" maskUnits="userSpaceOnUse" ${BIG}><${tag}${geom} fill="white"></${tag}></mask><g mask="url(#${hid})"><path d="M${f2(x)} ${f2(y)}L${f2(x)} ${f2(y + len)}" stroke="@${tok}~l" stroke-width="7" stroke-linecap="round"></path><circle cx="${f2(x)}" cy="${f2(y + len + 9)}" r="3.5" fill="@${tok}~l"></circle></g>`;
        }
      }
      if (stroke) post += `<${tag}${geom} fill="none"${[...out.matchAll(/\s(stroke[a-z-]*)="([^"]*)"/g)].map((m) => ` ${m[1]}="${m[2]}"`).join('')}></${tag}>`;
    }
    return `${pre}<${tag}${out}/>${post}`;
  });
}

const partMemo = new Map<string, string>();
const styledInner = (slot: Slot | 'accessory', p: { id: string; inner: string }, S: StyleDef) => {
  const k = `${S.id}/${slot}/${p.id}`;
  if (!partMemo.has(k)) partMemo.set(k, restylePart(slot, p.id, p.inner, S));
  return partMemo.get(k)!;
};

// ---------- composed-svg pass ----------
/** Splits the root svg's children at depth 0. */
export function topLevel(body: string): string[] {
  const out: string[] = []; let depth = 0, start = 0;
  const re = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g; let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    if (m[1]) depth--; else if (!m[3]) depth++;
    if (depth === 0) { out.push(body.slice(start, re.lastIndex)); start = re.lastIndex; }
  }
  return out;
}
const HEAD_SLOTS = new Set(['antenna', 'head', 'mouth', 'eyes', 'mood', 'head-group']);
export const slotOf = (el: string) => el.match(/^<g data-slot="([^"]+)"/)?.[1] ?? (el.startsWith('<mask') ? 'mask' : '');
export const anchorOf = (el: string) => el.match(/^<g [^>]*data-anchor="([^"]+)"/)?.[1];

function hexFor(tok: string, roles: Record<string, string>, kind: 's' | 'l') {
  if (tok === 'body') return kind === 's' ? roles.shade : roles.light;
  if (tok === 'limb' && kind === 's') return roles.limbShade;
  const base = roles[tok] ?? (NEUTRALS as Record<string, string>)[tok];
  return (kind === 's' ? SHADE_OF : LIGHT_OF)[base] ?? base;
}

export function composeStyled(robot0: Robot, style: StyleId, opts: ComposeOptions = {}): string {
  const S = STYLES[style];
  const robot: Robot = { ...robot0, parts: { ...robot0.parts } };
  for (const s of Object.keys(robot.parts) as Slot[]) robot.parts[s] = { ...robot.parts[s], inner: styledInner(s, robot.parts[s], S) } as Part;
  if (robot0.extras) {
    const X = robot0.extras;
    robot.extras = { ...X, accessory: X.accessory ? { ...X.accessory, inner: styledInner('accessory', X.accessory, S) } : null,
      mood: X.mood.id === 'neutral' ? { ...X.mood, id: `neutral-${S.id}`, top: S.neutralLids } : X.mood };
  }
  const svg = compose(robot, opts);
  const roles = robot.colorway.roles as Record<string, string>;
  const painted = svg.replace(/"@([A-Za-z]+)~([sl])"/g, (_m, t: string, k: 's' | 'l') => `"${hexFor(t, roles, k)}"`);
  const open = painted.match(/^<svg[^>]*>/)![0];
  const kids = topLevel(painted.slice(open.length, -'</svg>'.length));
  // per-robot attitude, from the robot key (deterministic)
  const h = sha256(new TextEncoder().encode(`wp-style/${S.id}/${robot0.key}`));
  const sgn = h[0] & 1 ? 1 : -1;
  const tilt = f2(sgn * S.tilt * (0.45 + 0.55 * (h[1] / 255)));
  const look = f2((h[2] & 1 ? 1 : -1) * S.offAxis);
  const pivot = '128 146';
  const bg = (opts.background ?? (opts.mode ?? 'full') === 'avatar') && kids[0]?.startsWith('<rect') ? kids.shift()! : '';
  const limbs: string[] = [];
  const fig = kids.map((el) => {
    const slot = slotOf(el), anc = anchorOf(el);
    let e = el;
    if (slot === 'body') e = e.replace(/<g data-limb="">([\s\S]*?)<\/g>/g, (_m, x) => { limbs.push(x); return ''; });
    if (slot === 'mood') {
      // brows: solid ink; the light halo only stays where ink alone would not read on the face
      const inkReads = contrast(roles.ink, roles.body) >= 3;
      e = e.replace(/<path d="([^"]+)" stroke="(#[0-9A-Fa-f]{6})" stroke-width="([\d.]+)" stroke-linecap="round"\/>(?=<path d="\1" stroke="#111018")/g,
        (_m, d, _c, w) => (inkReads ? '' : `<path d="${d}" stroke="${roles.light}" stroke-width="${f2(+w * 0.85)}" stroke-linecap="round"/>`));
      e = e.replace(/stroke-width="([\d.]+)"/g, (_m, w) => `stroke-width="${f2(+w * S.lidStroke)}"`);
    }
    const face = slot === 'eyes' || slot === 'mood' || (slot === 'accessory' && anc === 'face');
    if (face && (look || S.eyeScale !== 1)) e = `<g transform="translate(${look} 0) translate(128 92) scale(${S.eyeScale}) translate(-128 -92)">${e}</g>`;
    if (slot === 'mouth' && look) e = `<g transform="translate(${f2(-look * 0.6)} 0)">${e}</g>`;
    const onHead = HEAD_SLOTS.has(slot) || (slot === 'accessory' && (anc === 'face' || anc === 'head-top' || anc === 'ears'));
    const sq = S.squash[0] !== 1 || S.squash[1] !== 1 ? ` translate(128 146) scale(${S.squash[0]} ${S.squash[1]}) translate(-128 -146)` : '';
    return onHead && (tilt || sq) ? `<g transform="rotate(${tilt} ${pivot})${sq}">${e}</g>` : e;
  }).join('');
  const vb = (opts.mode ?? 'full') === 'avatar' ? AVATAR_VIEWBOX : { x: 0, y: 0, w: 256, h: 256 };
  const fid = `wps-${S.id}-${(opts.mode ?? "full")[0]}-${Array.from(h.slice(4, 8), (x) => x.toString(16).padStart(2, '0')).join('')}`;
  const src = S.wobble ? 'wob' : 'SourceGraphic';
  const filter = `<filter id="${fid}" filterUnits="userSpaceOnUse" x="${vb.x - 24}" y="${vb.y - 24}" width="${vb.w + 48}" height="${vb.h + 48}" color-interpolation-filters="sRGB">` +
    (S.wobble ? `<feTurbulence type="fractalNoise" baseFrequency="${S.wobble.freq}" numOctaves="2" seed="${(h[8] << 8) | h[9]}" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="${S.wobble.scale}" xChannelSelector="R" yChannelSelector="G" result="wob"/>` : '') +
    `<feMorphology in="${src}" operator="dilate" radius="${S.contour}" result="fat"/><feOffset in="fat" dx="${S.contourOffset[0]}" dy="${S.contourOffset[1]}" result="sh"/><feFlood flood-color="${PALETTE.ink}" result="ink"/><feComposite in="ink" in2="sh" operator="in" result="contour"/>` +
    `<feMerge><feMergeNode in="contour"/><feMergeNode in="${src}"/></feMerge></filter>`;
  const lid = `${fid}-l`;
  const limbFilter = S.wobble ? `<filter id="${lid}" filterUnits="userSpaceOnUse" x="${vb.x - 24}" y="${vb.y - 24}" width="${vb.w + 48}" height="${vb.h + 48}"><feTurbulence type="fractalNoise" baseFrequency="${S.wobble.freq}" numOctaves="2" seed="${(h[8] << 8) | h[9]}" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="${S.wobble.scale}" xChannelSelector="R" yChannelSelector="G"/></filter>` : '';
  const limbG = limbs.length ? `<g data-slot="limbs"${S.wobble ? ` filter="url(#${lid})"` : ''}>${limbs.join('')}</g>` : '';
  return `${open.replace('<svg ', `<svg data-style="${S.id}" `)}<defs>${filter}${limbFilter}</defs>${bg}${limbG}<g filter="url(#${fid})">${fig}</g></svg>`;
}

// port: our generator takes the kit first, as a Kit
export const svgForIdStyled = (kit: Kit, id: string, style: StyleId, opts?: ComposeOptions, ro: { mood?: string } = {}) => composeStyled(robotForId(kit, id, ro), style, opts);
