// Kit system gate: drop-in registration, kit metadata, released-kit immutability, default-kit pinning.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkKits, hashKit, treeHash } from '../scripts/check-kits.mjs';
import { pickForId } from '../src/generator';
import { DEFAULT_KIT, KITS, KIT_SETTINGS, RELEASED_KITS, SERVED_KITS, buildKit, getKit } from '../src/kits';
import type { KitSource } from '../src/kit-source';

/** Kits with part files of their own (style kits, kit.json "base", draw their base kit's parts). */
const PARTS_KITS = KITS.filter((k) => !k.base);
const scratch = () => {
  const root = mkdtempSync(join(tmpdir(), 'kits-'));
  cpSync('kits', join(root, 'kits'), { recursive: true });
  return root;
};
const writeJson = (p: string, v: unknown) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
/** In the scratch copy, copy the newest kit to a new version and release it with a valid lock entry. */
function releaseInScratch(root: string) {
  const from = PARTS_KITS[PARTS_KITS.length - 1], version = KITS[KITS.length - 1].version + 1, name = `v${version}`, dir = join(root, 'kits', name);
  cpSync(join(root, 'kits', from.name), dir, { recursive: true });
  const meta = JSON.parse(readFileSync(join(dir, 'kit.json'), 'utf8'));
  writeJson(join(dir, 'kit.json'), { ...meta, version, status: 'released', released: '2026-01-01' });
  writeFileSync(join(dir, 'golden-placeholder.txt'), 'x');
  const files = hashKit(dir);
  const lockPath = join(root, 'kits', 'lock.json');
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  const first = Object.keys(lock).length === 0;
  writeJson(lockPath, { ...lock, [name]: { released: '2026-01-01', tree: treeHash(files), files } });
  if (first) {
    const cfg = JSON.parse(readFileSync(join(root, 'kits', 'config.json'), 'utf8'));
    writeJson(join(root, 'kits', 'config.json'), { ...cfg, defaultKit: name, serveDrafts: false });
  }
  return { name, dir };
}

describe('registry', () => {
  it('every kit folder is registered, oldest first, with its parts and colorways', () => {
    expect(KITS.length).toBeGreaterThanOrEqual(1);
    expect(KITS.map((k) => k.version)).toEqual([...KITS.map((k) => k.version)].sort((a, b) => a - b));
    for (const k of KITS) {
      expect(k.name).toBe(`v${k.version}`);
      expect(k.all.length).toBeGreaterThan(0);
      expect(k.colorways.length).toBeGreaterThan(0);
      // a style kit's parts are its base kit's files
      for (const p of k.all) expect(p.file.startsWith(`kits/${(k.base ?? k).name}/parts/${p.slot}/`)).toBe(true);
    }
  });
  it('dropping a part file into a kit registers it with no code edits', () => {
    const root = scratch();
    try {
      const kit = PARTS_KITS[PARTS_KITS.length - 1];
      const head = kit.parts.head[0];
      const n = kit.parts.head.length + 1;
      const file = join(root, 'kits', kit.name, 'parts', 'head', `${String(n).padStart(2, '0')}-test-drop-in.svg`);
      writeFileSync(file, head.source.replace(/data-part="[^"]+"/, 'data-part="test-drop-in"').replace(/data-name="[^"]+"/, 'data-name="Drop-in test"'));
      const out = join(root, 'registry.ts');
      execFileSync('node', ['scripts/gen-registry.mjs'], { env: { ...process.env, KITS_DIR: join(root, 'kits'), REGISTRY_OUT: out, QUIET: '1' } });
      const ts = readFileSync(out, 'utf8');
      const sources = JSON.parse(ts.slice(ts.indexOf('KIT_SOURCES: KitSource[] = ') + 27).replace(/;\s*$/, '')) as KitSource[];
      const grown = buildKit(sources.find((s) => s.version === kit.version)!);
      expect(grown.parts.head.length).toBe(n);
      expect(grown.parts.head[n - 1]).toMatchObject({ id: 'test-drop-in', name: 'Drop-in test', order: n });
      const seen = new Set(Array.from({ length: 3000 }, (_, i) => pickForId(grown, `drop-${i}`).head));
      expect(seen.has(n - 1)).toBe(true);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('rejects a colorway that uses a color outside the kit palette', () => {
    const src: KitSource = { version: 99, status: 'draft', colorways: [{ id: 'x', name: 'x', roles: { body: 'neonLime' } }], parts: [] };
    expect(() => buildKit(src)).toThrow(/not a palette token|missing role/);
  });
  it('a kit can add palette tokens (drop-in colorways need no code edits)', () => {
    const base = KITS[0];
    const roles = Object.fromEntries(Object.entries(base.colorways[0].roles).filter(([r]) => !['ink', 'accent', 'eyeWhite', 'glass', 'paper'].includes(r)).map(([r]) => [r, 'purple']));
    const k = buildKit({ version: 98, status: 'draft', palette: { tomato: '#E8492F' }, colorways: [{ id: 't', name: 'T', roles: { ...roles, body: 'tomato' } }], parts: [] });
    expect(k.colorways[0].roles.body).toBe('#E8492F');
    expect(k.paletteHex.has('#E8492F')).toBe(true);
  });
});

describe('kit config and serving', () => {
  it('the default kit comes from kits/config.json', () => {
    expect(DEFAULT_KIT.name).toBe(KIT_SETTINGS.defaultKit);
  });
  it('once a kit is released, the default is a released kit', () => {
    if (RELEASED_KITS.length) expect(RELEASED_KITS).toContain(DEFAULT_KIT);
    else expect(DEFAULT_KIT.status).toBe('draft');
  });
  it('drafts are served only while serveDrafts is on; released kits always are', () => {
    for (const k of KITS) expect(SERVED_KITS.includes(k)).toBe(k.status === 'released' || KIT_SETTINGS.serveDrafts);
    expect(getKit('v999')).toBeUndefined();
  });
});

describe('released-kit immutability (scripts/check-kits.mjs)', () => {
  it('passes on the repo as committed', () => {
    expect(checkKits({ root: '.' })).toEqual([]);
  });
  it('every released kit has a lock entry and golden cases', () => {
    const lock = JSON.parse(readFileSync('kits/lock.json', 'utf8'));
    for (const k of RELEASED_KITS) {
      expect(lock[k.name], k.name).toBeTruthy();
      expect(Object.keys(lock[k.name].files)).toContain('golden/cases.json');
    }
  });
  it('on a scratch release: passes untouched, then catches a changed, added or removed file', () => {
    const root = scratch();
    try {
      const { name, dir } = releaseInScratch(root);
      expect(checkKits({ root })).toEqual([]);
      const part = join(dir, 'parts', 'head', PARTS_KITS[PARTS_KITS.length - 1].parts.head[0].file.split('/').pop()!);
      const orig = readFileSync(part, 'utf8');
      writeFileSync(part, orig + ' ');
      expect(checkKits({ root }).join('\n')).toMatch(new RegExp(`released kit ${name}: parts/head/.* changed`));
      writeFileSync(part, orig);
      writeFileSync(join(dir, 'parts', 'eyes', '99-sneaky.svg'), '<svg/>');
      expect(checkKits({ root }).join('\n')).toMatch(/99-sneaky.svg was added/);
      unlinkSync(join(dir, 'parts', 'eyes', '99-sneaky.svg'));
      unlinkSync(join(dir, 'golden-placeholder.txt'));
      expect(checkKits({ root }).join('\n')).toMatch(/golden-placeholder.txt was removed/);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('catches re-locking a released kit, flipping it back to draft, or moving the default', () => {
    const root = scratch();
    try {
      const { name, dir } = releaseInScratch(root);
      const lockPath = join(root, 'kits', 'lock.json');
      const baseLock = JSON.parse(readFileSync(lockPath, 'utf8'));
      const baseConfig = JSON.parse(readFileSync(join(root, 'kits', 'config.json'), 'utf8'));
      // change a part AND regenerate the lock: passes locally, fails against the base branch
      writeFileSync(join(dir, 'golden-placeholder.txt'), 'y');
      const files = hashKit(dir);
      writeJson(lockPath, { ...baseLock, [name]: { released: '2026-01-01', tree: treeHash(files), files } });
      expect(checkKits({ root })).toEqual([]);
      expect(checkKits({ root, baseLock }).join('\n')).toMatch(/differs from the base branch/);
      writeJson(lockPath, baseLock); writeFileSync(join(dir, 'golden-placeholder.txt'), 'x');
      // back to draft
      const meta = JSON.parse(readFileSync(join(dir, 'kit.json'), 'utf8'));
      writeJson(join(dir, 'kit.json'), { ...meta, status: 'draft' });
      expect(checkKits({ root }).join('\n')).toMatch(/can't go back to draft|changed/);
      writeJson(join(dir, 'kit.json'), meta);
      // moving the default off the released kit
      writeJson(join(root, 'kits', 'config.json'), { ...baseConfig, defaultKit: KITS[0].name });
      expect(checkKits({ root, baseLock, baseConfig }).join('\n')).toMatch(/can never change/);
      writeJson(join(root, 'kits', 'config.json'), { ...baseConfig, defaultKit: 'v999' });
      expect(checkKits({ root }).join('\n')).toMatch(/does not exist|must be a released kit/);
      // hand-edited tree hash
      writeJson(join(root, 'kits', 'config.json'), baseConfig);
      writeJson(lockPath, { ...baseLock, [name]: { ...baseLock[name], tree: '0'.repeat(64) } });
      expect(checkKits({ root }).join('\n')).toMatch(/tree hash/);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('uiKit (the page kit) may differ from defaultKit but must be a released kit, and never moves defaultKit', () => {
    const root = scratch();
    try {
      const cfgPath = join(root, 'kits', 'config.json');
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
      expect(cfg.uiKit).not.toBe(cfg.defaultKit);
      expect(checkKits({ root, baseLock: JSON.parse(readFileSync(join(root, 'kits', 'lock.json'), 'utf8')), baseConfig: { ...cfg, uiKit: cfg.defaultKit } })).toEqual([]);
      writeJson(cfgPath, { ...cfg, uiKit: 'v999' });
      expect(checkKits({ root }).join('\n')).toMatch(/uiKit "v999" does not exist/);
      const meta = JSON.parse(readFileSync(join(root, 'kits', cfg.uiKit, 'kit.json'), 'utf8'));
      const lock = JSON.parse(readFileSync(join(root, 'kits', 'lock.json'), 'utf8'));
      delete lock[cfg.uiKit];
      writeJson(join(root, 'kits', 'lock.json'), lock);
      writeJson(join(root, 'kits', cfg.uiKit, 'kit.json'), { ...meta, status: 'draft' });
      writeJson(cfgPath, cfg);
      expect(checkKits({ root }).join('\n')).toMatch(/uiKit must be a released kit/);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
