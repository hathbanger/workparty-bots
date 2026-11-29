// HTTP API, runtime-agnostic: the Worker (worker/index.ts) and the tests (tests/api.test.ts) both call
// handle() with a rasterizer. GET /{id}.svg, GET /{id}.png, GET /kits.json, GET /healthz.
import { slotCounts, totalCombinations } from './generator';
import { DEFAULT_KIT, LATEST_KIT, SERVED_KITS, UI_KIT, getKit, type Kit } from './kits';
import { MAX_ID_LENGTH, SIZE_DEFAULT, SIZE_MAX, SIZE_MIN, renderSvg, type Crop } from './render';

export type Rasterize = (svg: string, size: number) => Uint8Array;
export type ApiContext = { rasterize: Rasterize; commit?: string };

/**
 * The notes /kits.json serves. Released kit.json files are frozen byte for byte (kits/lock.json), so kits v1 and v2 keep
 * their original "Tin Can Crew ..." notes on disk; only the served text says "Workparty bots".
 */
export const servedNotes = (k: Kit) => k.notes?.replace(/^Tin Can Crew\b/, 'Workparty bots');

export const IMMUTABLE = 'public, max-age=31536000, immutable';
/** Draft (preview) kits can still change, so their images get a short cache and no immutable. */
export const DRAFT_CACHE = 'public, max-age=300';
const ERROR_CACHE = 'public, max-age=300';
const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'ETag, X-Robot-Kit, X-Robot-Kit-Status, X-Robot-Key',
  'X-Content-Type-Options': 'nosniff',
};

const enc = new TextEncoder();
async function etagFor(body: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return `"${Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')}"`;
}

function error(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }) + '\n', {
    status, headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': ERROR_CACHE },
  });
}

function json(body: unknown, cache = 'public, max-age=300'): Response {
  return new Response(JSON.stringify(body, null, 2) + '\n', { headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache } });
}

export type ParsedImage = { id: string; ext: 'svg' | 'png'; kitName?: string; crop: Crop; size: number; model?: string; role?: string };

/** Parse and validate an image request. Returns a Response for client errors. */
export function parseImageRequest(url: URL): ParsedImage | Response | null {
  const m = url.pathname.match(/^\/(.+)\.(svg|png)$/);
  if (!m) return null;
  let id: string;
  try { id = decodeURIComponent(m[1]); } catch { return error(400, 'id is not valid percent-encoding'); }
  if (id.length > MAX_ID_LENGTH) return error(400, `id must be at most ${MAX_ID_LENGTH} characters`);
  const q = url.searchParams;

  let size = SIZE_DEFAULT;
  const rawSize = q.get('size');
  if (rawSize !== null) {
    if (!/^\d{1,4}$/.test(rawSize)) return error(400, `size must be an integer from ${SIZE_MIN} to ${SIZE_MAX}`);
    size = Number(rawSize);
    if (size < SIZE_MIN || size > SIZE_MAX) return error(400, `size must be an integer from ${SIZE_MIN} to ${SIZE_MAX}`);
  }
  const crop = (q.get('crop') ?? 'full') as Crop;
  if (crop !== 'full' && crop !== 'avatar') return error(400, 'crop must be "avatar" or "full"');

  const model = q.get('model') ?? undefined, role = q.get('role') ?? undefined;
  if ((model === undefined) !== (role === undefined)) return error(400, 'model and role must be given together');
  if (model !== undefined && (model.length > MAX_ID_LENGTH || role!.length > MAX_ID_LENGTH)) return error(400, `model and role must be at most ${MAX_ID_LENGTH} characters`);

  return { id, ext: m[2] as 'svg' | 'png', kitName: q.get('kit') ?? undefined, crop, size, model, role };
}

export async function handle(req: Request, ctx: ApiContext): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...BASE_HEADERS, 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' } });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed\n', { status: 405, headers: { ...BASE_HEADERS, Allow: 'GET, HEAD, OPTIONS' } });
  const url = new URL(req.url);

  if (url.pathname === '/healthz') return json({ ok: true, commit: ctx.commit ?? 'dev', defaultKit: DEFAULT_KIT.name, kits: SERVED_KITS.map((k) => `${k.name}${k.status === 'draft' ? ' (draft)' : ''}`) }, 'no-store');
  if (url.pathname === '/kits.json') {
    return json({
      default: DEFAULT_KIT.name, latest: LATEST_KIT.name, uiKit: UI_KIT.name,
      kits: SERVED_KITS.map((k) => ({
        name: k.name, status: k.status, released: k.released, notes: servedNotes(k),
        ...(k.base ? { base: k.base.name, style: k.style } : {}),
        counts: slotCounts(k), combinations: totalCombinations(k),
      })),
    });
  }

  const parsed = parseImageRequest(url);
  if (parsed === null) return error(404, 'not found: try /{id}.svg or /{id}.png');
  if (parsed instanceof Response) return parsed;

  const kit = parsed.kitName === undefined ? DEFAULT_KIT : getKit(parsed.kitName);
  if (!kit) return error(404, `unknown kit "${parsed.kitName}" (available: ${SERVED_KITS.map((k) => k.name).join(', ')})`);

  const { svg, robot } = renderSvg({ kit, id: parsed.id, crop: parsed.crop, size: parsed.size, model: parsed.model, role: parsed.role });
  const body = (parsed.ext === 'svg' ? enc.encode(svg) : ctx.rasterize(svg, parsed.size)) as Uint8Array<ArrayBuffer>;
  const etag = await etagFor(body);
  const headers: Record<string, string> = {
    ...BASE_HEADERS,
    'Content-Type': parsed.ext === 'svg' ? 'image/svg+xml' : 'image/png',
    // Released kits are frozen (kits/lock.json + golden SVGs), so their responses are immutable, including
    // default-kit ones: the default kit is released and can never change on main (check-kits). Drafts are previews.
    'Cache-Control': kit.status === 'released' ? IMMUTABLE : DRAFT_CACHE,
    'X-Robot-Kit-Status': kit.status,
    ETag: etag,
    'X-Robot-Kit': kit.name,
    'X-Robot-Key': robot.key,
  };
  if (parsed.ext === 'svg') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
  const inm = req.headers.get('If-None-Match');
  if (inm && inm.split(',').map((s) => s.trim().replace(/^W\//, '')).includes(etag)) return new Response(null, { status: 304, headers });
  headers['Content-Length'] = String(body.byteLength);
  return new Response(req.method === 'HEAD' ? null : body, { status: 200, headers });
}
