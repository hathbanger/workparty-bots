// Cloudflare Worker for bots.workparty.dev. Serves the generator UI at / (embedded at build time from the
// vite build, see scripts/embed-ui.mjs) and the avatar API. PNGs are rasterized with resvg-wasm.
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { handle } from '../src/api';
import { workpartyClaimLookup, type ClaimLookup } from '../src/claims';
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

function servePage(path: string, page: (typeof UI)[string], method: string): Response {
  const body = page.base64 ? Uint8Array.from(atob(page.body), (c) => c.charCodeAt(0)) : page.body;
  const hashed = path.startsWith('/assets/');
  return new Response(method === 'HEAD' ? null : body, {
    headers: {
      'Content-Type': page.type,
      // vite's /assets/* names carry a content hash; the HTML must revalidate so a deploy shows up at once.
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      ...(page.type.startsWith('text/html') ? { 'X-Robots-Tag': 'noindex' } : {}),
    },
  });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const page = UI[url.pathname === '/' ? '/index.html' : url.pathname];
    if (page && (req.method === 'GET' || req.method === 'HEAD')) return servePage(url.pathname, page, req.method);
    const isPng = url.pathname.endsWith('.png');
    // Cache rendered PNGs at the edge; the output is pure (a ?claim= response carries its own short Cache-Control), so a cached copy is always correct.
    const cache = (caches as unknown as { default: Cache }).default;
    if (isPng && req.method === 'GET' && !req.headers.has('If-None-Match')) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    if (isPng) await init();
    claims ??= workpartyClaimLookup({ cache });
    const res = await handle(req, { rasterize, commit: env.COMMIT, lookupClaim: claims });
    if (isPng && req.method === 'GET' && res.status === 200) ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  },
};
