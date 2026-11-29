import { DOMParser, onWarningStopParsing } from '@xmldom/xmldom';
import { compose, resolve, type Pick } from './src/generator';
import { COLORWAYS, type Slot } from './src/kit';
import { ALL_KIT } from './src/kits';
import { PARTS, type Part } from './src/parts';
import { raster, type Raster } from './raster';

export function parseSvg(src: string) {
  const doc = new DOMParser({ onError: onWarningStopParsing }).parseFromString(src, 'image/svg+xml');
  return doc.documentElement!;
}
export function* elements(el: any): Generator<any> {
  yield el;
  for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1) yield* elements(n);
}
/** One part painted alone (colorway 0) as a standalone 256 SVG. */
export function soloSvg(part: Part, cw = 0, extra = ''): string {
  const roles = COLORWAYS[cw].roles;
  const inner = part.inner.replace(/"@([A-Za-z]+)"/g, (_, r) => `"${(roles as any)[r]}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${extra}${inner}</svg>`;
}
const cache = new Map<string, Raster>();
export function soloRaster(part: Part): Raster {
  const k = part.file;
  if (!cache.has(k)) cache.set(k, raster(soloSvg(part)));
  return cache.get(k)!;
}
export const BASE: Pick = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 0 };
export const fullRaster = (p: Pick, mode: 'full' | 'avatar' = 'full', w = 256) => raster(compose(resolve(p, ALL_KIT, { guard: false }), { mode, background: mode === 'avatar' }), w);
export const slotsWithParts = (): [Slot, Part[]][] => Object.entries(PARTS) as [Slot, Part[]][];
