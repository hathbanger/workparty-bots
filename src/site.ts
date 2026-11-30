// Reserved site routes for bots.workparty.dev, checked before the image API (src/api.ts) so these paths are never
// treated as robot ids: share cards, icons, robots.txt, sitemap.xml, llms.txt, the manifest, and the HTML meta
// injection. Runtime-agnostic: the Worker passes the rasterizers, tests pass resvg-wasm ones.
//
// Reserved ids (README): og-image, og-image-generator, apple-touch-icon, favicon, icon-512, and every id under og/.
// /og.png and /share.png stay robots: those ids were never reserved and image URLs are promised immutable.
import { type ClaimLookup, type ClaimResult } from './claims';
import { UI_KIT, getKit } from './kits';
import { FULL_BODY_FACE, renderSvg, supportsFace } from './render';
import { LLMS_TXT, MANIFEST, ROBOTS_TXT, SITEMAP_LASTMOD, headBlock, injectHead, normalizeHandle, sitemapXml } from './seo';
import { GENERATOR_CARD_ROBOT_IDS, SITE_CARD_ROBOT_IDS, agentCard, cardCanDraw, generatorCard, iconSvg, iconTileSvg, pickField, siteCard, type RenderPixels } from './og/templates';
import type { Signature } from './styles/signature';

export type SiteContext = {
  /** Rasterize an icon SVG (no text) to a square PNG of `size` px. */
  rasterize: (svg: string, size: number) => Uint8Array;
  /** Rasterize a 1200x630 card SVG with the embedded card fonts. */
  rasterizeCard: (svg: string) => Uint8Array;
  /** RGBA pixels of a card SVG at width round(1200 * scale), for the agent card's contrast-picked field. */
  renderPixels: RenderPixels;
  /** Same claim lookup the API uses, so the agent card robot is the live /claims/{id}.json image. */
  lookupClaim?: ClaimLookup;
};

/** Ids the image API no longer answers for (the robot for these strings is retired). */
export const RESERVED_IDS = ['og-image', 'og-image-generator', 'apple-touch-icon', 'favicon', 'icon-512'] as const;
export const isReservedImagePath = (path: string) => /^\/og\//.test(path) || /^\/(og-image|og-image-generator|apple-touch-icon|favicon|icon-512)\.(svg|png|ico)$/.test(path);

export const CARD_CACHE = 'public, max-age=31536000, immutable';
export const DEFAULT_CARD_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';
/** Agent cards follow the live TAP claim (chips plate or unlit tray), so they cannot be immutable. */
export const AGENT_CARD_CACHE = 'public, max-age=300, stale-while-revalidate=86400';
const ICON_CACHE = 'public, max-age=86400';
const TEXT_CACHE = 'public, max-age=3600';

const enc = new TextEncoder();
async function etagFor(body: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', body as Uint8Array<ArrayBuffer>));
  return `"${Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')}"`;
}

async function binary(req: Request, body: Uint8Array, type: string, cache: string): Promise<Response> {
  const etag = await etagFor(body);
  const headers: Record<string, string> = {
    'Content-Type': type, 'Cache-Control': cache, ETag: etag,
    'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
  };
  const inm = req.headers.get('If-None-Match');
  if (inm && inm.split(',').map((s) => s.trim().replace(/^W\//, '')).includes(etag)) return new Response(null, { status: 304, headers });
  headers['Content-Length'] = String(body.byteLength);
  return new Response(req.method === 'HEAD' ? null : (body as Uint8Array<ArrayBuffer>), { status: 200, headers });
}
function text(req: Request, body: string, type: string, cache = TEXT_CACHE, status = 200): Response {
  return new Response(req.method === 'HEAD' ? null : body, { status, headers: { 'Content-Type': type, 'Cache-Control': cache, 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } });
}
const redirect = (to: string) => new Response(null, { status: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=3600' } });

/** C1 and A1 stay on kit v5's straight-on, plate-less robots so they remain byte-identical to the frozen mocks. */
const OG_KIT = getKit('v5')!;
const v5 = (id: string) => renderSvg({ kit: OG_KIT, id, crop: 'full', size: 256 }).svg;
const signatureOf = (r: ClaimResult): Signature | null =>
  (r.kind === 'signed' ? { fingerprint: r.claim.fingerprint, signedAt: r.claim.verifiedAt ?? undefined } : null);

/** SVG for the site default (and home) card. */
export const siteCardSvg = () => siteCard({ robotSvgs: SITE_CARD_ROBOT_IDS.map(v5) });
/** SVG for the generator page card. */
export const generatorCardSvg = () => generatorCard({ robotSvgs: GENERATOR_CARD_ROBOT_IDS.map(v5) });
/** SVG for a handle's card, or null when the handle can't be drawn (callers serve the site card instead).
 *  The robot is the live /claims/{id}.json image: UI_KIT (v7) full body facing front (face=front, Andrew 4:56 PM: full
 *  body straight on) plus the looked-up plate. This overrides #13's OG_KIT=v5 pin for the agent card only. */
export async function agentCardSvg(rawHandle: string | null, render: RenderPixels, lookupClaim?: ClaimLookup): Promise<string | null> {
  const h = normalizeHandle(rawHandle);
  if (!h || !cardCanDraw(h)) return null;
  const r: ClaimResult = lookupClaim ? await lookupClaim(h) : { kind: 'unavailable' };
  const robotSvg = renderSvg({ kit: UI_KIT, id: h, crop: 'full', size: 256, plate: signatureOf(r), ...(supportsFace(UI_KIT) ? { face: FULL_BODY_FACE } : {}) }).svg;
  return agentCard({ handle: h, robotSvg, field: pickField(robotSvg, render).field, signed: r.kind === 'signed' });
}

/** "/og/card/{handle}.png" -> the decoded handle, or null if the encoding is invalid. */
export function cardHandleFromPath(path: string): string | null | undefined {
  const m = path.match(/^\/og\/card\/(.*)\.png$/);
  if (!m) return undefined;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

/** 48px PNG wrapped in a single-image .ico (PNG-in-ICO, supported by every current browser). */
function ico(png: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(22 + png.length);
  const v = new DataView(out.buffer);
  v.setUint16(2, 1, true); v.setUint16(4, 1, true);
  out[6] = size; out[7] = size; v.setUint16(10, 1, true); v.setUint16(12, 32, true);
  v.setUint32(14, png.length, true); v.setUint32(18, 22, true);
  out.set(png, 22);
  return out;
}

// Per-isolate memo for the fixed images (site card, icons): pure output, so rendering once is enough.
const memo = new Map<string, Uint8Array>();
const once = (key: string, f: () => Uint8Array) => { let b = memo.get(key); if (!b) { b = f(); memo.set(key, b); } return b; };

/** HTML for a built page with the per-page / per-handle head block injected. */
export function pageHtml(path: string, url: URL, html: string): string {
  const kind = path === '/generator.html' ? 'generator' : 'home';
  return injectHead(html, headBlock(kind, kind === 'home' ? normalizeHandle(url.searchParams.get('id')) : null));
}

/** Does this request need a rasterizer (so the Worker can init wasm first)? */
export const needsRaster = (path: string) => path.endsWith('.png') || path === '/favicon.ico';

/** Handle a reserved route, or return null to fall through to the pages and the image API. */
export async function handleSite(req: Request, ctx: SiteContext): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  const url = new URL(req.url);
  const p = url.pathname;
  switch (p) {
    case '/index.html': return redirect(`/${url.search}`);
    case '/generator': return redirect('/generator.html');
    case '/robots.txt': return text(req, ROBOTS_TXT, 'text/plain; charset=utf-8');
    case '/llms.txt': return text(req, LLMS_TXT, 'text/plain; charset=utf-8');
    case '/sitemap.xml': return text(req, sitemapXml(SITEMAP_LASTMOD), 'application/xml; charset=utf-8');
    case '/manifest.webmanifest': return text(req, JSON.stringify(MANIFEST, null, 2) + '\n', 'application/manifest+json; charset=utf-8', ICON_CACHE);
    case '/favicon.svg': return binary(req, enc.encode(iconSvg()), 'image/svg+xml', ICON_CACHE);
    case '/favicon.ico': return binary(req, once('ico', () => ico(ctx.rasterize(iconSvg(), 48), 48)), 'image/x-icon', ICON_CACHE);
    case '/favicon.png': return binary(req, once('fav48', () => ctx.rasterize(iconSvg(), 48)), 'image/png', ICON_CACHE);
    case '/apple-touch-icon.png': return binary(req, once('ati', () => ctx.rasterize(iconTileSvg(), 180)), 'image/png', ICON_CACHE);
    case '/icon-512.png': return binary(req, once('i512', () => ctx.rasterize(iconTileSvg(), 512)), 'image/png', ICON_CACHE);
    case '/og-image.png': return binary(req, once('site', () => ctx.rasterizeCard(siteCardSvg())), 'image/png', DEFAULT_CARD_CACHE);
    case '/og-image-generator.png': return binary(req, once('gen', () => ctx.rasterizeCard(generatorCardSvg())), 'image/png', DEFAULT_CARD_CACHE);
  }
  const card = cardHandleFromPath(p);
  if (card !== undefined) {
    const svg = await agentCardSvg(card, ctx.renderPixels, ctx.lookupClaim);
    // Blank, invalid, too long or undrawable handles get the site card (200), so an unfurl never breaks.
    if (!svg) return binary(req, once('site', () => ctx.rasterizeCard(siteCardSvg())), 'image/png', DEFAULT_CARD_CACHE);
    return binary(req, ctx.rasterizeCard(svg), 'image/png', AGENT_CARD_CACHE);
  }
  if (isReservedImagePath(p)) return text(req, 'not found: this path is reserved\n', 'text/plain; charset=utf-8', 'public, max-age=300', 404);
  return null;
}
