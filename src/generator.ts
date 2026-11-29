// Deterministic Tin Can Crew generator. Every function takes the kit explicitly, so a robot drawn with
// kit v1 stays byte-identical no matter how many later kits exist.
import { sha256 } from '@noble/hashes/sha2.js';
import { AVATAR_VIEWBOX, LAYER_ORDER, ROLES, type Colorway, type Role, type Slot } from './kit';
import type { Kit, Part } from './kits';

export type Pick = Record<Slot, number> & { colorway: number };
export type Robot = { kit: Kit; pick: Pick; parts: Record<Slot, Part>; colorway: Colorway; key: string; guarded: boolean };

const enc = new TextEncoder();
/** Domain-separated, kit-versioned hash: sha256("wp-robot/v<kit>/<domain>:" + NFC(value)). */
export function hash(kit: Kit, domain: string, value: string): Uint8Array {
  return sha256(enc.encode(`wp-robot/v${kit.hashVersion}/${domain}:${value.normalize('NFC')}`));
}
/** Big-endian uint16 at byte offset 2*k, reduced mod count. */
export const slice = (h: Uint8Array, k: number, count: number) => ((h[2 * k] << 8) | h[2 * k + 1]) % count;

/** Slot order inside the id hash. Never reorder; append new slots at the end. */
export const ID_SLICES = ['head', 'eyes', 'mouth', 'antenna', 'body', 'colorway'] as const;

export const slotCounts = (kit: Kit) => ({
  head: kit.parts.head.length, eyes: kit.parts.eyes.length, mouth: kit.parts.mouth.length,
  antenna: kit.parts.antenna.length, body: kit.parts.body.length, colorway: kit.colorways.length,
});

export function pickForId(kit: Kit, id: string): Pick {
  const h = hash(kit, 'id', id);
  const counts = slotCounts(kit);
  const out = {} as Pick;
  ID_SLICES.forEach((s, k) => { (out as any)[s] = slice(h, k, counts[s]); });
  return out;
}

/** Crew mode: model picks head + colorway, role picks eyes + antenna, member picks mouth + body. */
export function pickForCrew(kit: Kit, model: string, role: string, member = '0'): Pick {
  const mo = model.trim().toLowerCase(), ro = role.trim().toLowerCase();
  const m = hash(kit, 'model', mo);
  const r = hash(kit, 'role', ro);
  const x = hash(kit, 'member', `${mo}|${ro}|${member}`);
  return {
    head: slice(m, 0, kit.parts.head.length), colorway: slice(m, 1, kit.colorways.length),
    eyes: slice(r, 0, kit.parts.eyes.length), antenna: slice(r, 1, kit.parts.antenna.length),
    mouth: slice(x, 0, kit.parts.mouth.length), body: slice(x, 1, kit.parts.body.length),
  };
}

export const isVisor = (kit: Kit, p: Part) => !!kit.likenessGuard && p.slot === 'eyes' && p.id.startsWith(kit.likenessGuard.visorPrefix);

/**
 * Pick -> robot. Kits with a likenessGuard (v2+) steer visor robots away from gray colorways and from banned
 * head + antenna pairs, deterministically. guard:false is for exhaustive part tests only.
 */
export function resolve(kit: Kit, pick: Pick, { guard = true } = {}): Robot {
  const parts = Object.fromEntries(LAYER_ORDER.map((s) => [s, kit.parts[s][pick[s]]])) as Record<Slot, Part>;
  let cw = pick.colorway, antenna = pick.antenna, guarded = false;
  const g = kit.likenessGuard;
  if (guard && g && isVisor(kit, parts.eyes)) {
    while (g.grayColorways.includes(kit.colorways[cw].id)) { cw = (cw + 1) % kit.colorways.length; guarded = true; }
    if (g.visorBannedPairs.some((b) => b.head === parts.head.id && b.antenna === parts.antenna.id)) {
      antenna = (pick.antenna + 1) % kit.parts.antenna.length; parts.antenna = kit.parts.antenna[antenna]; guarded = true;
    }
  }
  const colorway = kit.colorways[cw];
  const key = [...LAYER_ORDER.map((s) => parts[s].id), colorway.id].join('.');
  return { kit, pick: { ...pick, colorway: cw, antenna }, parts, colorway, key, guarded };
}

export function paint(markup: string, roles: Record<Role, string>): string {
  return markup.replace(/"@([A-Za-z]+)"/g, (_, r: string) => {
    if (!(ROLES as readonly string[]).includes(r)) throw new Error(`Unknown color role @${r}`);
    return `"${roles[r as Role]}"`;
  });
}

// Shoulder stub for the avatar crop (replaces the body slot there).
const SHOULDERS = '<rect x="116" y="134" width="24" height="30" fill="@limbShade" stroke="@ink" stroke-width="4"/>' +
  '<path d="M80 166L80 200L176 200L176 166A48 10 0 0 0 80 166Z" fill="@body" stroke="@ink" stroke-width="6" stroke-linejoin="round"/>' +
  '<ellipse cx="128" cy="166" rx="48" ry="10" fill="@light" stroke="@ink" stroke-width="6"/>';

export type ComposeOptions = { mode?: 'full' | 'avatar'; size?: number; background?: boolean };

export function compose(robot: Robot, opts: ComposeOptions = {}): string {
  const mode = opts.mode ?? 'full';
  const vb = mode === 'avatar' ? AVATAR_VIEWBOX : { x: 0, y: 0, w: 256, h: 256 };
  const size = opts.size ?? (mode === 'avatar' ? 96 : 256);
  const layers: string[] = [];
  if (opts.background ?? mode === 'avatar') layers.push(`<rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="@paper"/>`);
  for (const s of LAYER_ORDER) {
    if (mode === 'avatar' && s === 'body') { layers.push(`<g data-slot="shoulders">${SHOULDERS}</g>`); continue; }
    const p = robot.parts[s];
    layers.push(`<g data-slot="${s}" data-part="${p.id}">${p.inner.replace(/\n/g, '')}</g>`);
  }
  return paint(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${size}" height="${size}" data-kit="${robot.kit.version}" data-robot="${robot.key}">` +
    layers.join('') + '</svg>', robot.colorway.roles);
}

export const robotForId = (kit: Kit, id: string) => resolve(kit, pickForId(kit, id));
export const svgForId = (kit: Kit, id: string, opts?: ComposeOptions) => compose(robotForId(kit, id), opts);
export const robotForCrew = (kit: Kit, model: string, role: string, member?: string) => resolve(kit, pickForCrew(kit, model, role, member));

export const totalCombinations = (kit: Kit) => Object.values(slotCounts(kit)).reduce((a, b) => a * b, 1);

/** Distinct robots actually reachable after the likeness guard (enumerates the guarded slots). */
export function reachableCombinations(kit: Kit) {
  if (!kit.likenessGuard) return totalCombinations(kit);
  const c = slotCounts(kit), seen = new Set<string>();
  for (let h = 0; h < c.head; h++) for (let e = 0; e < c.eyes; e++) for (let a = 0; a < c.antenna; a++) for (let cw = 0; cw < c.colorway; cw++) {
    seen.add(resolve(kit, { head: h, eyes: e, mouth: 0, antenna: a, body: 0, colorway: cw }).key);
  }
  return seen.size * c.mouth * c.body;
}
