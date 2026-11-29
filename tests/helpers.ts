import { DOMParser, onWarningStopParsing } from '@xmldom/xmldom';
import { compose, resolve, type Pick } from '../src/generator';
import type { Slot } from '../src/kit';
import type { Kit, Part } from '../src/kits';
import { raster, type Raster } from './raster';

export function parseSvg(src: string) {
  const doc = new DOMParser({ onError: onWarningStopParsing }).parseFromString(src, 'image/svg+xml');
  return doc.documentElement!;
}
export function* elements(el: any): Generator<any> {
  yield el;
  for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1) yield* elements(n);
}
/** One part painted alone (the kit's first colorway) as a standalone 256 SVG. */
export function soloSvg(kit: Kit, part: Part, cw = 0, extra = ''): string {
  const roles = kit.colorways[cw].roles;
  const inner = part.inner.replace(/"@([A-Za-z]+)"/g, (_, r) => `"${(roles as any)[r]}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${extra}${inner}</svg>`;
}
const cache = new Map<string, Raster>();
export function soloRaster(kit: Kit, part: Part): Raster {
  const k = part.file;
  if (!cache.has(k)) cache.set(k, raster(soloSvg(kit, part)));
  return cache.get(k)!;
}
export const BASE: Pick = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 0 };
export const fullRaster = (kit: Kit, p: Pick, mode: 'full' | 'avatar' = 'full', w = 256) => raster(compose(resolve(kit, p, { guard: false }), { mode, background: mode === 'avatar' }), w);
export const slotsWithParts = (kit: Kit): [Slot, Part[]][] => Object.entries(kit.parts) as [Slot, Part[]][];
