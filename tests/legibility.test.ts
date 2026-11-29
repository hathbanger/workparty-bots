// Gate 4: the 32px avatar reads as a robot, not noise, and every part stays distinguishable small.
// Thresholds were calibrated on the v1 kit (worst case measured, then ~20-30% headroom).
import { describe, expect, it } from 'vitest';
import { pickForId } from '../src/generator';
import { COLORWAYS } from '../src/kit';
import { PARTS } from '../src/parts';
import { BASE, fullRaster } from './helpers';
import { EYE_BOX, MOUTH_BOX, ORNAMENT_BOX, edgeDensity, meanAbsDiff, stats, toAvatar } from './legibility-metrics';

export const LEGIBILITY = {
  minRmsContrast: 0.25, // whole 32px avatar, luminance std (v1 worst 0.349)
  inkShare: [0.04, 0.3] as const, // share of near-ink pixels at 32px (v1 0.052-0.131)
  minEyeContrast: 0.04, // luminance std inside the eye zone at 32px (v1 worst 0.050)
  maxEdgeDensity: 0.32, // hard luminance jumps between neighbours at 32px; noise is ~0.5 (v1 max 0.251)
  minPartDistance: 0.025, // mean abs pixel difference between two parts of a slot, inside that slot's zone
};

describe('32px avatar legibility', () => {
  it('every head x eyes x colorway has enough contrast and ink, and a readable eye zone', () => {
    for (let cw = 0; cw < COLORWAYS.length; cw++) for (let h = 0; h < PARTS.head.length; h++) for (let e = 0; e < PARTS.eyes.length; e++) {
      const tag = `${PARTS.head[h].id}+${PARTS.eyes[e].id}/${COLORWAYS[cw].id}`;
      const r = fullRaster({ ...BASE, head: h, eyes: e, colorway: cw }, 'avatar', 32);
      const s = stats(r);
      expect(s.std, `${tag} contrast`).toBeGreaterThanOrEqual(LEGIBILITY.minRmsContrast);
      expect(s.ink, `${tag} ink`).toBeGreaterThanOrEqual(LEGIBILITY.inkShare[0]);
      expect(s.ink, `${tag} ink`).toBeLessThanOrEqual(LEGIBILITY.inkShare[1]);
      expect(stats(r, toAvatar(EYE_BOX, 32)).std, `${tag} eye zone`).toBeGreaterThanOrEqual(LEGIBILITY.minEyeContrast);
    }
  });
  it('1,000 hashed avatars at 32px are not noise (edge density cap)', () => {
    for (let i = 0; i < 1000; i++) expect(edgeDensity(fullRaster(pickForId(`n${i}`), 'avatar', 32)), `n${i}`).toBeLessThanOrEqual(LEGIBILITY.maxEdgeDensity);
  });
});

describe('parts stay distinguishable when small', () => {
  const pairwise = (renders: ReturnType<typeof fullRaster>[], box: Parameters<typeof meanAbsDiff>[2], label: string) => {
    for (let i = 0; i < renders.length; i++) for (let j = i + 1; j < renders.length; j++) {
      expect(meanAbsDiff(renders[i], renders[j], box), `${label} ${i} vs ${j}`).toBeGreaterThanOrEqual(LEGIBILITY.minPartDistance);
    }
  };
  it('eyes differ at 32px on every head and colorway', () => {
    for (let cw = 0; cw < COLORWAYS.length; cw++) for (let h = 0; h < PARTS.head.length; h++)
      pairwise(PARTS.eyes.map((_, e) => fullRaster({ ...BASE, head: h, eyes: e, colorway: cw }, 'avatar', 32)), toAvatar(EYE_BOX, 32), `eyes h${h} c${cw}`);
  });
  it('mouths differ at 48px on every head and colorway', () => {
    for (let cw = 0; cw < COLORWAYS.length; cw++) for (let h = 0; h < PARTS.head.length; h++)
      pairwise(PARTS.mouth.map((_, m) => fullRaster({ ...BASE, head: h, mouth: m, colorway: cw }, 'avatar', 48)), toAvatar(MOUTH_BOX, 48), `mouth h${h} c${cw}`);
  });
  it('heads and antennas differ at 32px in every colorway', () => {
    for (let cw = 0; cw < COLORWAYS.length; cw++) {
      pairwise(PARTS.head.map((_, h) => fullRaster({ ...BASE, head: h, colorway: cw }, 'avatar', 32)), undefined, `head c${cw}`);
      pairwise(PARTS.antenna.map((_, a) => fullRaster({ ...BASE, antenna: a, colorway: cw }, 'avatar', 32)), toAvatar(ORNAMENT_BOX, 32), `antenna c${cw}`);
    }
  });
});
