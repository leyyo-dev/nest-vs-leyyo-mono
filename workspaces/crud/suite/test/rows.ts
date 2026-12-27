import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createClient } from '@hey-api/openapi-ts';
import type { Framework, ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/**
 * The rows of the topic: Leyyo, NestJS as documented (every `@ApiProperty` written), NestJS
 * built by `nest build` with the CLI plugin of `@nestjs/swagger`.
 */
export type Row = 'leyyo' | 'nest' | 'plugin';

/** Every row, in the order of the tables. */
export const ROWS: readonly Row[] = ['leyyo', 'nest', 'plugin'];

/** The time limit of a scenario: it starts several processes, compiles or generates. */
export const TEST_TIMEOUT_MS = 120_000;

/** The folder of the repository, where most tools of `node_modules/.bin` are. */
const ROOT = fileURLToPath(new URL('../../../..', import.meta.url));
/**
 * Where a tool is looked up, as `npm exec` does from the NestJS application: its own
 * `node_modules/.bin` first, then the repository's. npm may keep a tool in the workspace that
 * declares it (`@nestjs/cli` 12.1 is installed below `crud/nest`, not at the root).
 */
const BINS = [
  fileURLToPath(new URL('../../nest/node_modules/.bin', import.meta.url)),
  join(ROOT, 'node_modules/.bin'),
];
const run = promisify(execFile);

/** The application folder of a row. */
const frameworkOf = (row: Row): Framework => (row === 'leyyo' ? 'leyyo' : 'nest');

const entryOf = (row: Row, state: string): string =>
  row === 'plugin' ? `plugin/server.${state}.main` : `server.${state}.main`;

/** Where a row serves its OpenAPI document. */
const documentPathOf = (row: Row): string =>
  row === 'leyyo' ? '/infra/openapi.json' : '/docs-json';

/** Starts the bike service of a row in a state (`v1`, `color`, `cents`, a `forgot-...`). */
const startServer = (row: Row, state: string): Promise<ShopApp> =>
  apps.start(frameworkOf(row), entryOf(row, state), { API_DOC_IS_SERVED: 'true' });

/** Runs a scenario against the bike service of a row in a state and stops it after. */
export const withServer = async <T>(
  row: Row,
  state: string,
  scenario: (server: ShopApp) => Promise<T>,
): Promise<T> => {
  const server = await startServer(row, state);
  try {
    return await scenario(server);
  } finally {
    await server.stop();
  }
};

/** The bike service of a row and the sales desk that calls it, each in a process of its own. */
export interface Pair {
  readonly server: ShopApp;
  readonly desk: ShopApp;
}

/**
 * Runs a scenario against the bike service of a row in a state and the desk of the row, which
 * is built once, against the first state, and pointed at that service.
 */
export const withPair = async <T>(
  row: 'leyyo' | 'nest',
  state: string,
  scenario: (pair: Pair) => Promise<T>,
): Promise<T> => {
  const server = await startServer(row, state);
  try {
    const desk = await apps.start(row, 'client.main', { BIKE_REMOTE_BASE_URL: server.url });
    try {
      return await scenario({ server, desk });
    } finally {
      await desk.stop();
    }
  } finally {
    await server.stop();
  }
};

/** A request without a body. */
export const get = (app: ShopApp, path: string): Promise<ShopReply> =>
  app.send({ method: 'GET', path });

/** A `POST` with a JSON body. */
export const post = (app: ShopApp, path: string, body: unknown): Promise<ShopReply> =>
  app.send({ method: 'POST', path, body });

/** A `PATCH` with a JSON body. */
export const patch = (app: ShopApp, path: string, body: unknown): Promise<ShopReply> =>
  app.send({ method: 'PATCH', path, body });

/** The bikes a service lists: the `items` of Leyyo's page, the array of NestJS. */
export const listOf = async (row: Row, server: ShopApp): Promise<unknown[]> => {
  const reply = await get(server, '/bikes');
  return row === 'leyyo' ? (reply.body as { items: unknown[] }).items : (reply.body as unknown[]);
};

type Json = Readonly<Record<string, unknown>>;

/** A value below the keys of a JSON document. */
export const at = (value: unknown, ...keys: string[]): unknown => {
  let found = value;
  for (const key of keys) {
    found = typeof found === 'object' && found !== null ? (found as Json)[key] : undefined;
  }
  return found;
};

/** The OpenAPI document a running bike service serves. */
export const documentOf = async (row: Row, server: ShopApp): Promise<unknown> => {
  const reply = await get(server, documentPathOf(row));
  if (reply.status !== 200) {
    throw new Error(`no document: ${String(reply.status)} ${JSON.stringify(reply.body)}`);
  }
  return reply.body;
};

/** The names of the fields of a schema of a document. */
export const fieldsOf = (document: unknown, schema: string): string[] =>
  Object.keys(at(document, 'components', 'schemas', schema, 'properties') ?? {});

/** The names of the fields of the JSON body of an operation, a `$ref` followed. */
export const bodyFieldsOf = (document: unknown, path: string, method: string): string[] => {
  const schema = at(
    document,
    'paths',
    path,
    method,
    'requestBody',
    'content',
    'application/json',
    'schema',
  );
  const ref = at(schema, '$ref');
  return typeof ref === 'string'
    ? fieldsOf(document, ref.replace('#/components/schemas/', ''))
    : Object.keys(at(schema, 'properties') ?? {});
};

/** How a tool ended: its exit code and what it printed. */
export interface ToolRun {
  readonly code: number;
  readonly output: string;
}

const tool = async (name: string, args: readonly string[], cwd: string): Promise<ToolRun> => {
  try {
    const bin = BINS.map((folder) => join(folder, name)).find((path) => existsSync(path));
    const done = await run(bin ?? name, [...args], {
      cwd,
      env: { ...process.env, NO_COLOR: '1' },
    });
    return { code: 0, output: `${done.stdout}${done.stderr}` };
  } catch (e) {
    const failed = e as { code?: number; stdout?: string; stderr?: string };
    return { code: failed.code ?? -1, output: `${failed.stdout ?? ''}${failed.stderr ?? ''}` };
  }
};

/** Type-checks a project of an application: a `tsconfig` file or a folder that holds one. */
export const typeCheck = (framework: Framework, project: string): Promise<ToolRun> =>
  tool('tsc', ['-p', project, '--noEmit', '--pretty', 'false'], apps.folderOf(framework));

/**
 * Type-checks the front end of a side (`src/assets/frontend/bike-card.ts`, written for the first
 * bike service) against the types `@hey-api/openapi-ts` writes from a document.
 */
export const frontEndCheck = async (framework: Framework, document: unknown): Promise<ToolRun> => {
  const folder = await mkdtemp(join(tmpdir(), 'nvl-crud-'));
  try {
    await createClient({
      input: document as Record<string, unknown>,
      output: folder,
      plugins: ['@hey-api/typescript'],
      logs: { level: 'silent' },
    });
    await cp(
      join(apps.folderOf(framework), 'src/assets/frontend/bike-card.ts'),
      join(folder, 'bike-card.ts'),
    );
    const options = ['--noEmit', '--strict', '--pretty', 'false', '--target', 'es2022'];
    const modules = ['--module', 'esnext', '--moduleResolution', 'bundler'];
    return await tool(
      'tsc',
      [...options, ...modules, '--allowImportingTsExtensions', 'bike-card.ts'],
      folder,
    );
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

/** The size of what a side wrote: its files and their lines without blanks and comments. */
export interface CodeSize {
  readonly files: number;
  readonly lines: number;
}

const filesBelow = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path)
        .sort()
        .flatMap((name) => filesBelow(`${path}/${name}`))
    : [path];

/** The lines of a text without blank lines and comments. */
const codeLinesOf = (text: string): string[] => {
  let isInBlock = false;
  const lines: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (isInBlock) {
      isInBlock = !line.includes('*/');
    } else if (line.startsWith('/*')) {
      isInBlock = !line.includes('*/');
    } else if (line !== '' && !line.startsWith('//')) {
      lines.push(line);
    }
  }
  return lines;
};

/** Counts files and folders of an application, given below its `src/`. */
export const sizeOf = (framework: Framework, paths: readonly string[]): CodeSize => {
  const root = `${apps.folderOf(framework)}/src/`;
  const files = paths.flatMap((path) => filesBelow(`${root}${path}`));
  return {
    files: files.length,
    lines: files.reduce((sum, file) => sum + codeLinesOf(readFileSync(file, 'utf8')).length, 0),
  };
};

/** What differs between two folders of an application: the files, the lines added and removed. */
export interface Change {
  /** The changed files with their added and removed code lines, e.g. `bike.dto.ts +2 -0`. */
  readonly files: readonly string[];
  readonly added: number;
  readonly removed: number;
}

/**
 * Compares two states of an application, folders below its `src/` with the same files: the code
 * lines only one of them has, file by file.
 */
export const changeOf = (framework: Framework, from: string, to: string): Change => {
  const root = `${apps.folderOf(framework)}/src/`;
  const files: string[] = [];
  let added = 0;
  let removed = 0;
  for (const file of filesBelow(`${root}${to}`)) {
    const name = file.slice(`${root}${to}/`.length);
    const before = existsSync(`${root}${from}/${name}`)
      ? codeLinesOf(readFileSync(`${root}${from}/${name}`, 'utf8'))
      : [];
    const after = codeLinesOf(readFileSync(file, 'utf8'));
    const left = [...before];
    let plus = 0;
    for (const line of after) {
      const index = left.indexOf(line);
      if (index === -1) {
        plus += 1;
      } else {
        left.splice(index, 1);
      }
    }
    if (plus > 0 || left.length > 0) {
      files.push(`${name} +${String(plus)} -${String(left.length)}`);
      added += plus;
      removed += left.length;
    }
  }
  return { files, added, removed };
};

/** What a generator wrote into an empty project: the files and their code lines. */
export interface Generated {
  readonly output: string;
  /** Every file the command created or changed, with its code lines, e.g. `src/bike.dto.ts 12`. */
  readonly files: readonly string[];
  readonly lines: number;
  /** The text of each file it created or changed, by its path in the project. */
  readonly texts: Readonly<Record<string, string>>;
}

/**
 * Runs the commands of a generator in an empty project (the given files and nothing else, no
 * `node_modules`) and lists what it left there besides them.
 */
export const generate = async (
  seed: Readonly<Record<string, string>>,
  commands: readonly (readonly [string, ...string[]])[],
): Promise<Generated> => {
  const folder = await mkdtemp(join(tmpdir(), 'nvl-crud-gen-'));
  try {
    for (const [name, text] of Object.entries(seed)) {
      const path = join(folder, name);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, text);
    }
    let output = '';
    for (const [name, ...args] of commands) {
      const done = await tool(name, args, folder);
      output += done.output;
    }
    const files: string[] = [];
    const texts: Record<string, string> = {};
    let lines = 0;
    for (const file of filesBelow(folder)) {
      const name = file.slice(folder.length + 1);
      const text = await readFile(file, 'utf8');
      if (seed[name] !== text) {
        const count = codeLinesOf(text).length;
        files.push(`${name} ${String(count)}`);
        texts[name] = text;
        lines += count;
      }
    }
    return { output, files, lines, texts };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};
