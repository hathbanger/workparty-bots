// Hash order comes from the kit's manifest, not from file names (kit v3 trap a), and data-kit on each part is the
// kit that introduced it (trap b). If the registry ever sorted v3 by file name, every v3 robot would change.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SLOTS } from '../src/kit';
import { KITS, buildKit, getKit } from '../src/kits';
import { pickForId, robotForId } from '../src/generator';
import PARTS_LIST from '../reference/basquiat-v3/fixtures/parts-list.json';

const V3 = getKit('v3', { includeDrafts: true })!;
const v3json = JSON.parse(readFileSync('kits/v3/kit.json', 'utf8'));

describe('kit v3 hash order = manifest order', () => {
  it('every slot, accessory, decal and mood list is in manifest order', () => {
    for (const s of SLOTS) expect(V3.parts[s].map((p) => p.id), s).toEqual(v3json.manifest[s]);
    expect(V3.extras!.accessories.map((a) => a.id)).toEqual(v3json.manifest.accessories);
    expect(V3.extras!.decals.map((d) => d.id)).toEqual(v3json.manifest.decals);
    expect(V3.extras!.moods.map((m) => m.id)).toEqual(v3json.manifest.moods);
  });
  it('matches the hashIndex of every hashed file in basquiat\'s export (parts-list.json)', () => {
    const hashed = (PARTS_LIST as any).parts.filter((p: any) => p.role === 'hashed part');
    expect(hashed.length).toBe(44);
    for (const p of hashed) expect(V3.parts[p.slot as (typeof SLOTS)[number]][p.hashIndex].file, p.file).toBe(`kits/v3/${p.file}`);
  });
  it('really differs from file-name order (so a file-name sort would change robots), and the v2 heads keep their v2 order', () => {
    const byName = [...V3.parts.head].sort((a, b) => a.file.localeCompare(b.file)).map((p) => p.id);
    expect(byName).not.toEqual(V3.parts.head.map((p) => p.id));
    const v2 = getKit('v2')!;
    expect(V3.parts.head.slice(0, 8).map((p) => p.id)).toEqual(v2.parts.head.map((p) => p.id));
    for (const s of ['eyes', 'mouth', 'antenna', 'body'] as const) expect(V3.parts[s].map((p) => p.id), s).toEqual(v2.parts[s].map((p) => p.id));
  });
  it('a file-name-ordered kit would draw different robots for most ids (the trap is real)', () => {
    const src = { ...v3json, manifest: undefined, poseBodies: v3json.poseBodies, parts: V3.all.concat(V3.extras!.accessories as any, V3.extras!.decals as any).map((p) => ({ file: p.file, source: p.source })) };
    const sorted = buildKit(src);
    let differ = 0;
    for (let i = 0; i < 500; i++) if (robotForId(sorted, `t${i}`).key !== robotForId(V3, `t${i}`).key) differ++;
    expect(differ).toBeGreaterThan(400);
  });
  it('pose-only bodies are drawable but never hashed', () => {
    for (const id of v3json.poseBodies) {
      expect(V3.parts.body.some((p) => p.id === id), id).toBe(false);
      expect(V3.bodyPool.some((p) => p.id === id), id).toBe(true);
    }
    for (let i = 0; i < 3000; i++) expect(v3json.poseBodies).not.toContain(V3.parts.body[pickForId(V3, `pb${i}`).body].id);
  });
  it('kits without a manifest (v1, v2) keep file-name order', () => {
    for (const k of KITS.filter((k) => !k.manifest)) for (const s of SLOTS) expect(k.parts[s].map((p) => p.file), `${k.name}/${s}`).toEqual([...k.parts[s].map((p) => p.file)].sort());
  });
});

describe('data-kit = the kit that introduced the part', () => {
  it('every v3 file keeps the data-kit from basquiat\'s export (1, 2 or 3), not 3 for everything', () => {
    const all = [...V3.all, ...V3.extras!.accessories, ...V3.extras!.decals];
    const byFile = new Map((PARTS_LIST as any).parts.map((p: any) => [`kits/v3/${p.file}`, Number(p['data-kit'])]));
    expect(byFile.size).toBe(67);
    expect(all.length).toBe(67);
    for (const p of all) expect(p.since, p.file).toBe(byFile.get(p.file));
    expect(new Set(all.map((p) => p.since))).toEqual(new Set([1, 2, 3]));
  });
  it('a part carried into a later kit is byte-identical to the file in the kit that introduced it', () => {
    for (const k of KITS) for (const p of k.all) {
      if (p.since === k.version) continue;
      const origin = KITS.find((o) => o.version === p.since)!;
      const o = origin.all.find((x) => x.slot === p.slot && x.id === p.id);
      if (o) expect(p.source, `${p.file} vs ${o.file}`).toBe(o.source);
    }
  });
});

describe('registry: manifest rules', () => {
  const run = (mutate: (j: any) => void) => {
    const root = mkdtempSync(join(tmpdir(), 'wpk-man-'));
    try {
      cpSync('kits', join(root, 'kits'), { recursive: true });
      const f = join(root, 'kits', 'v3', 'kit.json'), j = JSON.parse(readFileSync(f, 'utf8'));
      mutate(j); writeFileSync(f, JSON.stringify(j));
      const out = join(root, 'registry.ts');
      execFileSync('node', ['scripts/gen-registry.mjs'], { env: { ...process.env, KITS_DIR: join(root, 'kits'), REGISTRY_OUT: out, QUIET: '1' } });
      const src = readFileSync(out, 'utf8');
      const json = src.slice(src.indexOf('KIT_SOURCES: KitSource[] = ') + 'KIT_SOURCES: KitSource[] = '.length).trim().replace(/;$/, '');
      return JSON.parse(json).find((k: any) => k.version === 3);
    } finally { rmSync(root, { recursive: true, force: true }); }
  };
  it('a manifest entry with no file is an error', () => {
    const src = run((j) => j.manifest.head.push('no-such-head'));
    expect(() => buildKit(src)).toThrow(/no part file for "no-such-head"/);
  });
  it('a duplicate manifest entry is an error', () => {
    const src = run((j) => j.manifest.eyes.push(j.manifest.eyes[0]));
    expect(() => buildKit(src)).toThrow(/duplicate/);
  });
  it('a dropped-in file that the manifest does not list appends after the listed parts (old ids keep their robot only while the count is unchanged)', () => {
    const src = run((j) => { j.manifest.mouth = j.manifest.mouth.slice(0, 7); });
    const k = buildKit(src);
    expect(k.parts.mouth.map((p) => p.id)).toEqual([...v3json.manifest.mouth.slice(0, 7), v3json.manifest.mouth[7]]);
  });
});

// Polish re-sync (basquiat's 23:03 MST export): the precomputed data in kit.json must agree with the rules and the files.
describe('kit v3 mood paint and hat data are consistent', () => {
  const X = V3.extras!, paint = X.moodPaint!, hats = X.hats!;
  it('moodPaint.perColorway is exactly what the lid and halo rules pick for every colorway', async () => {
    const { moodTokens } = await import('../src/moods');
    expect(Object.keys(paint.perColorway).sort()).toEqual(V3.colorways.map((c) => c.id).sort());
    for (const c of V3.colorways) expect(moodTokens(c.roles as Record<string, string>, paint), c.id).toEqual(paint.perColorway[c.id]);
    // the six gray-ish or low-contrast faces get a colored lid; brow halos stay eyeWhite everywhere
    expect(Object.entries(paint.perColorway).filter(([, t]) => t.lid !== 'metal').map(([id]) => id).sort()).toEqual(['chrome', 'cream', 'cream-teal', 'marigold', 'matte', 'pewter']);
    expect(new Set(Object.values(paint.perColorway).map((t) => t.halo))).toEqual(new Set(['eyeWhite']));
  });
  it('moodPaint.browTop matches the moods, and browDy stays within maxBrowDy', async () => {
    const { browTopFor } = await import('../src/moods');
    expect(browTopFor(X.moods)).toBe(paint.browTop);
    for (const [h, m] of Object.entries(V3.headMeta!)) expect(m.browDy ?? 0, h).toBeGreaterThanOrEqual(0), expect(m.browDy ?? 0, h).toBeLessThanOrEqual(paint.maxBrowDy);
  });
  it('every head-top accessory carries data-brim equal to hats.brim, and every head has a hat scale per proportion inside scaleRange', () => {
    const tops = X.accessories.filter((a) => a.anchor === 'head-top');
    expect(Object.fromEntries(tops.map((a) => [a.id, a.brim]))).toEqual(hats.brim);
    for (const a of X.accessories.filter((a) => a.anchor !== 'head-top')) expect(a.brim, a.id).toBeUndefined();
    for (const h of V3.parts.head) {
      const hat = V3.headMeta![h.id].hat!;
      expect(hat, h.id).toHaveLength(V3.proportions!.length);
      for (const s of hat) expect(s, h.id).toBeGreaterThanOrEqual(hats.scaleRange[0]), expect(s, h.id).toBeLessThanOrEqual(hats.scaleRange[1]);
    }
  });
  it('a data-brim that disagrees with kit.json hats.brim fails the kit build', () => {
    const parts = V3.all.concat(V3.extras!.accessories as any, V3.extras!.decals as any).map((p) => ({ file: p.file, source: p.source }));
    expect(() => buildKit({ ...v3json, parts })).not.toThrow();
    expect(() => buildKit({ ...v3json, hats: { ...v3json.hats, brim: { ...v3json.hats.brim, bowler: 9 } }, parts })).toThrow(/data-brim 7.5 disagrees with kit.json hats.brim \(9\)/);
  });
});
