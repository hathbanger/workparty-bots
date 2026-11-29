// Kit v5: a style kit (kits/v5/kit.json "base": 2, "style": thin 0.35 + light fix). Same robots as v2, thinner lines.
// The page kit (uiKit) was v5 and is v7 since kit v7; the API default for URLs without ?kit= stays v2 forever.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { robotForCrew, robotForId, totalCombinations } from '../src/generator';
import { DEFAULT_KIT, KITS, KIT_SETTINGS, UI_KIT, buildAll, getKit } from '../src/kits';
import type { KitSource } from '../src/kit-source';
import { KIT_SOURCES } from '../src/generated/registry';
import { draw } from '../src/render';
import { handle, servedNotes } from '../src/api';

const V2 = getKit('v2')!, V5 = getKit('v5', { includeDrafts: true })!;
const IDS = ['basquiat', 'datboi', 'andrew', '', 'café', ...Array.from({ length: 400 }, (_, i) => `v5-${i * 104729}`)];
const noWidths = (s: string) => s.replace(/ stroke-width="[\d.]+"/g, '').replace(' data-style="thin"', '').replace(' data-kit="5"', ' data-kit="2"');
const get = (p: string) => handle(new Request(`https://bots.workparty.dev${p}`), { rasterize: () => new Uint8Array([1]), commit: 'test' });

describe('kit v5 = kit v2 + style thin', () => {
  it('is a style kit on v2 at weight 0.35 with the light fix, released', () => {
    const src = JSON.parse(readFileSync('kits/v5/kit.json', 'utf8'));
    expect(src).toMatchObject({ version: 5, base: 2, style: { id: 'thin', weight: 0.35, lightFix: true } });
    expect(V5.base).toBe(V2);
    expect(V5.style).toEqual({ id: 'thin', weight: 0.35, lightFix: true });
    expect(V5.status).toBe('released');
    expect(V5.notes).toMatch(/^Workparty bots v5/);
  });
  it('every id gets exactly its kit v2 robot: same hash domain, pick, parts, colorway, key and combinations', () => {
    expect(V5.hashVersion).toBe(2);
    expect(V5.parts).toBe(V2.parts);
    expect(V5.colorways).toBe(V2.colorways);
    expect(totalCombinations(V5)).toBe(totalCombinations(V2));
    for (const id of IDS) {
      const a = robotForId(V2, id), b = robotForId(V5, id);
      expect(b.key).toBe(a.key); expect(b.pick).toEqual(a.pick); expect(b.guarded).toBe(a.guarded);
    }
    expect(robotForCrew(V5, 'atlas-large', 'designer', 'quincy').key).toBe(robotForCrew(V2, 'atlas-large', 'designer', 'quincy').key);
  });
  it('draws the v2 drawing with only stroke widths changed, tagged data-style="thin"', () => {
    for (const id of IDS.slice(0, 120)) for (const o of [{}, { mode: 'avatar' as const, size: 64 }]) {
      const thin = draw(robotForId(V5, id), o), plain = draw(robotForId(V2, id), o);
      expect(thin.startsWith('<svg data-style="thin" ')).toBe(true);
      expect(thin).not.toBe(plain);
      expect(noWidths(thin)).toBe(noWidths(plain));
    }
  });
  it('the weight comes from kit.json: weight 1 without the light fix draws v2 exactly', () => {
    const src = KIT_SOURCES.map((s) => (s.version === 5 ? { ...s, style: { ...s.style!, weight: 1, lightFix: false } } : s));
    const k = buildAll(src).find((x) => x.version === 5)!;
    for (const id of IDS.slice(0, 40)) expect(draw(robotForId(k, id)).replace('<svg data-style="thin" ', '<svg ').replace(' data-kit="5"', ' data-kit="2"')).toBe(draw(robotForId(V2, id)));
  });
  it('rejects malformed style kits', () => {
    const v5 = KIT_SOURCES.find((s) => s.version === 5)!;
    const bad = (patch: Partial<KitSource>, msg: RegExp) => expect(() => buildAll([...KIT_SOURCES.filter((s) => s.version !== 5), { ...v5, ...patch } as KitSource])).toThrow(msg);
    bad({ style: { ...v5.style!, id: 'bold' as never } }, /unknown style "bold"/);
    bad({ style: { ...v5.style!, weight: 0 } }, /weight must be in/);
    bad({ style: { ...v5.style!, weight: 1.5 } }, /weight must be in/);
    bad({ base: 9 }, /base kit v9 not found/);
    bad({ style: undefined }, /needs a "style"/);
    bad({ parts: [{ file: 'kits/v5/parts/head/01-x.svg', source: '<svg/>' }] }, /no part files of its own/);
    bad({ colorways: [] }, /takes its colorways/);
  });
});

describe('page default vs API default', () => {
  it('uiKit is v7 (since v7, was v5); defaultKit (bare /<id>.svg) is still v2', () => {
    expect(KIT_SETTINGS.uiKit).toBe('v7');
    expect(UI_KIT.name).toBe('v7');
    expect(KIT_SETTINGS.defaultKit).toBe('v2');
    expect(DEFAULT_KIT).toBe(V2);
  });
  it('a bare URL draws v2 and ?kit=v5 / ?kit=5 draws thin, both immutable', async () => {
    const bare = await get('/basquiat.svg'), v5 = await get('/basquiat.svg?kit=v5'), n5 = await get('/basquiat.svg?kit=5');
    expect(bare.headers.get('x-robot-kit')).toBe('v2');
    expect(await bare.text()).toBe(draw(robotForId(V2, 'basquiat'), { mode: 'full', size: 256, background: false }));
    expect(v5.headers.get('x-robot-kit')).toBe('v5');
    expect(v5.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    const body = await v5.text();
    expect(body).toMatch(/^<svg data-style="thin" /);
    expect(await n5.text()).toBe(body);
  });
  it('/kits.json: default v2, uiKit v7, v5 listed with its base and style, notes say Workparty bots', async () => {
    const j = (await (await get('/kits.json')).json()) as any;
    expect(j.default).toBe('v2');
    expect(j.uiKit).toBe('v7');
    expect(j.latest).toBe('v7');
    expect(j.kits.find((k: any) => k.name === 'v7')).toMatchObject({ base: 'v2', style: { id: 'pose', weight: 0.35, lightFix: true, pose: 'turn', dir: 'right' }, combinations: totalCombinations(V2) });
    const v5 = j.kits.find((k: any) => k.name === 'v5');
    expect(v5).toMatchObject({ base: 'v2', style: { id: 'thin', weight: 0.35, lightFix: true }, combinations: totalCombinations(V2) });
    for (const k of j.kits) { expect(k.notes).toMatch(/^Workparty bots v\d/); expect(k.notes).not.toMatch(/Tin Can Crew/); }
  });
  it('kit.json notes on disk are untouched for released kits; only the served text is renamed', () => {
    for (const k of KITS.filter((x) => x.version < 5)) {
      expect(k.notes).toMatch(/^Tin Can Crew v\d/);
      expect(servedNotes(k)).toBe(k.notes!.replace('Tin Can Crew', 'Workparty bots'));
    }
  });
});
