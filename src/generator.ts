// Deterministic Tin Can Crew generator. Every function takes the kit explicitly, so a robot drawn with
// kit v1 stays byte-identical no matter how many later kits exist.
//
// Kit v3 adds modifiers on top of the five part slots: proportion (the head group scales about the neck),
// accessory (anchored overlays with swap rules), 0-2 decals (a multi-pick), mood (pupils, lids, brows and an
// arm pose, applied over any eyes part) and an opt-in group mode. All of it is data in kits/v3/kit.json and
// parts/{accessory,decal}/; kits without those fields (v1, v2) take exactly the old code path.
// The v3 composer is a verbatim port of basquiat's reference (reference/basquiat-v3/src/generator.ts); the
// parity test (tests/parity-v3.test.ts) compares bytes against it.
import { sha256 } from '@noble/hashes/sha2.js';
import { AVATAR_VIEWBOX, LAYER_ORDER, ROLES, type Colorway, type Role, type Slot } from './kit';
import type { Accessory, Decal, Kit, Mood, Part } from './kits';
import type { HeadMeta } from './kit-source';
import { browTopFor, moodOverlay, moodPupils, moodTokens, posedBody } from './moods';

export type Pick = Record<Slot, number> & { colorway: number; proportion?: number; accessory?: number; decalCount?: number; decalA?: number; decalB?: number; mood?: number; panel?: number };
export type Stretch = { index: number; id: string; name: string; sx: number; sy: number };
/** Kit v3 extras on a resolved robot. accessory null = none. */
export type RobotExtras = { accessory: Accessory | null; antennaHidden: boolean; decals: Decal[]; panel: number; mood: Mood; swapped: string[] };
export type Robot = { kit: Kit; pick: Pick; parts: Record<Slot, Part>; colorway: Colorway; key: string; guarded: boolean; stretch?: Stretch | null; extras?: RobotExtras };

const enc = new TextEncoder();
/** Domain-separated, kit-versioned hash: sha256("wp-robot/v<kit>/<domain>:" + NFC(value)). A style kit (v4) hashes
 *  as its base kit (hashVersion), so it draws the base kit's robot for every id. */
export function hash(kit: Kit, domain: string, value: string): Uint8Array {
  return sha256(enc.encode(`wp-robot/v${kit.hashVersion}/${domain}:${value.normalize('NFC')}`));
}
/** Big-endian uint16 at byte offset 2*k, reduced mod count. */
export const slice = (h: Uint8Array, k: number, count: number) => ((h[2 * k] << 8) | h[2 * k + 1]) % count;

/** Slot order inside the id hash. Never reorder; append new slots at the end. Kits only use the slices they have. */
export const ID_SLICES = ['head', 'eyes', 'mouth', 'antenna', 'body', 'colorway', 'proportion', 'accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel'] as const;
const EXTRA_SLICES = new Set(['accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel']);

/** Hashed choices per slice (the five part slots and colorway for every kit). */
export const slotCounts = (kit: Kit) => ({
  head: kit.parts.head.length, eyes: kit.parts.eyes.length, mouth: kit.parts.mouth.length,
  antenna: kit.parts.antenna.length, body: kit.parts.body.length, colorway: kit.colorways.length,
});
/** Every slice's count, modifiers included (1 where a kit lacks the modifier). */
export const sliceCounts = (kit: Kit) => {
  const X = kit.extras;
  return {
    ...slotCounts(kit), proportion: kit.proportions?.length ?? 1,
    accessory: (X?.accessories.length ?? 0) + 1, decalCount: X?.decalCountTable.length ?? 1,
    decalA: X?.decals.length || 1, decalB: Math.max(1, (X?.decals.length ?? 1) - 1), mood: X?.moods.length ?? 1, panel: 100,
  };
};

export function pickForId(kit: Kit, id: string): Pick {
  const h = hash(kit, 'id', id);
  const counts = sliceCounts(kit);
  const out = {} as Pick;
  ID_SLICES.forEach((s, k) => {
    if (s === 'proportion' && !kit.proportions) return;
    if (EXTRA_SLICES.has(s) && !kit.extras) return;
    (out as any)[s] = slice(h, k, counts[s]);
  });
  return out;
}

/** Crew mode: model picks head + colorway, role picks eyes + antenna (+ accessory), member picks the rest. */
export function pickForCrew(kit: Kit, model: string, role: string, member = '0'): Pick {
  const mo = model.trim().toLowerCase(), ro = role.trim().toLowerCase();
  const m = hash(kit, 'model', mo);
  const r = hash(kit, 'role', ro);
  const x = hash(kit, 'member', `${mo}|${ro}|${member}`);
  const c = sliceCounts(kit);
  const p: Pick = {
    head: slice(m, 0, kit.parts.head.length), colorway: slice(m, 1, kit.colorways.length),
    eyes: slice(r, 0, kit.parts.eyes.length), antenna: slice(r, 1, kit.parts.antenna.length),
    mouth: slice(x, 0, kit.parts.mouth.length), body: slice(x, 1, kit.parts.body.length),
  };
  if (kit.proportions) p.proportion = slice(x, 2, c.proportion);
  if (kit.extras) Object.assign(p, { accessory: slice(r, 2, c.accessory), mood: slice(x, 3, c.mood), decalCount: slice(x, 4, c.decalCount), decalA: slice(x, 5, c.decalA), decalB: slice(x, 6, c.decalB), panel: slice(x, 7, c.panel) });
  return p;
}

export const isVisor = (kit: Kit, p: Part) => !!kit.likenessGuard && p.slot === 'eyes' && p.id.startsWith(kit.likenessGuard.visorPrefix);

export type ResolveOptions = { guard?: boolean; /** Mood override by id (kits with moods). An unknown id falls back to the hashed mood. */ mood?: string };

/**
 * Pick -> robot. Kits with a likenessGuard (v2+) steer visor robots away from gray colorways and from banned
 * head + antenna pairs, deterministically. guard:false is for exhaustive part tests only.
 */
export function resolve(kit: Kit, pick: Pick, { guard = true, mood: moodOverride }: ResolveOptions = {}): Robot {
  const parts = Object.fromEntries(LAYER_ORDER.map((s) => [s, kit.parts[s][pick[s]]])) as Record<Slot, Part>;
  let cw = pick.colorway, antenna = pick.antenna, guarded = false;
  const g = kit.likenessGuard;
  if (guard && g && isVisor(kit, parts.eyes)) {
    while (g.grayColorways.includes(kit.colorways[cw].id)) { cw = (cw + 1) % kit.colorways.length; guarded = true; }
    if (g.visorBannedPairs) {
      if (g.visorBannedPairs.some((b) => b.head === parts.head.id && b.antenna === parts.antenna.id)) {
        antenna = (pick.antenna + 1) % kit.parts.antenna.length; parts.antenna = kit.parts.antenna[antenna]; guarded = true;
      }
    } else if (g.visorTallHeads!.includes(parts.head.id)) {
      while (g.visorBallAntennas!.includes(kit.parts.antenna[antenna].id)) { antenna = (antenna + 1) % kit.parts.antenna.length; guarded = true; }
      parts.antenna = kit.parts.antenna[antenna];
    }
  }
  const colorway = kit.colorways[cw];
  if (!kit.proportions && !kit.extras) {
    const key = [...LAYER_ORDER.map((s) => parts[s].id), colorway.id].join('.');
    return { kit, pick: { ...pick, colorway: cw, antenna }, parts, colorway, key, guarded, stretch: null };
  }
  const stretch = kit.proportions ? stretchFor(kit, parts.head, pick.proportion ?? 0) : null;
  const extras = kit.extras ? resolveExtras(kit, pick, parts, moodOverride) : undefined;
  const ids = LAYER_ORDER.map((s) => (s === 'antenna' && extras?.antennaHidden ? 'no-antenna' : parts[s].id));
  const tail = extras ? [extras.accessory?.id ?? 'no-accessory', extras.decals.length ? extras.decals.map((d) => (d.id === 'panel-number' ? `${d.id}-${String(extras.panel).padStart(2, '0')}` : d.id)).join('+') : 'no-decals', extras.mood.id] : [];
  const key = [...ids, colorway.id, ...(stretch ? [stretch.id] : []), ...tail].join('.');
  return { kit, pick: { ...pick, colorway: cw, antenna }, parts, colorway, key, guarded, stretch, ...(extras ? { extras } : {}) };
}

/** Swap rules for kit v3 extras. Deterministic: every rule steps forward through its own list. */
function resolveExtras(kit: Kit, pick: Pick, parts: Record<Slot, Part>, moodOverride?: string): RobotExtras {
  const X = kit.extras!, swapped: string[] = [];
  // mood (+ optional arm pose inside the same torso family)
  const mood = (moodOverride && X.moods.find((m) => m.id === moodOverride)) || X.moods[(pick.mood ?? 0) % X.moods.length];
  const posed = posedBody(parts.body.id, mood);
  if (posed !== parts.body.id) {
    const b = kit.bodyPool.find((x) => x.id === posed);
    if (!b) throw new Error(`kit ${kit.name}: mood ${mood.id} poses body ${posed}, which has no file`);
    parts.body = b; swapped.push(`pose:${posed}`);
  }
  // accessory: index 0 is none. Face pieces need two eye sockets.
  const n = X.accessories.length + 1;
  let ai = (pick.accessory ?? 0) % n;
  const ok = (i: number) => i === 0 || X.accessories[i - 1].anchor !== 'face' || (X.eyeSockets[parts.eyes.id]?.sockets.length ?? 0) === 2;
  while (!ok(ai)) { ai = (ai + 1) % n; swapped.push('accessory:face-needs-two-eyes'); }
  const accessory = ai === 0 ? null : X.accessories[ai - 1];
  // a hat replaces the antenna (no antenna/accessory clash on the head top)
  const antennaHidden = accessory?.anchor === 'head-top';
  // decals: 0-2, distinct, never two on the same spot
  const T = X.decalCountTable;
  const count = T[(pick.decalCount ?? 0) % T.length];
  const D = X.decals, decals: Decal[] = [];
  if (count >= 1 && D.length) {
    const a = (pick.decalA ?? 0) % D.length;
    decals.push(D[a]);
    if (count >= 2 && D.length > 1) {
      let b = (pick.decalB ?? 0) % (D.length - 1);
      if (b >= a) b++;
      let guard = 0;
      while ((b === a || D[b].spot === D[a].spot) && guard++ < D.length) b = (b + 1) % D.length;
      if (b !== a && D[b].spot !== D[a].spot) decals.push(D[b]);
    }
  }
  return { accessory, antennaHidden, decals, panel: (pick.panel ?? 7) % 100, mood, swapped };
}

/** Proportion for a head, with widening clamped to the head's measured half-width (headMeta sx). */
export function stretchFor(kit: Kit, head: Part, index: number): Stretch {
  const props = kit.proportions!;
  const p = props[index % props.length];
  const meta = kit.headMeta?.[head.id];
  const i = index % props.length;
  const identity = p.sx === 1 && p.sy === 1;
  const clamp = meta?.sx?.[i] ?? Math.floor((kit.maxHeadHalfWidth / (meta?.hw ?? kit.maxHeadHalfWidth)) * 1000) / 1000;
  const sx = identity ? 1 : Math.min(p.sx, clamp);
  return { index: i, id: p.id, name: p.name, sx, sy: p.sy };
}
const NECK = { x: 128, y: 146 };
const f3 = (v: number) => +v.toFixed(3);
/** Whole-pixel drop for the antenna when the head squashes (floored, so the ornament never sinks into the head top). */
export const antennaDrop = (top: number, sy: number) => Math.floor((NECK.y - top) * (1 - sy));

/** Replace "@role" (and, for kits with neutrals, "@neutral") tokens with hex. */
export function paint(markup: string, roles: Record<Role, string>, neutrals?: Record<string, string>): string {
  return markup.replace(/"@([A-Za-z]+)"/g, (_, r: string) => {
    if ((ROLES as readonly string[]).includes(r)) return `"${roles[r as Role]}"`;
    if (neutrals && r in neutrals) return `"${neutrals[r]}"`;
    throw new Error(`Unknown color role @${r}`);
  });
}

// Shoulder stub for the avatar crop (replaces the body slot there).
const SHOULDERS = '<rect x="116" y="134" width="24" height="30" fill="@limbShade" stroke="@ink" stroke-width="4"/>' +
  '<path d="M80 166L80 200L176 200L176 166A48 10 0 0 0 80 166Z" fill="@body" stroke="@ink" stroke-width="6" stroke-linejoin="round"/>' +
  '<ellipse cx="128" cy="166" rx="48" ry="10" fill="@light" stroke="@ink" stroke-width="6"/>';

export type Layer = Slot | 'accessory' | 'decals' | 'mood';
export type ComposeOptions = { mode?: 'full' | 'avatar'; size?: number; background?: boolean; /** tests only: draw just these layers */ only?: Layer[] };

// ---------- masks and helpers for extras (kit v3) ----------
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const PAINT_RE = /\s(fill|stroke|stroke-width|stroke-linejoin|stroke-linecap|stroke-dasharray|stroke-dashoffset)="[^"]*"/g;
const attrOf = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
/** Head decals may sit on any painted surface of the head (lid, dome, band), not just @body, so every head has a forehead.
 *  Shapes are replayed in paint order: a later surface covers earlier cut lines; ink outlines (>= 4px) cut an 8px inset. */
function headSurfaceMask(id: string, inner: string): string {
  let m = '';
  for (const x of inner.matchAll(SHAPE_RE)) {
    const [, tag, a] = x, geom = a.replace(PAINT_RE, ''), fill = attrOf(a, 'fill'), stroke = attrOf(a, 'stroke'), sw = Number(attrOf(a, 'stroke-width') ?? 0);
    if (['@limb', '@limbShade', '@foot'].includes(fill ?? '')) { m += `<${tag}${geom} fill="black" stroke="black" stroke-width="8"/>`; continue; }
    if (fill && fill !== 'none' && fill !== '@ink') m += `<${tag}${geom} fill="white"/>`;
    if (stroke === '@ink' && sw >= 4 && (!fill || fill === 'none' || fill !== '@ink')) m += `<${tag}${geom} fill="none" stroke="black" stroke-width="${Math.max(8, sw + 3)}" stroke-linejoin="round"/>`;
  }
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256">${m}</mask>`;
}
/** Silhouette mask: white fill="@body" shapes, inset by a black 8px outline, minus limbs and claws drawn over the torso. */
function silhouetteMask(id: string, inner: string): string {
  let white = '', black = '';
  for (const m of inner.matchAll(SHAPE_RE)) {
    const [, tag, a] = m, geom = a.replace(PAINT_RE, ''), fill = attrOf(a, 'fill'), stroke = attrOf(a, 'stroke'), sw = Number(attrOf(a, 'stroke-width') ?? 0);
    if (fill === '@body') { white += `<${tag}${geom} fill="white"/>`; black += `<${tag}${geom} fill="none" stroke="black" stroke-width="8"/>`; }
    else if (['@limb', '@limbShade', '@foot'].includes(fill ?? '') || ['@limb', '@foot'].includes(stroke ?? '') || (fill === 'none' && stroke === '@ink' && sw >= 7 && white !== '')) {
      black += `<${tag}${geom}${fill && fill !== 'none' ? ' fill="black"' : ' fill="none"'}${stroke ? ` stroke="black" stroke-width="${sw}" stroke-linecap="round"` : ''}/>`;
    }
  }
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256">${white}${black}</mask>`;
}
const SEG: Record<string, number[]> = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const digitPath = (d: number, x: number, y: number, w = 6, h = 6) => [...DIGITS[d]].map((k) => { const [x0, y0, x1, y1] = SEG[k]; return `M${x + x0 * w} ${y + y0 * h}L${x + x1 * w} ${y + y1 * h}`; }).join('');
/** The panel-number decal's <g data-digits="NN"> placeholder, replaced by 7-segment ink paths for the robot's panel value. */
const panelDigits = (inner: string, v: number) => inner.replace(/<g data-digits="\d\d">[\s\S]*?<\/g>/, `<g data-digits="${String(v).padStart(2, '0')}"><path d="${digitPath(Math.floor(v / 10), 146, 178)}${digitPath(v % 10, 156, 178)}" fill="none" stroke="@ink" stroke-width="2" stroke-linecap="round"/></g>`);
const sideGroup = (inner: string, side: string) => inner.match(new RegExp(`<g data-side="${side}"[^>]*>([\\s\\S]*?)</g>`))?.[1] ?? '';
const flat = (s: string) => s.replace(/\n/g, '');

/** The head-group transform (head, face, mood, face accessories, head decals) as x' = sx*x + tx, y' = sy*y + ty. */
export function headXf(robot: Robot) {
  const st = robot.stretch && (robot.stretch.sx !== 1 || robot.stretch.sy !== 1) ? robot.stretch : null;
  // thickened outlines grow the top edge by 3.5(sy/m - 1)px when only the width shrinks; drop the head that much so its top stays put
  const grow = st ? Math.max(0, 3.5 * (st.sy / Math.min(st.sx, st.sy, 1) - 1)) : 0;
  return st ? { sx: st.sx, sy: st.sy, tx: NECK.x * (1 - st.sx), ty: NECK.y * (1 - st.sy) + grow } : { sx: 1, sy: 1, tx: 0, ty: 0 };
}

/** Head-top accessory placement: scale s (crown width x proportion, clamped per head in headMeta hat[]) about (128, 46),
 *  base line on the head's seat, lifted only as far as needed to keep the brim (data-brim) above the mood brow band. */
export function hatXf(robot: Robot) {
  const kit = robot.kit, acc = robot.extras?.accessory;
  const meta = kit.headMeta?.[robot.parts.head.id];
  const xf = headXf(robot), mapY = (y: number) => xf.sy * y + xf.ty;
  const pi = (robot.pick.proportion ?? 0) % 5;
  const s = meta?.hat?.[pi] ?? 1;
  const seat = mapY(meta?.seat ?? meta?.top ?? 40);
  const browTop = mapY((kit.extras?.moodPaint?.browTop ?? browTopFor(kit.extras?.moods ?? [])) + (meta?.browDy ?? 0));
  const base = Math.min(seat, browTop - 1 - (acc?.brim ?? 0) * s);
  return { s, base, lift: seat - base };
}

const svgOpen = (robot: Robot, vb: { x: number; y: number; w: number; h: number }, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${size}" height="${size}" data-kit="${robot.kit.version}" data-robot="${robot.key}">`;

export function compose(robot: Robot, opts: ComposeOptions = {}): string {
  const mode = opts.mode ?? 'full';
  const vb = mode === 'avatar' ? AVATAR_VIEWBOX : { x: 0, y: 0, w: 256, h: 256 };
  const size = opts.size ?? (mode === 'avatar' ? 96 : 256);
  const layers: string[] = [];
  if (opts.background ?? mode === 'avatar') layers.push(`<rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="@paper"/>`);
  const kit = robot.kit;
  if (!kit.proportions && !kit.extras && !opts.only) {
    // kits v1 and v2: the frozen composer (golden SVGs pin these bytes)
    for (const s of LAYER_ORDER) {
      if (mode === 'avatar' && s === 'body') { layers.push(`<g data-slot="shoulders">${SHOULDERS}</g>`); continue; }
      const p = robot.parts[s];
      layers.push(`<g data-slot="${s}" data-part="${p.id}">${p.inner.replace(/\n/g, '')}</g>`);
    }
    return paint(svgOpen(robot, vb, size) + layers.join('') + '</svg>', robot.colorway.roles);
  }
  const want = (l: Layer) => !opts.only || opts.only.includes(l);
  const st = robot.stretch && (robot.stretch.sx !== 1 || robot.stretch.sy !== 1) ? robot.stretch : null;
  const HM = kit.headMeta ?? {} as Record<string, HeadMeta>;
  const meta = HM[robot.parts.head.id];
  const top = meta?.top ?? 40;
  // head + face scale about the neck anchor; the antenna rides the new head top
  const xf = headXf(robot);
  const mapY = (y: number) => xf.sy * y + xf.ty;
  const headT = st ? ` transform="matrix(${f3(st.sx)} 0 0 ${f3(st.sy)} ${f3(xf.tx)} ${f3(xf.ty)})"` : '';
  const antT = st ? ` transform="translate(0 ${antennaDrop(top, st.sy)})"` : '';
  // keep outline weight when the head shrinks along an axis (ink lines stay ~7px at the thin axis)
  const comp = (inner: string) => (st && Math.min(st.sx, st.sy) < 1 ? inner.replace(/stroke-width="([\d.]+)"/g, (_m, w) => `stroke-width="${f3(+w / Math.min(st.sx, st.sy))}"`) : inner);
  const X = robot.extras;
  const acc = X?.accessory ?? null;
  const accG = (inner: string, t = '', z = acc?.z) => `<g data-slot="accessory" data-part="${acc!.id}" data-anchor="${acc!.anchor}" data-z="${z}"${t}>${inner}</g>`;
  const headMaskId = `wpk-h-${robot.parts.head.id}`;
  const headMask = () => headSurfaceMask(headMaskId, flat(robot.parts.head.inner));
  const clipHead = (inner: string) => inner.replace(/<g data-clip="head">([\s\S]*?)<\/g>/g, (_m, body) => `${headMask()}<g mask="url(#${headMaskId})">${body}</g>`);
  // ears geometry (headphones): cups hug the head sides at y 124, clamped clear of eyes, mouth and raised hands
  const ears = () => {
    const hw = (meta?.earHw ?? 56) * xf.sx, off = Math.min(56, Math.max(44, hw - 4)), ey = mapY(124), dy = ey - 124;
    const sxb = off / 56, k = (ey - 12 - (mapY(top) - 5)) / (112 - 35);
    return { off, dy, band: ` transform="matrix(${f3(sxb)} 0 0 ${f3(k)} ${f3(128 * (1 - sxb))} ${f3(ey - 12 - 112 * k)})"` };
  };
  const inHead = (l: string) => (l ? `<g data-slot="head-group"${headT}>${comp(l)}</g>` : '');

  // 1. back pieces (behind everything)
  if (acc && want('accessory')) {
    if (acc.anchor === 'back') layers.push(accG(flat(acc.inner)));
    if (acc.anchor === 'ears') { const e = ears(); layers.push(accG(flat(sideGroup(acc.inner, 'band')), e.band, -5)); }
  }
  for (const s of LAYER_ORDER) {
    if (want(s)) {
      if (mode === 'avatar' && s === 'body') layers.push(`<g data-slot="shoulders">${SHOULDERS}</g>`);
      else if (!(s === 'antenna' && X?.antennaHidden)) {
        const p = robot.parts[s];
        const t = s === 'antenna' ? antT : s === 'body' ? '' : headT;
        let inner = flat(p.inner);
        if (s === 'eyes' && X) inner = moodPupils(kit.extras!.eyeSockets, p.id, inner, X.mood);
        if (t === headT && headT) inner = comp(inner);
        layers.push(`<g data-slot="${s}" data-part="${p.id}"${t}>${inner}</g>`);
      }
    }
    // decals ride right above their target
    if (X && want('decals') && (s === 'body' || s === 'head')) {
      for (const d of X.decals.filter((d) => d.target === s)) {
        if (s === 'body' && mode === 'avatar') continue;
        const id = s === 'head' ? headMaskId : `wpk-b-${robot.parts.body.id}`;
        let inner = flat(d.inner);
        if (d.id === 'panel-number') inner = panelDigits(inner, X.panel);
        // forehead pieces re-anchor to the head's forehead band (head-meta brow), measured so they clear the top outline and every eyes part
        // cheek pieces step inward on narrow heads (head-meta cheek), mirrored left/right
        const hm = s === 'head' ? HM[robot.parts.head.id] : undefined;
        const brow = d.spot.startsWith('forehead') ? (hm?.brow ?? 0) : 0;
        const cheek = d.spot === 'cheek-left' ? (hm?.cheek ?? 0) : d.spot === 'cheek-right' ? -(hm?.cheek ?? 0) : 0;
        if (brow || cheek) inner = `<g transform="translate(${cheek} ${brow})">${inner}</g>`;
        const g = `${s === 'head' ? headMask() : silhouetteMask(id, flat(robot.parts.body.inner))}<g data-slot="decal" data-part="${d.id}" mask="url(#${id})">${inner}</g>`;
        layers.push(s === 'head' ? inHead(g) : g);
      }
    }
  }
  // mood marks over the eyes, then face, ears, neck and head-top pieces
  if (X && want('mood')) { const m = moodOverlay(kit.extras!.eyeSockets, robot.parts.eyes.id, X.mood, { ...moodTokens(robot.colorway.roles, kit.extras!.moodPaint), browDy: meta?.browDy ?? 0 }); if (m) layers.push(`<g data-slot="mood" data-part="${X.mood.id}"${headT}>${comp(m)}</g>`); }
  if (acc && want('accessory')) {
    if (acc.anchor === 'face') layers.push(accG(comp(clipHead(flat(acc.inner))), headT));
    if (acc.anchor === 'ears') {
      const e = ears();
      layers.push(accG(`<g transform="translate(${f3(-(e.off - 56))} ${f3(e.dy)})">${flat(sideGroup(acc.inner, 'left'))}</g><g transform="translate(${f3(e.off - 56)} ${f3(e.dy)})">${flat(sideGroup(acc.inner, 'right'))}</g>`));
    }
    if (acc.anchor === 'neck') layers.push(accG(flat(acc.inner)));
    if (acc.anchor === 'head-top') { const h = hatXf(robot), HS = kit.hatSeat; layers.push(accG(h.s === 1 ? flat(acc.inner) : flat(acc.inner).replace(/stroke-width="([\d.]+)"/g, (_m, w) => `stroke-width="${f3(+w / h.s)}"`), ` transform="${h.s === 1 ? `translate(0 ${f3(h.base - HS)})` : `matrix(${f3(h.s)} 0 0 ${f3(h.s)} ${f3(128 * (1 - h.s))} ${f3(h.base - HS * h.s)})`}"`)); }
  }
  return paint(svgOpen(robot, vb, size) + layers.join('') + '</svg>', robot.colorway.roles, kit.neutrals);
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
/**
 * Opt-in group mode (kits with groupMode): decorrelate mouths inside a small group, e.g. one leaderboard page.
 * Deterministic in the SET of ids (input order and duplicates don't matter). Members are walked in
 * sha256('group', id) order; a member whose mouth is already taken in the current block of N (N = mouth count)
 * steps forward to the next free mouth. The first holder of a mouth keeps its per-id robot. Trade-off: an agent
 * whose mouth moved looks slightly different in this group than on its own profile.
 */
export function picksForGroup(kit: Kit, ids: string[]): Map<string, Pick> {
  const n = kit.parts.mouth.length;
  const uniq = [...new Set(ids)].map((id) => ({ id, h: hex(hash(kit, 'group', id)) })).sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : 0));
  const out = new Map<string, Pick>();
  let used = new Set<number>();
  for (const { id } of uniq) {
    if (used.size >= n) used = new Set();
    const p = pickForId(kit, id);
    let m = p.mouth;
    while (used.has(m)) m = (m + 1) % n;
    used.add(m);
    out.set(id, { ...p, mouth: m });
  }
  return out;
}
export const robotsForGroup = (kit: Kit, ids: string[], opts: ResolveOptions = {}) => {
  const g = picksForGroup(kit, ids);
  return ids.map((id) => resolve(kit, g.get(id)!, opts));
};

export const robotForId = (kit: Kit, id: string, opts: ResolveOptions = {}) => resolve(kit, pickForId(kit, id), opts);
export const svgForId = (kit: Kit, id: string, opts?: ComposeOptions, ro: ResolveOptions = {}) => compose(robotForId(kit, id, ro), opts);
export const robotForCrew = (kit: Kit, model: string, role: string, member?: string, opts: ResolveOptions = {}) => resolve(kit, pickForCrew(kit, model, role, member), opts);

/** Distinct decal sets a kit can draw (0, 1 or 2 decals, never two on one spot). */
export function decalSets(kit: Kit, panelDigits = false) {
  const D = kit.extras?.decals ?? [];
  const w = (d: Decal) => (panelDigits && d.id === 'panel-number' ? 100 : 1);
  let n = 1;
  D.forEach((a, i) => { n += w(a); D.slice(i + 1).forEach((b) => { if (a.spot !== b.spot) n += w(a) * w(b); }); });
  return n;
}

/** Hash picks a kit can make (kit v3: accessory options x moods x distinct decal sets, panel digits not counted). */
export const totalCombinations = (kit: Kit) => {
  const c = sliceCounts(kit);
  const x = kit.extras ? c.accessory * c.mood * decalSets(kit) : 1;
  return Object.values(slotCounts(kit)).reduce((a, b) => a * b, 1) * c.proportion * x;
};

/** Distinct robots actually reachable after the likeness guard and swap rules (enumerates the slots they touch). */
const reachMemo = new Map<string, number>();
export function reachableCombinations(kit: Kit, { panelDigits = false } = {}) {
  const mk = `${kit.version}/${panelDigits}`;
  if (!reachMemo.has(mk)) reachMemo.set(mk, reachable(kit, panelDigits));
  return reachMemo.get(mk)!;
}
function reachable(kit: Kit, panelDigits: boolean) {
  if (!kit.likenessGuard && !kit.extras) return totalCombinations(kit);
  const c = sliceCounts(kit);
  if (kit.extras) {
    // guards and swap rules touch head/eyes/antenna/colorway/accessory, and mood touches body: enumerate those, multiply the rest
    const seen = new Set<string>();
    for (let h = 0; h < c.head; h++) for (let e = 0; e < c.eyes; e++) for (let a = 0; a < c.antenna; a++) for (let cw = 0; cw < c.colorway; cw++) for (let ac = 0; ac < c.accessory; ac++)
      seen.add(resolve(kit, { head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: cw, accessory: ac }).key);
    const bodyMood = new Set<string>();
    for (let b = 0; b < c.body; b++) for (let m = 0; m < c.mood; m++) bodyMood.add(`${posedBody(kit.parts.body[b].id, kit.extras.moods[m])}/${m}`);
    return seen.size * c.mouth * c.proportion * bodyMood.size * decalSets(kit, panelDigits);
  }
  const seen = new Set<string>();
  for (let h = 0; h < c.head; h++) for (let e = 0; e < c.eyes; e++) for (let a = 0; a < c.antenna; a++) for (let cw = 0; cw < c.colorway; cw++) {
    seen.add(resolve(kit, { head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: cw }).key);
  }
  return seen.size * c.mouth * c.body * c.proportion;
}
