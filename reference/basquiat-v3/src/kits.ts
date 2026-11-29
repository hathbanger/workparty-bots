import { ACCESSORIES, DECALS, type Accessory, type Decal } from './extras';
import { MOODS, type Mood } from './moods';
// Kit manifests. A kit is an ordered list of part ids per slot plus colorway ids.
// Order is part of the hash mapping: kits are append-only and a released kit never changes.
import { COLORWAYS, V1_COLORWAY_COUNT, type Colorway, type Slot } from './kit';
import { PARTS, type Part } from './parts';

export type Proportion = { id: string; name: string; sx: number; sy: number };
/** Anti-likeness guard sets (kit >= 2). v2 values are frozen; v3 widens them for the larger head family. */
export type Likeness = { gray: string[]; tallRounded: string[]; ballAntennas: string[] };
export const LIKENESS_V2: Likeness = { gray: ['pewter', 'chrome'], tallRounded: ['tall-dome'], ballAntennas: ['ball-short'] };
export const LIKENESS_V3: Likeness = {
  gray: ['pewter', 'chrome', 'matte'],
  tallRounded: ['tall-dome', 'bullet', 'capsule', 'dome-can', 'tall-narrow'],
  ballAntennas: ['ball-short', 'ball-tall', 'ball-collar'],
};
/** Kit v3 extras: accessories (index 0 of the hash slice is "none"), wear & decals (0-2 per robot), moods. */
export type ExtrasManifest = { accessories: string[]; decals: string[]; moods: string[] };
export type Extras = { accessories: Accessory[]; decals: Decal[]; moods: Mood[] };
type Manifest = { version: number; label: string; slots: Record<Slot, string[]>; colorways: string[]; proportions?: Proportion[]; likeness?: Likeness; extras?: ExtrasManifest };
export const EXTRAS_V3: ExtrasManifest = {
  accessories: ['bowler', 'propeller-beanie', 'hard-hat', 'party-hat', 'headphones', 'bow-tie', 'eyepatch', 'scarf', 'tiny-jetpack', 'monocle', 'necktie'],
  decals: ['dent', 'crack', 'scorch', 'rust-spots', 'patch-rivets', 'star-sticker', 'tape-x', 'racing-stripe', 'panel-number', 'oil-drip'],
  moods: ['neutral', 'smug', 'sleepy', 'panicked', 'scheming', 'celebrating', 'glitching', 'focused'],
};

/** Kit v3 proportion modifier: head (with its face) stretches about the neck anchor (128, 146). sy never exceeds 1 so antennas keep their headroom. */
export const PROPORTIONS_V3: Proportion[] = [
  { id: 'p0', name: 'Standard', sx: 1, sy: 1 },
  { id: 'p1', name: 'Slim', sx: 0.88, sy: 1 },
  { id: 'p2', name: 'Squat', sx: 1, sy: 0.88 },
  { id: 'p3', name: 'Wide', sx: 1.14, sy: 0.95 },
  { id: 'p4', name: 'Chunky', sx: 1.22, sy: 0.9 },
];
/** Any non-standard proportion is clamped per head (src/head-meta.json `sx`) so the head stays within this half-width and clear of every raised hand. */
export const MAX_HEAD_HALF_WIDTH = 72;

const MANIFESTS: Manifest[] = [
  {
    version: 1, label: 'Tin Can Crew v1 (frozen)',
    slots: {
      head: ['squat-can', 'tall-can', 'tapered-can', 'dome-can', 'hex-can', 'wide-drum', 'cone-cap', 'stacked-can'],
      eyes: ['round-goggles', 'square-windows', 'binoculars', 'sleepy-lids', 'cyclops-lamp', 'slit-pupils', 'plus-goggles', 'cocky-brows'],
      mouth: ['vertical-slats', 'horizontal-grille', 'circle-mesh', 'hatch', 'zigzag-teeth', 'smile-slit', 'frown-slit', 'tiny-speaker'],
      antenna: ['spring-coil', 'y-fork', 'dish', 'loop', 'twin-stubs', 'marigold-bulb', 'lightning-rod', 'propeller'],
      body: ['barrel-wave', 'short-can-cheer', 'stacked-hips', 'tall-can-down'],
    },
    colorways: COLORWAYS.slice(0, V1_COLORWAY_COUNT).map((c) => c.id),
  },
  {
    version: 2, label: 'Tin Can Crew v2 · cartoon-era rounded cans, visors, noodle arms',
    slots: {
      head: ['tall-dome', 'bullet', 'squat-dome', 'trash-lid', 'capsule', 'bell-dome', 'tall-can', 'dome-can'],
      eyes: ['visor-pupils', 'visor-sleepy', 'visor-glow', 'visor-shifty', 'visor-wide', 'twin-cups', 'cocky-brows', 'round-goggles'],
      mouth: ['chunky-grille', 'teeth-row', 'grin-grille', 'speaker-slots', 'buck-teeth', 'brick-teeth', 'zigzag-teeth', 'horizontal-grille'],
      antenna: ['ball-short', 'ball-tall', 'ball-collar', 'ball-bent', 'twin-balls', 'ball-ring', 'marigold-bulb', 'spring-coil'],
      body: ['barrel-noodle-wave', 'trash-can-shrug', 'barrel-noodle-hips', 'trash-can-dangle'],
    },
    colorways: COLORWAYS.slice(0, 21).map((c) => c.id),
  },
  {
    version: 3, label: 'Tin Can Crew v3 · 16 head silhouettes x 5 proportions',
    slots: {
      head: ['tall-dome', 'bullet', 'squat-dome', 'trash-lid', 'capsule', 'bell-dome', 'tall-can', 'dome-can',
        'bell-jar', 'trapezoid', 'lightbulb', 'two-tier', 'octo-nut', 'toaster', 'tall-narrow', 'sphere-neck'],
      eyes: ['visor-pupils', 'visor-sleepy', 'visor-glow', 'visor-shifty', 'visor-wide', 'twin-cups', 'cocky-brows', 'round-goggles'],
      mouth: ['chunky-grille', 'teeth-row', 'grin-grille', 'speaker-slots', 'buck-teeth', 'brick-teeth', 'zigzag-teeth', 'horizontal-grille'],
      antenna: ['ball-short', 'ball-tall', 'ball-collar', 'ball-bent', 'twin-balls', 'ball-ring', 'marigold-bulb', 'spring-coil'],
      body: ['barrel-noodle-wave', 'trash-can-shrug', 'barrel-noodle-hips', 'trash-can-dangle'],
    },
    colorways: COLORWAYS.slice(0, 21).map((c) => c.id),
    proportions: PROPORTIONS_V3,
    likeness: LIKENESS_V3,
    extras: EXTRAS_V3,
  },
];

export type Kit = { version: number; label: string; parts: Record<Slot, Part[]>; colorways: Colorway[]; proportions?: Proportion[]; likeness?: Likeness; extras?: Extras };

function build(m: Manifest): Kit {
  const parts = {} as Record<Slot, Part[]>;
  for (const [slot, ids] of Object.entries(m.slots) as [Slot, string[]][]) {
    parts[slot] = ids.map((id) => {
      const p = PARTS[slot].find((x) => x.id === id);
      if (!p) throw new Error(`kit v${m.version}: missing ${slot}/${id}`);
      return p;
    });
  }
  const colorways = m.colorways.map((id) => COLORWAYS.find((c) => c.id === id)!);
  const extras = m.extras && {
    accessories: m.extras.accessories.map((id) => { const a = ACCESSORIES.find((x) => x.id === id); if (!a) throw new Error(`kit v${m.version}: missing accessory/${id}`); return a; }),
    decals: m.extras.decals.map((id) => { const d = DECALS.find((x) => x.id === id); if (!d) throw new Error(`kit v${m.version}: missing decal/${id}`); return d; }),
    moods: m.extras.moods.map((id) => { const d = MOODS.find((x) => x.id === id); if (!d) throw new Error(`kit v${m.version}: missing mood ${id}`); return d; }),
  };
  return { version: m.version, label: m.label, parts, colorways, proportions: m.proportions, likeness: m.version >= 2 ? (m.likeness ?? LIKENESS_V2) : undefined, extras };
}

export const KITS: Record<number, Kit> = Object.fromEntries(MANIFESTS.map((m) => [m.version, build(m)]));
export const LATEST_KIT = Math.max(...MANIFESTS.map((m) => m.version));
/** Every part file and colorway, for exhaustive tests (a superset of all kits). */
export const ALL_KIT: Kit = { version: LATEST_KIT, label: 'all parts', parts: PARTS, colorways: COLORWAYS, proportions: PROPORTIONS_V3, extras: { accessories: ACCESSORIES, decals: DECALS, moods: MOODS } };

/** Likeness guard (kit 2+): gray bodies never get a visor, so no robot lands on the famous gray-can-plus-visor face. */
export const GRAY_COLORWAYS = new Set(LIKENESS_V2.gray);
export const isVisor = (p: Part) => p.id.startsWith('visor-');
