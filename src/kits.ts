// Kit loader. Every kit lives in kits/vN/ (kit.json + parts/<slot>/NN-id.svg) and is picked up by the
// build-time registry (scripts/gen-registry.mjs), so adding a part or a colorway needs no code edits.
import { FIXED_ROLES, PALETTE, ROLES, SLOTS, type Colorway, type Role, type Slot } from './kit';
import type { KitSource } from './kit-source';
import { KIT_SOURCES } from './generated/registry';

export type Part = {
  slot: Slot; id: string; name: string; file: string; order: number; source: string; inner: string;
  /** data-kit on the part file: the kit version the part was first drawn for. */
  since: number;
};
export type Kit = {
  version: number;
  /** "v1", "v2", ... the value of ?kit= */
  name: string;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  colorways: Colorway[];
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

export function resolveColorway(c: KitSource['colorways'][number], where = ''): Colorway {
  const roles = {} as Record<Role, string>;
  for (const r of ROLES) {
    const token = (FIXED_ROLES as Record<string, string>)[r] ?? c.roles[r];
    if (token === undefined) throw new Error(`${where}colorway ${c.id}: missing role ${r}`);
    if (r in FIXED_ROLES && c.roles[r] !== undefined) throw new Error(`${where}colorway ${c.id}: role ${r} is fixed and cannot be set`);
    const hex = (PALETTE as Record<string, string>)[token];
    if (!hex) throw new Error(`${where}colorway ${c.id}: role ${r} uses "${token}", which is not a palette token`);
    roles[r] = hex;
  }
  for (const k of Object.keys(c.roles)) if (!(ROLES as readonly string[]).includes(k)) throw new Error(`${where}colorway ${c.id}: unknown role ${k}`);
  return { id: c.id, name: c.name, roles };
}

export function buildKit(src: KitSource): Kit {
  const all = src.parts.map((p) => parsePart(p.file, p.source)).sort((a, b) => a.file.localeCompare(b.file));
  for (const p of all) if (!p.file.startsWith(`kits/v${src.version}/`)) throw new Error(`${p.file} is not in kit v${src.version}`);
  const parts = Object.fromEntries(SLOTS.map((s) => [s, all.filter((p) => p.slot === s)])) as Record<Slot, Part[]>;
  return {
    version: src.version, name: `v${src.version}`, status: src.status, released: src.released, notes: src.notes,
    colorways: src.colorways.map((c) => resolveColorway(c, `kit v${src.version} `)), parts, all,
  };
}

/** Every kit in kits/, released and draft, oldest first. */
export const KITS: Kit[] = KIT_SOURCES.map(buildKit).sort((a, b) => a.version - b.version);
/** Kits the API serves. Released kits are frozen (kits/lock.json); drafts are only tested and previewed locally. */
export const RELEASED_KITS = KITS.filter((k) => k.status === 'released');
/**
 * The kit used when a request has no ?kit=. Always the EARLIEST released kit (v1), so an ID that was
 * ever drawn without ?kit= keeps that exact robot forever. New kits are opt-in via ?kit=vN.
 */
export const DEFAULT_KIT: Kit = RELEASED_KITS[0];
export const LATEST_KIT: Kit = RELEASED_KITS[RELEASED_KITS.length - 1];

/** Look up a released kit by "v1" / "v2". Undefined for unknown or draft kits. */
export function getKit(name: string, opts: { includeDrafts?: boolean } = {}): Kit | undefined {
  const pool = opts.includeDrafts ? KITS : RELEASED_KITS;
  return pool.find((k) => k.name === name);
}
