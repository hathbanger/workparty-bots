// The one rendering entry point the API, the golden tests and the UI share.
import { compose, robotForCrew, robotForId, type Robot } from './generator';
import type { Kit } from './kits';

export type Crop = 'full' | 'avatar';
export type RenderParams = { kit: Kit; id: string; crop: Crop; size: number; model?: string; role?: string };

export const SIZE_MIN = 32;
export const SIZE_MAX = 512;
export const SIZE_DEFAULT = 256;
export const MAX_ID_LENGTH = 256;

/** ID mode by default; crew mode when model and role are given (the id becomes the crew member). */
export function robotFor(p: Omit<RenderParams, 'crop' | 'size'>): Robot {
  if (p.model !== undefined && p.role !== undefined) return robotForCrew(p.kit, p.model, p.role, p.id);
  return robotForId(p.kit, p.id);
}

/**
 * API SVG output. Full crop has a transparent background (like RoboHash); the avatar crop sits on paper.
 * Released kits' output is frozen byte-for-byte by kits/vN/golden/.
 */
export function renderSvg(p: RenderParams): { svg: string; robot: Robot } {
  const robot = robotFor(p);
  return { robot, svg: compose(robot, { mode: p.crop, size: p.size, background: p.crop === 'avatar' }) };
}
