// Cloudflare Worker for bots.workparty.dev. Serves the generator UI at / (embedded at build time from the
// vite build, see scripts/embed-ui.mjs) and the avatar API. PNGs are rasterized with resvg-wasm.
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { handle } from '../src/api';
import { UI } from './generated/ui';

/** COMMIT: build commit for /healthz. SERVE_DRAFTS=1 serves draft kits (preview Worker only). PREVIEW=1 marks every
 *  response noindex and tells the UI to offer draft kits. Production sets neither. */
type Env = { COMMIT?: string; SERVE_DRAFTS?: string; PREVIEW?: string };

let ready: Promise<void> | undefined;
const init = () => (ready ??= initWasm(resvgWasm as unknown as WebAssembly.Module));

function rasterize(svg: string, size: number): Uint8Array {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } });
  const img = r.render();
  const png = img.asPng();
  img.free(); r.free();
  return png;
}

const PREVIEW_HEAD = '<head><meta name="robots" content="noindex, nofollow"><meta name="wp-serve-drafts" content="1">';
function servePage(path: string, page: (typeof UI)[string], method: string, preview: boolean): Response {
  let body: string | Uint8Array = page.base64 ? Uint8Array.from(atob(page.body), (c) => c.charCodeAt(0)) : page.body;
  if (preview && typeof body === 'string' && page.type.startsWith('text/html')) body = body.replace('<head>', PREVIEW_HEAD);
  const hashed = path.startsWith('/assets/');
  return new Response(method === 'HEAD' ? null : body, {
    headers: {
      'Content-Type': page.type,
      // vite's /assets/* names carry a content hash; the HTML must revalidate so a deploy shows up at once.
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      ...(page.type.startsWith('text/html') || preview ? { 'X-Robots-Tag': preview ? 'noindex, nofollow' : 'noindex' } : {}),
    },
  });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const page = UI[url.pathname === '/' ? '/index.html' : url.pathname];
    const preview = env.PREVIEW === '1';
    if (page && (req.method === 'GET' || req.method === 'HEAD')) return servePage(url.pathname, page, req.method, preview);
    const isPng = url.pathname.endsWith('.png');
    // Cache rendered PNGs at the edge; the output is pure, so a cached copy is always correct.
    const cache = (caches as unknown as { default: Cache }).default;
    if (isPng && req.method === 'GET' && !req.headers.has('If-None-Match')) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    if (isPng) await init();
    const res = await handle(req, { rasterize, commit: env.COMMIT, serveDrafts: env.SERVE_DRAFTS === '1', preview });
    if (isPng && req.method === 'GET' && res.status === 200) ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  },
};
