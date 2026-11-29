// Kit v7's "pose" style: basquiat's PFP pose mode, pose B (three-quarter turn), every robot facing right.
// Andrew via basquiat, 2026-11-29 1:57 PM: "ship pose B (the 3/4 turn) only, with every robot facing right" (no
// handle-hash direction). Ported from basquiat's generator src/styles/pose.ts (sha256 9c25f446aad46b94, 2026-11-29): the
// cylinder wrap, gaze, turnHead, turnBody, lean, HEAD_R/BODY_R/HEAD_TOP tables and poseRobot() are his code unchanged.
// Port changes:
// - no poseDir (sha256 'wp-pose/v1/' direction): the kit's style fixes pose 'turn' and dir 'right';
// - composePosed() takes the resolved kit-v2 robot (src/render.ts draw()), so crew mode works like every kit;
// - the likeness guard (his v6draft.ts v6Robot, needsGuard, mobAntenna in mob.ts) is ported below as poseGuard():
//   gray rounded heads get the square-capped coil instead of the ball tip (about 7% of robots: 138 of the 2,000-id sweep), as in his pose mode, on every facing (front too).
// Kit files, robotForId and v1-v5 output are untouched (it works on copies of the parts).
import type { ComposeOptions, Robot } from '../generator';
import { compose } from '../generator';
import type { Part } from '../kits';
import { applyWeight } from './weight';

export type Pose = 'gaze' | 'turn' | 'bust';
export type Dir = 'left' | 'right';
export const POSES: Pose[] = ['gaze', 'turn', 'bust'];
/** bustHead: the head inside the bust crop, 'gaze' (direction C as briefed) or 'turn' (C with B's three-quarter head). */
export type PoseOptions = Omit<ComposeOptions, 'only'> & { pose: Pose; dir?: Dir; bustHead?: 'gaze' | 'turn' };

const sgn = (d: Dir) => (d === 'right' ? 1 : -1);
const f2 = (v: number) => +v.toFixed(2);
const DEG = Math.PI / 180;

/** Head half-width (no ears) as a function of y, read from the kit-2 head files. The bell dome tapers. */
export const HEAD_R: Record<string, (y: number) => number> = {
  'tall-dome': () => 46, bullet: () => 44, 'squat-dome': () => 58, 'trash-lid': () => 50, capsule: () => 46,
  'bell-dome': (y) => 42 + 14 * Math.min(1, Math.max(0, (y - 64) / 72)), 'tall-can': () => 44, 'dome-can': () => 50,
};
/** Torso half-width at the chest, for the body turn. */
const BODY_R: Record<string, number> = { 'barrel-noodle-wave': 44, 'barrel-noodle-hips': 42, 'trash-can-shrug': 44, 'trash-can-dangle': 44 };

export const POSE = {
  gaze: { face: 14, lean: 10 }, // degrees: face wrap round the head, antenna lean
  turn: { face: 24, body: 12, lean: 8, earIn: 0.09 },
  bust: { face: 14, lean: 8, box: 154, y0: 4, off: 8 },
} as const;

// ---------- cylinder wrap ----------
// A face feature at x sits on a can of half-width R; turning by t moves it to 128 + R sin(asin((x-128)/R) + t).
type Wrap = { t: number; R: (y: number) => number };
const phi = (w: Wrap, x: number, y: number) => Math.asin(Math.max(-0.999, Math.min(0.999, (x - 128) / w.R(y))));
export const wrapX = (w: Wrap, x: number, y: number) => 128 + w.R(y) * Math.sin(phi(w, x, y) + w.t);
export const wrapK = (w: Wrap, x: number, y: number) => { const p = phi(w, x, y); return Math.max(0.15, Math.cos(p + w.t)) / Math.max(0.2, Math.cos(p)); };

const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
const drop = (a: string, ...ks: string[]) => ks.reduce((s, k) => s.replace(new RegExp(`\\s${k}="[^"]*"`), ''), a);

/** Map one path's d through the wrap. Absolute M L H V C Q A Z only (all the kit-2 face parts use). */
export function wrapPath(d: string, w: Wrap): string {
  const out: string[] = [];
  let cx = 0, cy = 0;
  const P = (x: number, y: number) => `${f2(wrapX(w, x, y))} ${f2(y)}`;
  for (const [, c, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args.match(NUM) ?? []).map(Number);
    if (c === 'Z' || c === 'z') { out.push('Z'); continue; }
    if (c === 'M' || c === 'L') { for (let i = 0; i < n.length; i += 2) { out.push(`${i === 0 ? c : 'L'}${P(n[i], n[i + 1])}`); cx = n[i]; cy = n[i + 1]; } }
    else if (c === 'H') { for (const x of n) { out.push(`L${P(x, cy)}`); cx = x; } }
    else if (c === 'V') { for (const y of n) { out.push(`L${P(cx, y)}`); cy = y; } }
    else if (c === 'C' || c === 'Q') { const k = c === 'C' ? 6 : 4; for (let i = 0; i < n.length; i += k) { const pts = []; for (let j = 0; j < k; j += 2) pts.push(P(n[i + j], n[i + j + 1])); out.push(c + pts.join(' ')); cx = n[i + k - 2]; cy = n[i + k - 1]; } }
    else if (c === 'A') { for (let i = 0; i < n.length; i += 7) { const [rx, ry, rot, la, sw, x, y] = n.slice(i, i + 7); const kk = (wrapK(w, cx, cy) + wrapK(w, x, y)) / 2; out.push(`A${f2(rx * kk)} ${ry} ${rot} ${la} ${sw} ${P(x, y)}`); cx = x; cy = y; } }
    else throw new Error(`pose wrap: unsupported path command ${c}`);
  }
  return out.join('');
}
const rectPath = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return r ? `M${x + r} ${y}L${x + w - r} ${y}A${r} ${r} 0 0 1 ${x + w} ${y + r}L${x + w} ${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}L${x + r} ${y + h}A${r} ${r} 0 0 1 ${x} ${y + h - r}L${x} ${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
    : `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;
};
/** Wrap one element (rect, circle, ellipse, path, polyline, polygon). Circles become ellipses, rects become paths. */
export function wrapEl(tag: string, a: string, w: Wrap): string {
  const g = (k: string) => Number(at(a, k) ?? 0);
  if (tag === 'circle' || tag === 'ellipse') {
    const x = g('cx'), y = g('cy'), rx = tag === 'circle' ? g('r') : g('rx'), ry = tag === 'circle' ? g('r') : g('ry');
    return `<ellipse cx="${f2(wrapX(w, x, y))}" cy="${y}" rx="${f2(rx * wrapK(w, x, y))}" ry="${ry}"${drop(a, 'cx', 'cy', 'r', 'rx', 'ry')}/>`;
  }
  if (tag === 'rect') return `<path d="${wrapPath(rectPath(g('x'), g('y'), g('width'), g('height'), g('rx')), w)}"${drop(a, 'x', 'y', 'width', 'height', 'rx', 'ry')}/>`;
  if (tag === 'path') return `<path d="${wrapPath(at(a, 'd')!, w)}"${drop(a, 'd')}/>`;
  if (tag === 'polyline' || tag === 'polygon') {
    const n = (at(a, 'points')!.match(NUM) ?? []).map(Number), pts: string[] = [];
    for (let i = 0; i < n.length; i += 2) pts.push(`${f2(wrapX(w, n[i], n[i + 1]))},${n[i + 1]}`);
    return `<${tag} points="${pts.join(' ')}"${drop(a, 'points')}/>`;
  }
  throw new Error(`pose wrap: unsupported element ${tag}`);
}
const EL_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const flat = (s: string) => s.replace(/\n/g, '');
export const wrapInner = (inner: string, w: Wrap, pick: (tag: string, a: string) => boolean = () => true) =>
  flat(inner).replace(EL_RE, (m, tag, a) => (pick(tag, a) ? wrapEl(tag, a, w) : m));

// ---------- gaze: pupils to one side of their sockets ----------
type Circ = { x: number; y: number; r: number };
/** Push every pupil (ink dot), iris (@glass) and glint (small eyeWhite) toward s, as far as its socket allows. */
export function gazeEyes(inner: string, s: number): string {
  const els = [...flat(inner).matchAll(EL_RE)].map((m) => ({ m: m[0], tag: m[1], a: m[2] }));
  const circ = (a: string): Circ => ({ x: Number(at(a, 'cx')), y: Number(at(a, 'cy')), r: Number(at(a, 'r') ?? at(a, 'rx')) });
  const isRound = (t: string) => t === 'circle' || t === 'ellipse';
  // sockets: white or glowing discs big enough to hold a pupil
  const sockets = els.filter((e) => isRound(e.tag) && ['@eyeWhite', '@accent'].includes(at(e.a, 'fill') ?? '') && circ(e.a).r >= 8).map((e) => circ(e.a));
  const movers = (e: { tag: string; a: string }) => isRound(e.tag) && (['@ink', '@glass'].includes(at(e.a, 'fill') ?? '') || (at(e.a, 'fill') === '@eyeWhite' && circ(e.a).r <= 2.6));
  const home = (c: Circ) => sockets.filter((k) => Math.hypot(k.x - c.x, k.y - c.y) < k.r).sort((p, q) => p.r - q.r)[0];
  // one shift per socket, set by its largest mover (iris or pupil), so pupil, iris and glint move together
  const shift = new Map<Circ, number>();
  for (const k of sockets) {
    const ms = els.filter((e) => movers(e) && at(e.a, 'fill') !== '@eyeWhite').map((e) => circ(e.a)).filter((c) => home(c) === k);
    if (!ms.length) continue;
    const big = ms.sort((p, q) => q.r - p.r)[0];
    shift.set(k, k.x + s * Math.max(0, k.r - big.r - 1.2) - big.x);
  }
  return els.map((e) => {
    if (!movers(e)) return e.m;
    const c = circ(e.a), k = home(c), dx = k ? shift.get(k) : undefined;
    if (dx === undefined) return e.m;
    return e.m.replace(/\scx="([^"]*)"/, ` cx="${f2(c.x + dx)}"`);
  }).join('');
}

// ---------- the pose ----------
/** x extent of a circle or rect (the only shapes kit-2 ear bolts use). */
const xExtent = (a: string, tag: string): [number, number] | null => {
  const g = (k: string) => Number(at(a, k) ?? NaN);
  if (tag === 'circle') return [g('cx') - g('r'), g('cx') + g('r')];
  if (tag === 'rect') return [g('x'), g('x') + g('width')];
  return null;
};
/** Mirror the shade and highlight shapes about x 128 (light rides to the other side). */
export const mirrorLight = (inner: string) => inner.replace(EL_RE, (m, _tag, a) =>
  at(a, 'fill') === '@shade' || at(a, 'stroke') === '@light' || (at(a, 'fill') === '@light' && /^\s*x=/.test(a)) ? `<g transform="matrix(-1 0 0 1 256 0)">${m}</g>` : m);
/** Face turn in radians for a head: the briefed angle, capped so the face's outer edge (x 90-166, at the eye line top)
 *  never wraps past 78 degrees, i.e. stays on the front of narrow cans (tall-can, bullet, bell-dome top). */
export const FACE_EDGE = 39, MAX_WRAP = 78;
export const faceTurn = (head: string, deg: number) => {
  const R = HEAD_R[head]?.(77) ?? 48;
  return Math.min(deg, MAX_WRAP - Math.asin(Math.min(0.999, FACE_EDGE / R)) / DEG) * DEG;
};
/** Three-quarter head: face details wrap, the leading ear tucks behind the head, the trailing one slides onto its side. */
function turnHead(head: Part, s: number): Part {
  const R = HEAD_R[head.id];
  if (!R) throw new Error(`pose turn: no geometry for head ${head.id}`);
  const t = s * faceTurn(head.id, POSE.turn.face), w: Wrap = { t, R };
  const r0 = R(96), back: string[] = [];
  let front = flat(head.inner).replace(EL_RE, (m, tag, a) => {
    const fill = at(a, 'fill') ?? '', sw = Number(at(a, 'stroke-width') ?? 0), ext = xExtent(a, tag);
    // an ear bolt sits wholly on one side, reaching past the head edge
    const ear = !!ext && (ext[1] < 128 - r0 + 8 || ext[0] > 128 + r0 - 8) && (ext[0] < 128 - r0 || ext[1] > 128 + r0);
    const x = ext ? (ext[0] + ext[1]) / 2 : 128;
    if (ear) {
      const lead = Math.sign(x - 128) === s, dx = -Math.sign(x - 128) * POSE.turn.earIn * r0;
      const moved = `<g transform="translate(${f2(dx)} 0)">${m}</g>`;
      if (lead) { back.push(moved); return ''; }
      return moved;
    }
    // surface details: rivets and vertical seams
    const r = Number(at(a, 'r') ?? 99);
    if ((tag === 'circle' && r <= 3) || (tag === 'path' && fill === '' && at(a, 'stroke') === '@ink' && sw <= 3 && /^M([\d.]+) [\d.]+L\1 [\d.]+(M([\d.]+) [\d.]+L\3 [\d.]+)*$/.test(at(a, 'd') ?? ''))) return wrapEl(tag, a, w);
    return m;
  });
  // side plane: shade (and the highlight) always sit on the trailing side, the side of the can now turned toward us
  if (s > 0) front = mirrorLight(front);
  front = back.join('') + front;
  return { ...head, inner: front };
}
function turnBody(body: Part, s: number): Part {
  const R = BODY_R[body.id] ?? 44, w: Wrap = { t: s * POSE.turn.body * DEG, R: () => R };
  // chest plate, its lamp, and the vertical can seams
  const inner = wrapInner(body.inner, w, (tag, a) => {
    const fill = at(a, 'fill') ?? '';
    if (fill === '@plate') return true;
    if (tag === 'circle' && fill === '@accent') return true;
    return tag === 'path' && fill === '' && at(a, 'stroke') === '@ink' && at(a, 'stroke-width') === '3';
  });
  return { ...body, inner: s > 0 ? mirrorLight(inner) : inner };
}
/** Antenna leans `deg` toward the gaze, pivoting where it leaves the head top. */
const lean = (ant: Part, top: number, deg: number): Part => ({ ...ant, inner: `<g transform="rotate(${f2(deg)} 128 ${top})">${flat(ant.inner)}</g>` });
const HEAD_TOP: Record<string, number> = { 'tall-dome': 44, bullet: 42, 'squat-dome': 52, 'trash-lid': 40, capsule: 44, 'bell-dome': 46, 'tall-can': 44, 'dome-can': 44 };

/** Bust shoulders: a wider, higher stub than the avatar crop, running out of the frame. */
const BUST_SHOULDERS = '<rect x="116" y="134" width="24" height="20" fill="@limbShade" stroke="@ink" stroke-width="4"/>' +
  '<path d="M60 152L60 220L196 220L196 152A68 12 0 0 0 60 152Z" fill="@body" stroke="@ink" stroke-width="6" stroke-linejoin="miter"/>' +
  '<path d="M150 162L150 220L196 220L196 152A68 12 0 0 1 150 162Z" fill="@shade"/>' +
  '<path d="M60 152L60 220M196 152L196 220" stroke="@ink" stroke-width="6"/>' +
  '<ellipse cx="128" cy="152" rx="68" ry="12" fill="@light" stroke="@ink" stroke-width="6"/>';

/** Pose any resolved kit-2 robot (tests use it to cover every head x eyes x mouth). */
export function poseRobot(r: Robot, pose: Pose, dir: Dir, mode: 'full' | 'avatar' = 'full', bustHead: 'gaze' | 'turn' = 'gaze'): Robot {
  const s = sgn(dir), P = r.parts, H = HEAD_R[P.head.id];
  const turned = pose === 'turn' || (pose === 'bust' && bustHead === 'turn');
  const face = faceTurn(P.head.id, turned ? POSE.turn.face : POSE[pose].face) * s;
  const fw: Wrap = { t: face, R: H ?? (() => 48) };
  const eyes = { ...P.eyes, inner: wrapInner(gazeEyes(P.eyes.inner, s), fw) };
  const mouth = { ...P.mouth, inner: wrapInner(P.mouth.inner, fw) };
  const head = turned ? turnHead(P.head, s) : P.head;
  const body = pose === 'turn' && mode === 'full' ? turnBody(P.body, s) : pose === 'bust' ? { ...P.body, id: 'bust-shoulders', inner: BUST_SHOULDERS } : P.body;
  const antenna = lean(P.antenna, HEAD_TOP[P.head.id] ?? 44, s * POSE[pose].lean);
  return { ...r, parts: { ...P, eyes, mouth, head, body, antenna }, key: `${r.key}.pose-${pose}${pose === 'bust' && turned ? '-turn' : ''}-${dir}` };
}

// ---------- likeness guard (basquiat's v6draft.ts v6Robot + mob.ts mobAntenna, unchanged rules) ----------
export const MOB_GRAY = ['pewter', 'chrome', 'matte'];
export const MOB_ROUNDED = ['tall-dome', 'bullet', 'squat-dome', 'trash-lid', 'capsule', 'bell-dome', 'dome-can', 'bell-jar', 'lightbulb', 'tall-narrow', 'sphere-neck'];
/** Every round-tip antenna counts, including the marigold bulb. */
export const MOB_BALL_ANTENNAS = ['ball-short', 'ball-tall', 'ball-collar', 'ball-bent', 'twin-balls', 'ball-ring', 'marigold-bulb'];
const BALL_TIP = /<circle cx="128" cy="14" r="6" fill="@accent" stroke="@ink" stroke-width="4"\/><circle cx="125.9" cy="11.9" r="1.68" fill="@eyeWhite"\/>/;
export const SQUARE_CAP = '<rect x="122" y="9" width="12" height="9" fill="@accent" stroke="@ink" stroke-width="4"/><rect x="124" y="11" width="3" height="2" fill="@eyeWhite"/>';
export const needsGuard = (r: Robot) => MOB_GRAY.includes(r.colorway.id) && MOB_ROUNDED.includes(r.parts.head.id);
function mobAntenna(r: Robot): Part {
  const list = r.kit.parts.antenna, a0 = r.parts.antenna;
  if (!needsGuard(r)) return a0;
  let i = list.findIndex((p) => p.id === a0.id);
  while (MOB_BALL_ANTENNAS.includes(list[i].id)) i = (i + 1) % list.length;
  return list[i];
}
/** No gray rounded head with a round-tip antenna: those robots get the next non-ball antenna (the spring coil) with a
 *  square cap instead of its ball tip. Every other robot is returned as is. */
export function poseGuard(r: Robot): Robot {
  if (!needsGuard(r)) return r;
  const a = mobAntenna(r), inner = a.inner.replace(/\n/g, '');
  if (a.id !== 'spring-coil' || !BALL_TIP.test(inner)) throw new Error(`pose guard: unexpected antenna ${a.id}`);
  return { ...r, parts: { ...r.parts, antenna: { ...a, inner: inner.replace(BALL_TIP, SQUARE_CAP) } }, guarded: true };
}

// ---------- kit v7 ----------
export type PoseStyle = { pose: Pose; dir: Dir; weight: number; lightFix: boolean };
/** Which way a kit-v7 robot faces (?face=, Andrew 2:01 PM: "all the angles"). Absent: the kit's style.dir (right). */
export type Face = Dir | 'front';
export const FACES: readonly Face[] = ['right', 'left', 'front'];
/**
 * A kit-v2 robot in the kit's pose at the kit's weight. right/left: his composePose(id, { pose: 'turn', dir, ...opts })
 * for that robot (pose guard, turn, gaze, lean). front: no turn (pose.ts has no unrotated turn): his composeThin(v6Robot(id),
 * opts), i.e. pose.ts's front view (v5Svg) on the guarded robot. So no facing has a round-tip antenna on a gray rounded
 * head (basquiat, 2:09 PM); every other robot's front is kit v5's drawing byte for byte.
 */
export function composePosed(robot: Robot, opts: Omit<ComposeOptions, 'only'>, st: PoseStyle, face: Face = st.dir): string {
  if (st.pose !== 'turn') throw new Error(`pose style: only "turn" ships (got ${st.pose})`);
  if (face === 'front') return applyWeight(compose(poseGuard(robot), opts), st.weight, st.lightFix).replace('<svg ', '<svg data-style="thin" ');
  const mode = opts.mode ?? 'full';
  const posed = poseRobot(poseGuard(robot), st.pose, face, mode);
  return applyWeight(compose(posed, { ...opts, mode }), st.weight, st.lightFix).replace('<svg ', `<svg data-style="thin" data-pose="${st.pose}" data-dir="${face}" `);
}
/** Where the turned torso carries a point on the chest centre line (x 128): the body turn, R sin(t). For the chest plate. */
export const bodyTurnDx = (robot: Robot, face: Face) => face === 'front' ? 0 : f2((BODY_R[robot.parts.body.id] ?? 44) * Math.sin(sgn(face) * POSE.turn.body * DEG));
