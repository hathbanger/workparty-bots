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
