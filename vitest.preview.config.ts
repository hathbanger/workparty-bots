import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: [process.env.SPEC ?? 'scripts/preview.spec.ts'], testTimeout: 120000 } });
