// Shim: the reference suite's '../src/kit' module, backed by our kit contract and kit v3's data.
export * from '../../../src/kit';
import { getKit } from '../../../src/kits';
const V3 = getKit('v3', { includeDrafts: true })!;
export const KIT_VERSION = 3;
export const COLORWAYS = V3.colorways;
export const V1_COLORWAY_COUNT = getKit('v1', { includeDrafts: true })!.colorways.length;
export const NEUTRALS = V3.neutrals as Record<string, string>;
/** Kit v3's palette (base + v2 additions), as the reference's PALETTE_HEX. */
export const PALETTE_HEX = V3.paletteHex;
