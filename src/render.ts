// The one rendering entry point the API, the golden tests and the UI share.
import { compose, picksForGroup, resolve, robotForCrew, robotForId, type ComposeOptions, type Robot } from './generator';
import type { Kit } from './kits';
import type { LookId, LookMode } from './kit-source';
import { rollLook } from './styles/roll';
import { composeLook } from './styles/archetypes';

export type Crop = 'full' | 'avatar';
export type RenderParams = {
  kit: Kit; id: string; crop: Crop; size: number; model?: string; role?: string;
  /** Mood override by id (kits with moods, v3+). */
  mood?: string;
  /** Group mode (kits with groupMode): the other ids in the group; mouths are decorrelated across the set. */
  group?: string[];
  /** Style kits (v4): the look (an archetype from the agent's stats, chosen by the caller), and the TAP verified seal.
   *  Without a look the kit's style.defaultLook is drawn. Other kits ignore both. */
  look?: LookId;
  seal?: boolean;
  /** Override the kit's style.lookMode (the preview's ?lookMode=hash). */
  lookMode?: LookMode;
};
export type DrawOptions = ComposeOptions & { look?: LookId; seal?: boolean; lookMode?: LookMode };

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
  return { robot, svg: draw(robot, { mode: p.crop, size: p.size, background: p.crop === 'avatar', look: p.look, seal: p.seal, lookMode: p.lookMode }) };
}
/** The look a style-kit robot is drawn in: the requested ?look= if any; else, in hash mode, the look rolled from the
 *  robot's own hash; else the kit's style.defaultLook (the switch). undefined for kits without looks. */
export function lookFor(robot: Robot, look?: LookId, lookMode?: LookMode): LookId | undefined {
  const st = robot.kit.style;
  if (!st) return undefined;
  if (look) return look;
  return (lookMode ?? st.lookMode ?? 'default') === 'hash' ? rollLook(robot) : st.defaultLook;
}
/** Draws a resolved robot. A style kit (kit v4) goes through the looks layer at the kit's line weight and light fix:
 *  the "boss" look is exactly the mob drawing, "plain" is the v3 robot with no outfit. Every other kit goes through
 *  the plain composer (v1, v2, v3 bytes, untouched). */
export function draw(robot: Robot, opts: DrawOptions = {}): string {
  const st = robot.kit.style;
  const { look, seal, lookMode, ...rest } = opts;
  if (st?.id === 'mob') return composeLook(robot, null, { ...rest, archetype: lookFor(robot, look, lookMode), verified: !!seal, weight: st.weight, lightFix: st.lightFix });
  return compose(robot, rest);
}
