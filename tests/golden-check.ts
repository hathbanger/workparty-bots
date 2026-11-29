// Byte-for-byte golden comparison, shared by the golden test and its self-test.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Kit } from '../src/kits';
import { renderSvg } from '../src/render';
import type { GoldenCase } from './golden-cases';

export function readCases(dir: string): GoldenCase[] {
  return JSON.parse(readFileSync(join(dir, 'cases.json'), 'utf8'));
}
/** Renders one case and returns a mismatch description, or null when the bytes are identical. */
export function compareCase(kit: Kit, dir: string, c: GoldenCase): string | null {
  const file = join(dir, c.file);
  if (!existsSync(file)) return `${c.file}: golden file missing`;
  const want = readFileSync(file);
  const got = Buffer.from(renderSvg({ kit, ...c }).svg, 'utf8');
  if (want.equals(got)) return null;
  let i = 0; while (i < want.length && want[i] === got[i]) i++;
  return `${c.file} (${JSON.stringify(c)}): output differs from golden at byte ${i}`;
}
