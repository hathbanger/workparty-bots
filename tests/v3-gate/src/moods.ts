// Shim: the reference suite's '../src/moods', with kit v3's socket table bound in.
import { getKit } from '../../../src/kits';
import { moodOverlay as overlay, moodPupils as pupils, posedBody } from '../../../src/moods';
import type { Mood } from '../../../src/kits';
const X = getKit('v3', { includeDrafts: true })!.extras!;
export const EYE_SOCKETS = X.eyeSockets;
export const MOODS = X.moods;
export const MOOD_ZONE = X.moodZone!;
export const POSE_BODIES = X.poseBodies.map((b) => b.id);
export const moodById = (id: string) => MOODS.find((m) => m.id === id);
export const moodPupils = (eyesId: string, inner: string, mood: Mood) => pupils(EYE_SOCKETS, eyesId, inner, mood);
export const moodOverlay = (eyesId: string, mood: Mood) => overlay(EYE_SOCKETS, eyesId, mood);
export { posedBody };
export type { Mood };
