// The Leyyo side from an empty folder to `GET /bikes` answering 200, step by step as a developer
// types it; every observation is kept for the scenarios, nothing is asserted here.
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import {
  codeLinesOf,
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

/** The release of `@leyyo/create` the journey runs; the counts of the scenarios belong to it. */
export const LEYYO_CREATE_VERSION = '2.0.122';

/** What the names `create-leyyo` resolve to, read from the registries without running them. */
interface CreateName {
  /** The registry of the `@leyyo` scope in the npm config of the machine. */
  readonly scopeRegistry: string;
  /** `create-leyyo` on the default registry: its version and whether it runs `@leyyo/create`. */
  readonly onDefault: { readonly version: string; readonly runsLeyyoCreate: boolean };
  /** `create-leyyo` on the registry of the scope. */
  readonly onScope: { readonly version: string; readonly runsLeyyoCreate: boolean };
  /** `npm create leyyo velo-shop --registry <the scope's registry>` in an empty folder. */
  readonly attempt: Ran;
  /** Whether that attempt wrote the project. */
  readonly attemptWroteProject: boolean;
}

/** Lines of code a developer added to and took out of the files the tools wrote. */
interface HandWritten {
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

/** Everything the Leyyo journey saw. */
export interface LeyyoJourney {
  readonly createName: CreateName;
  readonly create: Ran;
  /** Files of the new project, written and installed by the command. */
  readonly scaffold: readonly string[];
  readonly source: CodeSize;
  readonly tests: CodeSize;
  readonly install: Ran;
  readonly installed: Installed;
  /** `npm run check` straight after `npm install`, before anything else ran. */
  readonly firstCheck: Ran;
  /** `npm test` straight after it. */
  readonly firstTest: Ran;
  /** `GET /hello` of `npm run dev`, and how long the command took to answer. */
  readonly hello: Reply;
  readonly helloMs: number;
  readonly generate: Ran;
  readonly generated: readonly string[];
  readonly generatedSource: CodeSize;
  readonly generatedTests: CodeSize;
  /** `src/bike.controller.ts` as the generator wrote it. */
  readonly generatedController: string;
  /** Whether the generator changed `src/main.ts`, and the lines of code it added there. */
  readonly isEntryChanged: boolean;
  readonly entryAdded: readonly string[];
  /**
   * `GET /bikes` right after the generator, nothing written by hand: the first answer that is
   * not the 404 of the application still running without the new files, the log of that
   * request, and how long the watcher took from the end of the generator to that answer.
   */
  readonly stub: Reply;
  readonly stubLog: string;
  readonly registeredMs: number;
  /** `npm run check` in that state, `npm run dev` running. */
  readonly generatedCheck: Ran;
  /** `GET /bikes` once `list` is written. */
  readonly first200: Reply;
  readonly first200Ms: number;
  /** What was written by hand until that 200. */
  readonly handWritten: HandWritten;
  readonly build: Ran;
  /** The built application (`npm start`) with the same code: the route says nothing of who may call it. */
  readonly builtHello: Reply;
  readonly builtBikes: Reply;
  readonly builtLog: string;
  /** The built application once `list` is `@Public()`. */
  readonly publicBikes: Reply;
  readonly publicHandWritten: HandWritten;
  /** `src/bike.controller.ts` at the end, with everything written by hand in it. */
  readonly finalController: string;
  /** `npm run check` of the project at the end, with everything written by hand in it. */
  readonly finalCheck: Ran;
  /** `PORT=abc npm start`. */
  readonly badPortCode: number | undefined;
  readonly badPortLog: string;
  /** `leyyo generate resource Wheel --no-remote` with no `npm run dev` running. */
  readonly offlineGenerate: Ran;
  /** `npm run check` straight after it, then `npx leyyo extract` and `npm run check` again. */
  readonly offlineCheck: Ran;
  readonly offlineGen: Ran;
  readonly offlineCheckAfter: Ran;
}

const START_TIMEOUT_MS = 90_000;
const CHANGE_TIMEOUT_MS = 30_000;

const view = async (cwd: string, registry: readonly string[]): Promise<CreateName['onDefault']> => {
  const ran = await run(cwd, 'npm', [
    'view',
    'create-leyyo',
    'version',
    'dependencies',
    '--json',
    ...registry,
  ]);
  // npm prints the bare version when the package has no dependencies.
  const record = JSON.parse(ran.output) as
    string | { version: string; dependencies?: Record<string, string> };
  return typeof record === 'string'
    ? { version: record, runsLeyyoCreate: false }
    : {
        version: record.version,
        runsLeyyoCreate: record.dependencies?.['@leyyo/create'] !== undefined,
      };
};

const createNameOf = async (work: string): Promise<CreateName> => {
  const folder = `${work}/create-leyyo`;
  await mkdir(folder, { recursive: true });
  const scopeRegistry = (await run(folder, 'npm', ['config', 'get', '@leyyo:registry'])).output
    .trim()
    .replace(/\/$/, '');
  const attempt = await run(folder, 'npm', [
    'create',
    '--yes',
    'leyyo',
    'velo-shop',
    '--registry',
    scopeRegistry,
  ]);
  return {
    scopeRegistry,
    onDefault: await view(folder, []),
    onScope: await view(folder, ['--registry', scopeRegistry]),
    attempt,
    attemptWroteProject: existsSync(`${folder}/velo-shop/package.json`),
  };
};

/** The lines of code that differ between two states of a file. */
const differenceOf = (before: string, after: string): HandWritten => {
  const left = codeLinesOf(before);
  const right = codeLinesOf(after);
  const rest = [...left];
  const added: string[] = [];
  for (const line of right) {
    const index = rest.indexOf(line);
    if (index === -1) {
      added.push(line);
    } else {
      rest.splice(index, 1);
    }
  }
  return { added, removed: rest };
};

/** Replaces one place of a file; the text it replaces must be there, else the generator changed. */
const edit = (file: string, from: string, to: string): void => {
  const text = readFileSync(file, 'utf8');
  assert.ok(text.includes(from), `${file} no longer holds: ${from}`);
  writeFileSync(file, text.replace(from, to));
};

const STUB_OF_LIST = `    return Promise.reject(
      new DeveloperError('veloshop.bike.not-implemented', 'BikeController.list is not written yet'),
    );`;

/** Runs the journey in `work`, which must be outside every repository and npm workspace. */
export const runLeyyoJourney = async (work: string): Promise<LeyyoJourney> => {
  const createName = await createNameOf(work);

  const create = await run(work, 'npm', [
    'create',
    '--yes',
    `@leyyo@${LEYYO_CREATE_VERSION}`,
    'velo-shop',
  ]);
  const project = `${work}/velo-shop`;
  const scaffold = filesOf(project);
  const main = `${project}/src/main.ts`;
  const controller = `${project}/src/bike.controller.ts`;

  // Since `@leyyo/create` 2.0.122 (cli 2.0.180, nvl-1038) the command installs the packages
  // itself, after `git init`, as `nest new` does; its output holds that of `npm install`.
  const install = create;
  const installed = await installedOf(project);
  const firstCheck = await run(project, 'npm', ['run', 'check']);
  const firstTest = await run(project, 'npm', ['test']);

  let startedAt = performance.now();
  const dev = await start(project, 'npm', ['run', 'dev']);
  try {
    const hello = await dev.until('/hello', (reply) => reply.status === 200, START_TIMEOUT_MS);
    const helloMs = Math.round(performance.now() - startedAt);

    const entryBefore = readFileSync(main, 'utf8');
    const generate = await run(project, 'npx', [
      'leyyo',
      'generate',
      'resource',
      'Bike',
      '--no-remote',
    ]);
    const generated = filesOf(project).filter(
      (path) => !scaffold.includes(path) && /^(src|test)\/bike/.test(path),
    );
    // The watcher of `npm run dev` restarts the application for the new files; until then the
    // application of before answers 404. Nothing is written by hand here.
    startedAt = performance.now();
    const stub = await dev.until(
      '/bikes',
      (reply) => reply.status !== 0 && reply.status !== 404,
      CHANGE_TIMEOUT_MS,
    );
    const registeredMs = Math.round(performance.now() - startedAt);
    const stubLog = await dev.outputMatching(/is not written yet/, 5_000);
    const entryAfter = readFileSync(main, 'utf8');
    const isEntryChanged = entryAfter !== entryBefore;
    const generatedCheck = await run(project, 'npm', ['run', 'check']);

    const controllerBefore = readFileSync(controller, 'utf8');

    startedAt = performance.now();
    edit(
      controller,
      `import type { HttpList } from '@leyyo/common-http';`,
      `import { HttpList } from '@leyyo/common-http';`,
    );
    edit(
      controller,
      STUB_OF_LIST,
      `    return Promise.resolve(HttpList.of([{ id: 'b-1', name: 'Roadster' }]));`,
    );
    const first200 = await dev.until('/bikes', (reply) => reply.status === 200, CHANGE_TIMEOUT_MS);
    const first200Ms = Math.round(performance.now() - startedAt);
    const controllerAt200 = readFileSync(controller, 'utf8');
    // The entry is the generator's from here on: nothing by hand may have touched it.
    assert.equal(readFileSync(main, 'utf8'), entryAfter);
    const controllerDifference = differenceOf(controllerBefore, controllerAt200);
    await dev.stop();

    const build = await run(project, 'npm', ['run', 'build']);
    const built = await start(project, 'npm', ['start']);
    let builtHello: Reply;
    let builtBikes: Reply;
    let builtLog: string;
    try {
      builtHello = await built.until('/hello', (reply) => reply.status === 200, START_TIMEOUT_MS);
      builtBikes = await built.send('GET', '/bikes');
      builtLog = await built.outputMatching(/leyyo\.server\.route\.unsecured/, 5_000);
    } finally {
      await built.stop();
    }

    edit(
      controller,
      `import { Controller } from '@leyyo/server';`,
      `import { Public } from '@leyyo/security';\nimport { Controller } from '@leyyo/server';`,
    );
    edit(controller, `  override list():`, `  @Public()\n  override list():`);
    await run(project, 'npm', ['run', 'build']);
    const open = await start(project, 'npm', ['start']);
    let publicBikes: Reply;
    try {
      await open.until('/hello', (reply) => reply.status === 200, START_TIMEOUT_MS);
      publicBikes = await open.send('GET', '/bikes');
    } finally {
      await open.stop();
    }
    const finalCheck = await run(project, 'npm', ['run', 'check']);
    const controllerAtEnd = readFileSync(controller, 'utf8');

    const badPort = await start(project, 'npm', ['start'], { PORT: 'abc' });
    const badPortCode = await badPort.ended(START_TIMEOUT_MS);
    await badPort.stop();

    const wheel = ['leyyo', 'generate', 'resource', 'Wheel', '--no-remote'];
    const offlineGenerate = await run(project, 'npx', wheel);
    const offlineCheck = await run(project, 'npm', ['run', 'check']);
    const offlineGen = await run(project, 'npx', ['leyyo', 'extract']);
    const offlineCheckAfter = await run(project, 'npm', ['run', 'check']);

    return {
      createName,
      create,
      scaffold,
      source: sizeOf(project, scaffold.filter(isSource)),
      tests: sizeOf(project, scaffold.filter(isTest)),
      install,
      installed,
      firstCheck,
      firstTest,
      hello,
      helloMs,
      generate,
      generated,
      generatedSource: sizeOf(project, generated.filter(isSource)),
      generatedTests: sizeOf(project, generated.filter(isTest)),
      generatedController: controllerBefore,
      isEntryChanged,
      entryAdded: differenceOf(entryBefore, entryAfter).added,
      stub,
      stubLog,
      registeredMs,
      generatedCheck,
      first200,
      first200Ms,
      handWritten: controllerDifference,
      build,
      builtHello,
      builtBikes,
      builtLog,
      publicBikes,
      publicHandWritten: differenceOf(controllerAt200, controllerAtEnd),
      finalController: controllerAtEnd,
      finalCheck,
      badPortCode,
      badPortLog: badPort.output,
      offlineGenerate,
      offlineCheck,
      offlineGen,
      offlineCheckAfter,
    };
  } finally {
    await dev.stop();
  }
};
