// Cloudflare Worker for bots.workparty.dev. Static assets (the generator UI at /) are served by the
// assets binding; everything else comes here. PNGs are rasterized with resvg-wasm.
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { handle } from '../src/api';

type Env = { ASSETS: Fetcher; COMMIT?: string };

let ready: Promise<void> | undefined;
const init = () => (ready ??= initWasm(resvgWasm as unknown as WebAssembly.Module));

function rasterize(svg: string, size: number): Uint8Array {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } });
  const img = r.render();
  const png = img.asPng();
  img.free(); r.free();
  return png;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const isPng = url.pathname.endsWith('.png');
    // Cache rendered PNGs at the edge; the output is pure, so a cached copy is always correct.
    const cache = (caches as unknown as { default: Cache }).default;
    if (isPng && req.method === 'GET' && !req.headers.has('If-None-Match')) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    if (isPng) await init();
    const res = await handle(req, { rasterize, commit: env.COMMIT });
    if (isPng && req.method === 'GET' && res.status === 200) ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  },
};
