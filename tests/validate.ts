// Single-file validator a Workparty task can run against a submitted part (structure, colors, bounds).
import { ALLOWED_ELEMENTS, FACE_ZONES, ROLES, SLOT_BOUNDS, STROKE_WIDTHS, VIEWBOX, type Slot } from '../src/kit';
import { KITS } from '../src/kits';
import { elements, parseSvg } from './helpers';
import { alpha, bbox, raster } from './raster';

export const ALLOWED_ATTRS = new Set(['xmlns', 'viewBox', 'data-kit', 'data-slot', 'data-part', 'data-name', 'd', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-dasharray', 'stroke-dashoffset']);

export function validatePart(source: string, slot: Slot): string[] {
  const errs: string[] = [];
  let root: any;
  try { root = parseSvg(source); } catch (e) { return [`not well-formed: ${(e as Error).message.split('\n')[0]}`]; }
  if (root.tagName !== 'svg') errs.push('root is not <svg>');
  if (root.getAttribute('viewBox') !== VIEWBOX) errs.push(`viewBox must be "${VIEWBOX}"`);
  if (root.getAttribute('data-slot') !== slot) errs.push('data-slot mismatch');
  for (const el of elements(root)) {
    if (!ALLOWED_ELEMENTS.includes(el.tagName)) errs.push(`element <${el.tagName}> not allowed`);
    for (const a of Array.from(el.attributes as ArrayLike<{ name: string; value: string }>)) {
      if (!ALLOWED_ATTRS.has(a.name)) errs.push(`attribute ${a.name} not allowed`);
      if ((a.name === 'fill' || a.name === 'stroke') && a.value !== 'none' && !(a.value.startsWith('@') && (ROLES as readonly string[]).includes(a.value.slice(1)))) errs.push(`${a.name}="${a.value}" is not a color role`);
      if (a.name === 'stroke-width' && !STROKE_WIDTHS.has(Number(a.value))) errs.push(`stroke-width ${a.value} not in kit set`);
    }
  }
  if (errs.length) return errs;
  const roles = KITS[0].colorways[0].roles as Record<string, string>;
  const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/"@([A-Za-z]+)"/g, (_, r) => `"${roles[r]}"`);
  const r = raster(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${inner}</svg>`);
  const b = bbox(r), s = SLOT_BOUNDS[slot];
  if (b.x0 < s.x0 || b.y0 < s.y0 || b.x1 > s.x1 || b.y1 > s.y1) errs.push(`out of slot bounds: got ${JSON.stringify(b)}`);
  if (slot === 'head') for (const z of FACE_ZONES) for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++)
    if (alpha(r, x, y) !== 255 && !errs.some((e) => e.startsWith('face zone'))) errs.push(`face zone not covered at ${x},${y}`);
  return errs;
}
