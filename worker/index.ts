// Cloudflare Worker for bots.workparty.dev. Serves the generator UI at / (embedded at build time from the
// vite build, see scripts/embed-ui.mjs) and the avatar API. PNGs are rasterized with resvg-wasm.
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { handle } from '../src/api';
import { workpartyClaimLookup, type ClaimLookup } from '../src/claims';
import { handleSite, needsRaster, pageHtml } from '../src/site';
import { DEFAULT_FONT_FAMILY } from '../src/og/templates';
import { OG_FONT_BASE64 } from '../src/generated/og-fonts';
import { UI } from './generated/ui';

type Env = { COMMIT?: string };

let ready: Promise<void> | undefined;
// One lookup per isolate (memoized claims), backed by the Cache API on the custom domain (a no-op on workers.dev).
let claims: ClaimLookup | undefined;
const init = () => (ready ??= initWasm(resvgWasm as unknown as WebAssembly.Module));

function rasterize(svg: string, size: number): Uint8Array {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } });
  const img = r.render();
  const png = img.asPng();
  img.free(); r.free();
  return png;
}

// Share-card fonts, decoded once per isolate (src/og/fonts, embedded by scripts/embed-fonts.mjs).
let fontBuffers: Uint8Array[] | undefined;
function rasterizeCard(svg: string): Uint8Array {
  fontBuffers ??= Object.values(OG_FONT_BASE64).map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } });
  const img = r.render();
  const png = img.asPng();
  img.free(); r.free();
  return png;
}

/** RGBA pixels of a card SVG at width round(1200 * scale), for the agent card's contrast-picked field. */
function renderPixels(svg: string, scale: number): Uint8Array {
  fontBuffers ??= Object.values(OG_FONT_BASE64).map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(1200 * scale) }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } });
  const img = r.render();
  const px = new Uint8Array(img.pixels);
  img.free(); r.free();
  return px;
}

/** Images, /kits.json and /healthz stay out of search (infinite id space); crawlers can still fetch and unfurl them. */
function noindex(res: Response): Response {
  if (res.headers.has('X-Robots-Tag')) return res;
  const t = res.headers.get('Content-Type') ?? '';
  if (!/^(image\/|application\/json)/.test(t) && res.status !== 304) return res;
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex');
  return out;
}

function servePage(url: URL, page: (typeof UI)[string], method: string): Response {
  const path = url.pathname;
  const html = page.type.startsWith('text/html');
  // HTML pages get their title, description, canonical, Open Graph/Twitter tags and JSON-LD at the edge (per ?id=).
  const body = page.base64 ? Uint8Array.from(atob(page.body), (c) => c.charCodeAt(0)) : html ? pageHtml(path === '/' ? '/index.html' : path, url, page.body) : page.body;
  const hashed = path.startsWith('/assets/');
  return new Response(method === 'HEAD' ? null : body, {
    headers: {
      'Content-Type': page.type,
      // vite's /assets/* names carry a content hash; the HTML must revalidate so a deploy shows up at once.
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      ...(html ? { 'X-Robots-Tag': 'noindex' } : {}),
    },
  });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const page = url.pathname === '/index.html' ? undefined : UI[url.pathname === '/' ? '/index.html' : url.pathname];
    if (page && (req.method === 'GET' || req.method === 'HEAD')) return servePage(url, page, req.method);
    const isPng = needsRaster(url.pathname);
    // Cache rendered PNGs at the edge. Pure kit images are immutable; ?claim= and /og/card/ responses carry a short
    // Cache-Control because they follow the live TAP claim.
    const cache = (caches as unknown as { default: Cache }).default;
    if (isPng && req.method === 'GET' && !req.headers.has('If-None-Match')) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    if (isPng) await init();
    claims ??= workpartyClaimLookup({ cache });
    // Reserved routes (share cards, icons, robots.txt, llms.txt, ...) first, so they are never read as robot ids.
    const res = noindex((await handleSite(req, { rasterize, rasterizeCard, renderPixels, lookupClaim: claims })) ?? (await handle(req, { rasterize, commit: env.COMMIT, lookupClaim: claims })));
    if (isPng && req.method === 'GET' && res.status === 200) ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  },
};
