// Kit loader. Every kit lives in kits/vN/ (kit.json + parts/<slot>/NN-id.svg) and is picked up by the
// build-time registry (scripts/gen-registry.mjs), so adding a part or a colorway needs no code edits.
import { FIXED_ROLES, PALETTE, ROLES, SLOTS, type Colorway, type Role, type Slot } from './kit';
import type { ColorwaySource, EyeSocketsSource, HatsSource, HeadMeta, KitManifest, KitSource, LikenessGuard, MoodPaintSource, MoodSource, ProportionSource, StyleSource } from './kit-source';
import { LOOK_IDS, LOOK_MODES } from './kit-source';
import { KIT_CONFIG, KIT_SOURCES } from './generated/registry';

export type Part = {
  slot: Slot; id: string; name: string; file: string; order: number; source: string; inner: string;
  /** data-kit on the part file: the kit version the part was first drawn for. */
  since: number;
};
export type Kit = {
  version: number;
  /** The version in the hash domain (wp-robot/v<hashVersion>/...). Equal to version, except for a style kit, which
   *  hashes as its base kit so every id keeps the base kit's robot. */
  hashVersion: number;
  /** Style kits (v4+): the kit whose robots this kit draws, and the render style it draws them with. */
  base?: Kit;
  style?: StyleSource;
  /** "v1", "v2", ... the value of ?kit= */
  name: string;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  /** Base palette plus this kit's additions: the only colors its robots may contain. */
  palette: Record<string, string>;
  paletteHex: Set<string>;
  colorways: Colorway[];
  likenessGuard?: LikenessGuard;
  /** kit.json manifest (kit v3+): hash order per slot. Absent for v1 and v2, whose hash order is file order. */
  manifest?: KitManifest;
  /** Hashed parts per slot, in hash order (the kit's manifest, else file-name order). */
  parts: Record<Slot, Part[]>;
  /** Every core part file, including pose-only bodies. */
  all: Part[];
  /** Every body the kit can draw: the hashed bodies plus pose-only bodies (mood arm poses). */
  bodyPool: Part[];
  /** Extra paint tokens (decals, accessories) resolved to hex. */
  neutrals?: Record<string, string>;
  /** Proportion modifier (kit v3+); index 0 is the identity. */
  proportions?: ProportionSource[];
  headMeta?: Record<string, HeadMeta>;
  maxHeadHalfWidth: number;
  hatSeat: number;
  groupMode: boolean;
  /** Kit v3 extras: accessories (slice index 0 = none), 0-2 decals, moods. */
  extras?: Extras;
};
export type Anchor = 'head-top' | 'ears' | 'neck' | 'face' | 'back';
/** brim (head-top only, data-brim): how far the hat reaches below its base line y 46, ink included. */
export type Accessory = { id: string; name: string; file: string; order: number; source: string; inner: string; since: number; anchor: Anchor; z: number; brim?: number };
export type DecalTarget = 'head' | 'body';
export type Decal = { id: string; name: string; file: string; order: number; source: string; inner: string; since: number; target: DecalTarget; spot: string };
export type Mood = MoodSource;
export type Extras = {
  accessories: Accessory[]; decals: Decal[]; moods: Mood[];
  eyeSockets: Record<string, EyeSocketsSource>;
  decalCountTable: number[];
  poseBodies: Part[];
  moodZone?: { x0: number; y0: number; x1: number; y1: number };
  moodPaint?: MoodPaintSource;
  hats?: HatsSource;
};

const PART_PATH = /^kits\/v(\d+)\/parts\/([a-z]+)\/(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.svg$/;
export const EXTRA_SLOTS = ['accessory', 'decal'] as const;
const rootAttr = (src: string, a: string) => src.match(new RegExp(`<svg[^>]*\\s${a}="([^"]*)"`))?.[1];

export function parsePart(file: string, source: string): Part {
  const m = file.match(PART_PATH);
  if (!m) throw new Error(`Bad part path ${file} (want kits/vN/parts/<slot>/NN-kebab-id.svg)`);
  const [, , slot, order, id] = m;
  if (!(SLOTS as readonly string[]).includes(slot) && !(EXTRA_SLOTS as readonly string[]).includes(slot)) throw new Error(`Unknown slot in ${file}`);
  const name = source.match(/data-name="([^"]+)"/)?.[1] ?? id;
  const since = Number(source.match(/data-kit="(\d+)"/)?.[1] ?? NaN);
  const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return { slot: slot as Slot, id, name, file, order: Number(order), source, inner, since };
}

export function resolveColorway(c: ColorwaySource, where = '', palette: Record<string, string> = PALETTE): Colorway {
  const roles = {} as Record<Role, string>;
  for (const r of ROLES) {
    const token = (FIXED_ROLES as Record<string, string>)[r] ?? c.roles[r];
    if (token === undefined) throw new Error(`${where}colorway ${c.id}: missing role ${r}`);
    if (r in FIXED_ROLES && c.roles[r] !== undefined) throw new Error(`${where}colorway ${c.id}: role ${r} is fixed and cannot be set`);
    const hex = palette[token];
    if (!hex) throw new Error(`${where}colorway ${c.id}: role ${r} uses "${token}", which is not a palette token`);
    roles[r] = hex;
  }
  for (const k of Object.keys(c.roles)) if (!(ROLES as readonly string[]).includes(k)) throw new Error(`${where}colorway ${c.id}: unknown role ${k}`);
  return { id: c.id, name: c.name, roles };
}

function checkGuard(src: KitSource): LikenessGuard | undefined {
  const g = src.likenessGuard;
  if (!g) return undefined;
  const { $comment: _c, ...rest } = g as LikenessGuard & { $comment?: string };
  for (const id of rest.grayColorways) if (!(src.colorways ?? []).some((c) => c.id === id)) throw new Error(`kit v${src.version} likenessGuard: unknown colorway ${id}`);
  if ((src.colorways ?? []).every((c) => rest.grayColorways.includes(c.id))) throw new Error(`kit v${src.version} likenessGuard: every colorway is gray`);
  if (!rest.visorBannedPairs && !(rest.visorTallHeads && rest.visorBallAntennas)) throw new Error(`kit v${src.version} likenessGuard: needs visorBannedPairs or visorTallHeads + visorBallAntennas`);
  return rest;
}

/** Hash order for one slot: the manifest's list, then any unlisted file (drop-in) in file-name order. */
function ordered<T extends { id: string; file: string }>(version: number, slot: string, files: T[], list: string[] | undefined, exclude: string[] = []): T[] {
  const pool = files.filter((p) => !exclude.includes(p.id));
  if (!list) return pool;
  if (new Set(list).size !== list.length) throw new Error(`kit v${version} manifest.${slot}: duplicate id`);
  const listed = list.map((id) => {
    const p = pool.find((x) => x.id === id);
    if (!p) throw new Error(`kit v${version} manifest.${slot}: no part file for "${id}"`);
    return p;
  });
  return [...listed, ...pool.filter((p) => !list.includes(p.id))];
}

const MANIFEST_SLOT: Record<string, keyof NonNullable<KitSource['manifest']>> = { head: 'head', eyes: 'eyes', mouth: 'mouth', antenna: 'antenna', body: 'body' };

export function buildKit(src: KitSource): Kit {
  if (!src.colorways) throw new Error(`kit v${src.version}: kit.json has no colorways`);
  const colorwaysSrc = src.colorways;
  const parsed = src.parts.map((p) => parsePart(p.file, p.source)).sort((a, b) => a.file.localeCompare(b.file));
  for (const p of parsed) if (!p.file.startsWith(`kits/v${src.version}/`)) throw new Error(`${p.file} is not in kit v${src.version}`);
  const all = parsed.filter((p) => (SLOTS as readonly string[]).includes(p.slot));
  const man = src.manifest;
  const poseIds = src.poseBodies ?? [];
  for (const id of poseIds) if (!all.some((p) => p.slot === 'body' && p.id === id)) throw new Error(`kit v${src.version} poseBodies: no body file for "${id}"`);
  const parts = Object.fromEntries(SLOTS.map((s) => [s, ordered(src.version, s, all.filter((p) => p.slot === s), man?.[MANIFEST_SLOT[s]] as string[] | undefined, s === 'body' ? poseIds : [])])) as Record<Slot, Part[]>;
  for (const [t, hex] of Object.entries(src.palette ?? {})) {
    if (t in PALETTE) throw new Error(`kit v${src.version}: palette token ${t} is in the base palette and can't be redefined`);
    if (!/^#[0-9A-F]{6}$/.test(hex)) throw new Error(`kit v${src.version}: palette ${t} must be #RRGGBB uppercase, got ${hex}`);
  }
  const palette: Record<string, string> = { ...PALETTE, ...(src.palette ?? {}) };
  let neutrals: Record<string, string> | undefined;
  if (src.neutrals) {
    neutrals = {};
    for (const [n, t] of Object.entries(src.neutrals)) {
      if (n === '$comment') continue;
      if ((ROLES as readonly string[]).includes(n)) throw new Error(`kit v${src.version} neutrals: ${n} is a colorway role`);
      if (!palette[t]) throw new Error(`kit v${src.version} neutrals: ${n} uses "${t}", which is not a palette token`);
      neutrals[n] = palette[t];
    }
  }
  const extraFiles = parsed.filter((p) => !(SLOTS as readonly string[]).includes(p.slot));
  let extras: Extras | undefined;
  if (extraFiles.length || src.moods) {
    const acc = extraFiles.filter((p) => (p.slot as string) === 'accessory').map((p): Accessory => {
      const anchor = rootAttr(p.source, 'data-anchor') as Anchor, z = Number(rootAttr(p.source, 'data-z'));
      if (!['head-top', 'ears', 'neck', 'face', 'back'].includes(anchor)) throw new Error(`${p.file}: data-anchor must be head-top, ears, neck, face or back`);
      if (!Number.isFinite(z)) throw new Error(`${p.file}: data-z must be a number`);
      const brimA = rootAttr(p.source, 'data-brim'), brim = brimA ? Number(brimA) : undefined;
      if (brim !== undefined && (!Number.isFinite(brim) || anchor !== 'head-top')) throw new Error(`${p.file}: data-brim must be a number, on head-top accessories only`);
      if (brim !== undefined && src.hats?.brim[p.id] !== undefined && src.hats.brim[p.id] !== brim) throw new Error(`${p.file}: data-brim ${brim} disagrees with kit.json hats.brim (${src.hats.brim[p.id]})`);
      return { id: p.id, name: rootAttr(p.source, 'data-name') ?? p.id, file: p.file, order: p.order, source: p.source, inner: p.inner, since: p.since, anchor, z, ...(brim !== undefined ? { brim } : {}) };
    });
    const dec = extraFiles.filter((p) => (p.slot as string) === 'decal').map((p): Decal => {
      const target = rootAttr(p.source, 'data-target') as DecalTarget, spot = rootAttr(p.source, 'data-spot');
      if (target !== 'head' && target !== 'body') throw new Error(`${p.file}: data-target must be head or body`);
      if (!spot) throw new Error(`${p.file}: missing data-spot`);
      return { id: p.id, name: rootAttr(p.source, 'data-name') ?? p.id, file: p.file, order: p.order, source: p.source, inner: p.inner, since: p.since, target, spot };
    });
    const moodDefs = src.moods ?? [{ id: 'neutral', name: 'Neutral' }];
    const moods = man?.moods ? man.moods.map((id) => { const m = moodDefs.find((x) => x.id === id); if (!m) throw new Error(`kit v${src.version} manifest.moods: no mood "${id}"`); return m; }) : moodDefs;
    if (moods[0]?.id !== 'neutral') throw new Error(`kit v${src.version}: the first mood must be neutral`);
    extras = {
      accessories: ordered(src.version, 'accessories', acc, man?.accessories),
      decals: ordered(src.version, 'decals', dec, man?.decals),
      moods, eyeSockets: src.eyeSockets ?? {}, decalCountTable: src.decalCountTable ?? [0, 1, 1, 2],
      poseBodies: poseIds.map((id) => all.find((p) => p.slot === 'body' && p.id === id)!),
      moodZone: src.moodZone, moodPaint: src.moodPaint, hats: src.hats,
    };
  }
  if (src.proportions) {
    const p0 = src.proportions[0];
    if (!p0 || p0.sx !== 1 || p0.sy !== 1) throw new Error(`kit v${src.version}: proportions[0] must be the identity (sx 1, sy 1)`);
  }
  return {
    version: src.version, hashVersion: src.version, name: `v${src.version}`, status: src.status, released: src.released, notes: src.notes,
    palette, paletteHex: new Set(Object.values(palette)),
    colorways: colorwaysSrc.map((c) => resolveColorway(c, `kit v${src.version} `, palette)), parts, all,
    bodyPool: all.filter((p) => p.slot === 'body'),
    likenessGuard: checkGuard(src),
    manifest: man, neutrals, proportions: src.proportions, headMeta: src.headMeta,
    maxHeadHalfWidth: src.maxHeadHalfWidth ?? 72, hatSeat: src.hatSeat ?? 46, groupMode: !!src.groupMode, extras,
  };
}

/** A style kit: the base kit's robots (same hash domain, parts, colorways, modifiers and keys), drawn with `style`. */
export function deriveStyleKit(base: Kit, src: KitSource): Kit {
  if (!src.style) throw new Error(`kit v${src.version}: a kit with "base" needs a "style"`);
  if (src.parts.length) throw new Error(`kit v${src.version}: a style kit has no part files of its own (it draws kit v${base.version}'s parts)`);
  if (base.base) throw new Error(`kit v${src.version}: base kit v${base.version} is itself a style kit`);
  if (src.style.id !== 'mob') throw new Error(`kit v${src.version}: unknown style "${src.style.id}"`);
  const ids = (slot: 'head' | 'antenna') => new Set(base.all.filter((p) => p.slot === slot).map((p) => p.id));
  const ab = src.style.antiBender;
  for (const c of ab.grayColorways) if (!base.colorways.some((x) => x.id === c)) throw new Error(`kit v${src.version} style.antiBender: no colorway "${c}" in kit v${base.version}`);
  for (const h of [...ab.roundedHeads, ...src.style.noCigarHeads]) if (!ids('head').has(h)) throw new Error(`kit v${src.version} style: no head "${h}" in kit v${base.version}`);
  for (const a of ab.roundTipAntennas) if (!ids('antenna').has(a)) throw new Error(`kit v${src.version} style.antiBender: no antenna "${a}" in kit v${base.version}`);
  if (src.style.lookMode !== undefined && !(LOOK_MODES as readonly string[]).includes(src.style.lookMode)) throw new Error(`kit v${src.version} style.lookMode: "${src.style.lookMode}" is not one of ${LOOK_MODES.join(', ')}`);
  if (!(LOOK_IDS as readonly string[]).includes(src.style.defaultLook)) throw new Error(`kit v${src.version} style.defaultLook: "${src.style.defaultLook}" is not one of ${LOOK_IDS.join(', ')}`);
  if (base.parts.antenna.every((p) => ab.roundTipAntennas.includes(p.id))) throw new Error(`kit v${src.version} style.antiBender: every antenna is round-tipped`);
  return { ...base, version: src.version, hashVersion: base.hashVersion, name: `v${src.version}`, status: src.status, released: src.released, notes: src.notes, base, style: src.style };
}
function buildAll(sources: KitSource[]): Kit[] {
  const plain = sources.filter((s) => s.base === undefined).map(buildKit);
  const styled = sources.filter((s) => s.base !== undefined).map((s) => {
    const base = plain.find((k) => k.version === s.base);
    if (!base) throw new Error(`kit v${s.version}: base kit v${s.base} not found`);
    return deriveStyleKit(base, s);
  });
  return [...plain, ...styled].sort((a, b) => a.version - b.version);
}
/** Every kit in kits/, released and draft, oldest first. */
export const KITS: Kit[] = buildAll(KIT_SOURCES);
export const KIT_SETTINGS = KIT_CONFIG;
/** Released kits: frozen by kits/lock.json and their golden SVGs. */
export const RELEASED_KITS = KITS.filter((k) => k.status === 'released');
/** Kits the API answers for: released kits, plus drafts while kits/config.json has serveDrafts (preview only). */
export const SERVED_KITS = KITS.filter((k) => k.status === 'released' || KIT_CONFIG.serveDrafts);
/**
 * The kit used when a request has no ?kit=, from kits/config.json. Once a kit is released the default must be
 * a released kit and can never change once on main (scripts/check-kits.mjs), so an ID drawn without ?kit= keeps
 * that exact robot forever. Later kits are opt-in with ?kit=vN.
 */
export const DEFAULT_KIT: Kit = KITS.find((k) => k.name === KIT_CONFIG.defaultKit)!;
if (!DEFAULT_KIT) throw new Error(`kits/config.json defaultKit ${KIT_CONFIG.defaultKit} not found`);
/** The kit the generator page shows without ?kit= (kits/config.json uiKit). Page only: the API default stays DEFAULT_KIT. */
export const UI_KIT: Kit = KITS.find((k) => k.name === KIT_CONFIG.uiKit) ?? DEFAULT_KIT;
export const LATEST_KIT: Kit = SERVED_KITS[SERVED_KITS.length - 1] ?? DEFAULT_KIT;

/** Look up a kit by "v1" / "1" / "v2" among the served kits (or all kits with includeDrafts). */
export function getKit(name: string, opts: { includeDrafts?: boolean } = {}): Kit | undefined {
  const pool = opts.includeDrafts ? KITS : SERVED_KITS;
  const norm = /^[1-9]\d*$/.test(name) ? `v${name}` : name;
  return pool.find((k) => k.name === norm);
}
