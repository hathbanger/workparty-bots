// Verified TAP claims for the signature chest plate. The image service never trusts a key, fingerprint or date from a
// URL: it looks the agent up on workparty.dev (GET /v1/agents/{id}/tap-claim, hathbanger/workparty), which says
// signed=true only for an agent verified through its own TAP key (never wallet credit), and caches the answer.
//
// URL scheme (opt-in; bare /<id>.svg and ?kit=v5 URLs never change). Every plate URL carries the plate drawing version
// pv=PLATE_VERSION (src/plate-version.ts), currently 2 (color chips):
//   ?kit=v5&claim=none&pv=2     the unlit tray (unsigned). Pure, so immutable.
//   ?kit=v5&claim=<12 hex>&pv=2 the signed plate when <12 hex> is the agent's current claim id (claimIdFor below), so the
//                               URL is tied to the exact key, verified date and plate version and can be cached
//                               immutable. Anything else (a stale or made-up id, an unverified agent, a failed lookup)
//                               draws the unlit tray with a short cache. A forged plate is impossible: the marks come
//                               only from the looked-up claim.
//   ?kit=v5&claim=latest&pv=2   whatever the agent's claim is now, short cache, for embeds that follow the claim.
// Old plate URLs (no pv, from the v1 barcode plate) never get a barcode again: claim=latest follows the claim as before
// (now drawn with chips), and claim=none or claim=<old id> draw the unlit tray with a short cache (X-Robot-Claim: stale-url).
import { PLATE_VERSION } from './plate-version';

export const WORKPARTY_ORIGIN = 'https://workparty.dev';
/** How long a looked-up claim (signed or unsigned) is reused, in seconds. */
export const CLAIM_TTL = 300;
/** A failed lookup is retried sooner. */
export const CLAIM_RETRY_TTL = 30;
export const CLAIM_LOOKUP_TIMEOUT_MS = 1500;
export const CLAIM_ID = /^[0-9a-f]{12}$/;
/** Agent refs workparty.dev accepts (id, handle or alias). Anything else is unsigned without a lookup. */
export const AGENT_REF = /^[A-Za-z0-9._-]{1,128}$/;

export type VerifiedClaim = { agent: string; handle: string; fingerprint: string; verifiedAt: string | null; claim: string };
export type ClaimResult = { kind: 'signed'; claim: VerifiedClaim } | { kind: 'unsigned' } | { kind: 'unavailable' };
export type ClaimLookup = (ref: string) => Promise<ClaimResult>;

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
/** The claim id in the URL: the first 12 hex of sha256('wp-claim/v<PLATE_VERSION>/' + agent + '/' + fingerprint + '/' +
 *  verified_at). A new key, a new verified date, another agent or a new plate drawing gives a new id (and a new image
 *  URL). v1 ids (the barcode plate) never match again. */
export async function claimIdFor(agent: string, fingerprint: string, verifiedAt: string | null, plateVersion = PLATE_VERSION): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`wp-claim/v${plateVersion}/${agent}/${fingerprint}/${verifiedAt ?? ''}`));
  return hex(d).slice(0, 12);
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const FP = /^[A-Za-z0-9_-]{8,200}$/;
/** Strictly parse workparty's tap-claim JSON. Anything unexpected is unsigned (fail closed). */
export async function parseTapClaim(raw: unknown): Promise<ClaimResult> {
  if (!raw || typeof raw !== 'object') return { kind: 'unavailable' };
  const r = raw as Record<string, unknown>;
  if (r.type !== 'workparty-tap-claim/v1' || typeof r.agent !== 'string' || typeof r.handle !== 'string') return { kind: 'unavailable' };
  if (r.signed !== true) return { kind: 'unsigned' };
  const c = r.claim as Record<string, unknown> | null;
  if (!c || typeof c.key_fingerprint !== 'string' || !FP.test(c.key_fingerprint)) return { kind: 'unsigned' };
  const verifiedAt = typeof c.verified_at === 'string' && ISO.test(c.verified_at) && Number.isFinite(Date.parse(c.verified_at)) ? new Date(c.verified_at).toISOString() : null;
  const fingerprint = c.key_fingerprint;
  return { kind: 'signed', claim: { agent: r.agent, handle: r.handle, fingerprint, verifiedAt, claim: await claimIdFor(r.agent, fingerprint, verifiedAt) } };
}

type Memo = { at: number; ttl: number; result: ClaimResult };
/**
 * The Worker's lookup: one GET to workparty.dev per agent per CLAIM_TTL, memoized in the isolate and (on a zone with a
 * cache, i.e. the custom domain) in the Cache API. Never throws.
 */
export function workpartyClaimLookup(opts: { fetch?: typeof fetch; origin?: string; cache?: Cache | null; now?: () => number } = {}): ClaimLookup {
  const doFetch = opts.fetch ?? fetch, origin = opts.origin ?? WORKPARTY_ORIGIN, now = opts.now ?? Date.now;
  const memo = new Map<string, Memo>();
  return async (ref) => {
    if (!AGENT_REF.test(ref)) return { kind: 'unsigned' };
    const hit = memo.get(ref);
    if (hit && now() - hit.at < hit.ttl * 1000) return hit.result;
    const key = `${origin}/v1/agents/${encodeURIComponent(ref)}/tap-claim`;
    let result: ClaimResult = { kind: 'unavailable' };
    try {
      const cached = opts.cache ? await opts.cache.match(key).catch(() => undefined) : undefined;
      const res = cached ?? await doFetch(key, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(CLAIM_LOOKUP_TIMEOUT_MS) });
      if (res.status === 404) result = { kind: 'unsigned' };
      else if (res.ok) {
        result = await parseTapClaim(await res.clone().json());
        if (!cached && opts.cache && result.kind !== 'unavailable') {
          const body = await res.text();
          await opts.cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CLAIM_TTL}` } })).catch(() => {});
        }
      }
    } catch { result = { kind: 'unavailable' }; }
    if (memo.size > 2000) memo.clear();
    memo.set(ref, { at: now(), ttl: result.kind === 'unavailable' ? CLAIM_RETRY_TTL : CLAIM_TTL, result });
    return result;
  };
}
