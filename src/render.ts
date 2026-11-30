// The one rendering entry point the API, the golden tests and the UI share.
import { compose, robotForCrew, robotForId, type ComposeOptions, type Robot } from './generator';
import { composeThin } from './styles/thin';
import { bodyTurnDx, composePosed, type Face, type PoseStyle } from './styles/pose';
import { withPlate, type Signature } from './styles/signature';
import type { Kit } from './kits';

export type Crop = 'full' | 'avatar';
export type RenderParams = {
  kit: Kit; id: string; crop: Crop; size: number; model?: string; role?: string;
  /** TAP signature chest plate (opt-in, ?claim=): undefined = no plate (the frozen kit drawing, byte for byte),
   *  null = the dull blank plate, a Signature = the signed plate. Only for a thin style kit (v5). The API passes a
   *  Signature only for a claim it looked up on workparty.dev (src/claims.ts), never one read from the URL. */
  plate?: Signature | null;
  /** Kit v7 (pose style) only: which way the robot faces. Absent: the kit's style.dir. */
  face?: Face;
};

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
 * Draws a resolved robot: compose() for a plain kit (v1, v2: untouched, so their bytes never change), and the kit's
 * style for a style kit (v5 = kit v2's drawing through the thin weight pass at style.weight, style.lightFix; v7 = the
 * same thin drawing in basquiat's three-quarter pose, facing style.dir).
 * The API, the golden tests and both pages all draw through here.
 */
export function draw(robot: Robot, opts: ComposeOptions = {}, face?: Face): string {
  const st = robot.kit.style;
  if (face !== undefined && st?.id !== 'pose') throw new Error(`kit ${robot.kit.name} has no facing`);
  if (!st) return compose(robot, opts);
  switch (st.id) {
    case 'thin': return composeThin(robot, { ...opts, weight: st.weight, lightFix: st.lightFix });
    case 'pose': return composePosed(robot, opts, st as PoseStyle, face);
  }
}

/**
 * API SVG output. Full crop has a transparent background (like RoboHash); the avatar crop sits on paper.
 * Released kits' output is frozen byte-for-byte by kits/vN/golden/.
 */
export function renderSvg(p: RenderParams): { svg: string; robot: Robot } {
  const robot = robotFor(p);
  const opts = { mode: p.crop, size: p.size, background: p.crop === 'avatar' };
  const svg = draw(robot, opts, p.face);
  if (p.plate === undefined) return { robot, svg };
  if (!supportsPlate(p.kit)) throw new Error(`kit ${p.kit.name} has no signature plate`);
  // Full body stamps the verified date (UTC calendar day); the avatar plate has no room for it. On a turned torso (v7
  // full body) the plate rides the chest turn: it moves with the body's centre line (the avatar collar doesn't turn).
  const shiftX = p.kit.style?.id === 'pose' && p.crop === 'full' ? bodyTurnDx(robot, p.face ?? (p.kit.style as PoseStyle).dir) : 0;
  return { robot, svg: withPlate(svg, robot, p.plate, { ...opts, stamp: true, ...(shiftX ? { shiftX } : {}) }) };
}

/** The plate is drawn over kit v2's parts at the thin weight: v5 (thin) and v7 (thin, posed). Not v1/v2. */
export const supportsPlate = (kit: Kit) => (kit.style?.id === 'thin' || kit.style?.id === 'pose') && kit.base?.version === 2;

/** Full-body views of a pose kit face front (Andrew, Nov 29 2026, 4:56 PM: "if it's full body, keep it straight forward.
 *  if it's pfp, left or right"). Avatar/pfp crops keep the kit's turned default (right). The API's no-face default stays
 *  right: those URLs are immutable. Callers that draw a full body pass this explicitly. */
export const FULL_BODY_FACE: Face = 'front';
/** Kits that take ?face= (the pose style, v7). */
export const supportsFace = (kit: Kit) => kit.style?.id === 'pose';
