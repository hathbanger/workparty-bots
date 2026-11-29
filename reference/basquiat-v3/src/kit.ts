// Tin Can Crew kit contract. Proposed, not approved to ship.
// Everything a part author needs: canvas, palette, color roles, slots, zones.

export const KIT_VERSION = 3; // latest kit. v1 and v2 parts, colorways and outputs stay frozen (see src/kits.ts)
export const VIEWBOX = '0 0 256 256';
export const CANVAS = 256;

/** The only colors that may appear in a composed robot. */
export const PALETTE = {
  ink: '#111018',
  purple900: '#4227C2',
  purple: '#5A3BEA',
  purple600: '#7A58F0',
  purple400: '#9D86F5',
  purple200: '#C7B6FF',
  marigold: '#FFB320',
  pewter700: '#3E3D47',
  pewter: '#5E5D69',
  pewter300: '#8C8B96',
  creamShade: '#E0D3B4',
  cream: '#F3EBD8',
  paper: '#FBF7EE',
  white: '#FFFFFF',
  // kit v2 additions
  tomato: '#E8492F', tomatoShade: '#B8331F', tomatoLight: '#F47A63',
  coral: '#FF7A6B', coralShade: '#E0564A', coralLight: '#FFA99E',
  marigoldShade: '#D98E00', marigoldLight: '#FFCF6B',
  peach: '#FFC7A1', peachShade: '#EFA67A', peachLight: '#FFE1CC',
  teal: '#1F9E96', tealShade: '#157670', tealLight: '#5CC4BC',
  mint: '#9EE6C9', mintShade: '#6CC9A6', mintLight: '#CDF4E3',
  sky: '#6EC1F2', skyShade: '#3E9BD6', skyLight: '#A9DCF8',
  cobalt: '#2D56D8', cobaltShade: '#1F3FA8', cobaltLight: '#5C80EA',
  olive: '#8A8B3C', oliveShade: '#686A28', oliveLight: '#ADAE62',
  rust: '#B5502A', rustShade: '#8C3A1C', rustLight: '#D2774F',
  bubblegum: '#FF8CC6', bubblegumShade: '#E563A8', bubblegumLight: '#FFBCDF',
  chrome: '#C9CCD3', chromeShade: '#9A9EA8', chromeLight: '#EEF0F3',
  bronze: '#B07A3A', bronzeShade: '#87592A', bronzeLight: '#D3A066',
  matte: '#3A3844', matteShade: '#2E2C38', matteLight: '#555362',
} as const;

/** Number of colorways frozen in kit v1 (order and values must never change). */
export const V1_COLORWAY_COUNT = 6;

export const PALETTE_HEX = new Set<string>(Object.values(PALETTE));

/**
 * Kit v3 neutral tokens for accessories and wear/decals. Fixed across colorways, palette-only.
 * Core parts still paint with ROLES only; extras may use ROLES or these.
 */
export const NEUTRALS = {
  soot: PALETTE.pewter700,
  rustSpot: PALETTE.rust,
  rustDark: PALETTE.rustShade,
  tape: PALETTE.cream,
  flame: PALETTE.tomato,
  felt: PALETTE.pewter700,
  feltLight: PALETTE.pewter300,
  safety: PALETTE.marigold,
  safetyLight: PALETTE.marigoldLight,
} as const;
export type Neutral = keyof typeof NEUTRALS;

/**
 * Color roles. Part files never contain raw hex for body colors; they paint with
 * role tokens (fill="@body") and the colorway resolves them at compose time.
 * ink, accent, eyeWhite, glass, metal and paper are fixed across colorways.
 */
export const ROLES = [
  'ink', 'body', 'shade', 'light', 'trim', 'plate', 'stripe',
  'limb', 'limbShade', 'foot', 'metal', 'glass', 'eyeWhite', 'accent', 'paper',
] as const;
export type Role = (typeof ROLES)[number];

const FIXED = {
  ink: PALETTE.ink,
  accent: PALETTE.marigold,
  eyeWhite: PALETTE.white,
  glass: PALETTE.purple,
  paper: PALETTE.paper,
} as const;

export type Colorway = { id: string; name: string; roles: Record<Role, string> };

const cw = (id: string, name: string, r: Omit<Record<Role, string>, keyof typeof FIXED>): Colorway => ({
  id, name, roles: { ...FIXED, ...r },
});

export const COLORWAYS: Colorway[] = [
  cw('grape', 'Deep purple', { body: PALETTE.purple, shade: PALETTE.purple900, light: PALETTE.purple600, trim: PALETTE.purple400, plate: PALETTE.purple900, stripe: PALETTE.purple400, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.purple900, metal: PALETTE.pewter300 }),
  cw('violet', 'Mid purple', { body: PALETTE.purple600, shade: PALETTE.purple, light: PALETTE.purple400, trim: PALETTE.purple200, plate: PALETTE.purple, stripe: PALETTE.purple200, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.purple, metal: PALETTE.pewter300 }),
  cw('lilac', 'Light purple', { body: PALETTE.purple400, shade: PALETTE.purple600, light: PALETTE.purple200, trim: PALETTE.purple, plate: PALETTE.purple600, stripe: PALETTE.purple, limb: PALETTE.purple600, limbShade: PALETTE.purple, foot: PALETTE.purple, metal: PALETTE.pewter300 }),
  cw('cream', 'Cream, purple plate', { body: PALETTE.cream, shade: PALETTE.creamShade, light: PALETTE.white, trim: PALETTE.purple, plate: PALETTE.purple, stripe: PALETTE.purple, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.purple, metal: PALETTE.pewter300 }),
  cw('pewter', 'Pewter, purple trim', { body: PALETTE.pewter, shade: PALETTE.pewter700, light: PALETTE.pewter300, trim: PALETTE.purple400, plate: PALETTE.purple, stripe: PALETTE.purple400, limb: PALETTE.pewter300, limbShade: PALETTE.pewter700, foot: PALETTE.purple, metal: PALETTE.pewter300 }),
  cw('marigold', 'Cream, marigold stripe', { body: PALETTE.cream, shade: PALETTE.creamShade, light: PALETTE.white, trim: PALETTE.pewter, plate: PALETTE.pewter, stripe: PALETTE.marigold, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.purple900, metal: PALETTE.pewter300 }),
  // ---- kit v2 colorways (append-only; v1 entries above are frozen) ----
  cw('tomato', 'Tomato', { body: PALETTE.tomato, shade: PALETTE.tomatoShade, light: PALETTE.tomatoLight, trim: PALETTE.cream, plate: PALETTE.tomatoShade, stripe: PALETTE.marigold, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.pewter700, metal: PALETTE.pewter300 }),
  cw('coral', 'Coral, teal trim', { body: PALETTE.coral, shade: PALETTE.coralShade, light: PALETTE.coralLight, trim: PALETTE.teal, plate: PALETTE.teal, stripe: PALETTE.teal, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.tealShade, metal: PALETTE.pewter300 }),
  cw('honey', 'Honey, tomato trim', { body: PALETTE.marigold, shade: PALETTE.marigoldShade, light: PALETTE.marigoldLight, trim: PALETTE.tomato, plate: PALETTE.tomato, stripe: PALETTE.tomato, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.tomatoShade, metal: PALETTE.pewter300 }),
  cw('peach', 'Peach', { body: PALETTE.peach, shade: PALETTE.peachShade, light: PALETTE.peachLight, trim: PALETTE.coralShade, plate: PALETTE.coral, stripe: PALETTE.coral, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.coralShade, metal: PALETTE.pewter300 }),
  cw('teal', 'Teal', { body: PALETTE.teal, shade: PALETTE.tealShade, light: PALETTE.tealLight, trim: PALETTE.mint, plate: PALETTE.tealShade, stripe: PALETTE.marigold, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.tealShade, metal: PALETTE.pewter300 }),
  cw('mint', 'Mint, teal trim', { body: PALETTE.mint, shade: PALETTE.mintShade, light: PALETTE.mintLight, trim: PALETTE.teal, plate: PALETTE.teal, stripe: PALETTE.teal, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.tealShade, metal: PALETTE.pewter300 }),
  cw('sky', 'Sky, cobalt trim', { body: PALETTE.sky, shade: PALETTE.skyShade, light: PALETTE.skyLight, trim: PALETTE.cobalt, plate: PALETTE.cobalt, stripe: PALETTE.cobalt, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.cobalt, metal: PALETTE.pewter300 }),
  cw('cobalt', 'Cobalt', { body: PALETTE.cobalt, shade: PALETTE.cobaltShade, light: PALETTE.cobaltLight, trim: PALETTE.sky, plate: PALETTE.cobaltShade, stripe: PALETTE.sky, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.cobaltShade, metal: PALETTE.pewter300 }),
  cw('olive', 'Olive, rust plate', { body: PALETTE.olive, shade: PALETTE.oliveShade, light: PALETTE.oliveLight, trim: PALETTE.cream, plate: PALETTE.rust, stripe: PALETTE.marigold, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.rustShade, metal: PALETTE.pewter300 }),
  cw('rust', 'Rust', { body: PALETTE.rust, shade: PALETTE.rustShade, light: PALETTE.rustLight, trim: PALETTE.peach, plate: PALETTE.rustShade, stripe: PALETTE.peach, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.pewter700, metal: PALETTE.pewter300 }),
  cw('bubblegum', 'Bubblegum', { body: PALETTE.bubblegum, shade: PALETTE.bubblegumShade, light: PALETTE.bubblegumLight, trim: PALETTE.purple, plate: PALETTE.purple, stripe: PALETTE.white, limb: PALETTE.pewter300, limbShade: PALETTE.pewter, foot: PALETTE.purple, metal: PALETTE.pewter300 }),
  cw('chrome', 'Chrome, cobalt trim', { body: PALETTE.chrome, shade: PALETTE.chromeShade, light: PALETTE.chromeLight, trim: PALETTE.cobalt, plate: PALETTE.pewter, stripe: PALETTE.cobalt, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.pewter700, metal: PALETTE.pewter300 }),
  cw('bronze', 'Bronze, patina trim', { body: PALETTE.bronze, shade: PALETTE.bronzeShade, light: PALETTE.bronzeLight, trim: PALETTE.teal, plate: PALETTE.bronzeShade, stripe: PALETTE.teal, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.bronzeShade, metal: PALETTE.pewter300 }),
  cw('matte', 'Matte black, marigold lights', { body: PALETTE.matte, shade: PALETTE.matteShade, light: PALETTE.matteLight, trim: PALETTE.marigold, plate: PALETTE.marigold, stripe: PALETTE.marigold, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.pewter700, metal: PALETTE.pewter300 }),
  cw('cream-teal', 'Cream, teal trim', { body: PALETTE.cream, shade: PALETTE.creamShade, light: PALETTE.white, trim: PALETTE.teal, plate: PALETTE.teal, stripe: PALETTE.teal, limb: PALETTE.pewter, limbShade: PALETTE.pewter700, foot: PALETTE.tealShade, metal: PALETTE.pewter300 }),
];

export type Rect = { x0: number; y0: number; x1: number; y1: number };

export const SLOTS = ['antenna', 'body', 'head', 'mouth', 'eyes'] as const;
export type Slot = (typeof SLOTS)[number];

/** Paint order, back to front. Antenna stalks tuck behind the head; body (neck, arms) sits under it. */
export const LAYER_ORDER: Slot[] = ['antenna', 'body', 'head', 'mouth', 'eyes'];

/** Every opaque pixel of a part must land inside its slot box (in 256 space). */
export const SLOT_BOUNDS: Record<Slot, Rect> = {
  antenna: { x0: 84, y0: 4, x1: 172, y1: 92 },
  head: { x0: 50, y0: 38, x1: 206, y1: 154 },
  eyes: { x0: 86, y0: 72, x1: 170, y1: 110 },
  mouth: { x0: 98, y0: 110, x1: 158, y1: 138 },
  body: { x0: 8, y0: 84, x1: 248, y1: 254 },
};

/** Anchor points. Fixed for every part in kit v1. */
export const ANCHORS = {
  antennaBase: { x: 128, y: 86 }, // stalks run down to here, hidden behind the head
  eyeLine: { x: 128, y: 92 }, // eye centers sit at x 106 and 150 on this line
  mouth: { x: 128, y: 122 },
  neck: { x: 128, y: 146 },
} as const;

/** Heads must be fully opaque over these, so eyes and mouths always land on the face. */
export const FACE_ZONES: Rect[] = [
  { x0: 86, y0: 72, x1: 170, y1: 112 },
  { x0: 98, y0: 108, x1: 158, y1: 136 },
];
/** Antenna ornaments live above this line; every head top must sit below it. */
export const ORNAMENT_LINE = 38;
/** Points every head must cover (hides antenna stalk ends and the neck top). */
export const HEAD_MUST_COVER = [
  { x: 128, y: 86 }, { x: 110, y: 86 }, { x: 146, y: 86 }, { x: 128, y: 140 },
];

/** Avatar crop: head, antenna and a shoulder stub. Used for 96/48/32 px. */
export const AVATAR_VIEWBOX = { x: 44, y: 0, w: 168, h: 168 };

export const STROKE_WIDTHS = new Set([2, 3, 4, 5, 6, 7, 9, 16]);
export const FORBIDDEN_ELEMENTS = ['script', 'image', 'foreignObject', 'text', 'style', 'filter', 'linearGradient', 'radialGradient', 'pattern', 'mask', 'clipPath', 'use', 'symbol', 'defs', 'a'];
export const ALLOWED_ELEMENTS = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
