// Kit v4 hash-roll mode (style.lookMode = "hash"; OFF by default, basquiat 2026-11-29 10:35 MST): each robot's look is
// rolled from its own hash over the 8 looks, stable per id; an explicit ?look= overrides it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { beforeAll } from 'vitest';
import { handle } from '../src/api';
import { robotForId } from '../src/generator';
import { KIT_SOURCES } from '../src/generated/registry';
import { LOOK_IDS, type LookId } from '../src/kit-source';
import { deriveStyleKit, getKit } from '../src/kits';
import { draw, lookFor, renderSvg } from '../src/render';
import { mobPick } from '../src/styles/mob';
import { ROLL_DOMAIN, ROLL_TABLE, rollKey, rollLook } from '../src/styles/roll';

const V3 = getKit('v3', { includeDrafts: true })!, V4 = getKit('v4', { includeDrafts: true })!;
const SRC4 = KIT_SOURCES.find((s) => s.version === 4)!;
const HASH_KIT = deriveStyleKit(V3, { ...SRC4, style: { ...SRC4.style!, lookMode: 'hash' } }); // the one-line flip
const ids = (n: number, p = 'roll') => Array.from({ length: n }, (_, i) => `${p}-${i}`);

describe('hash-roll mode is OFF by default', () => {
  it('kits/v4/kit.json has lookMode "default", and no ?look= draws style.defaultLook', () => {
    expect(JSON.parse(readFileSync('kits/v4/kit.json', 'utf8')).style.lookMode).toBe('default');
    expect(V4.style!.lookMode).toBe('default');
    for (const id of ids(200, 'off')) {
      const r = robotForId(V4, id);
      expect(lookFor(r)).toBe(V4.style!.defaultLook);
      expect(draw(r)).toBe(draw(r, { look: V4.style!.defaultLook }));
    }
  });
  it('a bad lookMode fails the build', () => {
    expect(() => deriveStyleKit(V3, { ...SRC4, style: { ...SRC4.style!, lookMode: 'random' as never } })).toThrow(/lookMode/);
  });
});

describe('hash-roll mode (lookMode "hash")', () => {
  it('is deterministic and stable per id: same look on every call and every fresh resolve, from the documented formula', () => {
    for (const id of ids(2000, 'det')) {
      const r = robotForId(HASH_KIT, id), look = rollLook(r);
      expect(rollLook(robotForId(HASH_KIT, id))).toBe(look);
      expect(lookFor(r)).toBe(look);
      expect(rollKey(r)).toMatch(/^\d+(\.\d+){11}$/);
      const h = createHash('sha256').update(ROLL_DOMAIN + rollKey(r)).digest();
      expect(look).toBe(ROLL_TABLE[h.readUInt16BE(0) % 8]);
      expect(draw(r)).toBe(draw(r, { look }));
    }
    // frozen sample: these ids keep these looks
    const FROZEN: Record<string, string> = Object.fromEntries(['basquiat', 'datboi', 'orbit-orbit-59', 'agent-8e0da9', 'agent-000061', 'andrew'].map((id) => [id, rollLook(robotForId(HASH_KIT, id))]));
    expect(FROZEN).toEqual(JSON.parse(readFileSync('tests/fixtures/look-roll-frozen.json', 'utf8')));
  });
  it('?mood= does not re-roll the look', () => {
    for (const id of ids(200, 'mood')) {
      const base = rollLook(robotForId(HASH_KIT, id));
      for (const m of V3.extras!.moods) expect(rollLook(robotForId(HASH_KIT, id, { mood: m.id })), `${id} ${m.id}`).toBe(base);
    }
  });
  it('spreads roughly evenly over the 8 looks (16,000 ids: each within 10% of 2,000, chi-square < 30)', () => {
    const n = 16000, count = new Map<LookId, number>(LOOK_IDS.map((l) => [l, 0]));
    for (const id of ids(n, 'spread')) { const l = rollLook(robotForId(HASH_KIT, id)); count.set(l, count.get(l)! + 1); }
    const e = n / 8; let chi = 0;
    for (const [l, c] of count) { expect(Math.abs(c - e), `${l}: ${c}`).toBeLessThan(e * 0.1); chi += (c - e) ** 2 / e; }
    expect(chi).toBeLessThan(30); // 7 degrees of freedom: p < 0.0001 above ~29.9
  });
  it('boss (the mob drawing) is one of the 8, and a rolled boss is byte-identical to ?look=boss', () => {
    expect(ROLL_TABLE).toEqual([...LOOK_IDS]);
    const boss = ids(400, 'boss').map((id) => robotForId(HASH_KIT, id)).filter((r) => rollLook(r) === 'boss');
    expect(boss.length).toBeGreaterThan(20);
    for (const r of boss) expect(draw(r)).toMatch(/^<svg data-style="mob"/);
  });
  it('an explicit ?look= overrides the roll', () => {
    for (const id of ids(100, 'ovr')) {
      const r = robotForId(HASH_KIT, id);
      for (const look of LOOK_IDS) { expect(lookFor(r, look)).toBe(look); expect(draw(r, { look })).toBe(draw(robotForId(V4, id), { look })); }
    }
  });
  it('the roll is independent of the arm pick (separate digest): every look sees every arm type', () => {
    const seen = new Map<string, Set<string>>();
    for (const id of ids(6000, 'arm')) { const r = robotForId(HASH_KIT, id), l = rollLook(r); if (!seen.has(l)) seen.set(l, new Set()); seen.get(l)!.add(mobPick(r).arms); }
    for (const l of LOOK_IDS) expect(seen.get(l)!.size, l).toBe(11);
    expect(new Set(ids(6000, 'arm').map((id) => rollKey(robotForId(HASH_KIT, id)))).size).toBeGreaterThan(5900); // distinct robots, distinct roll inputs
    expect(ROLL_DOMAIN).not.toMatch(/^wp-robot\/|^wp-style\/mob\/|^wp-style\/look\//);
  });
  it('the per-call override (?lookMode=hash on the preview) is the same as the kit setting', () => {
    for (const id of ids(100, 'pv')) expect(draw(robotForId(V4, id), { lookMode: 'hash' })).toBe(draw(robotForId(HASH_KIT, id)));
  });
});

describe('?lookMode=hash is preview-only', () => {
  const require = createRequire(import.meta.url);
  beforeAll(async () => { try { await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))); } catch { /* already initialised */ } });
  const rasterize = (svg: string, size: number) => new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } }).render().asPng();
  const pv = (p: string) => handle(new Request(`https://preview.example${p}`), { rasterize, commit: 't', serveDrafts: true, preview: true });
  const drafts = (p: string) => handle(new Request(`https://drafts.example${p}`), { rasterize, commit: 't', serveDrafts: true });
  const prod = (p: string) => handle(new Request(`https://bots.workparty.dev${p}`), { rasterize, commit: 't' });
  it('the preview rolls the look; ?look= still wins', async () => {
    for (const id of ids(30, 'api')) {
      const r = await pv(`/${id}.svg?kit=4&lookMode=hash`), look = rollLook(robotForId(V4, id));
      expect(r.headers.get('x-robot-look')).toBe(`${look} (hash roll)`);
      expect(await r.text()).toBe(renderSvg({ kit: V4, id, crop: 'full', size: 256, lookMode: 'hash' }).svg);
      const o = await pv(`/${id}.svg?kit=4&lookMode=hash&look=ace`);
      expect(o.headers.get('x-robot-look')).toBe('ace');
      expect(await o.text()).toBe(await (await pv(`/${id}.svg?kit=4&look=ace`)).text());
    }
  });
  it('without PREVIEW it is ignored (same bytes and ETag as no param); v1-v3 ignore it everywhere', async () => {
    const a = await drafts('/datboi.svg?kit=4&lookMode=hash'), b = await drafts('/datboi.svg?kit=4');
    expect(await a.text()).toBe(await b.text());
    expect(a.headers.get('etag')).toBe(b.headers.get('etag'));
    expect(a.headers.get('x-robot-look')).toBe('plain');
    for (const k of ['1', '2', '3']) {
      const x = await pv(`/datboi.svg?kit=${k}&lookMode=hash`), y = await pv(`/datboi.svg?kit=${k}`);
      expect(await x.text()).toBe(await y.text());
    }
    const p = await prod('/basquiat.svg?lookMode=hash');
    expect(await p.text()).toBe(await (await prod('/basquiat.svg')).text());
    expect((await prod('/basquiat.svg?kit=4&lookMode=hash')).status).toBe(404);
  });
});
