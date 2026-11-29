// Deterministic Tin Can Crew generator. Proposed POC.
import { sha256 } from '@noble/hashes/sha2.js';
import { AVATAR_VIEWBOX, LAYER_ORDER, NEUTRALS, ROLES, type Colorway, type Role, type Slot } from './kit';
import { isVisor, KITS, LATEST_KIT, LIKENESS_V2, MAX_HEAD_HALF_WIDTH, type Kit, type Proportion } from './kits';
import HEAD_META from './head-meta.json';
import { PARTS, type Part } from './parts';
import type { Accessory, Decal } from './extras';
import { moodOverlay, moodPupils, moodTokens, posedBody, BROW_TOP, EYE_SOCKETS, type Mood } from './moods';

export type Pick = Record<Slot, number> & { colorway: number; proportion?: number; accessory?: number; decalCount?: number; decalA?: number; decalB?: number; mood?: number; panel?: number };
export type Stretch = { index: number; id: string; name: string; sx: number; sy: number };
/** Kit v3 extras on a resolved robot. accessory null = none. */
export type RobotExtras = { accessory: Accessory | null; antennaHidden: boolean; decals: Decal[]; panel: number; mood: Mood; swapped: string[] };
export type Robot = { kit: number; pick: Pick; parts: Record<Slot, Part>; colorway: Colorway; key: string; guarded: boolean; stretch: Stretch | null; extras?: RobotExtras };

const enc = new TextEncoder();
export function hash(domain: string, value: string, kit = LATEST_KIT): Uint8Array {
  return sha256(enc.encode(`wp-robot/v${kit}/${domain}:${value.normalize('NFC')}`));
}
/** Big-endian uint16 at byte offset 2*k, reduced mod count. */
export const slice = (h: Uint8Array, k: number, count: number) => ((h[2 * k] << 8) | h[2 * k + 1]) % count;

/** Slot order inside the id hash. Never reorder; append new slots at the end. */
export const ID_SLICES = ['head', 'eyes', 'mouth', 'antenna', 'body', 'colorway', 'proportion', 'accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel'] as const;
const EXTRA_SLICES = new Set(['accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel']);
/** decalCount slice -> number of decals (25% none, 50% one, 25% two). */
export const DECAL_COUNT_TABLE = [0, 1, 1, 2];

const kitOf = (v: number | Kit): Kit => (typeof v === 'number' ? KITS[v] : v);
const countsOf = (k: Kit) => ({ head: k.parts.head.length, eyes: k.parts.eyes.length, mouth: k.parts.mouth.length, antenna: k.parts.antenna.length, body: k.parts.body.length, colorway: k.colorways.length, proportion: k.proportions?.length ?? 1,
  accessory: (k.extras?.accessories.length ?? 0) + 1, decalCount: DECAL_COUNT_TABLE.length, decalA: k.extras?.decals.length ?? 1, decalB: Math.max(1, (k.extras?.decals.length ?? 1) - 1), mood: k.extras?.moods.length ?? 1, panel: 100 });

export function pickForId(id: string, kit: number = LATEST_KIT): Pick {
  const h = hash('id', id, kit);
  const counts = countsOf(KITS[kit]);
  const out = {} as Pick;
  ID_SLICES.forEach((s, k) => {
    if (s === 'proportion' && !KITS[kit].proportions) return;
    if (EXTRA_SLICES.has(s) && !KITS[kit].extras) return;
    (out as any)[s] = slice(h, k, counts[s]);
  });
  return out;
}

/** Proposed crew mode: model picks head + colorway, role picks eyes + antenna, member picks mouth + body. */
export function pickForCrew(model: string, role: string, member = '0', kit: number = LATEST_KIT): Pick {
  const k = KITS[kit], c = countsOf(k);
  const mm = model.trim().toLowerCase(), rr = role.trim().toLowerCase();
  const m = hash('model', mm, kit), r = hash('role', rr, kit), x = hash('member', `${mm}|${rr}|${member}`, kit);
  const p: Pick = { head: slice(m, 0, c.head), colorway: slice(m, 1, c.colorway), eyes: slice(r, 0, c.eyes), antenna: slice(r, 1, c.antenna), mouth: slice(x, 0, c.mouth), body: slice(x, 1, c.body) };
  if (k.proportions) p.proportion = slice(x, 2, c.proportion);
  if (k.extras) Object.assign(p, { accessory: slice(r, 2, c.accessory), mood: slice(x, 3, c.mood), decalCount: slice(x, 4, c.decalCount), decalA: slice(x, 5, c.decalA), decalB: slice(x, 6, c.decalB), panel: slice(x, 7, c.panel) });
  return p;
}

export type ResolveOptions = { guard?: boolean; mood?: string };
export function resolve(pick: Pick, kitIn: number | Kit = LATEST_KIT, { guard = true, mood: moodOverride }: ResolveOptions = {}): Robot {
  const kit = kitOf(kitIn);
  const parts = Object.fromEntries(LAYER_ORDER.map((s) => [s, kit.parts[s][pick[s]]])) as Record<Slot, Part>;
  let cwIndex = pick.colorway, guarded = false;
  const lk = kit.likeness ?? (kit.version >= 2 ? LIKENESS_V2 : undefined);
  if (guard && lk && isVisor(parts.eyes)) {
    // deterministic: step forward to the next non-gray colorway
    while (lk.gray.includes(kit.colorways[cwIndex].id)) { cwIndex = (cwIndex + 1) % kit.colorways.length; guarded = true; }
    // and a tall rounded can + visor never gets a plain ball antenna (the famous trio), on any color
    if (lk.tallRounded.includes(parts.head.id)) {
      let a = pick.antenna;
      while (lk.ballAntennas.includes(kit.parts.antenna[a].id)) { a = (a + 1) % kit.parts.antenna.length; guarded = true; }
      parts.antenna = kit.parts.antenna[a];
    }
  }
  const colorway = kit.colorways[cwIndex];
  const stretch = kit.proportions ? stretchFor(parts.head, kit.proportions, pick.proportion ?? 0) : null;
  const extras = kit.extras ? resolveExtras(pick, kit, parts, moodOverride) : undefined;
  const ids = LAYER_ORDER.map((s) => (s === 'antenna' && extras?.antennaHidden ? 'no-antenna' : parts[s].id));
  const tail = extras ? [extras.accessory?.id ?? 'no-accessory', extras.decals.length ? extras.decals.map((d) => (d.id === 'panel-number' ? `${d.id}-${String(extras.panel).padStart(2, '0')}` : d.id)).join('+') : 'no-decals', extras.mood.id] : [];
  const key = [...ids, colorway.id, ...(stretch ? [stretch.id] : []), ...tail].join('.');
  const antennaIndex = kit.parts.antenna.indexOf(parts.antenna);
  return { kit: kit.version, pick: { ...pick, colorway: cwIndex, antenna: antennaIndex }, parts, colorway, key, guarded, stretch, ...(extras ? { extras } : {}) };
}

/** Swap rules for kit v3 extras. Deterministic: every rule steps forward through its own list. */
function resolveExtras(pick: Pick, kit: Kit, parts: Record<Slot, Part>, moodOverride?: string): RobotExtras {
  const X = kit.extras!, swapped: string[] = [];
  // mood (+ optional arm pose inside the same torso family)
  const mood = (moodOverride && X.moods.find((m) => m.id === moodOverride)) || X.moods[(pick.mood ?? 0) % X.moods.length];
  const posed = posedBody(parts.body.id, mood);
  if (posed !== parts.body.id) { parts.body = PARTS.body.find((b) => b.id === posed)!; swapped.push(`pose:${posed}`); }
  // accessory: index 0 is none. Face pieces need two eye sockets.
  const n = X.accessories.length + 1;
  let ai = (pick.accessory ?? 0) % n;
  const ok = (i: number) => i === 0 || X.accessories[i - 1].anchor !== 'face' || (EYE_SOCKETS[parts.eyes.id]?.sockets.length ?? 0) === 2;
  while (!ok(ai)) { ai = (ai + 1) % n; swapped.push('accessory:face-needs-two-eyes'); }
  const accessory = ai === 0 ? null : X.accessories[ai - 1];
  // a hat replaces the antenna (no antenna/accessory clash on the head top)
  const antennaHidden = accessory?.anchor === 'head-top';
  // decals: 0-2, distinct, never two on the same spot
  const count = DECAL_COUNT_TABLE[(pick.decalCount ?? 0) % DECAL_COUNT_TABLE.length];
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

/** Proportion for a head, with widening clamped to the head's measured half-width. */
export type HeadMeta = { hw: number; top: number; earHw?: number; seat?: number; brow?: number; cheek?: number; crownHw?: number; hat?: number[]; browDy?: number; sx?: number[] };
/** Head-top accessories are authored with their crown base on y 46; the composer moves that line onto the head's seat. */
export const HAT_SEAT = 46;
export function stretchFor(head: Part, props: Proportion[], index: number): Stretch {
  const p = props[index % props.length];
  const meta = (HEAD_META as Record<string, HeadMeta>)[head.id];
  const i = index % props.length;
  const identity = p.sx === 1 && p.sy === 1;
  const clamp = meta?.sx?.[i] ?? Math.floor((MAX_HEAD_HALF_WIDTH / (meta?.hw ?? MAX_HEAD_HALF_WIDTH)) * 1000) / 1000;
  const sx = identity ? 1 : Math.min(p.sx, clamp);
  return { index: index % props.length, id: p.id, name: p.name, sx, sy: p.sy };
}
const NECK = { x: 128, y: 146 };
const f3 = (v: number) => +v.toFixed(3);
/** Whole-pixel drop for the antenna when the head squashes (floored, so the ornament never sinks into the head top). */
export const antennaDrop = (top: number, sy: number) => Math.floor((NECK.y - top) * (1 - sy));

export function paint(markup: string, roles: Record<Role, string>): string {
  return markup.replace(/"@([A-Za-z]+)"/g, (_, r: string) => {
    if ((ROLES as readonly string[]).includes(r)) return `"${roles[r as Role]}"`;
    if (r in NEUTRALS) return `"${NEUTRALS[r as keyof typeof NEUTRALS]}"`;
    throw new Error(`Unknown color role @${r}`);
  });
}

// Shoulder stub for the avatar crop (replaces the body slot there).
const SHOULDERS = '<rect x="116" y="134" width="24" height="30" fill="@limbShade" stroke="@ink" stroke-width="4"/>' +
  '<path d="M80 166L80 200L176 200L176 166A48 10 0 0 0 80 166Z" fill="@body" stroke="@ink" stroke-width="6" stroke-linejoin="round"/>' +
  '<ellipse cx="128" cy="166" rx="48" ry="10" fill="@light" stroke="@ink" stroke-width="6"/>';

export type Layer = Slot | 'accessory' | 'decals' | 'mood';
export type ComposeOptions = { mode?: 'full' | 'avatar'; size?: number; background?: boolean; only?: Layer[] };

// ---------- masks and helpers for extras ----------
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const PAINT_RE = /\s(fill|stroke|stroke-width|stroke-linejoin|stroke-linecap|stroke-dasharray|stroke-dashoffset)="[^"]*"/g;
const attrOf = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
/** Silhouette mask: white fill="@body" shapes, inset by a black 8px outline, minus limbs and claws drawn over the torso. */
/** Head decals may sit on any painted surface of the head (lid, dome, band), not just @body, so every head has a forehead.
 *  Shapes are replayed in paint order: a later surface covers earlier cut lines; ink outlines (>= 5px) cut an 8px inset. */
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

/** Head-top accessory placement: scale s (crown width x proportion, clamped per head in head-meta hat[]) about (128, 46),
 *  base line on the head's seat, lifted only as far as needed to keep the brim (data-brim) above the mood brow band. */
export function hatXf(robot: Robot) {
  const acc = robot.extras?.accessory;
  const meta = (HEAD_META as Record<string, HeadMeta>)[robot.parts.head.id];
  const xf = headXf(robot), mapY = (y: number) => xf.sy * y + xf.ty;
  const pi = (robot.pick.proportion ?? 0) % 5;
  const s = meta?.hat?.[pi] ?? 1;
  const seat = mapY(meta?.seat ?? meta?.top ?? 40);
  const browTop = mapY(BROW_TOP + (meta?.browDy ?? 0));
  const base = Math.min(seat, browTop - 1 - (acc?.brim ?? 0) * s);
  return { s, base, lift: seat - base };
}

export function compose(robot: Robot, opts: ComposeOptions = {}): string {
  const mode = opts.mode ?? 'full';
  const vb = mode === 'avatar' ? AVATAR_VIEWBOX : { x: 0, y: 0, w: 256, h: 256 };
  const size = opts.size ?? (mode === 'avatar' ? 96 : 256);
  const layers: string[] = [];
  const want = (l: Layer) => !opts.only || opts.only.includes(l);
  if (opts.background ?? mode === 'avatar') layers.push(`<rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="@paper"/>`);
  const st = robot.stretch && (robot.stretch.sx !== 1 || robot.stretch.sy !== 1) ? robot.stretch : null;
  const meta = (HEAD_META as Record<string, HeadMeta>)[robot.parts.head.id];
  const top = meta?.top ?? 40;
  // head + face scale about the neck anchor; the antenna rides the new head top
  // thickened outlines (below) grow the top edge by 3.5(sy/m - 1)px when only the width shrinks; drop the head that much so its top stays put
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
        if (s === 'eyes' && X) inner = moodPupils(p.id, inner, X.mood);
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
        const hm = s === 'head' ? (HEAD_META as Record<string, HeadMeta>)[robot.parts.head.id] : undefined;
        const brow = d.spot.startsWith('forehead') ? (hm?.brow ?? 0) : 0;
        const cheek = d.spot === 'cheek-left' ? (hm?.cheek ?? 0) : d.spot === 'cheek-right' ? -(hm?.cheek ?? 0) : 0;
        if (brow || cheek) inner = `<g transform="translate(${cheek} ${brow})">${inner}</g>`;
        const g = `${s === 'head' ? headMask() : silhouetteMask(id, flat(robot.parts.body.inner))}<g data-slot="decal" data-part="${d.id}" mask="url(#${id})">${inner}</g>`;
        layers.push(s === 'head' ? inHead(g) : g);
      }
    }
  }
  // mood marks over the eyes, then face, ears, neck and head-top pieces
  if (X && want('mood')) { const m = moodOverlay(robot.parts.eyes.id, X.mood, { ...moodTokens(robot.colorway.roles), browDy: meta?.browDy ?? 0 }); if (m) layers.push(`<g data-slot="mood" data-part="${X.mood.id}"${headT}>${comp(m)}</g>`); }
  if (acc && want('accessory')) {
    if (acc.anchor === 'face') layers.push(accG(comp(clipHead(flat(acc.inner))), headT));
    if (acc.anchor === 'ears') {
      const e = ears();
      layers.push(accG(`<g transform="translate(${f3(-(e.off - 56))} ${f3(e.dy)})">${flat(sideGroup(acc.inner, 'left'))}</g><g transform="translate(${f3(e.off - 56)} ${f3(e.dy)})">${flat(sideGroup(acc.inner, 'right'))}</g>`));
    }
    if (acc.anchor === 'neck') layers.push(accG(flat(acc.inner)));
    if (acc.anchor === 'head-top') { const h = hatXf(robot); layers.push(accG(h.s === 1 ? flat(acc.inner) : flat(acc.inner).replace(/stroke-width="([\d.]+)"/g, (_m, w) => `stroke-width="${f3(+w / h.s)}"`), ` transform="${h.s === 1 ? `translate(0 ${f3(h.base - HAT_SEAT)})` : `matrix(${f3(h.s)} 0 0 ${f3(h.s)} ${f3(128 * (1 - h.s))} ${f3(h.base - HAT_SEAT * h.s)})`}"`)); }
  }
  return paint(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${size}" height="${size}" data-kit="${robot.kit}" data-robot="${robot.key}">` +
    layers.join('') + '</svg>', robot.colorway.roles);
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
/**
 * Opt-in group mode (Proposed): decorrelate mouths inside a small group, e.g. one leaderboard page.
 * Deterministic in the SET of ids (input order and duplicates don't matter). Members are walked in
 * hash order; a member whose mouth is already taken in the current block of N (N = mouth count) steps
 * forward to the next free mouth. The first holder of a mouth keeps its per-id robot. Trade-off: an agent
 * whose mouth moved looks slightly different in this group than on its own profile.
 */
export function picksForGroup(ids: string[], kit: number = LATEST_KIT): Map<string, Pick> {
  const n = KITS[kit].parts.mouth.length;
  const uniq = [...new Set(ids)].map((id) => ({ id, h: hex(hash('group', id, kit)) })).sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : 0));
  const out = new Map<string, Pick>();
  let used = new Set<number>();
  for (const { id } of uniq) {
    if (used.size >= n) used = new Set();
    const p = pickForId(id, kit);
    let m = p.mouth;
    while (used.has(m)) m = (m + 1) % n;
    used.add(m);
    out.set(id, { ...p, mouth: m });
  }
  return out;
}
export const robotsForGroup = (ids: string[], kit: number = LATEST_KIT, opts: ResolveOptions = {}) => {
  const g = picksForGroup(ids, kit);
  return ids.map((id) => resolve(g.get(id)!, kit, opts));
};

export const robotForId = (id: string, kit: number = LATEST_KIT, opts: ResolveOptions = {}) => resolve(pickForId(id, kit), kit, opts);
export const svgForId = (id: string, opts?: ComposeOptions, kit: number = LATEST_KIT, ro: ResolveOptions = {}) => compose(robotForId(id, kit, ro), opts);
export const robotForCrew = (model: string, role: string, member?: string, kit: number = LATEST_KIT) => resolve(pickForCrew(model, role, member, kit), kit);

export const totalCombinations = (kit: number = LATEST_KIT) => {
  const c = countsOf(KITS[kit]);
  // kit v3 extras: accessory options x moods x distinct decal sets (panel digits not counted)
  const x = KITS[kit].extras ? c.accessory * c.mood * decalSets(kit) : 1;
  return c.head * c.eyes * c.mouth * c.antenna * c.body * c.colorway * c.proportion * x;
};
/** Distinct robots actually reachable after the likeness guard (enumerates the guarded slots). */
const reachMemo = new Map<string, number>();
export function reachableCombinations(kit: number = LATEST_KIT, { panelDigits = false } = {}): number {
  const mk = `${kit}/${panelDigits}`;
  if (!reachMemo.has(mk)) reachMemo.set(mk, reachable(kit, panelDigits));
  return reachMemo.get(mk)!;
}
/** Distinct decal sets a kit can draw (0, 1 or 2 decals, never two on one spot). */
export function decalSets(kit: number = LATEST_KIT, panelDigits = false) {
  const D = KITS[kit].extras?.decals ?? [];
  const w = (d: Decal) => (panelDigits && d.id === 'panel-number' ? 100 : 1);
  let n = 1;
  D.forEach((a, i) => { n += w(a); D.slice(i + 1).forEach((b) => { if (a.spot !== b.spot) n += w(a) * w(b); }); });
  return n;
}
function reachable(kit: number, panelDigits: boolean): number {
  const k = KITS[kit], c = countsOf(k);
  if (kit < 2) return totalCombinations(kit);
  if (k.extras) {
    // guards and swap rules touch head/eyes/antenna/colorway/accessory, and mood touches body: enumerate those, multiply the rest
    const seen = new Set<string>();
    for (let h = 0; h < c.head; h++) for (let e = 0; e < c.eyes; e++) for (let a = 0; a < c.antenna; a++) for (let cw = 0; cw < c.colorway; cw++) for (let ac = 0; ac < c.accessory; ac++)
      seen.add(resolve({ head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: cw, accessory: ac }, kit).key);
    const bodyMood = new Set<string>();
    for (let b = 0; b < c.body; b++) for (let m = 0; m < c.mood; m++) bodyMood.add(`${posedBody(k.parts.body[b].id, k.extras.moods[m])}/${m}`);
    return seen.size * c.mouth * c.proportion * bodyMood.size * decalSets(kit, panelDigits);
  }
  const seen = new Set<string>();
  for (let h = 0; h < c.head; h++) for (let e = 0; e < c.eyes; e++) for (let a = 0; a < c.antenna; a++) for (let cw = 0; cw < c.colorway; cw++) {
    seen.add(resolve({ head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: cw }, kit).key);
  }
  return seen.size * c.mouth * c.body * c.proportion;
}
