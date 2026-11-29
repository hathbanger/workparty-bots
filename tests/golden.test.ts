// Golden gate: every RELEASED kit re-renders its frozen case list (kits/vN/golden/cases.json) and must match
// the committed SVGs byte for byte. This is what proves adding parts, kits or code never changes an
// existing robot. Draft kits have no goldens; `npm run kit:release -- vN` writes them.
import { describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KITS, RELEASED_KITS, getKit } from '../src/kits';
import { renderSvg } from '../src/render';
import { goldenCases } from './golden-cases';
import { compareCase, readCases } from './golden-check';

for (const kit of RELEASED_KITS) {
  const dir = `kits/${kit.name}/golden`;
  const cases = readCases(dir);
  describe(`golden · kit ${kit.name} (released ${kit.released})`, () => {
    it('has a frozen case list covering ID mode, both crops and crew mode', () => {
      expect(cases.length).toBeGreaterThanOrEqual(24);
      expect(cases.some((c) => c.crop === 'avatar')).toBe(true);
      expect(cases.some((c) => c.model !== undefined)).toBe(true);
    });
    it.each(cases.map((c) => [c.file, c] as const))('%s renders byte-identical', (_f, c) => {
      expect(compareCase(kit, dir, c)).toBeNull();
    });
  });
}

// Kit v3 is a draft (no goldens, no lock entry), but kit v4 draws its robots, so its output is frozen too: the same case
// list plus every mood on four ids, written at kit-v3-draft 5a1381d (before any kit v4 code) into tests/fixtures/frozen-v3/.
// Not a release: kits/v3 keeps status "draft". Keep this block when v3 is released: it also pins every mood.
describe('frozen draft · kit v3 (tests/fixtures/frozen-v3, from 5a1381d)', () => {
  const kit = getKit('v3', { includeDrafts: true })!, dir = 'tests/fixtures/frozen-v3', cases = readCases(dir);
  it('is still a draft and the case list covers ID mode, both crops, crew mode and every mood', () => {
    expect(kit.status).toBe('draft');
    expect(cases.length).toBeGreaterThanOrEqual(36 + 32);
    expect(cases.some((c) => c.crop === 'avatar') && cases.some((c) => c.model !== undefined)).toBe(true);
    expect(new Set(cases.map((c) => c.mood).filter(Boolean)).size).toBe(kit.extras!.moods.length);
  });
  it.each(cases.map((c) => [c.file, c] as const))('%s renders byte-identical', (_f, c) => {
    expect(compareCase(kit, dir, c)).toBeNull();
  });
});

describe('golden self-test (proves the comparison catches drift, on a scratch copy)', () => {
  for (const kit of [KITS[KITS.length - 1], ...KITS.filter((k) => k.style === undefined).slice(-1)]) it(`a freshly written golden set for ${kit.name} matches, and a one-byte change is caught`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'golden-'));
    try {
      const cases = goldenCases();
      for (const c of cases) writeFileSync(join(dir, c.file), renderSvg({ kit, ...c }).svg);
      writeFileSync(join(dir, 'cases.json'), JSON.stringify(cases));
      for (const c of readCases(dir)) expect(compareCase(kit, dir, c)).toBeNull();
      const victim = cases[3];
      const svg = renderSvg({ kit, ...victim }).svg;
      const changed = svg.replace(/stroke-width="(\d+)"/, (_m, w) => `stroke-width="${+w === 5 ? 6 : 5}"`);
      expect(changed).not.toBe(svg);
      writeFileSync(join(dir, victim.file), changed);
      expect(compareCase(kit, dir, victim)).toMatch(/differs from golden/);
      rmSync(join(dir, cases[0].file));
      expect(compareCase(kit, dir, cases[0])).toMatch(/missing/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('the release case list is broad enough (16 IDs x 2 crops + 4 crew)', () => {
    const cases = goldenCases();
    expect(cases.length).toBe(36);
    expect(new Set(cases.map((c) => c.file)).size).toBe(cases.length);
  });
});
