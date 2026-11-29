// Kit v5's "thin" style: the plain base-kit drawing (no outfits) with every ink stroke at 35% and the light-color fix.
// Ported from basquiat's generator src/styles/thin.ts (snapshot 2026-11-29 10:52 MST): composeThin = applyWeight(compose(robot)).
// Reads the generator, never patches it, so v1/v2 output is unchanged. Only the imports and the weight source differ:
// the weight and light fix come from kits/v5/kit.json ("style"), with the reference defaults when not given.
import { compose, type ComposeOptions, type Robot } from '../generator';
import { applyWeight, DEFAULT_WEIGHT } from './weight';

/** Andrew, 2026-11-29 10:45 AM: v2 with the line thickness down to 35%. */
export const THIN_WEIGHT = DEFAULT_WEIGHT;
export type ThinOptions = ComposeOptions & { weight?: number; lightFix?: boolean };
/** Same floors as mob (WEIGHT in weight.ts): outlines >= 1.8, interior >= 1.2, ink tubes (limbs, claws, stalks) keep their
 *  colored core with an ink edge >= 1.4 under the light fix; outlines around light fills get 1.7x (>= 3). Fills and
 *  geometry never change. */
export function composeThin(robot: Robot, opts: ThinOptions = {}): string {
  const w = opts.weight ?? THIN_WEIGHT;
  const svg = compose(robot, opts);
  return applyWeight(svg, w, opts.lightFix ?? true).replace('<svg ', '<svg data-style="thin" ');
}
