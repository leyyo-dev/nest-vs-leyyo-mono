// The NestJS side from an empty folder to `GET /bikes` answering 200, step by step as its
// documentation tells a developer; every observation is kept for the scenarios.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import {
  filesOf,
  installedOf,
  isSource,
  isTest,
  run,
  sizeOf,
  start,
  type CodeSize,
  type Installed,
  type Ran,
  type Reply,
} from './shell.ts';

/** The release of `@nestjs/cli` the journey runs; the counts of the scenarios belong to it. */
export const NEST_CLI_VERSION = '12.0.15';

/** Everything the NestJS journey saw. */
export interface NestJourney {
  /** `nest new velo-shop`, which installs the packages too. */
  readonly create: Ran;
  /** Files of the new project, the lock file not counted. */
  readonly scaffold: readonly string[];
  readonly source: CodeSize;
  readonly tests: CodeSize;
  readonly installed: Installed;
  /** `GET /` of `npm run start:dev`, and how long the command took to answer. */
  readonly hello: Reply;
  readonly helloMs: number;
  /** `GET /bikes` before the generator. */
  readonly before: Reply;
  readonly generate: Ran;
  readonly generated: readonly string[];
  readonly generatedSource: CodeSize;
  readonly generatedTests: CodeSize;
  /** Whether the generator changed `src/app.module.ts`, and the dependencies it added. */
  readonly isModuleChanged: boolean;
  readonly addedDependencies: readonly string[];
  /** `GET /bikes` right after the generator, nothing written by hand. */
  readonly first200: Reply;
  readonly first200Ms: number;
  readonly created: Reply;
  readonly removed: Reply;
  readonly test: Ran;
  readonly lint: Ran;
  readonly format: Ran;
  readonly build: Ran;
  /** The built application (`npm run start:prod`). */
  readonly builtBikes: Reply;
  readonly builtRemoved: Reply;
  readonly builtLog: string;
  /** `PORT=abc npm run start:prod`. */
  readonly badPortCode: number | undefined;
  readonly badPortLog: string;
  readonly isBadPortSocket: boolean;
  /** `nest generate resource wheels --skip-import`: the resource registered nowhere. */
  readonly skipped: Ran;
  readonly skippedBuild: Ran;
  readonly skippedTest: Ran;
  readonly skippedWheels: Reply;
  readonly skippedBikes: Reply;
}

const START_TIMEOUT_MS = 120_000;
const CHANGE_TIMEOUT_MS = 60_000;

const dependenciesOf = (project: string): string[] =>
  Object.keys(
    (
      JSON.parse(readFileSync(`${project}/package.json`, 'utf8')) as {
        dependencies: Record<string, string>;
      }
    ).dependencies,
  );

/** Runs the journey in `work`, which must be outside every repository and npm workspace. */
export const runNestJourney = async (work: string): Promise<NestJourney> => {
  const create = await run(work, 'npx', [
    '--yes',
    `@nestjs/cli@${NEST_CLI_VERSION}`,
    'new',
    'velo-shop',
    '--package-manager',
    'npm',
  ]);
  const project = `${work}/velo-shop`;
  const scaffold = filesOf(project).filter((path) => path !== 'package-lock.json');
  const installed = await installedOf(project);
  const moduleFile = `${project}/src/app.module.ts`;
  const moduleBefore = readFileSync(moduleFile, 'utf8');
  const dependenciesBefore = dependenciesOf(project);

  let startedAt = performance.now();
  const dev = await start(project, 'npm', ['run', 'start:dev']);
  try {
    const hello = await dev.until('/', (reply) => reply.status === 200, START_TIMEOUT_MS);
    const helloMs = Math.round(performance.now() - startedAt);
    const before = await dev.send('GET', '/bikes');

    const generate = await run(project, 'npx', [
      'nest',
      'generate',
      'resource',
      'bikes',
      '--type',
      'rest',
      '--crud',
    ]);
    startedAt = performance.now();
    const first200 = await dev.until('/bikes', (reply) => reply.status === 200, CHANGE_TIMEOUT_MS);
    const first200Ms = Math.round(performance.now() - startedAt);
    const created = await dev.send('POST', '/bikes', {});
    const removed = await dev.send('DELETE', '/bikes/1');
    await dev.stop();
    const generated = filesOf(project).filter((path) => path.startsWith('src/bikes/'));

    const test = await run(project, 'npm', ['test']);
    const lint = await run(project, 'npm', ['run', 'lint']);
    const format = await run(project, 'npx', ['prettier', '--check', 'src', 'test']);
    const build = await run(project, 'npm', ['run', 'build']);

    const built = await start(project, 'npm', ['run', 'start:prod']);
    let builtBikes: Reply;
    let builtRemoved: Reply;
    try {
      builtBikes = await built.until('/bikes', (reply) => reply.status !== 0, START_TIMEOUT_MS);
      builtRemoved = await built.send('DELETE', '/bikes/1');
    } finally {
      await built.stop();
    }

    const badPort = await start(project, 'npm', ['run', 'start:prod'], { PORT: 'abc' });
    let badPortCode: number | undefined;
    let isBadPortSocket: boolean;
    try {
      await badPort.outputMatching(/successfully started/, 20_000);
      badPortCode = badPort.code;
      // The line is written while the server binds; on a busy machine the file follows a moment
      // later, so it is looked for up to 5 s.
      const isSocket = (): boolean =>
        existsSync(`${project}/abc`) && statSync(`${project}/abc`).isSocket();
      for (let tries = 0; !isSocket() && tries < 50; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      isBadPortSocket = isSocket();
    } finally {
      await badPort.stop();
      await rm(`${project}/abc`, { force: true });
    }

    const skipped = await run(project, 'npx', [
      'nest',
      'generate',
      'resource',
      'wheels',
      '--type',
      'rest',
      '--crud',
      '--skip-import',
    ]);
    const skippedBuild = await run(project, 'npm', ['run', 'build']);
    const skippedTest = await run(project, 'npm', ['test']);
    const unregistered = await start(project, 'npm', ['run', 'start:prod']);
    let skippedWheels: Reply;
    let skippedBikes: Reply;
    try {
      skippedBikes = await unregistered.until(
        '/bikes',
        (reply) => reply.status !== 0,
        START_TIMEOUT_MS,
      );
      skippedWheels = await unregistered.send('GET', '/wheels');
    } finally {
      await unregistered.stop();
    }

    return {
      create,
      scaffold,
      source: sizeOf(project, scaffold.filter(isSource)),
      tests: sizeOf(project, scaffold.filter(isTest)),
      installed,
      hello,
      helloMs,
      before,
      generate,
      generated,
      generatedSource: sizeOf(project, generated.filter(isSource)),
      generatedTests: sizeOf(project, generated.filter(isTest)),
      isModuleChanged: readFileSync(moduleFile, 'utf8') !== moduleBefore,
      addedDependencies: dependenciesOf(project).filter(
        (name) => !dependenciesBefore.includes(name),
      ),
      first200,
      first200Ms,
      created,
      removed,
      test,
      lint,
      format,
      build,
      builtBikes,
      builtRemoved,
      builtLog: built.output,
      badPortCode,
      badPortLog: badPort.output,
      isBadPortSocket,
      skipped,
      skippedBuild,
      skippedTest,
      skippedWheels,
      skippedBikes,
    };
  } finally {
    await dev.stop();
  }
};
