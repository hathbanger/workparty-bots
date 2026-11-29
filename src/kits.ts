// Kit loader. Every kit lives in kits/vN/ (kit.json + parts/<slot>/NN-id.svg) and is picked up by the
// build-time registry (scripts/gen-registry.mjs), so adding a part or a colorway needs no code edits.
import { FIXED_ROLES, PALETTE, ROLES, SLOTS, type Colorway, type Role, type Slot } from './kit';
import { STYLE_IDS, type KitSource, type LikenessGuard, type StyleSource } from './kit-source';
import { KIT_CONFIG, KIT_SOURCES } from './generated/registry';

export type Part = {
  slot: Slot; id: string; name: string; file: string; order: number; source: string; inner: string;
  /** data-kit on the part file: the kit version the part was first drawn for. */
  since: number;
};
export type Kit = {
  version: number;
  /** The version in the hash domain (wp-robot/v<hashVersion>/...). Equal to version, except for a style kit, which
   *  hashes as its base kit so every id keeps exactly its base kit robot. */
  hashVersion: number;
  /** Style kits only: the kit whose parts, colorways and robots they draw. */
  base?: Kit;
  /** Style kits only: how the base kit's drawing is restyled (src/render.ts draw()). */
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
  parts: Record<Slot, Part[]>;
  all: Part[];
};

const PART_PATH = /^kits\/v(\d+)\/parts\/([a-z]+)\/(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.svg$/;

export function parsePart(file: string, source: string): Part {
  const m = file.match(PART_PATH);
  if (!m) throw new Error(`Bad part path ${file} (want kits/vN/parts/<slot>/NN-kebab-id.svg)`);
  const [, , slot, order, id] = m;
  if (!(SLOTS as readonly string[]).includes(slot)) throw new Error(`Unknown slot in ${file}`);
  const name = source.match(/data-name="([^"]+)"/)?.[1] ?? id;
  const since = Number(source.match(/data-kit="(\d+)"/)?.[1] ?? NaN);
  const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return { slot: slot as Slot, id, name, file, order: Number(order), source, inner, since };
}

export function resolveColorway(c: NonNullable<KitSource['colorways']>[number], where = '', palette: Record<string, string> = PALETTE): Colorway {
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
  const colorways = src.colorways ?? [];
  const { $comment: _c, ...rest } = g as LikenessGuard & { $comment?: string };
  for (const id of rest.grayColorways) if (!colorways.some((c) => c.id === id)) throw new Error(`kit v${src.version} likenessGuard: unknown colorway ${id}`);
  if (colorways.every((c) => rest.grayColorways.includes(c.id))) throw new Error(`kit v${src.version} likenessGuard: every colorway is gray`);
  return rest;
}

export function buildKit(src: KitSource): Kit {
  if (src.base !== undefined || src.style) throw new Error(`kit v${src.version}: a style kit is built with deriveStyleKit()`);
  const all = src.parts.map((p) => parsePart(p.file, p.source)).sort((a, b) => a.file.localeCompare(b.file));
  for (const p of all) if (!p.file.startsWith(`kits/v${src.version}/`)) throw new Error(`${p.file} is not in kit v${src.version}`);
  const parts = Object.fromEntries(SLOTS.map((s) => [s, all.filter((p) => p.slot === s)])) as Record<Slot, Part[]>;
  for (const [t, hex] of Object.entries(src.palette ?? {})) {
    if (t in PALETTE) throw new Error(`kit v${src.version}: palette token ${t} is in the base palette and can't be redefined`);
    if (!/^#[0-9A-F]{6}$/.test(hex)) throw new Error(`kit v${src.version}: palette ${t} must be #RRGGBB uppercase, got ${hex}`);
  }
  const palette: Record<string, string> = { ...PALETTE, ...(src.palette ?? {}) };
  return {
    version: src.version, hashVersion: src.version, name: `v${src.version}`, status: src.status, released: src.released, notes: src.notes,
    palette, paletteHex: new Set(Object.values(palette)),
    colorways: (src.colorways ?? []).map((c) => resolveColorway(c, `kit v${src.version} `, palette)), parts, all,
    likenessGuard: checkGuard(src),
  };
}

/** A style kit: exactly the base kit's robots (same hash domain, parts, colorways, guard and keys), drawn with `style`. */
export function deriveStyleKit(base: Kit, src: KitSource): Kit {
  const where = `kit v${src.version}`;
  const st = src.style;
  if (!st) throw new Error(`${where}: a kit with "base" needs a "style"`);
  if (src.base !== base.version) throw new Error(`${where}: base is v${src.base}, got kit v${base.version}`);
  if (src.version <= base.version) throw new Error(`${where}: a style kit must be newer than its base kit v${base.version}`);
  if (src.parts.length) throw new Error(`${where}: a style kit has no part files of its own (it draws kit v${base.version}'s parts)`);
  if (src.colorways !== undefined || src.palette !== undefined || src.likenessGuard !== undefined) throw new Error(`${where}: a style kit takes its colorways, palette and guard from kit v${base.version}`);
  if (base.base) throw new Error(`${where}: base kit v${base.version} is itself a style kit`);
  if (!(STYLE_IDS as readonly string[]).includes(st.id)) throw new Error(`${where}: unknown style "${st.id}" (styles: ${STYLE_IDS.join(', ')})`);
  if (!(typeof st.weight === 'number' && st.weight > 0 && st.weight <= 1)) throw new Error(`${where}: style.weight must be in (0, 1], got ${st.weight}`);
  if (typeof st.lightFix !== 'boolean') throw new Error(`${where}: style.lightFix must be true or false`);
  if (st.id === 'pose') {
    if (st.pose !== 'turn') throw new Error(`${where}: style.pose must be "turn"`);
    if (st.dir !== 'left' && st.dir !== 'right') throw new Error(`${where}: style.dir must be "left" or "right"`);
    if (base.version !== 2) throw new Error(`${where}: the pose style is drawn for kit v2's parts (base 2)`);
  } else if (st.pose !== undefined || st.dir !== undefined) throw new Error(`${where}: pose and dir are only for the pose style`);
  const { $comment: _c, ...style } = st;
  return { ...base, version: src.version, hashVersion: base.hashVersion, name: `v${src.version}`, status: src.status, released: src.released, notes: src.notes, base, style };
}

export function buildAll(sources: KitSource[]): Kit[] {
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
export const LATEST_KIT: Kit = SERVED_KITS[SERVED_KITS.length - 1] ?? DEFAULT_KIT;
/**
 * The kit the home page and the generator page show (kits/config.json uiKit). Page only: the page asks for it with an
 * explicit ?kit=, and a URL without ?kit= still draws DEFAULT_KIT, so no cached image changes meaning.
 */
export const UI_KIT: Kit = KITS.find((k) => k.name === KIT_CONFIG.uiKit) ?? DEFAULT_KIT;

/** Look up a kit by "v1" / "1" / "v2" among the served kits (or all kits with includeDrafts). */
export function getKit(name: string, opts: { includeDrafts?: boolean } = {}): Kit | undefined {
  const pool = opts.includeDrafts ? KITS : SERVED_KITS;
  const norm = /^[1-9]\d*$/.test(name) ? `v${name}` : name;
  return pool.find((k) => k.name === norm);
}
