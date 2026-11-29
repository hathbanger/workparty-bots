// The one rendering entry point the API, the golden tests and the UI share.
import { compose, robotForCrew, robotForId, type ComposeOptions, type Robot } from './generator';
import { composeThin } from './styles/thin';
import { withPlate, type Signature } from './styles/signature';
import type { Kit } from './kits';

export type Crop = 'full' | 'avatar';
export type RenderParams = {
  kit: Kit; id: string; crop: Crop; size: number; model?: string; role?: string;
  /** TAP signature chest plate (opt-in, ?claim=): undefined = no plate (the frozen kit drawing, byte for byte),
   *  null = the dull blank plate, a Signature = the signed plate. Only for a thin style kit (v5). The API passes a
   *  Signature only for a claim it looked up on workparty.dev (src/claims.ts), never one read from the URL. */
  plate?: Signature | null;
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
 * style for a style kit (v5 = kit v2's drawing through the thin weight pass at style.weight, style.lightFix).
 * The API, the golden tests and both pages all draw through here.
 */
export function draw(robot: Robot, opts: ComposeOptions = {}): string {
  const st = robot.kit.style;
  if (!st) return compose(robot, opts);
  switch (st.id) {
    case 'thin': return composeThin(robot, { ...opts, weight: st.weight, lightFix: st.lightFix });
  }
}

/**
 * API SVG output. Full crop has a transparent background (like RoboHash); the avatar crop sits on paper.
 * Released kits' output is frozen byte-for-byte by kits/vN/golden/.
 */
export function renderSvg(p: RenderParams): { svg: string; robot: Robot } {
  const robot = robotFor(p);
  const opts = { mode: p.crop, size: p.size, background: p.crop === 'avatar' };
  const svg = draw(robot, opts);
  if (p.plate === undefined) return { robot, svg };
  if (!supportsPlate(p.kit)) throw new Error(`kit ${p.kit.name} has no signature plate`);
  // Full body stamps the verified date (UTC calendar day); the avatar plate has no room for it.
  return { robot, svg: withPlate(svg, robot, p.plate, { ...opts, stamp: true }) };
}

/** The plate is drawn over the thin style (v5 = kit v2 at 35%), the only style it was designed and frozen for. */
export const supportsPlate = (kit: Kit) => kit.style?.id === 'thin' && kit.base?.version === 2;
