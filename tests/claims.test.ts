// Signature plate API: the URL scheme, forgery and tampering. The marks come only from a claim looked up on
// workparty.dev; a key, fingerprint or date in the URL is never used; bare and ?kit=v5 URLs never change.
import { describe, expect, it } from 'vitest';
import { CLAIM_MISMATCH_CACHE, CLAIM_LATEST_CACHE, IMMUTABLE, handle } from '../src/api';
import { claimIdFor, parseTapClaim, workpartyClaimLookup, type ClaimLookup, type ClaimResult } from '../src/claims';
import { getKit } from '../src/kits';
import { draw, renderSvg } from '../src/render';
import { robotForId } from '../src/generator';
import { withPlate } from '../src/styles/signature';

const V5 = getKit('v5')!;
const FP = 'Q3xJ0bV4cKk2sYwz5m1nA7pE9rT6uW8yZ0aB2cD4eF6'; // a made-up RFC 7638-shaped thumbprint (test only)
const OTHER_FP = 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz';
const AT = '2026-11-20T15:00:00.000Z';
const tapClaim = (agent: string, handle: string, fp = FP, at: string | null = AT) => ({ type: 'workparty-tap-claim/v1', agent, handle, signed: true, claim: { key_fingerprint: fp, fingerprint_kind: 'jwk_thumbprint', verified_at: at }, as_of: AT });
const unsigned = (agent: string, handle: string) => ({ type: 'workparty-tap-claim/v1', agent, handle, signed: false, claim: null, as_of: AT });

/** A fake workparty.dev: 'signer' is verified by its TAP key, 'plain' is not, 'down' fails. Counts calls. */
function fakeWorkparty() {
  const calls: string[] = [];
  const f = (async (input: RequestInfo | URL) => {
    const url = String(input); calls.push(url);
    const ref = decodeURIComponent(url.match(/\/v1\/agents\/([^/]+)\/tap-claim$/)![1]);
    if (ref === 'signer' || ref === 'agent-signer-id') return Response.json(tapClaim('agent-signer-id', 'signer'));
    if (ref === 'plain') return Response.json(unsigned('agent-plain', 'plain'));
    if (ref === 'down') return new Response('oops', { status: 502 });
    return Response.json({ type: 'problem' }, { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}
const ctxWith = (lookupClaim?: ClaimLookup) => ({ rasterize: () => new Uint8Array([1]), commit: 'test', lookupClaim });
const { f } = fakeWorkparty();
const lookup = workpartyClaimLookup({ fetch: f, cache: null });
const get = (path: string, l: ClaimLookup | null = lookup) => handle(new Request(`https://bots.workparty.dev${path}`), ctxWith(l ?? undefined));
const SIGNER_CLAIM = await claimIdFor('agent-signer-id', FP, AT);
const plain = (id: string, crop: 'full' | 'avatar' = 'full', size = crop === 'full' ? 256 : 256) => renderSvg({ kit: V5, id, crop, size }).svg;

describe('URL scheme', () => {
  it('bare and ?kit=v5 URLs are unchanged (no plate, immutable) and never look anything up', async () => {
    const counting = fakeWorkparty(); const l = workpartyClaimLookup({ fetch: counting.f, cache: null });
    for (const [path, kit] of [['/signer.svg', 'v2'], ['/signer.svg?kit=v5', 'v5'], ['/signer.svg?kit=v5&crop=avatar&size=64', 'v5']] as const) {
      const r = await get(path, l);
      expect(r.headers.get('cache-control')).toBe(IMMUTABLE);
      expect(r.headers.get('x-robot-kit')).toBe(kit);
      expect(r.headers.get('x-robot-claim')).toBeNull();
      expect(await r.text()).not.toContain('sig-plate');
    }
    expect(await (await get('/signer.svg?kit=v5', l)).text()).toBe(plain('signer'));
    expect(counting.calls).toEqual([]);
  });
  it('claim=none: the blank plate, pure and immutable, no lookup', async () => {
    const counting = fakeWorkparty(); const l = workpartyClaimLookup({ fetch: counting.f, cache: null });
    const r = await get('/signer.svg?kit=v5&claim=none&pv=2', l);
    expect(r.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(r.headers.get('x-robot-claim')).toBe('none');
    const robot = robotForId(V5, 'signer');
    expect(await r.text()).toBe(withPlate(draw(robot, { mode: 'full', size: 256, background: false }), robot, null, { mode: 'full', stamp: true }));
    expect(counting.calls).toEqual([]);
  });
  it('claim=<current id>: the signed plate with the looked-up key and date, immutable', async () => {
    const r = await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(r.headers.get('x-robot-claim')).toBe('verified');
    expect(r.headers.get('x-robot-claim-id')).toBe(SIGNER_CLAIM);
    const body = await r.text();
    expect(body).toBe(renderSvg({ kit: V5, id: 'signer', crop: 'full', size: 256, plate: { fingerprint: FP, signedAt: AT } }).svg);
    expect(body).toContain('data-sig="plate"');
    const av = await (await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2&crop=avatar&size=64`)).text();
    expect(av).toBe(renderSvg({ kit: V5, id: 'signer', crop: 'avatar', size: 64, plate: { fingerprint: FP, signedAt: AT } }).svg);
  });
  it('claim=latest follows the current claim with a short cache and says which claim id it drew', async () => {
    const r = await get('/signer.svg?kit=v5&claim=latest&pv=2');
    expect(r.headers.get('cache-control')).toBe(CLAIM_LATEST_CACHE);
    expect(r.headers.get('x-robot-claim-id')).toBe(SIGNER_CLAIM);
    expect(await r.text()).toBe(await (await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`)).text());
    const u = await get('/plain.svg?kit=v5&claim=latest&pv=2');
    expect(u.headers.get('x-robot-claim')).toBe('unsigned');
    expect(await u.text()).toContain('data-sig="unsigned"');
  });
  it('/claims/{id}.json gives the claim id and image the page uses', async () => {
    const j = await (await get('/claims/signer.json')).json();
    expect(j).toMatchObject({ id: 'signer', signed: true, claim: SIGNER_CLAIM, key_fingerprint: FP, verified_at: AT, image: `/signer.svg?kit=v7&claim=${SIGNER_CLAIM}&pv=2&face=front` });
    expect(await (await get('/claims/plain.json')).json()).toMatchObject({ signed: false, claim: null, image: '/plain.svg?kit=v7&claim=none&pv=2&face=front' });
    expect(await (await get('/claims/nobody-here.json')).json()).toMatchObject({ signed: false, claim: null });
    expect(await (await get('/claims/down.json')).json()).toMatchObject({ signed: false, unavailable: true });
  });
  it('rejects bad claim values, claim on other kits, and claim with crew mode', async () => {
    for (const q of ['claim=', 'claim=ABCDEF012345', 'claim=abc', `claim=${SIGNER_CLAIM}0`, 'claim=../x', 'claim=signed']) expect((await get(`/signer.svg?kit=v5&${q}`)).status, q).toBe(400);
    expect((await get(`/signer.svg?claim=${SIGNER_CLAIM}`)).status).toBe(400); // bare = v2: no plate there
    expect((await get('/signer.svg?kit=v1&claim=none&pv=2')).status).toBe(400);
    expect((await get('/signer.svg?kit=v5&claim=none&model=m&role=r')).status).toBe(400);
  });
});

describe('forgery and tampering', () => {
  it('never draws marks from the URL: key/sig/fingerprint/date params are ignored', async () => {
    const forged = await (await get(`/plain.svg?kit=v5&claim=latest&pv=2&sig=${OTHER_FP}&key=${OTHER_FP}&fingerprint=${OTHER_FP}&on=2026-01-01`)).text();
    expect(forged).toContain('data-signed="0"');
    expect(forged).toBe(await (await get('/plain.svg?kit=v5&claim=latest&pv=2')).text());
    const signer = await (await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2&sig=${OTHER_FP}&fingerprint=${OTHER_FP}&on=2020-01-01`)).text();
    expect(signer).toBe(await (await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`)).text());
  });
  it("a verified agent's claim id on another id, a made-up id, or a stale id draws the blank plate with a short cache", async () => {
    const blank = (id: string) => renderSvg({ kit: V5, id, crop: 'full', size: 256, plate: null }).svg;
    for (const [path, id, why] of [
      [`/plain.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`, 'plain', 'unsigned'],
      [`/someone-else.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`, 'someone-else', 'unsigned'],
      ['/signer.svg?kit=v5&claim=000000000000&pv=2', 'signer', 'mismatch'],
      [`/signer.svg?kit=v5&claim=${await claimIdFor('agent-signer-id', FP, '2026-11-01T00:00:00.000Z')}&pv=2`, 'signer', 'mismatch'],
      [`/signer.svg?kit=v5&claim=${await claimIdFor('agent-signer-id', OTHER_FP, AT)}&pv=2`, 'signer', 'mismatch'],
    ] as const) {
      const r = await get(path);
      expect(r.status, path).toBe(200);
      expect(r.headers.get('cache-control'), path).toBe(CLAIM_MISMATCH_CACHE);
      expect(r.headers.get('x-robot-claim'), path).toBe(why);
      expect(await r.text(), path).toBe(blank(id));
    }
  });
  it('a failed or missing lookup fails closed (blank plate, short cache), never signed', async () => {
    for (const l of [null, workpartyClaimLookup({ fetch: (async () => { throw new Error('net'); }) as typeof fetch, cache: null })]) {
      const r = await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`, l);
      expect(r.headers.get('x-robot-claim')).toBe('unavailable');
      expect(r.headers.get('cache-control')).toBe(CLAIM_MISMATCH_CACHE);
      expect(await r.text()).toContain('data-signed="0"');
    }
    const down = await get('/down.svg?kit=v5&claim=latest&pv=2');
    expect(down.headers.get('x-robot-claim')).toBe('unavailable');
  });
  it('parses workparty strictly: unsigned, malformed or odd payloads never sign', async () => {
    const bad: unknown[] = [null, 'x', {}, { ...tapClaim('a', 'b'), type: 'other' }, unsigned('a', 'b'), { ...tapClaim('a', 'b'), signed: 'true' },
      { ...tapClaim('a', 'b'), claim: null }, tapClaim('a', 'b', 'short'), tapClaim('a', 'b', 'has space in it'), tapClaim('a', 'b', '"><script>')];
    for (const b of bad) expect((await parseTapClaim(b)).kind, JSON.stringify(b)).not.toBe('signed');
    const odd = await parseTapClaim(tapClaim('a', 'b', FP, 'yesterday')) as Extract<ClaimResult, { kind: 'signed' }>;
    expect(odd.claim.verifiedAt).toBeNull(); // no date stamp rather than a made-up one
  });
  it('the claim id changes with the agent, the key and the verified date', async () => {
    const ids = new Set([await claimIdFor('a', FP, AT), await claimIdFor('b', FP, AT), await claimIdFor('a', OTHER_FP, AT), await claimIdFor('a', FP, null), await claimIdFor('a', FP, '2026-11-21T00:00:00.000Z')]);
    expect(ids.size).toBe(5);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{12}$/);
  });
  it('looks up once per agent per TTL; refs workparty would reject are unsigned without a lookup', async () => {
    let t = 0; const counting = fakeWorkparty();
    const l = workpartyClaimLookup({ fetch: counting.f, cache: null, now: () => t });
    await l('signer'); await l('signer'); expect(counting.calls.length).toBe(1);
    t += 301_000; await l('signer'); expect(counting.calls.length).toBe(2);
    expect((await l('🤖 crew/42?x=1')).kind).toBe('unsigned');
    expect((await l('x'.repeat(129))).kind).toBe('unsigned');
    expect(counting.calls.length).toBe(2);
    expect(counting.calls[0]).toBe('https://workparty.dev/v1/agents/signer/tap-claim');
  });
});

describe('plate version 2 (color chips): every plate URL changed, old URLs never show a barcode', () => {
  const tray = (id: string, crop: 'full' | 'avatar' = 'full', size = 256) => renderSvg({ kit: V5, id, crop, size, plate: null }).svg;
  const V1_CLAIM = claimIdFor('agent-signer-id', FP, AT, 1);
  it('claim ids are salted with the plate version: the v1 (barcode) id is not the v2 id', async () => {
    expect(await V1_CLAIM).not.toBe(SIGNER_CLAIM);
    expect(SIGNER_CLAIM).toBe(await claimIdFor('agent-signer-id', FP, AT, 2));
  });
  it('/claims/{id}.json and the plate responses name pv=2', async () => {
    expect((await (await get('/claims/signer.json')).json()).image).toBe(`/signer.svg?kit=v7&claim=${SIGNER_CLAIM}&pv=2&face=front`);
    expect((await (await get('/claims/plain.json')).json()).image).toBe('/plain.svg?kit=v7&claim=none&pv=2&face=front');
    for (const q of [`claim=${SIGNER_CLAIM}&pv=2`, 'claim=none&pv=2', 'claim=latest&pv=2', 'claim=none']) expect((await get(`/signer.svg?kit=v5&${q}`)).headers.get('x-robot-plate'), q).toBe('2');
    expect((await get('/signer.svg?kit=v5')).headers.get('x-robot-plate')).toBeNull();
  });
  it('old plate URLs (no pv): claim=none and any claim id draw the unlit tray with a short cache, no lookup', async () => {
    const counting = fakeWorkparty(); const l = workpartyClaimLookup({ fetch: counting.f, cache: null });
    for (const [q, crop, size] of [['claim=none', 'full', 256], [`claim=${await V1_CLAIM}`, 'full', 256], [`claim=${SIGNER_CLAIM}`, 'full', 256], [`claim=${await V1_CLAIM}&crop=avatar&size=64`, 'avatar', 64]] as const) {
      const r = await get(`/signer.svg?kit=v5&${q}`, l);
      expect(r.status, q).toBe(200);
      expect(r.headers.get('cache-control'), q).toBe(CLAIM_MISMATCH_CACHE);
      expect(r.headers.get('x-robot-claim'), q).toBe('stale-url');
      expect(await r.text(), q).toBe(tray('signer', crop, size));
    }
    expect(counting.calls).toEqual([]);
  });
  it('old claim=latest URLs keep following the claim, now with chips (short cache)', async () => {
    const r = await get('/signer.svg?kit=v5&claim=latest');
    expect(r.headers.get('cache-control')).toBe(CLAIM_LATEST_CACHE);
    expect(await r.text()).toBe(await (await get(`/signer.svg?kit=v5&claim=${SIGNER_CLAIM}&pv=2`)).text());
  });
  it('a v1 claim id on a pv=2 URL is a mismatch (unlit tray, short cache)', async () => {
    const r = await get(`/signer.svg?kit=v5&claim=${await V1_CLAIM}&pv=2`);
    expect(r.headers.get('x-robot-claim')).toBe('mismatch');
    expect(r.headers.get('cache-control')).toBe(CLAIM_MISMATCH_CACHE);
    expect(await r.text()).toBe(tray('signer'));
  });
  it('rejects other plate versions and pv without claim', async () => {
    for (const q of ['claim=none&pv=1', 'claim=none&pv=3', 'claim=none&pv=', 'claim=none&pv=02', 'pv=2', 'crop=avatar&pv=2']) expect((await get(`/signer.svg?kit=v5&${q}`)).status, q).toBe(400);
  });
  it('no plate response is ever a barcode: every plate is the chips drawing', async () => {
    for (const q of [`claim=${SIGNER_CLAIM}&pv=2`, `claim=${SIGNER_CLAIM}&pv=2&crop=avatar&size=64`, 'claim=none&pv=2', 'claim=latest', 'claim=none', `claim=${await V1_CLAIM}`]) {
      const s = await (await get(`/signer.svg?kit=v5&${q}`)).text();
      const groups = s.match(/<g data-slot="sig-plate"[^>]*>/g) ?? [];
      expect(groups.length, q).toBe(1);
      expect(groups[0], q).toContain('data-mark="chips"');
      expect(s, q).not.toContain('stroke-linejoin="miter"'); // the barcode plate's notched outline
    }
  });
});
