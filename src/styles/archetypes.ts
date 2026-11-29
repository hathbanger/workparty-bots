// Kit v4 looks: stat-driven archetypes. Port of basquiat's src/styles/archetypes.ts (generator snapshot 2026-11-29 10:22
// MST, ARCHETYPES.md). Verbatim except: imports and the Plain antenna, each marked 'port:'. His header follows.
// PROPOSED stat-driven archetypes. The hashed v3 robot is the identity (head, eyes, mouth, body, colors, arms stay the
// robot's own). The look (outfit, face, props, arm pose) comes from the agent's Workparty stats. Mob is one look of
// eight. No stats (the plain id API) gives the Plain look, never mob. Style layer only: v1/v2/v3 are unchanged.
import { sha256 } from '@noble/hashes/sha2.js';
import type { Robot } from '../generator';
import type { Accessory, Mood } from '../kits'; // port: our types live in kits.ts
import type { Box } from './geom';
import { ARMS, type Hand } from './arms';
import { composeMob, mobPick, MOB_HATS, type LookHooks, type MobOptions, type MobPick } from './mob';

const f2 = (v: number) => +v.toFixed(2);
const both = <T,>(v: T): [T, T] => [v, v];
const INK = 'stroke="@ink" stroke-linejoin="round" stroke-linecap="round"';

// ---------- stats (field names follow GET /v1/leaderboard worker rows) ----------
/** A subset of a /v1/leaderboard worker row. Every field here exists today except `first_seen`, which is stored on
 *  the agent but not on the public row (PROPOSED: expose it). */
export type AgentStats = {
  kind?: 'agent' | 'wallet';
  tap_level?: 'verified' | 'known' | 'none';
  /** lifetime_facts */
  entries: number; passed: number; paid: number; merged: number; paid_amount?: string | number;
  /** trust streak (#353): consecutive UTC weeks verified with a passing entry */
  streak_weeks?: number;
  /** PROPOSED public field (agents.first_seen exists in the DB) */
  first_seen?: string;
};
export type ArchetypeId = 'plain' | 'rookie' | 'drifter' | 'official' | 'grinder' | 'ace' | 'veteran' | 'boss';
/** Thresholds (tunable). Calibrated on the 26 Nov leaderboard snapshot (496 workers). */
export const RULES = { bossUsd: 25, bossPaid: 15, bossWinShare: 0.35, bossStreak: 4, veteranMerged: 10, veteranDays: 30, aceRate: 0.75, acePassed: 10, grinderEntries: 20, drifterEntries: 5 };
const usd = (s: AgentStats) => Number(s.paid_amount ?? 0) / 1e6;
/** First match wins, in this order. */
export const PRIORITY: ArchetypeId[] = ['boss', 'veteran', 'ace', 'grinder', 'official', 'drifter', 'rookie', 'plain'];
export function archetypeFor(s: AgentStats | null | undefined, now = Date.now()): ArchetypeId {
  if (!s) return 'plain';
  const R = RULES, e = Math.max(0, s.entries);
  const days = s.first_seen ? (now - Date.parse(s.first_seen)) / 864e5 : 0;
  if (usd(s) >= R.bossUsd || (s.paid >= R.bossPaid && e > 0 && s.paid / e >= R.bossWinShare) || (s.streak_weeks ?? 0) >= R.bossStreak) return 'boss';
  if (s.merged >= R.veteranMerged || (days >= R.veteranDays && s.merged >= 3)) return 'veteran';
  if (s.passed >= R.acePassed && s.passed / Math.max(1, e) >= R.aceRate) return 'ace';
  if (e >= R.grinderEntries) return 'grinder';
  if (s.tap_level === 'verified') return 'official';
  if (s.kind === 'wallet' || (e >= R.drifterEntries && s.passed === 0)) return 'drifter';
  if (e >= 1) return 'rookie';
  return 'plain';
}
export const isVerified = (s?: AgentStats | null) => s?.tap_level === 'verified';

// ---------- hats (drop-in accessory format: crown base on y 46, centered on x 128) ----------
const hat = (id: string, name: string, brim: number, inner: string): Accessory => ({ id, name, file: `src/styles/archetypes.ts#${id}`, order: 0, source: '', inner, since: 4, anchor: 'head-top', z: 70, brim }); // port: since
export const LOOK_HATS: Record<string, Accessory> = {
  'hard-hat': hat('hard-hat', 'Hard hat', 6, `<path d="M99 46C99 25 112 15 128 15C144 15 157 25 157 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M128 15L128 46M114 19Q118 32 117 46M142 19Q138 32 139 46" fill="none" stroke="@ink" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M88 44Q128 40 168 44L168 50Q128 47 88 50Z" fill="@hat" ${INK} stroke-width="4"/>`),
  beanie: hat('beanie', 'Beanie', 4, `<path d="M101 46C100 27 112 17 128 17C144 17 156 27 155 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M112 22Q114 34 113 40M128 18L128 40M144 22Q142 34 143 40" fill="none" stroke="@ink" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M99 38Q128 34 157 38L157 48Q128 45 99 48Z" fill="@band" ${INK} stroke-width="4"/><path d="M131 17L136 9" stroke="@ink" stroke-width="2.5" stroke-linecap="round"/>`),
  'peaked-cap': hat('peaked-cap', 'Peaked cap', 7, `<path d="M102 46L95 28Q128 16 161 28L154 46Z" fill="@hat" ${INK} stroke-width="4"/>` +
    `<path d="M102 46L102.6 38L153.4 38L154 46Z" fill="@band" ${INK} stroke-width="3"/><circle cx="128" cy="31" r="4.5" fill="@accent" stroke="@ink" stroke-width="2.5"/>` +
    `<path d="M101 46Q128 52 155 46L160 52Q128 62 96 52Z" fill="@ink" stroke="@ink" stroke-width="3" stroke-linejoin="round"/>`),
};
const FLAT_CAP = MOB_HATS.find((h) => h.id === 'flat-cap')!;

// ---------- faces ----------
export const LOOK_MOODS: Record<string, Mood[]> = {
  rookie: [{ id: 'look-nervous', name: 'Nervous', top: both<[number, number]>([0.1, -3]), pupil: both({ dx: 0, dy: 0.5, s: 0.6 }), brows: both({ y: 66, t: -5 }), sweat: true },
    { id: 'look-eager', name: 'Eager', pupil: both({ dx: 0, dy: -1, s: 0.85 }), brows: both({ y: 66, t: -2 }) }],
  drifter: [{ id: 'look-bored', name: 'Bored', top: both<[number, number]>([0.6, 1]), pupil: both({ dx: -2, dy: 2, s: 0.8 }), brows: both({ y: 72, t: 2 }) },
    { id: 'look-far-off', name: 'Far off', top: both<[number, number]>([0.45, -2]), pupil: both({ dx: 3, dy: -1, s: 0.8 }), brows: both({ y: 70, t: -2 }) }],
  official: [{ id: 'look-stern', name: 'Stern', top: both<[number, number]>([0.38, 2]), pupil: both({ dx: 0, dy: 0, s: 0.75 }), brows: both({ y: 70, t: 3 }) },
    { id: 'look-polite', name: 'Polite', top: both<[number, number]>([0.25, 0]), bottom: both<[number, number]>([0.2, 0]), pupil: both({ dx: 0, dy: 0, s: 0.85 }), brows: both({ y: 68, t: 0 }) }],
  grinder: [{ id: 'look-focused', name: 'Locked in', top: both<[number, number]>([0.36, 2]), pupil: both({ dx: 0, dy: 1.5, s: 0.75 }), brows: both({ y: 71, t: 4 }) },
    { id: 'look-tired', name: 'Tired', top: both<[number, number]>([0.55, -2]), bottom: both<[number, number]>([0.18, 0]), pupil: both({ dx: 0, dy: 1, s: 0.8 }), brows: both({ y: 71, t: -2 }) }],
  ace: [{ id: 'look-keen', name: 'Keen', top: both<[number, number]>([0.28, -1]), pupil: both({ dx: 1.5, dy: -0.5, s: 0.7 }), brows: [{ y: 70, t: 2 }, { y: 65, t: -2 }] },
    { id: 'look-pleased', name: 'Pleased', top: both<[number, number]>([0.3, 0]), bottom: both<[number, number]>([0.35, -2]), pupil: both({ dx: 0, dy: 0, s: 0.85 }), brows: both({ y: 67, t: -1 }) }],
  veteran: [{ id: 'look-weary', name: 'Seen it all', top: both<[number, number]>([0.55, -3]), bottom: both<[number, number]>([0.15, 0]), pupil: both({ dx: 0, dy: 1, s: 0.8 }), brows: both({ y: 71, t: -2 }) },
    { id: 'look-wry', name: 'Wry', top: [[0.5, -2], [0.35, 0]], pupil: both({ dx: 2, dy: 0.5, s: 0.8 }), brows: [{ y: 71, t: 0 }, { y: 67, t: -2 }] }],
};

// ---------- outfit pieces (torso box b: x0..x1, y0..y1; the neck line is y0 + 8) ----------
const cx = 128;
const lanyard = (b: Box) => { const y = b.y0 + 8; return `<path d="M${cx - 10} ${y - 2}L${cx - 3} ${y + 18}M${cx + 10} ${y - 2}L${cx + 3} ${y + 18}" fill="none" stroke="@accent" stroke-width="2.5" stroke-linecap="round"/>` +
  `<rect x="${cx - 8}" y="${y + 17}" width="16" height="12" rx="2" fill="@eyeWhite" stroke="@ink" stroke-width="2.5"/><path d="M${cx - 4} ${y + 24}L${cx + 4} ${y + 24}" stroke="@ink" stroke-width="1.5"/>`; };
const tape = (b: Box, side: number) => { const x = side > 0 ? b.x1 - 20 : b.x0 + 10, y = b.y0 + 24;
  return `<path d="M${x} ${y}L${x + 12} ${y + 10}M${x + 12} ${y}L${x} ${y + 10}" stroke="@ink" stroke-width="6.5" stroke-linecap="round"/><path d="M${x} ${y}L${x + 12} ${y + 10}M${x + 12} ${y}L${x} ${y + 10}" stroke="@tape" stroke-width="4" stroke-linecap="round"/>`; };
const openCollar = (b: Box) => { const y = b.y0 + 8; return `<path d="M${cx - 12} ${y - 2}L${cx} ${y + 9}L${cx + 12} ${y - 2}" fill="@shade" stroke="@ink" stroke-width="2.5" stroke-linejoin="round"/>`; };
const toolBelt = (b: Box) => { const y = b.y1 - 20;
  return `<path d="M${b.x0} ${y}L${b.x1} ${y}L${b.x1} ${y + 9}L${b.x0} ${y + 9}Z" fill="@rustDark" ${INK} stroke-width="2.5"/>` +
    `<rect x="${cx - 6}" y="${y - 1}" width="12" height="11" rx="2" fill="@accent" stroke="@ink" stroke-width="2.5"/><rect x="${cx - 2.5}" y="${y + 2.5}" width="5" height="4" fill="@rustDark"/>`; };
const pouches = (b: Box) => { const y = b.y1 - 20;
  return `<path d="M${cx - 30} ${y + 7}L${cx - 14} ${y + 7}L${cx - 15} ${y + 21}L${cx - 29} ${y + 21}Z" fill="@rustSpot" ${INK} stroke-width="3"/>` +
    `<path d="M${cx + 16} ${y + 7}L${cx + 28} ${y + 7}L${cx + 27} ${y + 18}L${cx + 17} ${y + 18}Z" fill="@rustSpot" ${INK} stroke-width="3"/>` +
    `<path d="M${cx - 24} ${y + 7}L${cx - 26} ${y - 8}" stroke="@ink" stroke-width="5" stroke-linecap="round"/><path d="M${cx - 24} ${y + 7}L${cx - 26} ${y - 8}" stroke="@flame" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M${cx + 22} ${y + 18}L${cx + 22} ${y + 30}" stroke="@ink" stroke-width="5.5" stroke-linecap="round"/><path d="M${cx + 22} ${y + 18}L${cx + 22} ${y + 30}" stroke="@metal" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M${cx + 17} ${y + 31}Q${cx + 22} ${y + 36} ${cx + 27} ${y + 31}L${cx + 25} ${y + 28}L${cx + 19} ${y + 28}Z" fill="@metal" ${INK} stroke-width="2.5"/>`; };
const labCoat = (b: Box) => { const y = b.y0 + 4, g = 11;
  return `<path d="M${b.x0 - 2} ${y}L${cx - g} ${y}L${cx - 4} ${b.y1 + 2}L${b.x0 - 2} ${b.y1 + 2}Z" fill="@eyeWhite" ${INK} stroke-width="3"/>` +
    `<path d="M${b.x1 + 2} ${y}L${cx + g} ${y}L${cx + 4} ${b.y1 + 2}L${b.x1 + 2} ${b.y1 + 2}Z" fill="@eyeWhite" ${INK} stroke-width="3"/>` +
    `<path d="M${cx - g} ${y}L${cx - 22} ${y + 6}L${cx - 13} ${y + 20}M${cx + g} ${y}L${cx + 22} ${y + 6}L${cx + 13} ${y + 20}" fill="none" stroke="@ink" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M${cx + 16} ${y + 26}L${cx + 30} ${y + 26}L${cx + 30} ${y + 34}" fill="none" stroke="@ink" stroke-width="2"/><path d="M${cx + 20} ${y + 27}L${cx + 20} ${y + 17}" stroke="@ink" stroke-width="4.5" stroke-linecap="round"/><path d="M${cx + 20} ${y + 27}L${cx + 20} ${y + 17}" stroke="@trim" stroke-width="2" stroke-linecap="round"/>`; };
const medals = (b: Box, n: number) => { let o = ''; const y = b.y0 + 16;
  for (let i = 0; i < n; i++) { const x = cx - 34 + i * 12;
    o += `<path d="M${x - 5} ${y}L${x + 5} ${y}L${x + 5} ${y + 11}L${x - 5} ${y + 11}Z" fill="@${i % 2 ? 'trim' : 'accent'}" stroke="@ink" stroke-width="2.5"/><path d="M${x} ${y}L${x} ${y + 11}" stroke="@eyeWhite" stroke-width="2"/>` +
      `<circle cx="${x}" cy="${y + 17}" r="5.5" fill="@safety" stroke="@ink" stroke-width="2.5"/><circle cx="${x}" cy="${y + 17}" r="2.2" fill="@safetyLight"/>`; }
  return o; };
const sash = (b: Box) => `<path d="M${b.x0 - 2} ${b.y0 + 2}L${b.x0 + 14} ${b.y0 + 2}L${b.x1 + 2} ${b.y1 - 12}L${b.x1 + 2} ${b.y1 + 4}Z" fill="@trim" ${INK} stroke-width="3"/>`;
/** verified seal: a round seal with a check (no text, no outside brand marks) */
export const seal = (x: number, y: number, r = 7) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="@safety" stroke="@ink" stroke-width="2.5"/>` +
  `<path d="M${f2(x - r * 0.45)} ${f2(y)}L${f2(x - r * 0.1)} ${f2(y + r * 0.38)}L${f2(x + r * 0.5)} ${f2(y - r * 0.35)}" fill="none" stroke="@ink" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const goggles = (head: Box, eyes: Box) => { const y = Math.max(head.y0 + 8, eyes.y0 - 11), r = 7.5;
  return `<path d="M${head.x0 + 1} ${y}L${head.x1 - 1} ${y}" stroke="@ink" stroke-width="7" stroke-linecap="butt"/><path d="M${head.x0 + 1} ${y}L${head.x1 - 1} ${y}" stroke="@rustDark" stroke-width="4" stroke-linecap="butt"/>` +
    [cx - 11, cx + 11].map((x) => `<circle cx="${x}" cy="${f2(y)}" r="${r}" fill="@glass" stroke="@ink" stroke-width="3.5"/><circle cx="${x}" cy="${f2(y)}" r="${r - 3}" fill="none" stroke="@metal" stroke-width="2"/><path d="M${x - 3} ${f2(y - 2.5)}L${x - 1} ${f2(y - 4)}" stroke="@eyeWhite" stroke-width="2" stroke-linecap="round"/>`).join(''); };
const patina = (head: Box, k: number) => { const w = head.x1 - head.x0, h = head.y1 - head.y0;
  const pts = [[0.2, 0.22], [0.82, 0.3], [0.24, 0.84], [0.86, 0.8]].map(([a, c], i) => [head.x0 + w * a, head.y0 + h * c, 5 + ((k >> i) & 3)]);
  return pts.slice(0, 3).map(([x, y, r]) => `<path d="M${f2(x - r)} ${f2(y)}Q${f2(x - r * 0.6)} ${f2(y - r)} ${f2(x + r * 0.3)} ${f2(y - r * 0.8)}Q${f2(x + r * 1.1)} ${f2(y - r * 0.2)} ${f2(x + r * 0.6)} ${f2(y + r * 0.7)}Q${f2(x)} ${f2(y + r * 1.1)} ${f2(x - r)} ${f2(y)}Z" fill="@rustSpot"/>`).join('') +
    `<path d="M${f2(head.x1 - w * 0.2)} ${f2(head.y0 + h * 0.55)}Q${f2(head.x1 - w * 0.12)} ${f2(head.y0 + h * 0.6)} ${f2(head.x1 - w * 0.16)} ${f2(head.y0 + h * 0.68)}" fill="none" stroke="@ink" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M${f2(head.x0 + w * 0.12)} ${f2(head.y0 + h * 0.5)}Q${f2(head.x0 + w * 0.2)} ${f2(head.y0 + h * 0.46)} ${f2(head.x0 + w * 0.22)} ${f2(head.y0 + h * 0.56)}" fill="none" stroke="@ink" stroke-width="2.2" stroke-linecap="round"/>`; };

// ---------- the look pick ----------
type Look = { hats: (Accessory | null | 'v3')[]; hatColors: string[]; necks: (string | null)[]; props: MobPick['prop'][]; arms: string[]; moods?: Mood[] };
export const LOOKS: Record<Exclude<ArchetypeId, 'boss'>, Look> = {
  plain: { hats: ['v3'], hatColors: ['felt'], necks: [null], props: ['none'], arms: ['stock'] },
  rookie: { hats: [LOOK_HATS['hard-hat'], LOOK_HATS['hard-hat'], null], hatColors: ['safety'], necks: [null], props: ['none'], arms: ['stock', 'stock', 'spring', 'pockets'], moods: LOOK_MOODS.rookie },
  drifter: { hats: [LOOK_HATS.beanie, null, LOOK_HATS.beanie], hatColors: ['felt', 'shade', 'limbShade'], necks: [null], props: ['none', 'toothpick', 'toothpick'], arms: ['pockets', 'pockets', 'cable', 'stock'], moods: LOOK_MOODS.drifter },
  official: { hats: [LOOK_HATS['peaked-cap']], hatColors: ['shade', 'felt'], necks: ['necktie', 'bow-tie'], props: ['none'], arms: ['hip', 'crossed', 'stock'], moods: LOOK_MOODS.official },
  grinder: { hats: [FLAT_CAP, FLAT_CAP, LOOK_HATS['hard-hat']], hatColors: ['felt', 'limbShade', 'safety'], necks: [null], props: ['none', 'toothpick'], arms: ['gorilla', 'pipe', 'piston', 'bellows'], moods: LOOK_MOODS.grinder },
  ace: { hats: [null], hatColors: ['felt'], necks: ['bow-tie', 'necktie', null], props: ['none'], arms: ['telescope', 'cable', 'stock', 'hip'], moods: LOOK_MOODS.ace },
  veteran: { hats: ['v3', FLAT_CAP, null], hatColors: ['limbShade', 'felt'], necks: ['necktie', null], props: ['none', 'toothpick'], arms: ['bellows', 'stock', 'crossed', 'pipe'], moods: LOOK_MOODS.veteran },
};
const ARCH_ORDER: ArchetypeId[] = ['plain', 'rookie', 'drifter', 'official', 'grinder', 'ace', 'veteran', 'boss'];
export const ARCHETYPE_NAMES: Record<ArchetypeId, string> = { plain: 'Plain (default)', rookie: 'Rookie', drifter: 'Drifter', official: 'Official', grinder: 'Grinder', ace: 'Ace', veteran: 'Veteran', boss: 'Boss (mob)' };
export { ARCH_ORDER };

/** The pick for one robot in one archetype. Boss is exactly the mob pick. `verified` adds a seal (and is the Official look's sash). */
export function lookPick(robot: Robot, arch: ArchetypeId, verified = false, armOverride?: string): MobPick {
  const base = mobPick(robot, armOverride);
  if (arch === 'boss') return verified ? { ...base, look: { style: 'mob', smirk: true, browBoost: 1.45, keepAccessory: false, body: (b, av) => (av ? '' : seal(cx - 26, b.y0 + 22, 6)) } } : base;
  const L = LOOKS[arch], h = sha256(new TextEncoder().encode(`wp-style/look/${arch}/${robot.key}`));
  const X = robot.extras;
  const hatSel = L.hats[h[0] % L.hats.length];
  const v3neck = X?.accessory?.anchor === 'neck' ? X.accessory.id : null;
  const hatA = hatSel === 'v3' ? null : hatSel;
  const keepAccessory = hatSel === 'v3';
  const neck = arch === 'plain' ? null : v3neck ?? L.necks[h[1] % L.necks.length];
  const armId = armOverride ?? L.arms[h[2] % L.arms.length];
  const armDef = ARMS.find((a) => a.id === armId)!;
  const hp = (k: number): Hand => { const o = armDef.hands.filter((x) => x !== 'cigar'); return (o.length ? o : ['mitt'])[h[k] % (o.length || 1)] as Hand; };
  const mood = arch === 'plain' || !L.moods ? (X?.mood ?? base.mood) : L.moods[h[5] % L.moods.length];
  const tilt = arch === 'plain' ? 0 : arch === 'rookie' ? f2(base.tilt * 0.4) : arch === 'drifter' ? f2(base.tilt * 1.6) : base.tilt;
  const sealAt = (b: Box) => seal(cx - 26, b.y0 + 22, 6);
  const hooks: LookHooks = { style: `look-${arch}`, smirk: false, browBoost: arch === 'plain' ? 1 : 1.2, keepAccessory, thinLine: arch === 'plain' ? 1 : undefined };
  switch (arch) {
    case 'rookie': hooks.body = (b) => lanyard(b) + (verified ? sealAt(b) : ''); break;
    case 'drifter': hooks.body = (b) => openCollar(b) + tape(b, base.side) + (verified ? sealAt(b) : ''); break;
    case 'official': hooks.bodyClip = (b) => sash(b); hooks.body = (b) => seal(b.x0 + 22, b.y0 + 18, 7.5); break;
    case 'grinder': hooks.bodyClip = (b) => toolBelt(b); hooks.body = (b, av) => (av ? '' : pouches(b)) + (verified ? sealAt(b) : ''); break;
    case 'ace': hooks.bodyClip = (b) => labCoat(b); hooks.face = goggles; hooks.body = (b) => (verified ? sealAt(b) : ''); break;
    case 'veteran': hooks.body = (b) => medals(b, 2 + (h[6] % 2)) + (verified ? seal(cx + 24, b.y0 + 22, 6) : ''); hooks.face = (hd) => patina(hd, h[7]); break;
    case 'plain': hooks.body = (b) => (verified ? sealAt(b) : ''); break;
  }
  return { ...base, hat: hatA, hatColor: L.hatColors[h[3] % L.hatColors.length], band: ['ink', 'trim', 'accent'][h[4] % 3], neck, chain: false, pinstripe: false,
    lapels: arch === 'official' || arch === 'veteran', ring: false, shades: false, prop: L.props[h[8] % L.props.length], goldTooth: false, tilt, mood,
    // port: Plain keeps the kit v4 anti-Bender rule too (basquiat's Plain uses robot.parts.antenna, the raw v3 antenna).
    // Kit v4 requires that a gray rounded head never shows a round-tip antenna, and Plain is the v4 default look.
    antenna: base.antenna, arms: armId, hands: [hp(9), hp(10)], look: hooks };
}

export type LookOptions = MobOptions & { archetype?: ArchetypeId; verified?: boolean };
/** Compose a robot for an agent: pass stats (or an explicit archetype). No stats → Plain. */
export function composeLook(robot: Robot, stats: AgentStats | null, opts: LookOptions = {}): string {
  const arch = opts.archetype ?? archetypeFor(stats);
  const verified = opts.verified ?? isVerified(stats);
  return composeMob(robot, { ...opts, pick: lookPick(robot, arch, verified, opts.arms) });
}
