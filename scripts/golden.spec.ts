// Writes kits/<GOLDEN_KIT>/golden/ (cases.json and one SVG per case). Called by
// `npm run kit:release -- vN`; refuses to touch a kit that is already in kits/lock.json.
import { it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getKit } from '../src/kits';
import { renderSvg, supportsFace } from '../src/render';
import { goldenCases } from '../tests/golden-cases';

it('write golden', () => {
  const name = process.env.GOLDEN_KIT;
  if (!name) throw new Error('set GOLDEN_KIT=vN');
  const lock = existsSync('kits/lock.json') ? JSON.parse(readFileSync('kits/lock.json', 'utf8')) : {};
  if (lock[name]) throw new Error(`${name} is released and frozen; its golden files can't be rewritten`);
  const kit = getKit(name, { includeDrafts: true });
  if (!kit) throw new Error(`no kit ${name}`);
  const dir = `kits/${name}/golden`;
  mkdirSync(dir, { recursive: true });
  const cases = goldenCases({ faces: supportsFace(kit) });
  for (const c of cases) writeFileSync(`${dir}/${c.file}`, renderSvg({ kit, ...c }).svg);
  writeFileSync(`${dir}/cases.json`, JSON.stringify(cases, null, 2) + '\n');
  console.log(`wrote ${cases.length} golden SVGs to ${dir}`);
});
