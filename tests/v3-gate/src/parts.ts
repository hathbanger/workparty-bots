// Shim: the reference suite's '../src/parts' (every part file) scoped to kit v3's files: its hashed parts, plus the
// pose-only bodies at the end of PARTS.body.
import { getKit, type Part } from '../../../src/kits';
const V3 = getKit('v3', { includeDrafts: true })!;
export const PARTS = { ...V3.parts, body: V3.bodyPool };
export const ALL_PARTS = V3.all;
export type { Part };
