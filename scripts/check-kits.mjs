// Kit immutability check. Released kits are frozen: every file under kits/vN/ (kit.json, parts, golden)
// is hashed into kits/lock.json when the kit is released, and this check fails if any of them changes,
// disappears or gains a sibling. With --base <git-ref> it also fails if a PR edits or drops an existing
// lock entry, so a released kit can't be "re-blessed" by regenerating the lock.
//   node scripts/check-kits.mjs                 # local / CI
//   node scripts/check-kits.mjs --base origin/main
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

export function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d).sort()) {
      const abs = join(d, f);
      if (statSync(abs).isDirectory()) walk(abs); else out.push(relative(dir, abs).split('\\').join('/'));
    }
  };
  walk(dir);
  return out;
}

/** Hash every file of one kit folder: { "kit.json": sha, "parts/eyes/01-x.svg": sha, ... } */
export function hashKit(kitDir) {
  return Object.fromEntries(listFiles(kitDir).map((f) => [f, sha(readFileSync(join(kitDir, f)))]));
}
export const treeHash = (files) => sha(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)).map(([f, h]) => `${h}  ${f}\n`).join(''));

export function checkKits({ root, baseLock, baseConfig } = {}) {
  const errors = [];
  const kitsDir = join(root, 'kits');
  const lockPath = join(kitsDir, 'lock.json');
  const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')) : {};
  const dirs = readdirSync(kitsDir).filter((d) => /^v\d+$/.test(d) && statSync(join(kitsDir, d)).isDirectory());

  for (const d of dirs) {
    const meta = JSON.parse(readFileSync(join(kitsDir, d, 'kit.json'), 'utf8'));
    if (meta.status === 'released' && !lock[d]) errors.push(`${d} is marked released but has no entry in kits/lock.json (run npm run kit:release -- ${d})`);
    if (meta.status !== 'released' && lock[d]) errors.push(`${d} is in kits/lock.json but kit.json says status "${meta.status}": a released kit can't go back to draft`);
  }
  for (const [name, entry] of Object.entries(lock)) {
    const dir = join(kitsDir, name);
    if (!existsSync(dir)) { errors.push(`released kit ${name} was deleted`); continue; }
    const now = hashKit(dir);
    for (const [f, h] of Object.entries(entry.files)) {
      if (!(f in now)) errors.push(`released kit ${name}: ${f} was removed`);
      else if (now[f] !== h) errors.push(`released kit ${name}: ${f} changed (released kits are frozen; put the change in a new draft kit)`);
    }
    for (const f of Object.keys(now)) if (!(f in entry.files)) errors.push(`released kit ${name}: ${f} was added (released kits are frozen; put new parts in a new draft kit)`);
    if (treeHash(entry.files) !== entry.tree) errors.push(`kits/lock.json: tree hash for ${name} does not match its file list (lock edited by hand?)`);
  }
  // Default-kit pinning: requests without ?kit= must keep drawing the same robots forever once released.
  const config = JSON.parse(readFileSync(join(kitsDir, 'config.json'), 'utf8'));
  if (!dirs.includes(config.defaultKit)) errors.push(`kits/config.json: defaultKit "${config.defaultKit}" does not exist`);
  const released = Object.keys(lock).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  if (released.length && !released.includes(config.defaultKit)) errors.push(`kits/config.json: defaultKit must be a released kit (${released.join(', ')}), got "${config.defaultKit}"`);
  // The page kit (uiKit) may move to a newer kit; it never changes what an API URL draws. It must be released.
  if (config.uiKit !== undefined) {
    if (!dirs.includes(config.uiKit)) errors.push(`kits/config.json: uiKit "${config.uiKit}" does not exist`);
    else if (released.length && !released.includes(config.uiKit)) errors.push(`kits/config.json: uiKit must be a released kit (${released.join(', ')}), got "${config.uiKit}"`);
  }
  if (baseConfig && baseLock && baseLock[baseConfig.defaultKit] && config.defaultKit !== baseConfig.defaultKit) {
    errors.push(`kits/config.json: defaultKit was the released kit ${baseConfig.defaultKit} on the base branch and can never change`);
  }
  if (baseLock) {
    for (const [name, entry] of Object.entries(baseLock)) {
      if (!lock[name]) errors.push(`kits/lock.json: entry ${name} from the base branch was removed`);
      else if (JSON.stringify(lock[name]) !== JSON.stringify(entry)) errors.push(`kits/lock.json: entry ${name} differs from the base branch (released kits can't be re-locked)`);
    }
  }
  return errors;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(fileURLToPath(import.meta.url), '..', '..');
  const bi = process.argv.indexOf('--base');
  let baseLock, baseConfig;
  if (bi > 0) {
    const ref = process.argv[bi + 1];
    const show = (f) => JSON.parse(execFileSync('git', ['show', `${ref}:${f}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    try { baseLock = show('kits/lock.json'); } catch { console.log(`check-kits: ${ref} has no kits/lock.json yet; skipping the base comparison`); }
    try { baseConfig = show('kits/config.json'); } catch { /* none yet */ }
  }
  const errors = checkKits({ root, baseLock, baseConfig });
  const lock = JSON.parse(readFileSync(join(root, 'kits', 'lock.json'), 'utf8'));
  if (errors.length) { console.error(`kit immutability check FAILED:\n- ${errors.join('\n- ')}`); process.exit(1); }
  if (!Object.keys(lock).length) { console.log('kit immutability check passed: no released kits yet (nothing frozen; drafts only)'); process.exit(0); }
  console.log(`kit immutability check passed: ${Object.entries(lock).map(([k, v]) => `${k} (${Object.keys(v.files).length} files, tree ${v.tree.slice(0, 12)})`).join(', ')}${baseLock ? ' · matches base lock' : ''}`);
}
