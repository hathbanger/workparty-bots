// Kit lifecycle.
//   npm run kit:new                 copy the newest kit (parts, palette, colorways) to a new draft kits/v(N+1)/ (parts + colorways)
//   npm run kit:release -- vN       freeze a draft: status "released", golden SVGs, kits/lock.json entry
// Released kits never change again (scripts/check-kits.mjs enforces it in CI).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkKits, hashKit, treeHash } from './check-kits.mjs';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const KITS = join(ROOT, 'kits');
const LOCK = join(KITS, 'lock.json');
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const versions = () => readdirSync(KITS).filter((d) => /^v\d+$/.test(d)).map((d) => Number(d.slice(1))).sort((a, b) => a - b);
const die = (m) => { console.error(m); process.exit(1); };

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'new') {
  const vs = versions();
  // copy the newest kit that has parts (style kits, kit.json "base", have none of their own)
  const from = [...vs].reverse().find((v) => readJson(join(KITS, `v${v}`, 'kit.json')).base === undefined), to = vs[vs.length - 1] + 1;
  const src = join(KITS, `v${from}`), dst = join(KITS, `v${to}`);
  cpSync(join(src, 'parts'), join(dst, 'parts'), { recursive: true });
  const meta = readJson(join(src, 'kit.json'));
  writeJson(join(dst, 'kit.json'), { version: to, status: 'draft', notes: `Draft. Starts as a copy of v${from}.`, ...(meta.palette ? { palette: meta.palette } : {}), colorways: meta.colorways });
  console.log(`created draft kits/v${to}/ from v${from}. Drop new parts into kits/v${to}/parts/<slot>/NN-id.svg (next NN in the slot, data-kit="${to}"), then npm test.`);
} else if (cmd === 'release') {
  const name = arg ?? die('usage: npm run kit:release -- vN');
  const dir = join(KITS, name);
  if (!existsSync(dir)) die(`no kits/${name}`);
  const lock = existsSync(LOCK) ? readJson(LOCK) : {};
  if (lock[name]) die(`${name} is already released and frozen`);
  const meta = readJson(join(dir, 'kit.json'));
  meta.status = 'released';
  meta.released ??= new Date().toLocaleDateString('en-CA'); // local date (box/CI timezone), YYYY-MM-DD
  writeJson(join(dir, 'kit.json'), { version: meta.version, status: meta.status, released: meta.released, ...meta });
  execFileSync('node', ['scripts/gen-registry.mjs'], { cwd: ROOT, stdio: 'inherit' });
  execFileSync('npx', ['vitest', 'run', '-c', 'vitest.preview.config.ts'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, SPEC: 'scripts/golden.spec.ts', GOLDEN_KIT: name } });
  const files = hashKit(dir);
  const first = Object.keys(lock).length === 0;
  lock[name] = { released: meta.released, tree: treeHash(files), files };
  if (first) {
    // The first released kit becomes the permanent default (it must be a released kit), and drafts stop being served.
    const cfgPath = join(KITS, 'config.json');
    const cfg = readJson(cfgPath);
    writeJson(cfgPath, { ...cfg, defaultKit: name, serveDrafts: false });
    console.log(`first released kit: kits/config.json defaultKit -> ${name}, serveDrafts -> false`);
  }
  writeJson(LOCK, Object.fromEntries(Object.entries(lock).sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))));
  const errors = checkKits({ root: ROOT });
  if (errors.length) die(errors.join('\n'));
  console.log(`${name} released: ${Object.keys(files).length} files frozen in kits/lock.json. Run npm test, then commit kits/${name} and kits/lock.json together.`);
} else {
  die('usage: node scripts/kit.mjs new | release vN');
}
