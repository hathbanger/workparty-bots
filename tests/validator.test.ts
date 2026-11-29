// Gate 0: the validator itself rejects known-bad submissions and accepts every shipped part.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { KITS } from '../src/kits';
import type { Slot } from '../src/kit';
import { validatePart } from './validate';

const BAD: [string, Slot, RegExp][] = [
  ['off-palette', 'eyes', /not a color role/],
  ['out-of-bounds', 'eyes', /out of slot bounds/],
  ['script-tag', 'mouth', /<script> not allowed/],
  ['raster-image', 'mouth', /<image> not allowed/],
  ['opacity', 'eyes', /attribute opacity not allowed/],
  ['wrong-viewbox', 'mouth', /viewBox must be/],
  ['hairline', 'eyes', /stroke-width 0.5/],
  ['holey-head', 'head', /face zone not covered/],
  ['malformed', 'eyes', /not well-formed/],
];

describe('validator', () => {
  it.each(KITS.flatMap((k) => k.all).map((p) => [p.file, p] as const))('accepts %s', (_f, p) => expect(validatePart(p.source, p.slot)).toEqual([]));
  it.each(BAD)('rejects %s', (name, slot, re) => {
    const errs = validatePart(readFileSync(`tests/fixtures/bad/${name}.svg`, 'utf8'), slot);
    expect(errs.join('\n')).toMatch(re);
  });
});
