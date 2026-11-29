// The one rendering entry point the API, the golden tests and the UI share.
import { compose, picksForGroup, resolve, robotForCrew, robotForId, type ComposeOptions, type Robot } from './generator';
import type { Kit } from './kits';
import { composeMob } from './styles/mob';

export type Crop = 'full' | 'avatar';
export type RenderParams = {
  kit: Kit; id: string; crop: Crop; size: number; model?: string; role?: string;
  /** Mood override by id (kits with moods, v3+). */
  mood?: string;
  /** Group mode (kits with groupMode): the other ids in the group; mouths are decorrelated across the set. */
  group?: string[];
};

export const SIZE_MIN = 32;
export const SIZE_MAX = 512;
export const SIZE_DEFAULT = 256;
export const MAX_ID_LENGTH = 256;
export const MAX_GROUP = 64;

/** ID mode by default; crew mode when model and role are given (the id becomes the crew member). */
export function robotFor(p: Omit<RenderParams, 'crop' | 'size'>): Robot {
  const opts = p.mood !== undefined ? { mood: p.mood } : {};
  if (p.model !== undefined && p.role !== undefined) return robotForCrew(p.kit, p.model, p.role, p.id, opts);
  if (p.group) return resolve(p.kit, picksForGroup(p.kit, [p.id, ...p.group]).get(p.id)!, opts);
  return robotForId(p.kit, p.id, opts);
}

/**
 * API SVG output. Full crop has a transparent background (like RoboHash); the avatar crop sits on paper.
 * Released kits' output is frozen byte-for-byte by kits/vN/golden/.
 */
export function renderSvg(p: RenderParams): { svg: string; robot: Robot } {
  const robot = robotFor(p);
  return { robot, svg: draw(robot, { mode: p.crop, size: p.size, background: p.crop === 'avatar' }) };
}
/** Draws a resolved robot: the kit's render style for a style kit (kit v4: mob, at the kit's line weight and light fix),
 *  else the plain composer (v1, v2, v3 bytes, untouched). */
export function draw(robot: Robot, opts: ComposeOptions = {}): string {
  const st = robot.kit.style;
  if (st?.id === 'mob') return composeMob(robot, { ...opts, weight: st.weight, lightFix: st.lightFix });
  return compose(robot, opts);
}
