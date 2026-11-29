// Shim: the reference suite's '../src/moods', with kit v3's socket table bound in.
import { getKit } from '../../../src/kits';
import { moodOverlay as overlay, moodPupils as pupils, moodTokens as tokens, browTopFor, posedBody } from '../../../src/moods';
import type { MoodPaint } from '../../../src/moods';
import type { Mood } from '../../../src/kits';
const X = getKit('v3', { includeDrafts: true })!.extras!;
export const EYE_SOCKETS = X.eyeSockets;
export const MOODS = X.moods;
export const MOOD_ZONE = X.moodZone!;
export const POSE_BODIES = X.poseBodies.map((b) => b.id);
export const moodById = (id: string) => MOODS.find((m) => m.id === id);
export const moodPupils = (eyesId: string, inner: string, mood: Mood) => pupils(EYE_SOCKETS, eyesId, inner, mood);
export const moodOverlay = (eyesId: string, mood: Mood, paint: MoodPaint = {}) => overlay(EYE_SOCKETS, eyesId, mood, paint);
// mood paint: the reference's module constants are kit v3's kit.json moodPaint here
const PAINT = X.moodPaint!;
export const LID_RULE = PAINT.lidRule;
export const BROW_RULE = PAINT.browRule;
export const LID_CANDIDATES = PAINT.lidCandidates;
export const HALO_CANDIDATES = PAINT.haloCandidates;
export const BROW_TOP = PAINT.browTop;
export const MAX_BROW_DY = PAINT.maxBrowDy;
export const moodTokens = (roles: Record<string, string>) => tokens(roles, PAINT);
export { browTopFor };
export { contrast, deltaE, chroma, lab, luminance, browContrast } from '../../../src/moods';
export { posedBody };
export type { Mood };
