import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { promisify, stripVTControlCharacters } from 'node:util';
import type { Framework, ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The rows of the topic: Leyyo, NestJS as documented (`HttpService`), NestJS with nestia. */
export type Row = 'leyyo' | 'nest' | 'nestia';

/** Every row, in the order of the tables. */
export const ROWS: readonly Row[] = ['leyyo', 'nest', 'nestia'];

/** The states of the stock service: as first written and after one change each. */
export type ServerState = 'v1' | 'moved' | 'renamed' | 'required' | 'new-error';

/** The time limit of a scenario: it starts several processes or compiles a project. */
export const TEST_TIMEOUT_MS = 90_000;

const run = promisify(execFile);
const frameworkOf = (row: Row): Framework => (row === 'leyyo' ? 'leyyo' : 'nest');
const entryOf = (row: Row, name: string): string => (row === 'nestia' ? `nestia/${name}` : name);

/** The stock service of a row and the sales desk that calls it, each in a process of its own. */
export interface Pair {
  readonly stock: ShopApp;
  readonly desk: ShopApp;
}

/**
 * Starts the stock service of a row in a state and the desk of the row, built once against the
 * first state and pointed at that service; `deskOptions` are Node.js options of the desk (the
 * condition that names another installed contract), `env` variables both processes get.
 */
const startPair = async (
  row: Row,
  state: ServerState,
  deskOptions = '',
  env: Readonly<Record<string, string>> = {},
): Promise<Pair> => {
  const stock = await apps.start(frameworkOf(row), entryOf(row, `server.${state}.main`), env);
  try {
    const desk = await apps.start(frameworkOf(row), entryOf(row, 'client.main'), {
      ...env,
      STOCK_REMOTE_BASE_URL: stock.url,
      ...(deskOptions === '' ? {} : { NODE_OPTIONS: deskOptions }),
    });
    return { stock, desk };
  } catch (e) {
    await stock.stop();
    throw e;
  }
};

/** Runs a scenario against a started pair and stops both processes after it. */
export const withPair = async <T>(
  row: Row,
  state: ServerState,
  scenario: (pair: Pair) => Promise<T>,
  deskOptions = '',
  env: Readonly<Record<string, string>> = {},
): Promise<T> => {
  const pair = await startPair(row, state, deskOptions, env);
  try {
    return await scenario(pair);
  } finally {
    await Promise.all([pair.desk.stop(), pair.stock.stop()]);
  }
};

/** Asks the desk for a bike. */
export const bikeAt = (desk: ShopApp, bikeId: string): Promise<ShopReply> =>
  desk.send({ method: 'GET', path: `/desk/bikes/${bikeId}` });

/** Asks the desk to hold one bike back. */
export const reserveAt = (desk: ShopApp, bikeId: string): Promise<ShopReply> =>
  desk.send({ method: 'POST', path: '/desk/reservations', body: { bikeId, quantity: 1 } });

/** How a type check ended: the exit code of the compiler and what it printed. */
export interface TypeCheck {
  readonly code: number;
  readonly output: string;
}

/**
 * Type-checks the unchanged desk of a row against the contract of another state of the stock
 * service: `tsc` with the row's `tsconfig.contract-{state}.json` on Leyyo, `ttsc` with
 * `tsconfig.nestia.sdk-{state}.json` on nestia. The hand-written NestJS client shares nothing
 * with its server, so it has no such check.
 */
export const typeCheck = async (
  row: 'leyyo' | 'nestia',
  state: Exclude<ServerState, 'v1'>,
): Promise<TypeCheck> => {
  const [compiler, project] =
    row === 'leyyo'
      ? ['tsc', `tsconfig.contract-${state}.json`]
      : ['ttsc', `tsconfig.nestia.sdk-${state}.json`];
  try {
    const done = await run('npx', ['--no-install', compiler, '-p', project, '--pretty', 'false'], {
      cwd: apps.folderOf(frameworkOf(row)),
      env: { ...process.env, NO_COLOR: '1' },
    });
    return { code: 0, output: `${done.stdout}${done.stderr}` };
  } catch (e) {
    const failed = e as { code?: number; stdout?: string; stderr?: string };
    // ttsc colours its output whatever it is told.
    const output = stripVTControlCharacters(`${failed.stdout ?? ''}${failed.stderr ?? ''}`);
    return { code: failed.code ?? -1, output };
  }
};

/** The size of what a side wrote: its files and their lines without blanks and comments. */
export interface CodeSize {
  readonly files: number;
  readonly lines: number;
}

const filesBelow = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => filesBelow(`${path}/${name}`))
    : [path];

const codeLinesOf = (file: string): number => {
  let isInBlock = false;
  let count = 0;
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (isInBlock) {
      isInBlock = !line.includes('*/');
    } else if (line.startsWith('/*')) {
      isInBlock = !line.includes('*/');
    } else if (line !== '' && !line.startsWith('//')) {
      count += 1;
    }
  }
  return count;
};

/**
 * Counts the files and folders of a row, given below `src/` of its application, a folder with
 * every file below it.
 */
export const sizeOf = (row: Row, paths: readonly string[]): CodeSize => {
  const root = `${apps.folderOf(frameworkOf(row))}/src/${row === 'nestia' ? 'assets/nestia/' : ''}`;
  const files = paths.flatMap((path) => filesBelow(`${root}${path}`));
  return { files: files.length, lines: files.reduce((sum, file) => sum + codeLinesOf(file), 0) };
};
