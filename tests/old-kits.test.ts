// Old-kit byte parity, bulk: every released kit re-renders 3,000 ids in both crops (v3/v4 also 300 ids x every mood) and
// must reproduce its frozen sha256 digest (tests/fixtures/old-kits-sha256.json): v1, v2 and v3 from kit-v3-draft 5a1381d,
// before any kit v4 code; v4 from its release. The golden tests pin a few dozen files byte for byte; this pins 28,800.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { getKit } from '../src/kits';
import { renderSvg } from '../src/render';
import FROZEN from './fixtures/old-kits-sha256.json';

describe('released kits stay byte-identical (v1, v2, v3 vs 5a1381d; v4 vs its release)', () => {
  for (const name of ['v1', 'v2', 'v3', 'v4'] as const) it(`kit ${name}: ${FROZEN.kits[name].renders} renders reproduce the frozen digest`, () => {
    const kit = getKit(name, { includeDrafts: true })!, h = createHash('sha256'); let n = 0;
    for (let i = 0; i < 3000; i++) for (const [crop, size] of [['full', 256], ['avatar', 64]] as const) { h.update(renderSvg({ kit, id: `old-kit-${i}`, crop, size }).svg); h.update('\n'); n++; }
    if (kit.extras) for (let i = 0; i < 300; i++) for (const m of kit.extras.moods) { h.update(renderSvg({ kit, id: `old-kit-${i}`, crop: 'avatar', size: 96, mood: m.id }).svg); h.update('\n'); n++; }
    expect(n).toBe(FROZEN.kits[name].renders);
    expect(h.digest('hex')).toBe(FROZEN.kits[name].sha256);
  });
});
