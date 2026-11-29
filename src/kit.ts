// Tin Can Crew kit contract. Proposed, not approved to ship.
// Everything a part author needs: canvas, palette, color roles, slots, zones.

export const KIT_VERSION = 1;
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
} as const;

export const PALETTE_HEX = new Set<string>(Object.values(PALETTE));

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
