// Kit v3 mood: a coordinated modifier over any eyes part (pupils, lids, brows) plus an optional arm pose.
// Nothing is redrawn per eyes part; each eyes part only declares its sockets (EYE_SOCKETS).

export type Socket = { cx: number; cy: number; rx: number; ry: number; sw: number };
/** Eye-white sockets per eyes part (radius is the white fill; sw is its outline width). */
/** ownLid: the part already draws a top lid down to this coverage; a mood only adds a top lid that goes further. */
export const EYE_SOCKETS: Record<string, { sockets: Socket[]; ownBrows?: boolean; ownLid?: number }> = {
  'round-goggles': { sockets: [{ cx: 106, cy: 92, rx: 9, ry: 9, sw: 3 }, { cx: 150, cy: 92, rx: 9, ry: 9, sw: 3 }] },
  'square-windows': { sockets: [{ cx: 106, cy: 92, rx: 12, ry: 12, sw: 5 }, { cx: 150, cy: 92, rx: 12, ry: 12, sw: 5 }] },
  binoculars: { sockets: [{ cx: 106, cy: 92, rx: 9, ry: 9, sw: 0 }, { cx: 150, cy: 92, rx: 9, ry: 9, sw: 0 }] },
  'sleepy-lids': { sockets: [{ cx: 106, cy: 92, rx: 13, ry: 13, sw: 5 }, { cx: 150, cy: 92, rx: 13, ry: 13, sw: 5 }], ownLid: 0.5 },
  'cyclops-lamp': { sockets: [{ cx: 128, cy: 91, rx: 12, ry: 12, sw: 3 }] },
  'slit-pupils': { sockets: [{ cx: 106, cy: 92, rx: 12, ry: 15, sw: 5 }, { cx: 150, cy: 92, rx: 12, ry: 15, sw: 5 }] },
  'plus-goggles': { sockets: [{ cx: 106, cy: 92, rx: 9, ry: 9, sw: 0 }, { cx: 150, cy: 92, rx: 9, ry: 9, sw: 0 }] },
  'cocky-brows': { sockets: [{ cx: 106, cy: 95, rx: 11, ry: 11, sw: 5 }, { cx: 150, cy: 95, rx: 11, ry: 11, sw: 5 }], ownBrows: true },
  'visor-pupils': { sockets: [{ cx: 109, cy: 92, rx: 11, ry: 11, sw: 3 }, { cx: 147, cy: 92, rx: 11, ry: 11, sw: 3 }] },
  'visor-sleepy': { sockets: [{ cx: 109, cy: 92, rx: 11, ry: 11, sw: 3 }, { cx: 147, cy: 92, rx: 11, ry: 11, sw: 3 }], ownLid: 0.5 },
  'visor-glow': { sockets: [{ cx: 109, cy: 92, rx: 9, ry: 9, sw: 0 }, { cx: 147, cy: 92, rx: 9, ry: 9, sw: 0 }] },
  'visor-shifty': { sockets: [{ cx: 109, cy: 92, rx: 12, ry: 9, sw: 3 }, { cx: 147, cy: 92, rx: 12, ry: 9, sw: 3 }] },
  'visor-wide': { sockets: [{ cx: 109, cy: 92, rx: 12.5, ry: 12.5, sw: 3 }, { cx: 147, cy: 92, rx: 12.5, ry: 12.5, sw: 3 }] },
  'twin-cups': { sockets: [{ cx: 107, cy: 92, rx: 10, ry: 10, sw: 3 }, { cx: 149, cy: 92, rx: 10, ry: 10, sw: 3 }] },
};

type Lid = [coverage: number, tilt: number];
type Pupil = { dx: number; dy: number; s: number };
type Brow = { y: number; t: number };
export type Pose = 'cheer' | 'hips' | 'down' | 'shrug';
export type Mood = {
  id: string; name: string;
  top?: [Lid, Lid]; bottom?: [Lid, Lid]; pupil?: [Pupil, Pupil]; brows?: [Brow, Brow]; glitch?: boolean; sweat?: boolean;
  pose?: { barrel?: string; trash?: string };
};
const both = <T,>(v: T): [T, T] => [v, v];
/** Order is the hash order for kit v3. Never reorder; append only. */
export const MOODS: Mood[] = [
  { id: 'neutral', name: 'Neutral' },
  { id: 'smug', name: 'Smug', top: [[0.5, 0], [0.36, -2]], bottom: both<Lid>([0.14, 0]), pupil: both({ dx: 2.5, dy: 0.5, s: 1 }), brows: [{ y: 70, t: 0 }, { y: 67, t: -2 }], pose: { barrel: 'barrel-noodle-hips' } },
  { id: 'sleepy', name: 'Sleepy', top: both<Lid>([0.56, -3]), pupil: both({ dx: 0, dy: 2.5, s: 1 }), brows: both({ y: 71, t: -3 }), pose: { trash: 'trash-can-dangle' } },
  { id: 'panicked', name: 'Panicked', pupil: both({ dx: 0, dy: 0, s: 0.55 }), brows: both({ y: 67, t: -3 }), sweat: true, pose: { barrel: 'barrel-noodle-cheer', trash: 'trash-can-shrug' } },
  { id: 'scheming', name: 'Scheming', top: both<Lid>([0.4, 6]), bottom: both<Lid>([0.2, 0]), pupil: both({ dx: -2.5, dy: 0.5, s: 0.9 }), brows: both({ y: 70, t: 4 }) },
  { id: 'celebrating', name: 'Celebrating', bottom: both<Lid>([0.48, -3]), pupil: both({ dx: 0, dy: -2, s: 1.1 }), brows: both({ y: 67, t: 0 }), pose: { barrel: 'barrel-noodle-cheer', trash: 'trash-can-cheer' } },
  { id: 'glitching', name: 'Glitching', top: [[0, 0], [0.3, -7]], pupil: [{ dx: 2, dy: -1.5, s: 1.4 }, { dx: -2, dy: 2, s: 0.55 }], brows: [{ y: 69, t: 3 }, { y: 67, t: -3 }], glitch: true },
  { id: 'focused', name: 'Focused', top: both<Lid>([0.3, 2]), bottom: both<Lid>([0.18, 0]), pupil: both({ dx: 0, dy: 0, s: 0.8 }), brows: both({ y: 71, t: 2 }) },
];
export const moodById = (id: string) => MOODS.find((m) => m.id === id);
/** Mood zone in head space: eye zone widened up to the brow band. Every mood mark must land here, on the head. */
export const MOOD_ZONE = { x0: 86, y0: 60, x1: 170, y1: 112 };
export const POSE_BODIES = ['barrel-noodle-cheer', 'trash-can-cheer'];

/** Body after the mood's optional arm pose (same torso family only). */
export function posedBody(bodyId: string, mood: Mood): string {
  const fam = bodyId.startsWith('barrel-') ? 'barrel' : bodyId.startsWith('trash-can-') ? 'trash' : null;
  return (fam && mood.pose?.[fam]) || bodyId;
}

const f2 = (v: number) => +v.toFixed(2);
const clipR = (s: Socket) => ({ rx: s.rx - s.sw / 2, ry: s.ry - s.sw / 2 });

/** Rewrites pupils (ink circles inside a socket) for the mood. Returns eyes markup. */
export function moodPupils(eyesId: string, inner: string, mood: Mood): string {
  const meta = EYE_SOCKETS[eyesId];
  if (!meta || !mood.pupil) return inner;
  return inner.replace(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="@ink"\/>/g, (m, xs, ys, rs) => {
    const x = +xs, y = +ys, r = +rs;
    const i = meta.sockets.findIndex((s) => Math.hypot(x - s.cx, y - s.cy) < Math.min(s.rx, s.ry));
    if (i < 0 || r > 6) return m;
    const s = meta.sockets[i], c = clipR(s), p = mood.pupil![i % 2];
    const nr = r * p.s;
    let ox = x - s.cx + p.dx, oy = y - s.cy + p.dy;
    const lim = Math.min(c.rx, c.ry) - nr - 0.8;
    const len = Math.hypot(ox, oy);
    if (len > lim) { ox *= Math.max(0, lim) / len; oy *= Math.max(0, lim) / len; }
    return `<circle cx="${f2(s.cx + ox)}" cy="${f2(s.cy + oy)}" r="${f2(nr)}" fill="@ink"/>`;
  });
}

// ---------- mood contrast tokens ----------
// Lids default to @metal and brow halos to @eyeWhite. On low-chroma bodies (pewter, chrome, matte, the creams) a gray lid melts
// into the gray face and the gray goggle rims, so lids switch to the first colorway role that passes LID_RULE. Brow halos
// switch only if ink-on-body and eyeWhite-on-body both fall under BROW_RULE.
const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const luminance = (h: string) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast ratio. */
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** CIE L*a*b* (D65). */
export function lab(h: string) {
  const [r, g, b] = rgb(h).map(lin);
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
export const deltaE = (a: string, b: string) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export const chroma = (h: string) => { const [, a, b] = lab(h); return Math.hypot(a, b); };
/** A lid must read against the eye white it covers and the head around it; on a low-chroma face it must also be colored. */
/** dE76 vs the eye white it covers and vs the head; on low-chroma (gray) faces also a minimum lid chroma and a WCAG step vs the head. */
export const LID_RULE = { dEEyeWhite: 35, dEBody: 30, wcagBody: 1.5, lowChroma: 15, minChroma: 20 };
/** A brow (ink stroke over a halo) must reach this contrast against the body through either its ink or its halo. */
export const BROW_RULE = { vsBody: 4.5 };
export const LID_CANDIDATES = ['metal', 'trim', 'glass', 'plate', 'accent', 'shade'] as const;
export const HALO_CANDIDATES = ['eyeWhite', 'trim', 'accent', 'light'] as const;
type Roles = Record<string, string>;
export const lidOk = (roles: Roles, token: string) => {
  const c = roles[token], body = roles.body;
  const gray = chroma(body) < LID_RULE.lowChroma;
  // on a colored face, hue separates a gray lid; on a gray face the lid needs its own color and a luminance step too
  return deltaE(c, roles.eyeWhite) >= LID_RULE.dEEyeWhite && deltaE(c, body) >= LID_RULE.dEBody && (!gray || (chroma(c) >= LID_RULE.minChroma && contrast(c, body) >= LID_RULE.wcagBody));
};
export const browContrast = (roles: Roles, halo: string) => Math.max(contrast(roles.ink, roles.body), contrast(roles[halo], roles.body));
export function moodTokens(roles: Roles): { lid: string; halo: string } {
  const lid = LID_CANDIDATES.find((t) => lidOk(roles, t)) ?? 'metal';
  const halo = browContrast(roles, 'eyeWhite') >= BROW_RULE.vsBody ? 'eyeWhite' : [...HALO_CANDIDATES].sort((a, b) => contrast(roles[b], roles.body) - contrast(roles[a], roles.body))[0];
  return { lid, halo };
}
/** Highest point (head space) any brow, halo or sweat drop reaches, before the per-head browDy shift. */
export const BROW_TOP = Math.min(61, ...MOODS.flatMap((m) => (m.brows ?? []).map((b) => b.y - Math.abs(b.t) / 2 - 4.5)));
/** How far brows may move down on a low-top head: they stop short of the highest eye socket. */
export const MAX_BROW_DY = 4;

/** Lids, brows and glitch marks drawn over the eyes, in head space. */
export type MoodPaint = { lid?: string; halo?: string; browDy?: number };
export function moodOverlay(eyesId: string, mood: Mood, { lid: lidT = 'metal', halo = 'eyeWhite', browDy = 0 }: MoodPaint = {}): string {
  const meta = EYE_SOCKETS[eyesId];
  if (!meta || mood.id === 'neutral') return '';
  let out = '';
  meta.sockets.forEach((s, i) => {
    const c = clipR(s), k = i % 2, cid = `wpm-${eyesId}-${i}`;
    const inner = s.cx < 128 ? 1 : -1; // +x is the inner side for the left eye
    const lid = (l: Lid | undefined, top: boolean) => {
      if (!l || l[0] <= 0) return '';
      const [f, t] = l;
      const yc = top ? s.cy - c.ry + 2 * c.ry * f : s.cy + c.ry - 2 * c.ry * f;
      const xl = s.cx - c.rx - 3, xr = s.cx + c.rx + 3;
      const yl = yc + (inner > 0 ? -t / 2 : t / 2), yr = yc + (inner > 0 ? t / 2 : -t / 2);
      const edge = top ? s.cy - c.ry - 4 : s.cy + c.ry + 4;
      return `<path d="M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}L${f2(xr)} ${f2(edge)}L${f2(xl)} ${f2(edge)}Z" fill="@${lidT}"/>` +
        `<path d="M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}" stroke="@ink" stroke-width="3"/>`;
    };
    const glitch = mood.glitch ? `<rect x="${f2(s.cx - c.rx - 2)}" y="${f2(s.cy - 4)}" width="${f2(2 * c.rx + 4)}" height="3" fill="@glass"/><rect x="${f2(s.cx - c.rx * 0.2)}" y="${f2(s.cy + 3)}" width="${f2(c.rx + 2)}" height="3" fill="@accent"/>` : '';
    const topLid = mood.top?.[k] && mood.top[k][0] > (meta.ownLid ?? 0) ? mood.top[k] : undefined;
    const body = lid(topLid, true) + lid(mood.bottom?.[k], false) + glitch;
    if (body) out += `<clipPath id="${cid}"><ellipse cx="${s.cx}" cy="${s.cy}" rx="${f2(c.rx)}" ry="${f2(c.ry)}"/></clipPath><g clip-path="url(#${cid})">${body}</g>`;
    const b = mood.brows?.[k];
    if (b && !meta.ownBrows) {
      const xl = s.cx - 10, xr = s.cx + 10;
      const by = b.y + browDy;
      const yl = by + (inner > 0 ? -b.t / 2 : b.t / 2), yr = by + (inner > 0 ? b.t / 2 : -b.t / 2);
      const d = `M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}`;
      // light halo under the ink so brows read on dark bodies too
      out += `<path d="${d}" stroke="@${halo}" stroke-width="9" stroke-linecap="round"/><path d="${d}" stroke="@ink" stroke-width="5" stroke-linecap="round"/>`;
    }
  });
  // a sweat drop on the brow (panicked)
  if (mood.sweat) out += `<path d="M157 62Q163 69 163 74A5.5 5.5 0 0 1 152 74Q152 69 157 62Z" fill="@eyeWhite" stroke="@ink" stroke-width="2"${browDy ? ` transform="translate(0 ${browDy})"` : ''}/>`;
  return out;
}
