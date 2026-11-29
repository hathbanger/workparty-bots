// Shim: the reference suite's '../src/extras'.
import { getKit } from '../../../src/kits';
const X = getKit('v3', { includeDrafts: true })!.extras!;
export const ANCHORS_V3 = ['head-top', 'ears', 'neck', 'face', 'back'] as const;
export const ACCESSORIES = X.accessories;
export const DECALS = X.decals;
export type { Accessory, Decal } from '../../../src/kits';
