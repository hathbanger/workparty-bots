// Kit v4, the "mob" style: an original gangster-crew take on kit v3. Same hashed robot, same v3 line drawing (ink lines a
// touch thinner), plus a mob face, mob hats and suit wardrobe. Reads the generator, never patches it.
// Port of basquiat's src/styles/mob.ts (generator snapshots 2026-11-29 09:33 MST, arm types 10:10, look hooks 10:22). Verbatim except: imports, the likeness
// lists (now kits/v4/kit.json "style"), KITS[robot.kit] -> robot.kit, and the hat objects' `since`; each marked 'port:'.
import { sha256 } from '@noble/hashes/sha2.js';
import { compose, robotForId, type ComposeOptions, type Robot } from '../generator';
import type { Accessory, Kit, Mood, Part } from '../kits';
import { contrast } from '../moods';
import { ACCESSORIES, EYE_SOCKETS, MOB_STYLE, NEUTRALS, PALETTE } from './ref'; // port: kit v3 data + kits/v4/kit.json style
import { shapeBox, type Box } from './geom';
import { anchorOf, slotOf, topLevel } from './index';
import { ARMS, ARM_TABLE, drawArms, stripArms, type Hand } from './arms';

const f2 = (v: number) => +v.toFixed(2);
const SHAPE_RE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)\/>/g;
const at = (a: string, k: string) => a.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];

// ---------- likeness rules (style layer only; kit v3 itself is unchanged) ----------
/** Widened anti-likeness rule: a gray, rounded head never gets a ball antenna, whatever the eyes. */
// port: the lists live in kits/v4/kit.json "style" (tests/mob.test.ts pins them to basquiat's values)
export const MOB_GRAY = MOB_STYLE.antiBender.grayColorways;
export const MOB_ROUNDED = MOB_STYLE.antiBender.roundedHeads;
/** Every round-tip antenna counts, including the marigold bulb (orbit-orbit-59 has one). */
export const MOB_BALL_ANTENNAS = MOB_STYLE.antiBender.roundTipAntennas;
/** Boxy heads never get a cigar (keeps clear of the show's boxy cigar boss); neither do gray, visor or tall rounded robots. */
export const MOB_BOXY = ['tall-can', 'trapezoid', 'two-tier', 'octo-nut', 'toaster'];
export const NO_CIGAR_HEADS = MOB_STYLE.noCigarHeads; // port: basquiat's [...MOB_BOXY, 'tall-dome', 'bullet', 'capsule', 'dome-can', 'tall-narrow', 'bell-jar']
export function mobAntenna(robot: Robot): Part {
  const K = robot.kit, a0 = robot.parts.antenna; // port: robot.kit is the Kit
  if (!MOB_GRAY.includes(robot.colorway.id) || !MOB_ROUNDED.includes(robot.parts.head.id)) return a0;
  let i = K.parts.antenna.findIndex((p) => p.id === a0.id);
  while (MOB_BALL_ANTENNAS.includes(K.parts.antenna[i].id)) i = (i + 1) % K.parts.antenna.length;
  return K.parts.antenna[i];
}

// ---------- mob faces: every hashed v3 mood maps to a mob read ----------
const both = <T,>(v: T): [T, T] => [v, v];
export const MOB_MOODS: Record<string, Mood> = {
  neutral: { id: 'mob-squint', name: 'Squint', top: both<[number, number]>([0.5, 5]), bottom: both<[number, number]>([0.16, 0]), pupil: both({ dx: 0, dy: 1, s: 0.8 }), brows: both({ y: 73, t: 7 }) },
  smug: { id: 'mob-smug', name: 'Smug', top: [[0.55, -2], [0.42, 3]], bottom: both<[number, number]>([0.18, 0]), pupil: both({ dx: 3, dy: 0.5, s: 0.8 }), brows: [{ y: 73, t: 6 }, { y: 68, t: -2 }] },
  sleepy: { id: 'mob-bored', name: 'Bored', top: both<[number, number]>([0.6, 1]), pupil: both({ dx: -2, dy: 2, s: 0.8 }), brows: both({ y: 73, t: 3 }) },
  panicked: { id: 'mob-side-eye', name: 'Side-eye', top: both<[number, number]>([0.46, 3]), bottom: both<[number, number]>([0.12, 0]), pupil: both({ dx: 3.5, dy: 0, s: 0.75 }), brows: both({ y: 72, t: 6 }) },
  scheming: { id: 'mob-scheming', name: 'Scheming', top: both<[number, number]>([0.45, 7]), bottom: both<[number, number]>([0.25, 0]), pupil: both({ dx: -3, dy: 0.5, s: 0.75 }), brows: both({ y: 73, t: 8 }) },
  celebrating: { id: 'mob-grin', name: 'Wise guy', top: both<[number, number]>([0.36, 3]), bottom: both<[number, number]>([0.4, -2]), pupil: both({ dx: 1.5, dy: -0.5, s: 0.85 }), brows: both({ y: 72, t: 5 }) },
  glitching: { id: 'mob-cocked', name: 'Cocked brow', top: [[0.52, 6], [0.28, 1]], pupil: both({ dx: 2.5, dy: 0, s: 0.8 }), brows: [{ y: 73, t: 8 }, { y: 67, t: 1 }] },
  focused: { id: 'mob-stare', name: 'Hard stare', top: both<[number, number]>([0.42, 4]), bottom: both<[number, number]>([0.24, 0]), pupil: both({ dx: 0, dy: 0, s: 0.65 }), brows: both({ y: 72, t: 7 }) },
};

// ---------- mob hats (drop-in accessory format: crown base on y 46, centered on x 128) ----------
const hat = (id: string, name: string, brim: number, inner: string): Accessory => ({ id, name, file: `src/styles/mob.ts#${id}`, order: 0, source: '', inner, since: 4, anchor: 'head-top', z: 70, brim }); // port: since
const INK = 'stroke="@ink" stroke-linejoin="round" stroke-linecap="round"';
export const MOB_HATS: Accessory[] = [
  hat('fedora', 'Fedora', 8, `<path d="M102 46C100 30 106 18 116 16Q128 23 140 16C150 18 156 30 154 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M116 18Q128 27 140 18" fill="none" stroke="@ink" stroke-width="2.5" stroke-linecap="round"/><path d="M102 46L103 37L153 37L154 46Z" fill="@band" ${INK} stroke-width="3"/>` +
    `<path d="M84 49Q86 42 104 43Q128 47 152 43Q170 42 172 49Q172 55 158 54Q128 49 98 54Q84 55 84 49Z" fill="@hat" ${INK} stroke-width="4"/>`),
  hat('trilby', 'Trilby', 7, `<path d="M106 46C104 31 109 20 120 18Q131 24 138 18C148 20 153 32 151 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M121 20Q130 27 137 20" fill="none" stroke="@ink" stroke-width="2.5" stroke-linecap="round"/><path d="M106 46L106.5 38L150.5 38L151 46Z" fill="@band" ${INK} stroke-width="3"/>` +
    `<path d="M93 48Q100 42 128 45Q156 42 164 45Q168 50 160 53Q128 48 98 53Q90 52 93 48Z" fill="@hat" ${INK} stroke-width="4"/>`),
  hat('porkpie', 'Pork pie', 7, `<path d="M104 46L106 26Q128 21 150 26L152 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M109 28Q128 33 147 28" fill="none" stroke="@ink" stroke-width="2.5" stroke-linecap="round"/><path d="M104 46L104.6 38L151.4 38L152 46Z" fill="@band" ${INK} stroke-width="3"/>` +
    `<ellipse cx="128" cy="47" rx="37" ry="5.5" fill="@hat" ${INK} stroke-width="4"/>`),
  hat('flat-cap', 'Flat cap', 6, `<path d="M97 47C95 31 110 22 128 22C147 22 162 31 160 47Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M112 26Q118 38 116 46M144 26Q138 38 140 46" fill="none" stroke="@ink" stroke-width="2" stroke-linecap="round"/><circle cx="128" cy="22" r="3" fill="@band" stroke="@ink" stroke-width="2"/>` +
    `<path d="M96 45Q128 55 160 45L163 50Q128 63 93 50Z" fill="@hat" ${INK} stroke-width="4"/>`),
];
const bowler = ACCESSORIES.find((a) => a.id === 'bowler')!;
const neckAcc = (id: string) => ACCESSORIES.find((a) => a.id === id)!;

// ---------- the mob pick (style hash, never the id hash) ----------
export type MobPick = { hat: Accessory | null; hatColor: string; band: string; neck: string | null; chain: boolean; pinstripe: boolean; lapels: boolean; ring: boolean;
  shades: boolean; prop: 'none' | 'toothpick' | 'cigarette' | 'cigar'; goldTooth: boolean; side: 1 | -1; tilt: number; mood: Mood; antenna: Part; arms: string; hands: [Hand, Hand];
  /** Archetype layer hooks (absent on the mob pick, so mob output is unchanged). */
  look?: LookHooks };
/** Extra drawing for a non-mob look. Markup uses @tokens. bodyClip is clipped to the torso; body sits over the wardrobe; face sits over the eyes and brows (head tilt). */
export type LookHooks = { style: string; smirk: boolean; browBoost: number; keepAccessory: boolean; thinLine?: number;
  body?: (b: Box, avatar: boolean) => string; bodyClip?: (b: Box, avatar: boolean) => string; face?: (head: Box, eyes: Box) => string };
const isVisor = (eyes: string) => eyes.startsWith('visor-');
const GOLD_TOOTH: Record<string, [number, number, number, number]> = {
  'teeth-row': [131.5, 116, 5, 12], 'buck-teeth': [130.5, 120.5, 5, 7], 'chunky-grille': [141.5, 115, 9, 6.5], 'grin-grille': [129.5, 115.5, 9, 11], 'brick-teeth': [129.5, 115, 10, 6.5],
};
export function mobPick(robot: Robot, armOverride?: string): MobPick {
  const h = sha256(new TextEncoder().encode(`wp-style/mob/${robot.key}`));
  const X = robot.extras, eyes = robot.parts.eyes.id, head = robot.parts.head.id, gray = MOB_GRAY.includes(robot.colorway.id);
  const hats = [...MOB_HATS, ...MOB_HATS, null, null] as (Accessory | null)[];
  const hatA = X?.accessory?.id === 'bowler' ? bowler : hats[h[0] % hats.length];
  const v3neck = X?.accessory?.anchor === 'neck' ? X.accessory.id : null;
  const neckOpts = ['necktie', 'bow-tie', 'necktie', null];
  const neck = v3neck ?? neckOpts[h[1] % neckOpts.length];
  const twoEyes = (EYE_SOCKETS[eyes]?.sockets.length ?? 0) === 2;
  const shades = twoEyes && !isVisor(eyes) && h[2] % 10 < 4;
  let prop = (['none', 'none', 'toothpick', 'toothpick', 'cigarette', 'cigar'] as const)[h[3] % 6];
  const cigarOk = !gray && !isVisor(eyes) && !NO_CIGAR_HEADS.includes(head);
  if (prop === 'cigar' && !cigarOk) prop = 'toothpick';
  if (prop === 'cigarette' && gray && MOB_ROUNDED.includes(head)) prop = 'toothpick';
  const mood = MOB_MOODS[X?.mood.id ?? 'neutral'] ?? MOB_MOODS.neutral;
  const hatColors = ['felt', 'shade', 'limbShade', 'felt'];
  const armDef = (armOverride && ARMS.find((a) => a.id === armOverride)) || ARMS[ARM_TABLE[h[13] % ARM_TABLE.length]];
  const hp = (k: number): Hand => { const opts = armDef.hands.filter((x) => x !== 'cigar' || (cigarOk && prop !== 'cigar')); return (opts.length ? opts : ['mitt'])[h[k] % (opts.length || 1)] as Hand; };
  const hands: [Hand, Hand] = [hp(14), hp(15)];
  return { hat: hatA, hatColor: hatColors[h[4] % 4], band: ['ink', 'trim', 'accent'][h[5] % 3], neck, chain: !neck || h[6] % 3 === 0, pinstripe: h[7] % 2 === 0, lapels: h[8] % 4 !== 0,
    ring: h[9] % 5 < 2, shades, prop, goldTooth: !!GOLD_TOOTH[robot.parts.mouth.id] && h[10] % 5 < 2, side: h[11] & 1 ? 1 : -1, tilt: f2(((h[12] / 255) * 2 - 1) * 2.5), mood, antenna: mobAntenna(robot), arms: armDef.id, hands };
}

// ---------- drawing helpers ----------
const thin = (inner: string, k: number) => inner.replace(/(<[a-z]+\b[^>]*stroke="@ink"[^>]*>)/g, (tag) => tag.replace(/stroke-width="([\d.]+)"/, (_m, w) => `stroke-width="${f2(+w * k)}"`));
function torsoBox(bodyInner: string): { box: Box; geom: string; tag: string } | null {
  let best: { box: Box; geom: string; tag: string } | null = null, area = 0;
  for (const m of bodyInner.matchAll(SHAPE_RE)) if (at(m[2], 'fill') === '@body') { const b = shapeBox(m[1], m[2]); if (b && (b.x1 - b.x0) * (b.y1 - b.y0) > area) { area = (b.x1 - b.x0) * (b.y1 - b.y0); best = { box: b, geom: m[2].replace(/\s(fill|stroke[a-z-]*)="[^"]*"/g, ''), tag: m[1] }; } }
  return best;
}
const torsoBoxHead = (inner: string) => { let best: Box | null = null, area = 0; for (const m of inner.matchAll(SHAPE_RE)) if (at(m[2], 'fill') === '@body') { const b = shapeBox(m[1], m[2]); if (b && (b.x1 - b.x0) * (b.y1 - b.y0) > area) { area = (b.x1 - b.x0) * (b.y1 - b.y0); best = b; } } return best; };
const SHOULDER_TORSO = { box: { x0: 80, y0: 157, x1: 176, y1: 200 }, geom: ' d="M80 166L80 200L176 200L176 166A48 10 0 0 0 80 166Z"', tag: 'path' };

function wardrobe(robot: Robot, P: MobPick, avatar: boolean, cid: string): string {
  const T = avatar ? SHOULDER_TORSO : torsoBox(robot.parts.body.inner);
  if (!T) return '';
  const { box: b, geom, tag } = T, cx = 128, yT = b.y0 + 8;
  let clip = '';
  if (P.pinstripe && avatar) clip += stripes(b);
  if (P.look?.bodyClip) clip += P.look.bodyClip(b, avatar);
  if (P.lapels) {
    const d = Math.min(24, (b.y1 - yT) * 0.7);
    clip += `<path d="M${cx - 11} ${yT - 2}L${cx + 11} ${yT - 2}L${cx} ${f2(yT + d * 0.8)}Z" fill="@eyeWhite" stroke="@ink" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M${cx - 11} ${yT - 2}L${cx - 24} ${yT}L${cx - 14} ${f2(yT + d * 0.45)}L${cx - 4} ${f2(yT + d)}L${cx} ${f2(yT + d * 0.8)}Z" fill="@shade" stroke="@ink" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M${cx + 11} ${yT - 2}L${cx + 24} ${yT}L${cx + 14} ${f2(yT + d * 0.45)}L${cx + 4} ${f2(yT + d)}L${cx} ${f2(yT + d * 0.8)}Z" fill="@shade" stroke="@ink" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M${cx + 24} ${f2(yT + 10)}L${cx + 36} ${f2(yT + 10)}L${cx + 34} ${f2(yT + 4)}L${cx + 31} ${f2(yT + 8)}L${cx + 28} ${f2(yT + 4)}Z" fill="@eyeWhite" stroke="@ink" stroke-width="2" stroke-linejoin="round"/>`;
  }
  let out = `<clipPath id="${cid}"><${tag}${geom}></${tag}></clipPath><g data-slot="mob-wardrobe" clip-path="url(#${cid})">${clip}</g>`;
  if (P.neck) out += `<g data-slot="mob-neck">${neckAcc(P.neck).inner.replace(/\n/g, '')}</g>`;
  if (P.chain) out += `<path d="M${cx - 20} ${yT - 1}Q${cx} ${yT + 22} ${cx + 20} ${yT - 1}" fill="none" stroke="@ink" stroke-width="4.5" stroke-linecap="round"/><path d="M${cx - 20} ${yT - 1}Q${cx} ${yT + 22} ${cx + 20} ${yT - 1}" fill="none" stroke="@accent" stroke-width="2.5" stroke-dasharray="3.5 2" stroke-linecap="round"/>`;
  if (P.look?.body) out += `<g data-slot="look-body">${P.look.body(b, avatar)}</g>`;
  if (P.ring && !avatar && P.arms === "stock") for (const m of robot.parts.body.inner.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="@foot"[^>]*\/>/g))
    if (+m[3] <= 6) out += `<circle cx="${m[1]}" cy="${m[2]}" r="${f2(+m[3] + 1)}" fill="none" stroke="@accent" stroke-width="2.5"/>`;
  return out;
}
const stripes = (b: Box) => { let o = ''; for (let x = b.x0 + 6; x < b.x1; x += 7) o += `<path d="M${f2(x)} ${f2(b.y0)}L${f2(x)} ${f2(b.y1)}" stroke="@light" stroke-width="1.4"></path>`; return o; };
/** Full body: pinstripes go into the body part right on top of the suit fill, so plates, seams and decals stay on top. */
function pinstripeBody(inner: string, cid: string): string {
  const T = torsoBox(inner);
  if (!T) return inner;
  const main = [...inner.matchAll(SHAPE_RE)].find((m) => at(m[2], 'fill') === '@body' && m[2].replace(/\s(fill|stroke[a-z-]*)="[^"]*"/g, '') === T.geom);
  if (!main) return inner;
  return inner.replace(main[0], `${main[0]}<clipPath id="${cid}"><${T.tag}${T.geom}></${T.tag}></clipPath><g clip-path="url(#${cid})">${stripes(T.box)}</g>`);
}
function shadesFor(eyes: string): string {
  const S = EYE_SOCKETS[eyes].sockets;
  const lens = S.map((s) => { const x0 = s.cx - s.rx - 6, x1 = s.cx + s.rx + 6, y0 = s.cy - s.ry - 2, y1 = s.cy + s.ry + 3;
    return `<path d="M${f2(x0)} ${f2(y0)}L${f2(x1)} ${f2(y0)}L${f2(x1)} ${f2(y0 + (y1 - y0) * 0.4)}Q${f2(x1)} ${f2(y1)} ${f2(s.cx)} ${f2(y1)}Q${f2(x0)} ${f2(y1)} ${f2(x0)} ${f2(y0 + (y1 - y0) * 0.4)}Z" fill="@ink" stroke="@ink" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M${f2(x0 + 5)} ${f2(y0 + 4)}L${f2(x0 + 11)} ${f2(y0 + 4)}" stroke="@glass" stroke-width="2.5" stroke-linecap="round"/>`; }).join('');
  return `<path d="M${f2(S[0].cx + S[0].rx + 4)} ${f2(S[0].cy - 3)}Q128 ${f2(S[0].cy - 7)} ${f2(S[1].cx - S[1].rx - 4)} ${f2(S[1].cy - 3)}" fill="none" stroke="@ink" stroke-width="3.5"/>${lens}`;
}
function mouthProp(P: MobPick, mb: Box): string {
  const s = P.side, x = s > 0 ? mb.x1 - 3 : mb.x0 + 3, y = (mb.y0 + mb.y1) / 2 + 2;
  const L = (dx: number, dy: number) => `M${f2(x)} ${f2(y)}L${f2(x + s * dx)} ${f2(y + dy)}`;
  if (P.prop === 'toothpick') return `<path d="${L(22, -7)}" stroke="@ink" stroke-width="4.5" stroke-linecap="round"/><path d="${L(21, -6.7)}" stroke="@tape" stroke-width="2" stroke-linecap="round"/>`;
  if (P.prop === 'cigarette') return `<path d="${L(22, 3)}" stroke="@ink" stroke-width="7" stroke-linecap="round"/><path d="${L(21, 2.9)}" stroke="@eyeWhite" stroke-width="4" stroke-linecap="butt"/>` +
    `<path d="${L(6, 0.8)}" stroke="@accent" stroke-width="4"/><circle cx="${f2(x + s * 22)}" cy="${f2(y + 3)}" r="2.4" fill="@flame"/><path d="M${f2(x + s * 24)} ${f2(y - 2)}Q${f2(x + s * 30)} ${f2(y - 8)} ${f2(x + s * 25)} ${f2(y - 14)}" fill="none" stroke="@feltLight" stroke-width="2" stroke-linecap="round"/>`;
  if (P.prop === 'cigar') return `<path d="${L(24, 5)}" stroke="@ink" stroke-width="10" stroke-linecap="round"/><path d="${L(23, 4.8)}" stroke="@rustSpot" stroke-width="6.5" stroke-linecap="round"/>` +
    `<path d="M${f2(x + s * 7)} ${f2(y - 1.8)}L${f2(x + s * 7)} ${f2(y + 5)}" stroke="@accent" stroke-width="3"/><circle cx="${f2(x + s * 25)}" cy="${f2(y + 5.2)}" r="3" fill="@flame"/><path d="M${f2(x + s * 27)} ${f2(y)}Q${f2(x + s * 34)} ${f2(y - 7)} ${f2(x + s * 28)} ${f2(y - 15)}" fill="none" stroke="@feltLight" stroke-width="2" stroke-linecap="round"/>`;
  return '';
}
function unionBox(inner: string): Box | null {
  let u: Box | null = null;
  for (const m of inner.matchAll(SHAPE_RE)) { const b = shapeBox(m[1], m[2]); if (b) u = u ? { x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1) } : b; }
  return u;
}
function paintTokens(s: string, roles: Record<string, string>, extra: Record<string, string> = {}) {
  return s.replace(/"@([A-Za-z]+)"/g, (_m, t: string) => `"${extra[t] ?? roles[t] ?? (NEUTRALS as Record<string, string>)[t] ?? (PALETTE as Record<string, string>)[t]}"`);
}

// ---------- compose ----------
export const MOB_LINE = 0.88;
// ---------- stroke-weight control ----------
/** Line weight for the mob layer. weight 1 = the current mob output, byte for byte. Below 1, every ink stroke scales:
 *  outlines (>= 5 units) by w, interior detail by w * INTERIOR, each with a floor so nothing vanishes. Ink "tubes" (an ink stroke
 *  under a same-path colored stroke: noodle limbs, claws, antenna stalks, toothpick, cigar, chain) keep their colored core and
 *  thin only the ink edge. Brows are shapes, not lines, so they keep their size. Fills and geometry never change. */
export const WEIGHT = { outlineAt: 5, interior: 0.8, minOutline: 1.8, minInterior: 1.2, minEdge: 0.9, minEdgeFixed: 1.4,
  /** light fix: outlines around a light fill (WCAG contrast vs paper under `lightContrast`) get `lightBoost`x, at least `minLightOutline` */
  lightContrast: 1.8, lightBoost: 1.7, minLightOutline: 3 };
/** Default mob line weight (Andrew picked 35%, 2026-11-29). */
export const MOB_DEFAULT_WEIGHT = 0.35;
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

/** weight: line weight (default 35%; 1 = the original heavy mob lines). lightFix: heavier outer edge on light fills (default on). */
/** arms: force an arm type (review sheets only; the default is the hashed pick). */
export type MobOptions = ComposeOptions & { weight?: number; lightFix?: boolean; arms?: string; /** internal: a ready pick (archetype layer) */ pick?: MobPick };
export function composeMob(robot0: Robot, opts: MobOptions = {}): string {
  const w = opts.weight ?? MOB_DEFAULT_WEIGHT;
  return applyWeight(composeMob1(robot0, opts), w, w === 1 ? false : opts.lightFix ?? true);
}
function composeMob1(robot0: Robot, opts: MobOptions = {}): string {
  const P = opts.pick ?? mobPick(robot0, opts.arms), avatar = (opts.mode ?? 'full') === 'avatar';
  const roles = robot0.colorway.roles as Record<string, string>;
  const robot: Robot = { ...robot0, parts: { ...robot0.parts, antenna: P.antenna } };
  for (const s of ['antenna', 'body', 'head', 'mouth', 'eyes'] as const) robot.parts[s] = { ...robot.parts[s], inner: thin(robot.parts[s].inner, P.look?.thinLine ?? MOB_LINE) };
  let frontArms = '';
  if (P.arms !== 'stock' && !avatar) {
    const st = stripArms(robot.parts.body.inner);
    const [back, front] = drawArms(P.arms, P.hands, st.L, st.R, torsoBox(st.inner)?.box ?? null);
    robot.parts.body = { ...robot.parts.body, inner: back + st.inner };
    frontArms = front;
  }
  if (P.pinstripe) robot.parts.body = { ...robot.parts.body, inner: pinstripeBody(robot.parts.body.inner, `wpmob-p-${robot0.parts.body.id}`) };
  const N = NEUTRALS as Record<string, string>;
  const hatPaint = { hat: roles[P.hatColor] ?? N[P.hatColor] ?? NEUTRALS.felt, band: roles[P.band] ?? N[P.band] };
  const keep = P.look?.keepAccessory && !P.hat && robot0.extras?.accessory?.anchor !== 'neck' ? robot0.extras?.accessory ?? null : null;
  if (robot0.extras) robot.extras = { ...robot0.extras, mood: P.mood, accessory: P.hat ? { ...P.hat, inner: paintTokens(P.hat.inner, roles, hatPaint) } : keep, antennaHidden: P.hat ? true : keep ? robot0.extras.antennaHidden : false };
  const svg = compose(robot, opts);
  const open = svg.match(/^<svg[^>]*>/)![0];
  const kids = topLevel(svg.slice(open.length, -'</svg>'.length));
  const tag = robot0.key.replace(/[^a-z0-9]/gi, '').slice(-10);
  const pivot = '128 146', sq = 'translate(128 146) scale(1.04 0.97) translate(-128 -146)';
  const inkReads = contrast(roles.ink, roles.body) >= 3;
  const mb = unionBox(robot.parts.mouth.inner) ?? { x0: 104, y0: 113, x1: 152, y1: 133 };
  const mcx = (mb.x0 + mb.x1) / 2, mcy = (mb.y0 + mb.y1) / 2;
  const headT = svg.match(/<g data-slot="head" data-part="[^"]+"( transform="[^"]*")?>/)?.[1] ?? '';
  const out: string[] = [];
  let wardrobeDone = false, faceDone = false;
  const lookFace = () => { const hb = torsoBoxHead(robot.parts.head.inner) ?? { x0: 92, y0: 50, x1: 164, y1: 140 }, eb = unionBox(robot.parts.eyes.inner) ?? { x0: 104, y0: 74, x1: 152, y1: 96 };
    return `<g transform="rotate(${P.tilt} ${pivot}) ${sq}"><g data-slot="look-face"${headT}>${paintTokens(P.look!.face!(hb, eb), roles)}</g></g>`; };
  const bodyT = avatar ? '' : ' transform="translate(128 250) scale(1.06 0.98) translate(-128 -250)"';
  for (const el of kids) {
    const slot = slotOf(el), anc = anchorOf(el);
    if (!wardrobeDone && (slot === 'head')) { out.push(`<g${bodyT}>${paintTokens(wardrobe(robot, P, avatar, `wpmob-c-${tag}-${avatar ? 'a' : 'f'}`), roles)}</g>`); if (frontArms) out.push(`<g data-slot="mob-arms"${bodyT}>${paintTokens(frontArms, roles)}</g>`); wardrobeDone = true; }
    let e = el;
    if (slot === 'mood') {
      e = e.replace(/<path d="([^"]+)" stroke="(#[0-9A-Fa-f]{6})" stroke-width="([\d.]+)" stroke-linecap="round"\/>(?=<path d="\1" stroke="#111018")/g,
        (_m, d, _c, w) => (inkReads ? '' : `<path d="${d}" stroke="${roles.light}" stroke-width="${f2(+w * 1.1)}" stroke-linecap="round"/>`));
      // heavy brows
      e = e.replace(/(<path d="[^"]+" stroke="#111018" stroke-width=")([\d.]+)(" stroke-linecap="round"\/>)/g, (_m, a, w, c) => `${a}${f2(+w * (P.look?.browBoost ?? 1.45))}${c.replace('/>', ' data-brow=""/>')}`);
      if (P.shades) e = e.replace(/<\/g>$/, `${paintTokens(shadesFor(robot.parts.eyes.id), roles)}</g>`);
    }
    if (slot === 'mouth' && P.look && !P.look.smirk) {
      let inner = e.replace(/<\/g>$/, '');
      inner += paintTokens(mouthProp(P, mb), roles) + '</g>';
      e = inner;
    } else if (slot === 'mouth') {
      // smirk + jaw forward: the mouth tips up on the prop side, sits a little lower and bigger
      let inner = e.replace(/<\/g>$/, '');
      if (P.goldTooth) { const [x, y, w, h] = GOLD_TOOTH[robot.parts.mouth.id]; inner += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${PALETTE.marigold}" stroke="${PALETTE.ink}" stroke-width="1.5"/>`; }
      inner += paintTokens(mouthProp(P, mb), roles) + '</g>';
      e = `<g transform="translate(0 1.5) rotate(${-P.side * 5} ${f2(mcx)} ${f2(mcy)}) translate(${f2(mcx)} ${f2(mcy)}) scale(1.08) translate(${f2(-mcx)} ${f2(-mcy)})">${inner}</g>`;
    }
    if (slot === 'body' || slot === 'shoulders' || slot === 'decal') e = `<g${bodyT}>${e}</g>`;
    const onHead = ['antenna', 'head', 'mouth', 'eyes', 'mood', 'head-group'].includes(slot) || (slot === 'accessory' && anc === 'head-top');
    out.push(onHead ? `<g transform="rotate(${P.tilt} ${pivot}) ${sq}">${e}</g>` : e);
    if (slot === 'mood' && P.look?.face && !faceDone) { out.push(lookFace()); faceDone = true; }
  }
  if (P.look?.face && !faceDone) out.push(lookFace());
  void headT;
  return `${open.replace('<svg ', `<svg data-style="${P.look?.style ?? 'mob'}" `)}${out.join('')}</svg>`;
}
// port: our generator takes the kit first, as a Kit
export const svgForIdMob = (kit: Kit, id: string, opts?: MobOptions) => composeMob(robotForId(kit, id), opts);
