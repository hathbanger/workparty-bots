// Shape of kits/vN/kit.json plus the raw part files, as the build-time registry emits it.
export type ColorwaySource = { id: string; name: string; roles: Record<string, string> };
export type KitSource = {
  version: number;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  /** Extra palette tokens this kit adds to the base palette in src/kit.ts (token -> #RRGGBB). */
  palette?: Record<string, string>;
  colorways: ColorwaySource[];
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
export type KitConfig = { defaultKit: string; serveDrafts: boolean };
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
