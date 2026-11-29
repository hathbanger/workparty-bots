// Fails the build if the Worker bundle (JS + resvg wasm) would exceed Cloudflare's Free-plan 3 MB
// compressed limit (paid plans allow 10 MB). Run after `wrangler deploy --dry-run --outdir dist-worker`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
const dir = 'dist-worker';
let raw = 0, gz = 0;
for (const f of readdirSync(dir)) {
  const p = join(dir, f);
  if (!statSync(p).isFile() || f.endsWith('.map') || f === 'README.md') continue;
  const b = readFileSync(p); raw += b.length; gz += gzipSync(b, { level: 9 }).length;
}
const mb = (n) => (n / 1024 / 1024).toFixed(2);
console.log(`worker bundle: ${mb(raw)} MB raw, ${mb(gz)} MB gzip (limit 3 MB gzip on Free, 10 MB on paid)`);
if (gz > 3 * 1024 * 1024) { console.error('worker bundle over the 3 MB Free-plan limit'); process.exit(1); }
