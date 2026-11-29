// Shape of kits/vN/kit.json plus the raw part files, as the build-time registry emits it.
export type ColorwaySource = { id: string; name: string; roles: Record<string, string> };
export type KitSource = {
  version: number;
  status: 'released' | 'draft';
  /** Style kit (kit v4+): draws the robots of kit `base` (same hash, parts, colorways and modifiers) through a render
   *  style. Such a kit has no parts folder of its own; everything except the drawing comes from the base kit. */
  base?: number;
  style?: StyleSource;
  released?: string;
  notes?: string;
  /** Extra palette tokens this kit adds to the base palette in src/kit.ts (token -> #RRGGBB). */
  palette?: Record<string, string>;
  /** Required, except in a style kit (which uses its base kit's colorways). */
  colorways?: ColorwaySource[];
  /** Optional likeness guard (kit v2+), applied deterministically when a robot is resolved. */
  likenessGuard?: LikenessGuard;
  /** Hash order per slot (kit v3+). Without it, a slot's hash order is file-name order. */
  manifest?: KitManifest;
  /** Body files that are only reached through a mood's arm pose, never hashed (kit v3+). */
  poseBodies?: string[];
  /** Extra paint tokens (token -> palette token) that decals and accessories may use besides colorway roles. */
  neutrals?: Record<string, string>;
  /** Proportion modifier (kit v3+): the head group scales about the neck. Index 0 must be the identity. */
  proportions?: ProportionSource[];
  maxHeadHalfWidth?: number;
  hatSeat?: number;
  decalCountTable?: number[];
  /** Opt-in group mode (decorrelated mouths inside a group of ids). */
  groupMode?: boolean;
  headMeta?: Record<string, HeadMeta>;
  eyeSockets?: Record<string, EyeSocketsSource>;
  moods?: MoodSource[];
  moodZone?: { x0: number; y0: number; x1: number; y1: number };
  moodPaint?: MoodPaintSource;
  hats?: HatsSource;
  parts: { file: string; source: string }[];
};
export type KitManifest = {
  $comment?: string;
  head?: string[]; eyes?: string[]; mouth?: string[]; antenna?: string[]; body?: string[];
  /** Accessory hash order; index 0 of the accessory slice is "none", so accessories[i] is pick i + 1. */
  accessories?: string[];
  decals?: string[];
  moods?: string[];
};
/** A style kit's render style (kit v4: "mob"). Data the style layer reads; the drawing code is src/styles/. */
export type StyleSource = {
  $comment?: string;
  id: 'mob';
  /** Line weight (1 = the original heavy mob lines). */
  weight: number;
  /** Heavier outer edge around light fills, firmer ink edge on ink tubes. */
  lightFix: boolean;
  /** Anti-Bender rule: a gray, rounded head never shows a round-tip antenna (the antenna steps forward in the base
   *  kit's antenna order until it is not round-tipped). Style kits only; the base kit's robots are unchanged. */
  antiBender: { grayColorways: string[]; roundedHeads: string[]; roundTipAntennas: string[] };
  /** Heads that never get a cigar (besides gray and visor robots). */
  noCigarHeads: string[];
  /** THE SWITCH. The look a request without ?look= gets: "plain" (the v3 robot at this weight, no outfit; the
   *  stat-driven looks are opt-in with ?look=) or "boss" (the mob look for everyone). One of LOOK_IDS. */
  defaultLook: LookId;
  $defaultLookComment?: string;
  /** How a request without ?look= gets its look. "default" (or absent): style.defaultLook. "hash": rolled per robot
   *  from its own hash over the 8 looks (src/styles/roll.ts). An explicit ?look= wins in both modes. */
  lookMode?: LookMode;
  $lookModeComment?: string;
};
export const LOOK_MODES = ['default', 'hash'] as const;
export type LookMode = (typeof LOOK_MODES)[number];
/** The kit v4 looks (basquiat's ARCHETYPES.md), in his order. Append only. "boss" is the mob look. */
export const LOOK_IDS = ['plain', 'rookie', 'drifter', 'official', 'grinder', 'ace', 'veteran', 'boss'] as const;
export type LookId = (typeof LOOK_IDS)[number];
export type ProportionSource = { id: string; name: string; sx: number; sy: number };
export type HeadMeta = {
  hw: number; top: number; earHw?: number; seat?: number; brow?: number; cheek?: number; sx?: number[];
  /** kit v3 polish: widest head row 4-24px under the seat, hat scale per proportion (clamped), brow drop on low-top heads */
  crownHw?: number; hat?: number[]; browDy?: number;
};
/** Mood paint (kit v3): lid and brow-halo tokens per colorway, chosen by the rules (perColorway is the precomputed result). */
export type MoodPaintSource = {
  lidRule: { dEEyeWhite: number; dEBody: number; wcagBody: number; lowChroma: number; minChroma: number };
  browRule: { vsBody: number };
  lidCandidates: string[]; haloCandidates: string[];
  /** highest point (head space) any brow, halo or sweat drop reaches, before the per-head browDy shift */
  browTop: number; maxBrowDy: number;
  perColorway: Record<string, { lid: string; halo: string }>;
};
/** Head-top accessory placement data (kit v3); brims also live on each hat file as data-brim. */
export type HatsSource = { scaleRange: [number, number]; headroomPx: number; avatarCropX: [number, number]; brim: Record<string, number> };
export type Socket = { cx: number; cy: number; rx: number; ry: number; sw: number };
export type EyeSocketsSource = { sockets: Socket[]; ownBrows?: boolean; ownLid?: number };
export type Lid = [coverage: number, tilt: number];
export type MoodSource = {
  id: string; name: string;
  top?: [Lid, Lid]; bottom?: [Lid, Lid]; pupil?: [{ dx: number; dy: number; s: number }, { dx: number; dy: number; s: number }];
  brows?: [{ y: number; t: number }, { y: number; t: number }]; glitch?: boolean; sweat?: boolean;
  pose?: { barrel?: string; trash?: string };
};
/** kits/config.json */
/** defaultKit: the API kit for requests without ?kit= (frozen once on main). uiKit: the kit the generator page shows without
 *  ?kit= (page only; defaults to defaultKit). */
export type KitConfig = { defaultKit: string; uiKit: string; serveDrafts: boolean };
export type LikenessGuard = {
  $comment?: string;
  /** Eyes parts whose id starts with this are visors. */
  visorPrefix: string;
  /** Colorway ids a visor robot may not wear; the colorway steps forward until it is not one of these. */
  grayColorways: string[];
  /** head + antenna pairs a visor robot may not have; the antenna moves to the next part. */
  visorBannedPairs?: { head: string; antenna: string }[];
  /** Kit v3 form: a visor robot with one of these heads steps its antenna forward while it is one of visorBallAntennas. */
  visorTallHeads?: string[];
  visorBallAntennas?: string[];
};
