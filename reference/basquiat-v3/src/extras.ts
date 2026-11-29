// Kit v3 extras loaded from parts/accessory/*.svg and parts/decal/*.svg (drop-in format plus anchor metadata).
export type Anchor = 'head-top' | 'ears' | 'neck' | 'face' | 'back';
export const ANCHORS_V3: Anchor[] = ['head-top', 'ears', 'neck', 'face', 'back'];
export type Accessory = { id: string; name: string; file: string; order: number; source: string; inner: string; anchor: Anchor; z: number; brim?: number };
export type DecalTarget = 'head' | 'body';
export type Decal = { id: string; name: string; file: string; order: number; source: string; inner: string; target: DecalTarget; spot: string };

const rawA = import.meta.glob('../parts/accessory/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const rawD = import.meta.glob('../parts/decal/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const attr = (src: string, a: string) => src.match(new RegExp(`<svg[^>]*\\s${a}="([^"]*)"`))?.[1];
const base = (file: string, source: string) => {
  const m = file.match(/parts\/[a-z]+\/(\d{2})-([a-z0-9-]+)\.svg$/);
  if (!m) throw new Error(`Bad extra path ${file}`);
  const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return { id: m[2], name: attr(source, 'data-name') ?? m[2], file: file.replace(/^\.\.\//, ''), order: Number(m[1]), source, inner };
};
export const ACCESSORIES: Accessory[] = Object.entries(rawA).sort(([a], [b]) => a.localeCompare(b)).map(([f, s]) => ({
  ...base(f, s), anchor: attr(s, 'data-anchor') as Anchor, z: Number(attr(s, 'data-z')), ...(attr(s, 'data-brim') ? { brim: Number(attr(s, 'data-brim')) } : {}),
}));
export const DECALS: Decal[] = Object.entries(rawD).sort(([a], [b]) => a.localeCompare(b)).map(([f, s]) => ({
  ...base(f, s), target: attr(s, 'data-target') as DecalTarget, spot: attr(s, 'data-spot')!,
}));
export const accessoryById = (id: string) => ACCESSORIES.find((a) => a.id === id);
export const decalById = (id: string) => DECALS.find((d) => d.id === id);
