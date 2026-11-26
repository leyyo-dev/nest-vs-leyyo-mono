import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { defaultServerConditions, type Plugin } from 'vite';
import { defineConfig, type ViteUserConfig } from 'vitest/config';

// Vite 8's Oxc transformer only transforms legacy (experimentalDecorators) decorators; it leaves
// standard TC39 decorators as they are and Node cannot run them.
// So .ts files are transformed with esbuild, which supports TC39 decorators.
const tc39Decorators: Plugin = {
  name: 'leyyo:tc39-decorators',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.endsWith('.ts') || id.includes('/node_modules/')) {
      return null;
    }
    const result = await transform(code, {
      loader: 'ts',
      format: 'esm',
      target: 'es2025',
      sourcemap: true,
      // Keep function and class names (FQNs and error messages rely on them).
      keepNames: true,
      sourcefile: id,
      tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } },
    });
    return { code: result.code, map: result.map };
  },
};

/** What a config tests: test files and the files counted in coverage, relative to its folder. */
interface LeyyoTestFiles {
  readonly include: readonly string[];
  readonly coverage: readonly string[];
  readonly coverageExclude?: readonly string[];
  /** Run once before the test files, e.g. a build that several test files start from. */
  readonly globalSetup?: readonly string[];
}

/**
 * The Vitest config of the root and of every workspace: TC39 decorators through esbuild, and
 * packages from their source (`--mode dist`: from the built dist/ output).
 */
export function defineLeyyoConfig(files: LeyyoTestFiles): ReturnType<typeof defineConfig> {
  return defineConfig(({ mode }): ViteUserConfig => {
    const conditions =
      mode === 'dist'
        ? [...defaultServerConditions]
        : ['@leyyo/nest-vs-leyyo-mono', ...defaultServerConditions];
    return {
      oxc: false,
      plugins: [tc39Decorators],
      resolve: { conditions },
      ssr: { resolve: { conditions, externalConditions: conditions } },
      test: {
        include: [...files.include],
        exclude: ['**/node_modules/**', '**/dist/**', '**/src/assets/**'],
        // Console output only for failing tests; stdout is silenced in vitest.setup.ts.
        silent: 'passed-only',
        setupFiles: [fileURLToPath(new URL('vitest.setup.ts', import.meta.url))],
        globalSetup: [...(files.globalSetup ?? [])],
        reporters: ['tree'],
        environment: 'node',
        globals: false,
        restoreMocks: true,
        coverage: {
          provider: 'v8',
          include: [...files.coverage],
          exclude: ['**/src/assets/**', ...(files.coverageExclude ?? [])],
          reporter: ['text', 'html', 'lcov'],
          thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
        },
      },
    };
  });
}
