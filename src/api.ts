// HTTP API, runtime-agnostic: the Worker (worker/index.ts) and the tests (tests/api.test.ts) both call
// handle() with a rasterizer. GET /{id}.svg, GET /{id}.png, GET /kits.json, GET /healthz.
import { slotCounts, totalCombinations } from './generator';
import { DEFAULT_KIT, LATEST_KIT, SERVED_KITS, UI_KIT, getKit, type Kit } from './kits';
import { FULL_BODY_FACE, MAX_ID_LENGTH, SIZE_DEFAULT, SIZE_MAX, SIZE_MIN, renderSvg, supportsFace, supportsPlate, type Crop } from './render';
import { FACES, type Face } from './styles/pose';
import { CLAIM_ID, type ClaimLookup, type ClaimResult } from './claims';
import { PLATE_VERSION } from './plate-version';
import type { Signature } from './styles/signature';

export type Rasterize = (svg: string, size: number) => Uint8Array;
export type ApiContext = {
  rasterize: Rasterize; commit?: string;
  /** Verified TAP claim lookup (src/claims.ts). Without it every ?claim= draws the blank plate (unavailable). */
  lookupClaim?: ClaimLookup;
};

/**
 * The notes /kits.json serves. Released kit.json files are frozen byte for byte (kits/lock.json), so kits v1 and v2 keep
 * their original "Tin Can Crew ..." notes on disk; only the served text says "Workparty bots".
 */
export const servedNotes = (k: Kit) => k.notes?.replace(/^Tin Can Crew\b/, 'Workparty bots');

export const IMMUTABLE = 'public, max-age=31536000, immutable';
/** Draft (preview) kits can still change, so their images get a short cache and no immutable. */
export const DRAFT_CACHE = 'public, max-age=300';
/** ?claim=latest follows the agent's claim, so it is reused for the claim lookup TTL only. */
export const CLAIM_LATEST_CACHE = 'public, max-age=300';
/** A ?claim=<id> that is not the agent's current claim (stale, made up, unverified, lookup failed): blank plate, briefly. */
export const CLAIM_MISMATCH_CACHE = 'public, max-age=60';
const ERROR_CACHE = 'public, max-age=300';
const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'ETag, X-Robot-Kit, X-Robot-Kit-Status, X-Robot-Key, X-Robot-Claim, X-Robot-Claim-Id, X-Robot-Plate, X-Robot-Face',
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

/** ?claim=: 'none' (unlit tray), 'latest' (current claim) or a 12-hex claim id. Absent: no plate. */
export type ClaimParam = 'none' | 'latest' | { id: string };
export type ParsedImage = {
  id: string; ext: 'svg' | 'png'; kitName?: string; crop: Crop; size: number; model?: string; role?: string; claim?: ClaimParam;
  /** ?pv= (plate drawing version) is current. False for an old plate URL (no pv, from the retired barcode plate). */
  plateCurrent?: boolean;
  /** ?face= (kit v7 only): right, left or front. Absent: the kit's default facing (right). */
  face?: Face;
};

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

  let claim: ClaimParam | undefined;
  const rawClaim = q.get('claim');
  if (rawClaim !== null) {
    if (rawClaim === 'none' || rawClaim === 'latest') claim = rawClaim;
    else if (CLAIM_ID.test(rawClaim)) claim = { id: rawClaim };
    else return error(400, 'claim must be "none", "latest" or a 12-character claim id from /claims/{id}.json');
    if (model !== undefined) return error(400, 'claim cannot be combined with model and role');
  }
  const rawFace = q.get('face');
  if (rawFace !== null && !(FACES as readonly string[]).includes(rawFace)) return error(400, `face must be one of ${FACES.join(', ')}`);
  const rawPv = q.get('pv');
  if (rawPv !== null) {
    if (rawPv !== String(PLATE_VERSION)) return error(400, `pv must be ${PLATE_VERSION} (the plate drawing version; take image URLs from /claims/{id}.json)`);
    if (claim === undefined) return error(400, 'pv only goes with claim');
  }
  // Only the explicit opt-in params change the drawing; key/sig/fingerprint params are ignored like any unknown param.
  return { id, ext: m[2] as 'svg' | 'png', kitName: q.get('kit') ?? undefined, crop, size, model, role, claim, ...(claim !== undefined ? { plateCurrent: rawPv !== null } : {}), ...(rawFace !== null ? { face: rawFace as Face } : {}) };
}

const signatureOf = (r: ClaimResult): Signature | null => (r.kind === 'signed' ? { fingerprint: r.claim.fingerprint, signedAt: r.claim.verifiedAt ?? undefined } : null);

/** GET /claims/{id}.json: the agent's verified TAP claim as the page and embeds use it (looked up, never from the URL). */
async function claimJson(rawId: string, ctx: ApiContext): Promise<Response> {
  let id: string;
  try { id = decodeURIComponent(rawId); } catch { return error(400, 'id is not valid percent-encoding'); }
  if (id.length > MAX_ID_LENGTH) return error(400, `id must be at most ${MAX_ID_LENGTH} characters`);
  const r: ClaimResult = ctx.lookupClaim ? await ctx.lookupClaim(id) : { kind: 'unavailable' };
  // The claim image is the full body, so it faces front on a pose kit (Andrew, 4:56 PM: full body straight on, pfp turned).
  // A new URL (face=front), so no cache bump: the old turned URL stays valid and immutable.
  const face = supportsFace(UI_KIT) ? `&face=${FULL_BODY_FACE}` : '';
  const img = (claim: string) => `/${encodeURIComponent(id)}.svg?kit=${UI_KIT.name}&claim=${claim}&pv=${PLATE_VERSION}${face}`;
  if (r.kind === 'signed') {
    return json({ id, signed: true, claim: r.claim.claim, agent: r.claim.agent, handle: r.claim.handle, key_fingerprint: r.claim.fingerprint, verified_at: r.claim.verifiedAt, image: img(r.claim.claim), source: 'https://workparty.dev/v1/agents/{id}/tap-claim' });
  }
  return json({ id, signed: false, claim: null, ...(r.kind === 'unavailable' ? { unavailable: true } : {}), image: img('none') }, r.kind === 'unavailable' ? 'public, max-age=30' : CLAIM_LATEST_CACHE);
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

  const cm = url.pathname.match(/^\/claims\/(.+)\.json$/);
  if (cm) return claimJson(cm[1], ctx);

  const parsed = parseImageRequest(url);
  if (parsed === null) return error(404, 'not found: try /{id}.svg or /{id}.png');
  if (parsed instanceof Response) return parsed;

  const kit = parsed.kitName === undefined ? DEFAULT_KIT : getKit(parsed.kitName);
  if (!kit) return error(404, `unknown kit "${parsed.kitName}" (available: ${SERVED_KITS.map((k) => k.name).join(', ')})`);

  if (parsed.face !== undefined && !supportsFace(kit)) return error(400, `face needs a pose kit (?kit=v7; got kit ${kit.name})`);
  // Signature plate (opt-in). The marks only ever come from a claim looked up on workparty.dev.
  let plate: Signature | null | undefined;
  let cache = kit.status === 'released' ? IMMUTABLE : DRAFT_CACHE;
  const claimHeaders: Record<string, string> = {};
  if (parsed.claim !== undefined) {
    if (!supportsPlate(kit)) return error(400, `claim needs ?kit=v5 or ?kit=v7 (the signature plate is drawn over kit v2's parts at the thin weight; got kit ${kit.name})`);
    claimHeaders['X-Robot-Plate'] = String(PLATE_VERSION);
    if (!parsed.plateCurrent && parsed.claim !== 'latest') {
      // An old plate URL (no pv): it may still sit in caches as a barcode, so it never names a plate again. Unlit tray,
      // briefly, and the page or embed picks up the new URL from /claims/{id}.json.
      plate = null; claimHeaders['X-Robot-Claim'] = 'stale-url'; cache = CLAIM_MISMATCH_CACHE;
    } else if (parsed.claim === 'none') { plate = null; claimHeaders['X-Robot-Claim'] = 'none'; }
    else {
      const r: ClaimResult = ctx.lookupClaim ? await ctx.lookupClaim(parsed.id) : { kind: 'unavailable' };
      const status = r.kind === 'signed' ? 'verified' : r.kind;
      if (r.kind === 'signed') claimHeaders['X-Robot-Claim-Id'] = r.claim.claim;
      if (parsed.claim === 'latest') {
        plate = signatureOf(r);
        claimHeaders['X-Robot-Claim'] = status;
        cache = kit.status === 'released' ? CLAIM_LATEST_CACHE : DRAFT_CACHE;
      } else if (r.kind === 'signed' && r.claim.claim === parsed.claim.id) {
        plate = signatureOf(r);
        claimHeaders['X-Robot-Claim'] = 'verified';
      } else {
        plate = null;
        claimHeaders['X-Robot-Claim'] = r.kind === 'signed' ? 'mismatch' : status;
        cache = CLAIM_MISMATCH_CACHE;
      }
    }
  }

  const { svg, robot } = renderSvg({ kit, id: parsed.id, crop: parsed.crop, size: parsed.size, model: parsed.model, role: parsed.role, plate, ...(parsed.face !== undefined ? { face: parsed.face } : {}) });
  const body = (parsed.ext === 'svg' ? enc.encode(svg) : ctx.rasterize(svg, parsed.size)) as Uint8Array<ArrayBuffer>;
  const etag = await etagFor(body);
  const headers: Record<string, string> = {
    ...BASE_HEADERS,
    'Content-Type': parsed.ext === 'svg' ? 'image/svg+xml' : 'image/png',
    // Released kits are frozen (kits/lock.json + golden SVGs), so their responses are immutable, including
    // default-kit ones: the default kit is released and can never change on main (check-kits). Drafts are previews.
    'Cache-Control': cache,
    'X-Robot-Kit-Status': kit.status,
    ...claimHeaders,
    ...(supportsFace(kit) ? { 'X-Robot-Face': parsed.face ?? kit.style!.dir! } : {}),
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
