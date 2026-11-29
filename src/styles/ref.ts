// Module-level data the style layer reads. basquiat's style code (src/styles/{index,mob}.ts in his generator) imports
// PALETTE, NEUTRALS, EYE_SOCKETS and ACCESSORIES as constants of his single kit v3; here they come from our kit v3
// data, and the mob rules from kits/v4/kit.json "style". Kit v4 draws kit v3's parts, so v3's data is v4's data.
import { getKit, type Kit } from '../kits';
import type { StyleSource } from '../kit-source';

const kit = (name: string): Kit => {
  const k = getKit(name, { includeDrafts: true });
  if (!k) throw new Error(`style layer: kit ${name} is missing`);
  return k;
};
const V3 = kit('v3');
/** Kit v3's palette (token -> #RRGGBB). Every color the style layer draws is one of these. */
export const PALETTE = V3.palette as Record<string, string> & { ink: string; paper: string; marigold: string };
/** Decal / accessory neutrals (token -> #RRGGBB). */
export const NEUTRALS = (V3.neutrals ?? {}) as Record<string, string> & { felt: string };
export const EYE_SOCKETS = V3.extras!.eyeSockets;
export const ACCESSORIES = V3.extras!.accessories;
/** The mob style's data (kits/v4/kit.json "style"). */
export const MOB_STYLE: StyleSource = kit('v4').style!;
