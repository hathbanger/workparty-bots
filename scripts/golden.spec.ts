// Regenerates tests/fixtures/golden.json. Only run when intentionally cutting a new kit version.
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { robotForId, svgForId } from '../src/generator';
it('write golden', () => {
  const ids = ['andrew', 'quincy', 'datboi', 'basquiat', 'agent-001', 'agent-002', 'tap:0x7f3a', 'diff-parser-bot', 'Andrew', 'café', '', 'workparty.dev'];
  const out = ids.map((id) => ({ id, key: robotForId(id).key, sha256: createHash('sha256').update(svgForId(id)).digest('hex') }));
  writeFileSync('tests/fixtures/golden.json', JSON.stringify(out, null, 2) + '\n');
});
