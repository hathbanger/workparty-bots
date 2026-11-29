// API gate: routes, validation, headers, determinism, and the same resvg-wasm rasterizer the Worker ships.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { DRAFT_CACHE, IMMUTABLE, handle } from '../src/api';
import { DEFAULT_KIT, KITS, SERVED_KITS } from '../src/kits';
import { renderSvg } from '../src/render';

const require = createRequire(import.meta.url);
beforeAll(async () => { await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))); });
const rasterize = (svg: string, size: number) => new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } }).render().asPng();
const get = (path: string, init?: RequestInit) => handle(new Request(`https://bots.workparty.dev${path}`, init), { rasterize, commit: 'test' });
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());
const cacheFor = (k = DEFAULT_KIT) => (k.status === 'released' ? IMMUTABLE : DRAFT_CACHE);

describe('GET /{id}.svg', () => {
  it('returns the default-kit robot with image headers, CORS, ETag and the kit cache policy', async () => {
    const r = await get('/basquiat.svg');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/svg+xml');
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('cache-control')).toBe(cacheFor());
    expect(r.headers.get('etag')).toMatch(/^"[0-9a-f]{32}"$/);
    expect(r.headers.get('x-robot-kit')).toBe(DEFAULT_KIT.name);
    expect(r.headers.get('x-robot-kit-status')).toBe(DEFAULT_KIT.status);
    const body = await r.text();
    expect(body).toBe(renderSvg({ kit: DEFAULT_KIT, id: 'basquiat', crop: 'full', size: 256 }).svg);
  });
  it('is byte-identical across requests and has a stable ETag', async () => {
    const [a, b] = await Promise.all([get('/agent-42.svg'), get('/agent-42.svg')]);
    expect(await a.text()).toBe(await b.text());
    expect(a.headers.get('etag')).toBe(b.headers.get('etag'));
  });
  it('percent-decodes the id (unicode, spaces, slashes)', async () => {
    const id = '🤖 crew/42';
    const r = await get(`/${encodeURIComponent(id)}.svg`);
    expect(await r.text()).toBe(renderSvg({ kit: DEFAULT_KIT, id, crop: 'full', size: 256 }).svg);
  });
  it('honours size and crop', async () => {
    const r = await get('/x.svg?size=64&crop=avatar');
    const s = await r.text();
    expect(s).toMatch(/viewBox="44 0 168 168" width="64" height="64"/);
    const f = await (await get('/x.svg?crop=full')).text();
    expect(f).toMatch(/viewBox="0 0 256 256" width="256"/);
  });
  it('answers If-None-Match with 304', async () => {
    const etag = (await get('/q.svg')).headers.get('etag')!;
    const r = await get('/q.svg', { headers: { 'If-None-Match': etag } });
    expect(r.status).toBe(304);
    expect(await r.text()).toBe('');
  });
  it('supports HEAD and CORS preflight', async () => {
    const h = await get('/q.svg', { method: 'HEAD' });
    expect(h.status).toBe(200); expect(await h.text()).toBe('');
    const o = await get('/q.svg', { method: 'OPTIONS' });
    expect(o.status).toBe(204);
    expect(o.headers.get('access-control-allow-methods')).toContain('GET');
    expect((await get('/q.svg', { method: 'POST' })).status).toBe(405);
  });
});

describe('kits and crew mode', () => {
  it('?kit=vN pins the kit; every served kit answers, with its own cache policy', async () => {
    for (const k of SERVED_KITS) {
      const r = await get(`/andrew.svg?kit=${k.name}`);
      expect(r.status).toBe(200);
      expect(r.headers.get('x-robot-kit')).toBe(k.name);
      expect(r.headers.get('cache-control')).toBe(cacheFor(k));
      expect(await r.text()).toBe(renderSvg({ kit: k, id: 'andrew', crop: 'full', size: 256 }).svg);
    }
  });
  it('the default kit is the configured one: no ?kit= equals ?kit=<default>', async () => {
    expect(await (await get('/andrew.svg')).text()).toBe(await (await get(`/andrew.svg?kit=${DEFAULT_KIT.name}`)).text());
  });
  it('?kit=N is an alias for ?kit=vN', async () => {
    for (const k of SERVED_KITS) {
      const r = await get(`/andrew.svg?kit=${k.version}`);
      expect(r.headers.get('x-robot-kit')).toBe(k.name);
      expect(await r.text()).toBe(await (await get(`/andrew.svg?kit=${k.name}`)).text());
    }
  });
  it('unknown kits are 404', async () => {
    for (const k of ['v999', 'v0', '0', 'latest', 'V1', '01', '']) expect((await get(`/a.svg?kit=${k}`)).status, k).toBe(404);
    for (const k of KITS.filter((k) => !SERVED_KITS.includes(k))) expect((await get(`/a.svg?kit=${k.name}`)).status).toBe(404);
  });
  it('crew mode: same model shares head + colorway across roles; id is the member', async () => {
    const key = async (q: string) => (await get(`/m1.svg?${q}`)).headers.get('x-robot-key')!.split('.');
    const a = await key('model=atlas-large&role=designer'), b = await key('model=atlas-large&role=reviewer');
    expect(a[2]).toBe(b[2]); // head
    expect(a[5]).toBe(b[5]); // colorway
    expect((await get('/m1.svg?model=atlas-large')).status).toBe(400);
    expect((await get('/m1.svg?role=x')).status).toBe(400);
  });
});

describe('GET /{id}.png', () => {
  it('rasterizes with resvg-wasm at the requested size, deterministically', async () => {
    const a = await get('/datboi.png?size=64'), b = await get('/datboi.png?size=64');
    expect(a.status).toBe(200);
    expect(a.headers.get('content-type')).toBe('image/png');
    const x = await bytes(a), y = await bytes(b);
    expect(Array.from(x.slice(1, 4))).toEqual([0x50, 0x4e, 0x47]);
    const dv = new DataView(x.buffer, x.byteOffset);
    expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([64, 64]);
    expect(Buffer.from(x).equals(Buffer.from(y))).toBe(true);
    expect(a.headers.get('etag')).toBe(b.headers.get('etag'));
  });
  it('accepts every size from 32 to 512 at the edges and defaults to 256', async () => {
    for (const s of [32, 512]) {
      const dv = new DataView((await bytes(await get(`/e.png?size=${s}&crop=avatar`))).buffer);
      expect(dv.getUint32(16)).toBe(s);
    }
    expect(new DataView((await bytes(await get('/e.png'))).buffer).getUint32(16)).toBe(256);
  });
  it('rejects sizes outside 32..512 and junk with 400', async () => {
    for (const s of ['31', '513', '0', '-5', '64.5', 'abc', '1e3', '']) {
      const r = await get(`/e.png?size=${encodeURIComponent(s)}`);
      expect(r.status, s).toBe(400);
      expect(r.headers.get('content-type')).toMatch(/json/);
      expect(r.headers.get('access-control-allow-origin')).toBe('*');
    }
    expect((await get('/e.svg?size=9999')).status).toBe(400);
  });
});

describe('validation and other routes', () => {
  it('rejects bad crops, over-long ids and broken percent-encoding', async () => {
    expect((await get('/a.svg?crop=head')).status).toBe(400);
    expect((await get(`/${'a'.repeat(257)}.svg`)).status).toBe(400);
    expect((await get(`/${'a'.repeat(256)}.svg`)).status).toBe(200);
    expect((await get('/%E0%A4%A.svg')).status).toBe(400);
  });
  it('404s unknown paths and extensions', async () => {
    for (const p of ['/', '/a', '/a.gif', '/a.svg/x']) expect((await get(p)).status, p).toBe(404);
  });
  it('/kits.json lists served kits with counts, default and status', async () => {
    const j = await (await get('/kits.json')).json() as any;
    expect(j.default).toBe(DEFAULT_KIT.name);
    expect(j.kits.map((k: any) => k.name)).toEqual(SERVED_KITS.map((k) => k.name));
    expect(j.kits[0].counts.head).toBeGreaterThan(0);
    expect(j.kits[0]).toHaveProperty('status');
  });
  it('/healthz reports the commit', async () => {
    const r = await get('/healthz');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(((await r.json()) as any).commit).toBe('test');
  });
});

describe('kit v3 (draft): ?mood=, ?group= and the preview deployment', () => {
  const pv = (path: string, init?: RequestInit) => handle(new Request(`https://workparty-bots-preview.example${path}`, init), { rasterize, commit: 'test', serveDrafts: true, preview: true });
  const V3 = KITS.find((k) => k.name === 'v3')!;
  it('production (no serveDrafts) does not serve the draft kit: ?kit=3 is 404, the default stays v2', async () => {
    expect(V3.status).toBe('draft');
    expect((await get('/basquiat.svg?kit=3')).status).toBe(404);
    expect((await get('/basquiat.svg?kit=v3')).status).toBe(404);
    expect(DEFAULT_KIT.name).toBe('v2');
    expect((await get('/basquiat.svg')).headers.get('x-robot-kit')).toBe('v2');
    expect((await get('/healthz')).headers.get('x-robots-tag')).toBeNull();
  });
  it('a preview serves v3 for ?kit=3 with a short draft cache, keeps v2 as the default, and is noindex everywhere', async () => {
    const r = await pv('/basquiat.svg?kit=3');
    expect(r.status).toBe(200);
    expect(r.headers.get('x-robot-kit')).toBe('v3');
    expect(r.headers.get('x-robot-kit-status')).toBe('draft');
    expect(r.headers.get('cache-control')).toBe(DRAFT_CACHE);
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(await r.text()).toContain('data-kit="3"');
    const d = await pv('/basquiat.svg');
    expect(d.headers.get('x-robot-kit')).toBe('v2');
    expect(await d.text()).toBe(await (await get('/basquiat.svg')).text());
    const h = await (await pv('/healthz')).json() as any;
    expect(h.defaultKit).toBe('v2');
    expect(h.kits).toContain('v3 (draft)');
    expect(await (await pv('/robots.txt')).text()).toContain('Disallow: /');
    expect((await pv('/nope')).headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });
  it('?mood= overrides the hashed mood on v3', async () => {
    for (const m of V3.extras!.moods) {
      const r = await pv(`/datboi.svg?kit=3&mood=${m.id}`);
      expect(r.status, m.id).toBe(200);
      expect(r.headers.get('x-mood-fallback'), m.id).toBeNull();
      expect(r.headers.get('x-robot-key')!.endsWith(`.${m.id}`), m.id).toBe(true);
      expect(await r.text()).toBe(renderSvg({ kit: V3, id: 'datboi', crop: 'full', size: 256, mood: m.id }).svg);
    }
    expect((await pv('/datboi.png?kit=3&mood=smug&size=64')).headers.get('content-type')).toBe('image/png');
  });
  it('an unknown ?mood= never breaks the image: 200, the exact no-mood bytes and ETag, same cache policy, and X-Mood-Fallback', async () => {
    const cases: [string, string, string][] = [
      // [request suffix, no-mood suffix, expected header]
      ['?kit=3&mood=bogus', '?kit=3', 'bogus'],
      ['?kit=3&mood=BAD!', '?kit=3', 'BAD!'],
      ['?kit=3&mood=', '?kit=3', ''],
      ['?kit=3&mood=%F0%9F%A4%96%0Ax', '?kit=3', encodeURIComponent('🤖\nx')],
      ['?kit=3&mood=' + 'z'.repeat(300), '?kit=3', 'z'.repeat(64)],
      ['?kit=3&mood=bogus&crop=avatar&size=48', '?kit=3&crop=avatar&size=48', 'bogus'],
      ['?kit=3&mood=bogus&model=m&role=r', '?kit=3&model=m&role=r', 'bogus'],
      ['?kit=3&mood=bogus&group=a2,a3', '?kit=3&group=a2,a3', 'bogus'],
      // matching is exact and case-sensitive (basquiat's reference contract)
      ['?kit=3&mood=NEUTRAL', '?kit=3', 'NEUTRAL'],
      ['?kit=3&mood=%20smug', '?kit=3', encodeURIComponent(' smug')],
      ['?kit=3&mood=..%2Fetc', '?kit=3', encodeURIComponent('../etc')],
      ['?kit=3&mood=constructor', '?kit=3', 'constructor'],
      ['?kit=3&mood=__proto__', '?kit=3', '__proto__'],
      ['?kit=3&mood=7', '?kit=3', '7'],
      ['?mood=smug', '', 'smug'], // the default kit (v2) has no moods
      ['?kit=1&mood=smug', '?kit=1', 'smug'],
    ];
    for (const [q, base, hdr] of cases) for (const ext of ['svg', 'png']) {
      const r = await pv(`/datboi.${ext}${q}`), b = await pv(`/datboi.${ext}${base}`);
      expect(r.status, q).toBe(200);
      expect(r.headers.get('x-mood-fallback'), q).toBe(hdr);
      expect(b.headers.get('x-mood-fallback'), base).toBeNull();
      expect(await bytes(r), `${ext}${q}`).toEqual(await bytes(b));
      for (const h of ['etag', 'cache-control', 'content-type', 'x-robot-key', 'x-robot-kit']) expect(r.headers.get(h), `${h} ${q}`).toBe(b.headers.get(h));
    }
    // conditional requests still work on the fallback URL, with the no-mood ETag
    const etag = (await pv('/datboi.svg?kit=3')).headers.get('etag')!;
    const nm = await pv('/datboi.svg?kit=3&mood=bogus', { headers: { 'If-None-Match': etag } });
    expect(nm.status).toBe(304);
    expect(nm.headers.get('x-mood-fallback')).toBe('bogus');
    // production too, and the header is exposed to browsers
    const prod = await get('/basquiat.svg?mood=bogus');
    expect(prod.status).toBe(200);
    expect(await prod.text()).toBe(await (await get('/basquiat.svg')).text());
    expect(prod.headers.get('access-control-expose-headers')).toContain('X-Mood-Fallback');
  });
  it('?group= decorrelates mouths across the group on v3 (set semantics), and is 400 where unsupported', async () => {
    const ids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'];
    const mouths = await Promise.all(ids.map(async (id) => {
      const r = await pv(`/${id}.svg?kit=3&group=${ids.filter((x) => x !== id).join(',')}`);
      expect(r.status).toBe(200);
      return r.headers.get('x-robot-key')!.split('.')[3];
    }));
    expect(new Set(mouths).size).toBe(8);
    const a = await (await pv(`/a1.svg?kit=3&group=a2,a3`)).text(), b = await (await pv(`/a1.svg?kit=3&group=a3,a2,a3,a1`)).text();
    expect(a).toBe(b);
    expect((await get('/a1.svg?group=a2')).status).toBe(400);
    expect((await pv('/a1.svg?kit=3&group=a2&model=m&role=r')).status).toBe(400);
    expect((await pv(`/a1.svg?kit=3&group=${Array.from({ length: 65 }, (_, i) => `g${i}`).join(',')}`)).status).toBe(400);
  });
  it('/kits.json on the preview lists v3 modifiers', async () => {
    const j = await (await pv('/kits.json')).json() as any;
    const v3 = j.kits.find((k: any) => k.name === 'v3');
    expect(v3.status).toBe('draft');
    expect(v3.moods).toHaveLength(8);
    expect(v3.accessories).toHaveLength(11);
    expect(v3.proportions).toHaveLength(5);
    expect(j.default).toBe('v2');
  });
});

describe('kit v4 (draft, mob style + looks): preview only', () => {
  const pv = (path: string, init?: RequestInit) => handle(new Request(`https://workparty-bots-preview.example${path}`, init), { rasterize, commit: 'test', serveDrafts: true, preview: true });
  const V4 = KITS.find((k) => k.name === 'v4')!, V3 = KITS.find((k) => k.name === 'v3')!;
  it('production does not serve it: ?kit=4 is 404 and the default stays v2 (API and page)', async () => {
    expect(V4.status).toBe('draft');
    for (const q of ['?kit=4', '?kit=v4']) expect((await get(`/basquiat.svg${q}`)).status).toBe(404);
    expect((await get('/basquiat.png?kit=4')).status).toBe(404);
    const none = await get('/basquiat.svg');
    expect(none.headers.get('x-robot-kit')).toBe('v2');
    expect(await none.text()).toBe(renderSvg({ kit: KITS.find((k) => k.name === 'v2')!, id: 'basquiat', crop: 'full', size: 256 }).svg);
    const h = await (await get('/healthz')).json() as any;
    expect([h.defaultKit, h.uiKit]).toEqual(['v2', 'v2']);
  });
  it('the preview serves kit 4 in its default look (Plain) for ?kit=4 (svg and png, both crops), ?kit=3 is still v3, and no kit is still v2', async () => {
    for (const [q, crop, size] of [['', 'full', 256], ['&crop=avatar&size=96', 'avatar', 96]] as const) {
      const r = await pv(`/basquiat.svg?kit=4${q}`);
      expect(r.status).toBe(200);
      expect(r.headers.get('x-robot-kit')).toBe('v4');
      expect(r.headers.get('x-robot-kit-status')).toBe('draft');
      expect(r.headers.get('cache-control')).toBe(DRAFT_CACHE);
      expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      const svg = await r.text();
      expect(svg).toBe(renderSvg({ kit: V4, id: 'basquiat', crop, size }).svg);
      expect(svg).toMatch(/^<svg data-style="look-plain" [^>]*data-kit="4"/); // style.defaultLook = plain
      expect(r.headers.get('x-robot-look')).toBe('plain');
      const p = await pv(`/basquiat.png?kit=4${q}`);
      expect(p.status).toBe(200);
      expect(p.headers.get('content-type')).toBe('image/png');
      expect(await bytes(p)).toEqual(new Uint8Array(rasterize(svg, size)));
    }
    const three = await pv('/basquiat.svg?kit=3');
    expect(three.headers.get('x-robot-kit')).toBe('v3');
    expect(await three.text()).toBe(renderSvg({ kit: V3, id: 'basquiat', crop: 'full', size: 256 }).svg);
    const none = await pv('/basquiat.svg');
    expect(none.headers.get('x-robot-kit')).toBe('v2');
    expect(await none.text()).toBe(await (await get('/basquiat.svg')).text());
    expect(((await (await pv('/healthz')).json()) as any).kits).toContain('v4 (draft)');
  });
  it('kit v4 keeps the v3 robot key, ?mood= (the mob face follows it) and the mood fallback, crew mode and ETags', async () => {
    const r = await pv('/datboi.svg?kit=4');
    expect(r.headers.get('x-robot-key')).toBe((await pv('/datboi.svg?kit=3')).headers.get('x-robot-key'));
    const smug = await pv('/datboi.svg?kit=4&mood=smug');
    expect(await smug.text()).not.toBe(await r.clone().text());
    expect(smug.headers.get('x-mood-fallback')).toBeNull();
    const bogus = await pv('/datboi.svg?kit=4&mood=bogus');
    expect(bogus.status).toBe(200);
    expect(bogus.headers.get('x-mood-fallback')).toBe('bogus');
    expect(bogus.headers.get('etag')).toBe(r.headers.get('etag'));
    expect(await bogus.text()).toBe(await r.text());
    const crew = await pv('/agent-001.svg?kit=4&model=atlas-large&role=designer');
    expect(crew.status).toBe(200);
    expect(await crew.text()).toBe(renderSvg({ kit: V4, id: 'agent-001', crop: 'full', size: 256, model: 'atlas-large', role: 'designer' }).svg);
    expect((await pv('/datboi.svg?kit=4', { headers: { 'If-None-Match': r.headers.get('etag')! } })).status).toBe(304);
  });
  it('?look= picks one of the 8 looks (boss = the mob drawing), ?seal=1 adds the verified seal; both are in the URL, so caching stays per URL', async () => {
    for (const look of ['plain', 'rookie', 'drifter', 'official', 'grinder', 'ace', 'veteran', 'boss'] as const) for (const seal of [false, true]) {
      const r = await pv(`/datboi.svg?kit=4&look=${look}${seal ? '&seal=1' : ''}`);
      expect(r.status, look).toBe(200);
      expect(r.headers.get('x-robot-look')).toBe(look + (seal ? '+seal' : ''));
      expect(r.headers.get('x-look-fallback')).toBeNull();
      expect(await r.text()).toBe(renderSvg({ kit: V4, id: 'datboi', crop: 'full', size: 256, look, seal }).svg);
    }
    expect(await (await pv('/datboi.svg?kit=4&look=boss')).text()).toMatch(/^<svg data-style="mob"/);
    expect(await (await pv('/datboi.svg?kit=4&look=plain')).text()).toBe(await (await pv('/datboi.svg?kit=4')).text());
    expect((await pv('/datboi.png?kit=4&look=ace&seal=1&size=64&crop=avatar')).headers.get('content-type')).toBe('image/png');
    expect((await pv('/kits.json')).status).toBe(200);
    const k4 = ((await (await pv('/kits.json')).json()) as any).kits.find((k: any) => k.name === 'v4');
    expect([k4.style, k4.base, k4.defaultLook, k4.looks.length]).toEqual(['mob', 'v3', 'plain', 8]);
  });
  it('an unknown ?look= falls back to the default look (200, same bytes and ETag, X-Look-Fallback); other kits ignore ?look= and ?seal= byte for byte', async () => {
    const d = await pv('/datboi.svg?kit=4'), b = await pv('/datboi.svg?kit=4&look=gangster');
    expect(b.status).toBe(200);
    expect(b.headers.get('x-look-fallback')).toBe('gangster');
    expect(b.headers.get('etag')).toBe(d.headers.get('etag'));
    expect(await b.text()).toBe(await d.text());
    for (const [k, q] of [['3', '&look=boss&seal=1'], ['2', '&look=ace'], ['1', '&seal=1']]) {
      const plain = await pv(`/datboi.svg?kit=${k}`), withLook = await pv(`/datboi.svg?kit=${k}${q}`);
      expect(await withLook.text()).toBe(await plain.text());
      expect(withLook.headers.get('etag')).toBe(plain.headers.get('etag'));
      expect(withLook.headers.get('x-robot-look')).toBeNull();
    }
    const prod = await get('/basquiat.svg?look=boss&seal=1');
    expect(await prod.text()).toBe(await (await get('/basquiat.svg')).text());
    expect(prod.headers.get('x-look-fallback')).toBe('boss');
  });
});
