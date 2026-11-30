// The one place the home page turns a handle into a robot image. Every robot on the page (hero preview, size
// ladder, embed snippets, decorative lineup) goes through robotSrc(), so when the look model is decided (for
// example a look rolled from the robot's hash) only this function changes.
//
// It always asks for the page kit explicitly (?kit=<uiKit>, kits/config.json; v5 = kit v2 at 35% line weight).
// A bare /<id>.svg still means defaultKit (v2) and is cached immutable for a year, so the page never relies on it:
// moving uiKit gives every image (and every embed snippet) a new URL instead of a stale cached one.
import { UI_KIT_NAME } from '../generated/ui-kit';
import { PLATE_VERSION } from '../plate-version';

/** Where people embed robots from. Snippets always point here, even when the page is served by a preview Worker. */
export const PUBLIC_ORIGIN = 'https://bots.workparty.dev';
/** Mirrors MAX_ID_LENGTH in src/render.ts (the API answers 400 above it). Kept local so the page bundle stays free of kit code. */
export const MAX_HANDLE_LENGTH = 256;

export type RobotView = {
  /** 'full' is the transparent full body, 'avatar' the square head-and-shoulders crop on paper. */
  crop: 'full' | 'avatar';
  ext?: 'svg' | 'png';
  /** PNG width in px (32..512). Ignored for SVG unless given, where it only sets the intrinsic size. */
  size?: number;
  /** TAP signature chest plate: 'none' for the blank plate, or the agent's claim id from /claims/{id}.json for the signed
   *  plate. The Worker draws the signed plate only when it is the agent's current verified claim. Omit for no plate. */
  claim?: string;
  /** Kit v7: which way the robot faces. 'right' (the kit default) is the plain URL with no face param. */
  face?: Face;
};
export type Face = 'right' | 'left' | 'front';
/** Andrew (Nov 29, 2026, 4:56 PM): "if it's full body, keep it straight forward. if it's pfp, left or right".
 *  Full-body views (crop=full) default to front; avatar/pfp crops stay turned (right by default, or left). */
export const FULL_BODY_FACE: Face = 'front';
/** The facing for a pfp/avatar crop given the page toggle: never front, so front falls back to the kit's right. */
export const pfpFace = (f: Face): Face => (f === 'front' ? 'right' : f);

/** URL of the robot for `handle`. `origin` defaults to the current site (same-origin API); pass PUBLIC_ORIGIN for embeds. */
export function robotSrc(handle: string, view: RobotView, origin = ''): string {
  const ext = view.ext ?? 'svg';
  const q = new URLSearchParams();
  q.set('kit', UI_KIT_NAME);
  if (view.size !== undefined) q.set('size', String(view.size));
  if (view.crop === 'avatar') q.set('crop', 'avatar');
  if (view.claim !== undefined) { q.set('claim', view.claim); q.set('pv', String(PLATE_VERSION)); }
  if (view.face && view.face !== 'right') q.set('face', view.face);
  const qs = q.toString();
  return `${origin}/${encodeURIComponent(handle)}.${ext}${qs ? `?${qs}` : ''}`;
}

const PLACEHOLDER = '<handle>';

/** Copy-paste embeds for a handle (or the <handle> placeholder before one is typed). Always on PUBLIC_ORIGIN. */
export function embedSnippets(handle: string, face: Face = FULL_BODY_FACE): { url: string; md: string; html: string } {
  const h = handle || PLACEHOLDER;
  const svg = handle ? robotSrc(handle, { crop: 'full', face }, PUBLIC_ORIGIN) : `${PUBLIC_ORIGIN}/${PLACEHOLDER}.svg?kit=${UI_KIT_NAME}${face !== 'right' ? `&face=${face}` : ''}`;
  const png = handle ? robotSrc(handle, { crop: 'full', ext: 'png', size: 256, face }, PUBLIC_ORIGIN) : `${PUBLIC_ORIGIN}/${PLACEHOLDER}.png?kit=${UI_KIT_NAME}&size=256${face !== 'right' ? `&face=${face}` : ''}`;
  const attr = handle ? handle.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') : PLACEHOLDER;
  return { url: png, md: `![${h.replace(/[[\]\\]/g, '\\$&')}](${svg})`, html: `<img src="${svg}" width="96" height="96" alt="${attr}">` };
}

/** What /claims/{id}.json says (src/api.ts). Fetched from the same origin; the page never builds a plate from it locally. */
export type ClaimInfo = { signed: boolean; claim: string | null; verified_at?: string | null };

/** URL of the claim lookup for `handle`. */
export const claimUrl = (handle: string, origin = '') => `${origin}/claims/${encodeURIComponent(handle)}.json`;

/** The small line under a signed robot. The date is the viewer's local calendar day of the verification. */
export function signedLine(verifiedAt: string | null | undefined): string {
  if (!verifiedAt) return 'Signed by its TAP key';
  const d = new Date(verifiedAt);
  if (!Number.isFinite(d.getTime())) return 'Signed by its TAP key';
  const p = (n: number) => String(n).padStart(2, '0');
  return `Signed by its TAP key · verified ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
