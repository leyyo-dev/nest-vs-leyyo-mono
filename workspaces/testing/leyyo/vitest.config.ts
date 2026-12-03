import { transform } from 'esbuild';
import { defineConfig } from 'vitest/config';

// Vitest's own transformer leaves the standard (TC39) decorators as they are and Node.js cannot
// run them yet, so the .ts files of the project go through esbuild, which transforms them.
export default defineConfig({
  oxc: false,
  plugins: [
    {
      name: 'tc39-decorators',
      enforce: 'pre',
      async transform(code, id) {
        if (!id.endsWith('.ts') || id.includes('/node_modules/')) {
          return null;
        }
        const result = await transform(code, {
          loader: 'ts',
          target: 'es2025',
          sourcemap: true,
          keepNames: true,
          sourcefile: id,
        });
        return { code: result.code, map: result.map };
      },
    },
  ],
  test: { include: ['test/*.test.ts'] },
});
