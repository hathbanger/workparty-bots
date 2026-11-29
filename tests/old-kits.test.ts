// v1 and v2 stay byte-identical after kit v5 (style kits, draw(), hashVersion). The digests were computed from
// origin/main fda992d (before kit v5) over 2,000 seeded ids x 3 crops/sizes + 400 crew renders per kit, through the
// API's renderSvg. Released goldens (kits/vN/golden) also gate this; this test covers many more ids.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { getKit } from '../src/kits';
import { renderSvg } from '../src/render';

const FROZEN: Record<string, string> = {
  v1: '71e9794927336532048e1e4555c6f11b94de9752963846d0628280cedf1c1257',
  v2: 'ed73bfd016a645b2bc7df86a94993eb6dec20c347aa763f94629779b353df423',
};
let a = 7;
const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ids = Array.from({ length: 2000 }, (_, i) => `old-${Math.floor(rnd() * 0xffffffff).toString(16)}-${i}`);

describe('old kits are byte-identical to main before kit v5', () => {
  for (const k of Object.keys(FROZEN)) it(`${k}: 6,400 renders match the frozen digest`, () => {
    const kit = getKit(k)!, h = createHash('sha256');
    for (const id of ids) for (const [crop, size] of [['full', 256], ['avatar', 64], ['avatar', 256]] as const) h.update(renderSvg({ kit, id, crop, size }).svg + '\n');
    for (const [m, r] of [['atlas-large', 'designer'], ['orca-7', 'builder']]) for (const id of ids.slice(0, 200)) h.update(renderSvg({ kit, id, crop: 'full', size: 256, model: m, role: r }).svg + '\n');
    expect(h.digest('hex')).toBe(FROZEN[k]);
  });
});
