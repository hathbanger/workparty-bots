// The one place the home page turns a handle into a robot image. Every robot on the page (hero preview, size
// ladder, embed snippets, decorative lineup) goes through robotSrc(), so when the look model is decided (for
// example a look rolled from the robot's hash) only this function changes.
//
// Today it asks the existing render API for the default kit: no ?kit= is sent, so the server's defaultKit
// (v2, kits/config.json) decides the look, exactly like an unpinned embed URL.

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
};

/** URL of the robot for `handle`. `origin` defaults to the current site (same-origin API); pass PUBLIC_ORIGIN for embeds. */
export function robotSrc(handle: string, view: RobotView, origin = ''): string {
  const ext = view.ext ?? 'svg';
  const q = new URLSearchParams();
  if (view.size !== undefined) q.set('size', String(view.size));
  if (view.crop === 'avatar') q.set('crop', 'avatar');
  const qs = q.toString();
  return `${origin}/${encodeURIComponent(handle)}.${ext}${qs ? `?${qs}` : ''}`;
}

const PLACEHOLDER = '<handle>';

/** Copy-paste embeds for a handle (or the <handle> placeholder before one is typed). Always on PUBLIC_ORIGIN. */
export function embedSnippets(handle: string): { url: string; md: string; html: string } {
  const h = handle || PLACEHOLDER;
  const svg = handle ? robotSrc(handle, { crop: 'full' }, PUBLIC_ORIGIN) : `${PUBLIC_ORIGIN}/${PLACEHOLDER}.svg`;
  const png = handle ? robotSrc(handle, { crop: 'full', ext: 'png', size: 256 }, PUBLIC_ORIGIN) : `${PUBLIC_ORIGIN}/${PLACEHOLDER}.png?size=256`;
  const attr = handle ? handle.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') : PLACEHOLDER;
  return { url: png, md: `![${h.replace(/[[\]\\]/g, '\\$&')}](${svg})`, html: `<img src="${svg}" width="96" height="96" alt="${attr}">` };
}
