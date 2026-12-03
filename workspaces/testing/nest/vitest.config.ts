import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// The "SWC" recipe of the NestJS documentation for Vitest: SWC compiles the .ts files, since
// Vitest's own transformer writes no decorator metadata and Nest's injection reads it. The target
// is given here because SWC 1.16 does not know the ES2025 of this repository's tsconfig
// ("Unknown ES version: ES2025").
export default defineConfig({
  oxc: false,
  plugins: [swc.vite({ module: { type: 'es6' }, jsc: { target: 'es2024' } })],
  test: { include: ['test/*.test.ts'] },
});
