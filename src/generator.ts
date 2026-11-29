// Deterministic Tin Can Crew generator. Proposed POC.
import { sha256 } from '@noble/hashes/sha2.js';
import { AVATAR_VIEWBOX, COLORWAYS, KIT_VERSION, LAYER_ORDER, ROLES, type Colorway, type Role, type Slot } from './kit';
import { PARTS, type Part } from './parts';

export type Pick = Record<Slot, number> & { colorway: number };
export type Robot = { pick: Pick; parts: Record<Slot, Part>; colorway: Colorway; key: string };

const enc = new TextEncoder();
export function hash(domain: string, value: string): Uint8Array {
  return sha256(enc.encode(`wp-robot/v${KIT_VERSION}/${domain}:${value.normalize('NFC')}`));
}
/** Big-endian uint16 at byte offset 2*k, reduced mod count. */
export const slice = (h: Uint8Array, k: number, count: number) => ((h[2 * k] << 8) | h[2 * k + 1]) % count;

/** Slot order inside the id hash. Never reorder; append new slots at the end. */
export const ID_SLICES = ['head', 'eyes', 'mouth', 'antenna', 'body', 'colorway'] as const;

export function pickForId(id: string): Pick {
  const h = hash('id', id);
  const counts = { head: PARTS.head.length, eyes: PARTS.eyes.length, mouth: PARTS.mouth.length, antenna: PARTS.antenna.length, body: PARTS.body.length, colorway: COLORWAYS.length };
  const out = {} as Pick;
  ID_SLICES.forEach((s, k) => { (out as any)[s] = slice(h, k, counts[s]); });
  return out;
}

/** Proposed crew mode: model picks head + colorway, role picks eyes + antenna, member picks mouth + body. */
export function pickForCrew(model: string, role: string, member = '0'): Pick {
  const m = hash('model', model.trim().toLowerCase());
  const r = hash('role', role.trim().toLowerCase());
  const x = hash('member', `${model.trim().toLowerCase()}|${role.trim().toLowerCase()}|${member}`);
  return {
    head: slice(m, 0, PARTS.head.length), colorway: slice(m, 1, COLORWAYS.length),
    eyes: slice(r, 0, PARTS.eyes.length), antenna: slice(r, 1, PARTS.antenna.length),
    mouth: slice(x, 0, PARTS.mouth.length), body: slice(x, 1, PARTS.body.length),
  };
}

export function resolve(pick: Pick): Robot {
  const parts = Object.fromEntries(LAYER_ORDER.map((s) => [s, PARTS[s][pick[s]]])) as Record<Slot, Part>;
  const colorway = COLORWAYS[pick.colorway];
  const key = [...LAYER_ORDER.map((s) => parts[s].id), colorway.id].join('.');
  return { pick, parts, colorway, key };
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
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${size}" height="${size}" data-kit="${KIT_VERSION}" data-robot="${robot.key}">` +
    layers.join('') + '</svg>', robot.colorway.roles);
}

export const robotForId = (id: string) => resolve(pickForId(id));
export const svgForId = (id: string, opts?: ComposeOptions) => compose(robotForId(id), opts);
export const robotForCrew = (model: string, role: string, member?: string) => resolve(pickForCrew(model, role, member));

export const totalCombinations = () =>
  PARTS.head.length * PARTS.eyes.length * PARTS.mouth.length * PARTS.antenna.length * PARTS.body.length * COLORWAYS.length;
