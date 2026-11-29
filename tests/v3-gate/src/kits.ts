// Shim: the reference suite's '../src/kits' module. KITS[3] is our kit v3; ALL_KIT is kit v3 with every body file
// (pose bodies included), which is the pool the reference's ALL_KIT draws v3 robots from.
import { getKit, type Kit } from '../../../src/kits';
const k = (v: number) => getKit(`v${v}`, { includeDrafts: true })!;
export const KITS: Record<number, Kit> = { 1: k(1), 2: k(2), 3: k(3) };
export const LATEST_KIT = 3;
export const PROPORTIONS_V3 = KITS[3].proportions!;
export const MAX_HEAD_HALF_WIDTH = KITS[3].maxHeadHalfWidth;
export const ALL_KIT: Kit = { ...KITS[3], parts: { ...KITS[3].parts, body: KITS[3].bodyPool } };
export const isVisor = (p: { id: string }) => p.id.startsWith('visor-');
export type { Kit };
