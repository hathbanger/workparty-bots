import { defineConfig } from 'vitest/config';
import { randomInt } from 'node:crypto';

// Held-out seed (spec task T7): every run picks a fresh seed for the held-out combination and legibility
// sample unless SEED (or HELDOUT_SEED) is set, and prints it so any failure can be replayed exactly:
//   SEED=123456789 npm test
const fromEnv = process.env.SEED ?? process.env.HELDOUT_SEED;
if (fromEnv !== undefined && !/^\d+$/.test(fromEnv)) throw new Error(`SEED must be a non-negative integer, got "${fromEnv}"`);
const seed = String(fromEnv !== undefined ? Number(fromEnv) >>> 0 : randomInt(0, 2 ** 32 - 1));
process.env.SEED = seed;
if (!process.env.__SEED_PRINTED) {
  process.env.__SEED_PRINTED = '1';
  console.log(`\n[held-out] SEED=${seed}${fromEnv !== undefined ? ' (from env)' : ' (fresh)'}  replay: SEED=${seed} npm test\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Held-out seed\n\n\`SEED=${seed}\`  replay locally with \`SEED=${seed} npm test\`\n`);
  }
}

export default defineConfig({ test: { include: ['tests/**/*.test.ts'], testTimeout: 120000, hookTimeout: 60000, env: { SEED: seed } } });
