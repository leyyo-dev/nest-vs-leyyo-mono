import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario: it runs the test runner of both sides as processes. */
export const TEST_TIMEOUT_MS = 180_000;

const ROOT = fileURLToPath(new URL('../../../..', import.meta.url));
const VITEST = `${ROOT}node_modules/vitest/vitest.mjs`;
const TSC = `${ROOT}node_modules/typescript/bin/tsc`;
/** The folder of the topic; the changed copies of the applications sit next to them, as `.run-*`. */
const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const COPY_PREFIX = '.run-';

/** How one test of a side ended. */
interface SideTest {
  /** Its id, the `velo-tN` of its title. */
  readonly id: string;
  readonly isPassed: boolean;
  /** The first line of its failure; empty when it passed. */
  readonly failure: string;
}

/** What one run of a side's test runner showed. */
export interface SideRun {
  /** The exit code of the runner. */
  readonly code: number;
  readonly tests: readonly SideTest[];
  /** The ids of the tests that passed and of those that failed, each in the order of the files. */
  readonly passed: readonly string[];
  readonly failed: readonly string[];
  /** Everything the runner wrote, for the messages that belong to no test. */
  readonly output: string;
}

/** What `tsc --noEmit` said of a folder. */
export interface TypeCheck {
  readonly code: number;
  /** The errors, one per line, paths relative to the folder. */
  readonly output: string;
}

interface JsonReport {
  readonly testResults: readonly {
    readonly assertionResults: readonly {
      readonly title: string;
      readonly status: string;
      readonly failureMessages: readonly string[];
    }[];
  }[];
}

/** Runs a command and never rejects: its exit code and what it wrote. */
const run = (args: readonly string[], cwd: string): Promise<{ code: number; output: string }> =>
  new Promise((resolve) => {
    // The runner of the suite sets VITEST_* for its own workers; a runner started from it gets none.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith('VITEST')),
    );
    execFile(
      process.execPath,
      [...args],
      { cwd, env: { ...env, NO_COLOR: '1' }, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
        resolve({ code, output: `${stdout}${stderr}` });
      },
    );
  });

/** Removes every changed copy; before the run and after it. */
export const removeCopies = (): void => {
  for (const name of readdirSync(TOPIC).filter((n) => n.startsWith(COPY_PREFIX))) {
    rmSync(`${TOPIC}${name}`, { recursive: true, force: true });
  }
};

/**
 * A copy of a side's application and tests with the files of `src/assets/changes/{change}/` laid
 * over it: the application after a change, the tests as they were. `owner` names the test file
 * that asks: the files of the suite run at once, so each has its own copy, and none removes the
 * folder another one's runner works in.
 */
export const changed = (side: Framework, change: string, owner: string): string => {
  const source = apps.folderOf(side);
  const target = `${TOPIC}${COPY_PREFIX}${side}-${change}-${owner}`;
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  for (const name of ['test', 'tsconfig.json', 'vitest.config.ts', 'vitest.variants.config.ts']) {
    cpSync(`${source}/${name}`, `${target}/${name}`, { recursive: true });
  }
  cpSync(`${source}/src`, `${target}/src`, {
    recursive: true,
    filter: (path) => !path.endsWith('/src/assets'),
  });
  cpSync(`${source}/src/assets/changes/${change}`, target, { recursive: true });
  return target;
};

/**
 * Runs the test runner of a side in `folder` on `files` (the side's own `npm test` without them);
 * files of `test/variants/` run with the variants config.
 */
export const runTests = async (folder: string, ...files: string[]): Promise<SideRun> => {
  const report = `${tmpdir()}/nvl-testing-${String(process.hrtime.bigint())}.json`;
  const config = files.some((f) => f.includes('variants/'))
    ? ['-c', 'vitest.variants.config.ts']
    : [];
  const { code, output } = await run(
    // The default reporter too: a hook's error is in its output only, never in the report.
    [
      VITEST,
      'run',
      ...config,
      ...files,
      '--reporter=default',
      '--reporter=json',
      `--outputFile.json=${report}`,
    ],
    folder,
  );
  let tests: SideTest[] = [];
  try {
    const json = JSON.parse(readFileSync(report, 'utf8')) as JsonReport;
    tests = json.testResults.flatMap((file) =>
      file.assertionResults.map((t) => ({
        id: /^\[([a-z0-9-]+)\]/.exec(t.title)?.[1] ?? t.title,
        isPassed: t.status === 'passed',
        failure: (t.failureMessages[0] ?? '').split('\n')[0] ?? '',
      })),
    );
  } catch {
    // No report: the runner stopped before it ran a test; `code` and `output` say why.
  }
  rmSync(report, { force: true });
  const idsOf = (isPassed: boolean): string[] =>
    tests.filter((t) => t.isPassed === isPassed).map((t) => t.id);
  return { code, tests, passed: idsOf(true), failed: idsOf(false), output };
};

/** Type-checks a folder with its own tsconfig, as `npm run x:type` does. */
export const typeCheck = async (folder: string): Promise<TypeCheck> => {
  const { code, output } = await run([TSC, '--noEmit', '-p', folder, '--pretty', 'false'], folder);
  return { code, output };
};

/** The failure of one test of a run; empty when it passed or did not run. */
export const failureOf = (sideRun: SideRun, id: string): string =>
  sideRun.tests.find((t) => t.id === id)?.failure ?? '';

/** The lines of a file that are code: no blank lines, no comment lines. */
const codeLinesOf = (file: string): string[] =>
  readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !/^(\/\/|\/\*|\*)/.test(line));

/** What a team wrote in one test file, counted the same way on both sides. */
export interface FileCount {
  /** Every line of code of the file. */
  readonly lines: number;
  /** The lines between the imports and the first `test(`: the fixture, the mocks, the setup. */
  readonly setup: number;
  /** The lines that name the class or the mock of each dependency, outside the imports. */
  readonly naming: (pattern: RegExp) => number;
}

/** Counts a test file of a side; `file` is relative to the side's folder. */
export const countOf = (side: Framework, file: string): FileCount => {
  const lines = codeLinesOf(`${apps.folderOf(side)}/${file}`);
  // An import ends at the first line that ends with `;`.
  let body = 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index]?.startsWith('import ') === true) {
      let end = index;
      while (lines[end]?.endsWith(';') !== true) {
        end += 1;
      }
      body = end + 1;
      index = end;
    }
  }
  const afterImports = lines.slice(body);
  const firstTest = afterImports.findIndex((line) => line.startsWith('test('));
  const setup = afterImports.slice(0, firstTest);
  return {
    lines: lines.length,
    setup: setup.length,
    naming: (pattern) => setup.filter((line) => pattern.test(line)).length,
  };
};
