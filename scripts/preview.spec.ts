import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { png } from '../tests/raster';
import { compose, resolve, svgForId } from '../src/generator';
import { DEFAULT_KIT as kit } from '../src/kits';
const PARTS = kit.parts;

it('dump previews', () => {
  mkdirSync('shots/dev', { recursive: true });
  const base = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 3 };
  const cells: string[] = [];
  const slots = ['head', 'eyes', 'mouth', 'antenna', 'body'] as const;
  slots.forEach((s, row) => PARTS[s].forEach((_, i) => {
    const svg = compose(resolve(kit, { ...base, [s]: i, colorway: (i + row) % kit.colorways.length }), { background: true });
    cells.push(`<g transform="translate(${i * 260},${row * 260})">${svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`);
  }));
  writeFileSync('shots/dev/parts.png', png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2080 1300"><rect width="2080" height="1300" fill="#ddd"/>${cells.join('')}</svg>`, 2080));
  const ids = Array.from({ length: 24 }, (_, i) => `agent-${i}`);
  const g = ids.map((id, i) => `<g transform="translate(${(i % 8) * 260},${Math.floor(i / 8) * 260})">${svgForId(kit, id, { background: true }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`);
  writeFileSync('shots/dev/grid.png', png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2080 780"><rect width="2080" height="780" fill="#ddd"/>${g.join('')}</svg>`, 2080));
});
