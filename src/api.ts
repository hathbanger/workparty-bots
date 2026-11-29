// HTTP API, runtime-agnostic: the Worker (worker/index.ts) and the tests (tests/api.test.ts) both call
// handle() with a rasterizer. GET /{id}.svg, GET /{id}.png, GET /kits.json, GET /healthz.
import { slotCounts, totalCombinations } from './generator';
import { DEFAULT_KIT, KITS, SERVED_KITS, UI_KIT, getKit, type Kit } from './kits';
import { MAX_GROUP, MAX_ID_LENGTH, SIZE_DEFAULT, SIZE_MAX, SIZE_MIN, lookFor, renderSvg, type Crop } from './render';
import { LOOK_IDS, type LookId } from './kit-source';

export type Rasterize = (svg: string, size: number) => Uint8Array;
export type ApiContext = {
  rasterize: Rasterize; commit?: string;
  /** Serve draft kits too (a preview deployment), on top of kits/config.json serveDrafts. */
  serveDrafts?: boolean;
  /** Preview deployment: every response carries X-Robots-Tag: noindex, and /robots.txt disallows everything. */
  preview?: boolean;
};
/** Kits this deployment answers for. */
export const servedKits = (ctx: Pick<ApiContext, 'serveDrafts'>): Kit[] => (ctx.serveDrafts ? KITS : SERVED_KITS);

export const IMMUTABLE = 'public, max-age=31536000, immutable';
/** Draft (preview) kits can still change, so their images get a short cache and no immutable. */
export const DRAFT_CACHE = 'public, max-age=300';
const ERROR_CACHE = 'public, max-age=300';
const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'ETag, X-Robot-Kit, X-Robot-Kit-Status, X-Robot-Key, X-Mood-Fallback, X-Robot-Look, X-Look-Fallback',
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

export type ParsedImage = { id: string; ext: 'svg' | 'png'; kitName?: string; crop: Crop; size: number; model?: string; role?: string; mood?: string; group?: string[]; look?: string; seal: boolean; lookMode?: string };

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
  if ((model === undefined) !== (role === undefined)) return error(400, 'crew mode needs both model and role');
  if (model !== undefined && (model.length > MAX_ID_LENGTH || role!.length > MAX_ID_LENGTH)) return error(400, `model and role must be at most ${MAX_ID_LENGTH} characters`);

  const mood = q.get('mood') ?? undefined;
  let group: string[] | undefined;
  const rawGroup = q.get('group');
  if (rawGroup !== null) {
    if (model !== undefined) return error(400, 'group mode and crew mode cannot be combined');
    group = rawGroup.split(',').filter((g) => g !== '');
    if (group.length > MAX_GROUP) return error(400, `group takes at most ${MAX_GROUP} comma-separated ids`);
    if (group.some((g) => g.length > MAX_ID_LENGTH)) return error(400, `group ids must be at most ${MAX_ID_LENGTH} characters`);
  }
  // ?look= (style kits, v4): the caller picks the look from the agent's stats (archetypeFor in src/styles/archetypes.ts);
  // this service never reads stats, so a look is part of the URL and the image stays immutable. ?seal=1: TAP verified.
  return { id, ext: m[2] as 'svg' | 'png', kitName: q.get('kit') ?? undefined, crop, size, model, role, mood, group, look: q.get('look') ?? undefined, seal: q.get('seal') === '1', lookMode: q.get('lookMode') ?? undefined };
}

export async function handle(req: Request, ctx: ApiContext): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...BASE_HEADERS, 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' } });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed\n', { status: 405, headers: { ...BASE_HEADERS, Allow: 'GET, HEAD, OPTIONS' } });
  const url = new URL(req.url);
  const res = await route(req, url, ctx);
  if (ctx.preview) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

async function route(req: Request, url: URL, ctx: ApiContext): Promise<Response> {
  const SERVED = servedKits(ctx);
  const LATEST = SERVED[SERVED.length - 1] ?? DEFAULT_KIT;
  if (url.pathname === '/robots.txt') return new Response(ctx.preview ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\n', { headers: { ...BASE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  if (url.pathname === '/healthz') return json({ ok: true, commit: ctx.commit ?? 'dev', defaultKit: DEFAULT_KIT.name, uiKit: UI_KIT.name, kits: SERVED.map((k) => `${k.name}${k.status === 'draft' ? ' (draft)' : ''}`), ...(ctx.preview ? { preview: true } : {}) }, 'no-store');
  if (url.pathname === '/kits.json') {
    return json({
      default: DEFAULT_KIT.name, latest: LATEST.name, ui: UI_KIT.name,
      kits: SERVED.map((k) => ({
        name: k.name, status: k.status, released: k.released, counts: slotCounts(k), combinations: totalCombinations(k),
        ...(k.proportions ? { proportions: k.proportions.map((p) => p.id) } : {}),
        ...(k.style ? { style: k.style.id, base: k.base?.name, looks: [...LOOK_IDS], defaultLook: k.style.defaultLook } : {}),
        ...(k.extras ? { accessories: k.extras.accessories.map((a) => a.id), decals: k.extras.decals.map((d) => d.id), moods: k.extras.moods.map((m) => m.id) } : {}),
        groupMode: k.groupMode,
      })),
    });
  }

  const parsed = parseImageRequest(url);
  if (parsed === null) return error(404, 'not found: try /{id}.svg or /{id}.png');
  if (parsed instanceof Response) return parsed;

  const kit = parsed.kitName === undefined ? DEFAULT_KIT : getKit(parsed.kitName, { includeDrafts: !!ctx.serveDrafts });
  if (!kit) return error(404, `unknown kit "${parsed.kitName}" (available: ${SERVED.map((k) => k.name).join(', ')})`);
  // These are image URLs: an unknown ?mood= (or one on a kit without moods) must not break the avatar. It falls
  // back to the hashed mood, so the bytes (and ETag) are exactly the no-mood render, and says so in a header.
  let mood = parsed.mood, moodFallback: string | undefined;
  if (mood !== undefined && !kit.extras?.moods.some((m) => m.id === mood)) { moodFallback = mood; mood = undefined; }
  if (parsed.group && !kit.groupMode) return error(400, `kit ${kit.name} has no group mode`);

  // Same contract as ?mood=: an unknown ?look= (or any ?look= on a kit without looks) falls back to the default drawing
  // with a 200 and X-Look-Fallback. Kits without looks ignore ?seal= too, so v1-v3 bytes never depend on either.
  let look: LookId | undefined, lookFallback: string | undefined;
  if (parsed.look !== undefined) { if (kit.style && (LOOK_IDS as readonly string[]).includes(parsed.look)) look = parsed.look as LookId; else lookFallback = parsed.look; }
  // ?lookMode=hash is a PREVIEW-ONLY review switch (ctx.preview, the preview Worker's PREVIEW=1): it rolls the look per
  // robot as if kits/v4 style.lookMode were "hash". Production ignores it, so a prod URL never depends on it.
  const lookMode = ctx.preview && kit.style && parsed.lookMode === 'hash' ? 'hash' as const : undefined;
  const { svg, robot } = renderSvg({ kit, id: parsed.id, crop: parsed.crop, size: parsed.size, model: parsed.model, role: parsed.role, mood, group: parsed.group, look, seal: kit.style ? parsed.seal : undefined, lookMode });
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
  // the requested value, percent-encoded so any input is a valid header value, capped at 64 bytes
  if (moodFallback !== undefined) headers['X-Mood-Fallback'] = encodeURIComponent(moodFallback).slice(0, 64);
  if (lookFallback !== undefined) headers['X-Look-Fallback'] = encodeURIComponent(lookFallback).slice(0, 64);
  const drawn = lookFor(robot, look, lookMode);
  if (drawn) headers['X-Robot-Look'] = drawn + (parsed.seal ? '+seal' : '') + (lookMode && !look ? ' (hash roll)' : '');
  if (parsed.ext === 'svg') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
  const inm = req.headers.get('If-None-Match');
  if (inm && inm.split(',').map((s) => s.trim().replace(/^W\//, '')).includes(etag)) return new Response(null, { status: 304, headers });
  headers['Content-Length'] = String(body.byteLength);
  return new Response(req.method === 'HEAD' ? null : body, { status: 200, headers });
}
