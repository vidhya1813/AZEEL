import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@data': at('./data'), '@': at('./src'), 'server-only': at('./tests/empty.ts') } },
  test: { include: ['tests/**/*.test.ts'], globalSetup: 'tests/global.ts', testTimeout: 30_000, hookTimeout: 60_000 },
});
