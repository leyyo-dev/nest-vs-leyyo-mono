import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { promisify, stripVTControlCharacters } from 'node:util';
import type { ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { folderOf, freePort, start, type Package, type Side } from './apps.ts';

/**
 * The rows of the topic: Leyyo (a contract package and `@Remote`), NestJS as documented (a shared
 * library with a hand-written `HttpService` client), NestJS with the SDK nestia generates.
 */
export type Row = 'leyyo' | 'nest' | 'nestia';

/** Every row, in the order of the tables. */
const ROWS: readonly Row[] = ['leyyo', 'nest', 'nestia'];

/** The versions of the inventory service and of its SDK: as first published and after one change each. */
export type Version = 'v1' | 'added' | 'renamed' | 'new-error';

/** The time limit of a scenario: it starts several processes or compiles a project. */
export const TEST_TIMEOUT_MS = 90_000;

const run = promisify(execFile);
const sideOf = (row: Row): Side => (row === 'leyyo' ? 'leyyo' : 'nest');
const entryOf = (row: Row, name: string): string => (row === 'nestia' ? `nestia/${name}` : name);

/** Runs a scenario once per row, at the same time, and gives the results by row. */
export const each = async <T>(scenario: (row: Row) => Promise<T>): Promise<Record<Row, T>> => {
  const [leyyo, nest, nestia] = await Promise.all(ROWS.map(scenario));
  return { leyyo, nest, nestia } as Record<Row, T>;
};

/** What a scenario starts besides the inventory of a version and the orders service of the row. */
export interface ShopOptions {
  /** A regional inventory between the orders service and the inventory: C → B → A. */
  readonly hasRegional?: boolean;
  /** `INVENTORY_REMOTE_TIMEOUT_MS` of the orders service; 3000 without it. */
  readonly timeoutMs?: number;
  /** Environment of the inventory service. */
  readonly inventoryEnv?: Readonly<Record<string, string>>;
  /** Node.js options of the orders service: the condition that names another installed SDK. */
  readonly ordersOptions?: string;
}

/** The services of a row a scenario runs against, each in a process of its own. */
export interface Shop {
  readonly inventory: ShopApp;
  readonly orders: ShopApp;
  /** The regional inventory, when the scenario asked for one. */
  readonly regional?: ShopApp;
}

/** Starts the orders service of a row, built once against the first SDK, pointed at an address. */
export const startOrders = (
  row: Row,
  inventoryUrl: string,
  options: ShopOptions = {},
): Promise<ShopApp> =>
  start(sideOf(row), 'orders', entryOf(row, 'main'), {
    INVENTORY_REMOTE_BASE_URL: inventoryUrl,
    ...(options.timeoutMs === undefined
      ? {}
      : { INVENTORY_REMOTE_TIMEOUT_MS: String(options.timeoutMs) }),
    ...(options.ordersOptions === undefined ? {} : { NODE_OPTIONS: options.ordersOptions }),
  });

/**
 * Starts the inventory of a row in a version, the orders service of the row and, when asked, a
 * regional inventory between them; runs the scenario and stops every process after it.
 */
export const withShop = async <T>(
  row: Row,
  version: Version,
  scenario: (shop: Shop) => Promise<T>,
  options: ShopOptions = {},
): Promise<T> => {
  const started: ShopApp[] = [];
  try {
    const inventory = await start(
      sideOf(row),
      'inventory',
      entryOf(row, `server.${version}.main`),
      options.inventoryEnv,
    );
    started.push(inventory);
    let target = inventory.url;
    let regional: ShopApp | undefined;
    if (options.hasRegional === true) {
      regional = await start(sideOf(row), 'orders', entryOf(row, 'regional.main'), {
        UPSTREAM_BASE_URL: inventory.url,
      });
      started.push(regional);
      target = regional.url;
    }
    const orders = await startOrders(row, target, options);
    started.push(orders);
    return await scenario({ inventory, orders, ...(regional === undefined ? {} : { regional }) });
  } finally {
    await Promise.all(started.map((app) => app.stop()));
  }
};

/** Asks the orders service to place an order of one article. */
export const place = (
  orders: ShopApp,
  sku: string,
  headers: Readonly<Record<string, string>> = {},
): Promise<ShopReply> =>
  orders.send({ method: 'POST', path: '/orders', body: { sku, quantity: 1 }, headers });

/** Asks the orders service how many of an article are left. */
export const availability = (orders: ShopApp, sku: string): Promise<ShopReply> =>
  orders.send({ method: 'GET', path: `/orders/availability/${sku}` });

/** An error answer of Leyyo without what changes from call to call: its time, its correlation id, the duration of the outgoing call. */
export const stable = (reply: ShopReply): ShopReply => {
  const body = { ...(reply.body as Record<string, unknown>) };
  delete body['time'];
  delete body['correlation'];
  if (typeof body['params'] === 'object' && body['params'] !== null) {
    const params = { ...(body['params'] as Record<string, unknown>) };
    delete params['durationMs'];
    body['params'] = params;
  }
  return { status: reply.status, body };
};

/** What the `catch` of an orders service held after a reservation that failed. */
export interface Finding {
  readonly caught: string;
  readonly isOutOfStock: boolean;
  readonly name?: string;
  readonly status?: number;
  readonly sku?: string;
  readonly available?: number;
  readonly message?: string;
}

/** Asks the orders service to try a reservation and to say what its `catch` held. */
export const probe = async (
  orders: ShopApp,
  sku: string,
  headers: Readonly<Record<string, string>> = {},
): Promise<Finding> => {
  const reply = await orders.send({
    method: 'POST',
    path: '/orders/probe',
    body: { sku, quantity: 1 },
    headers,
  });
  return reply.body as Finding;
};

/** A stand-in for the inventory service that keeps the headers of every request it gets. */
export interface Recorder {
  readonly url: string;
  readonly requests: IncomingHttpHeaders[];
  close(): Promise<void>;
}

/** Starts a server that answers every request with a reservation and records its headers. */
export const startRecorder = async (): Promise<Recorder> => {
  const requests: IncomingHttpHeaders[] = [];
  const server = createServer((request, response) => {
    requests.push(request.headers);
    request.resume();
    request.on('end', () => {
      response.writeHead(201, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify({ reservationId: 'reservation-000001', sku: 'gravel-one', quantity: 1 }),
      );
    });
  });
  const port = await freePort();
  await new Promise<void>((resolve) => {
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${String(port)}`,
    requests,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
};

/** How a type check ended: the exit code of the compiler and what it printed. */
export interface TypeCheck {
  readonly code: number;
  readonly output: string;
}

/**
 * Type-checks the unchanged orders service of a row against another version of the SDK, as if
 * the team had installed it and changed nothing: `tsc` with `tsconfig.sdk-{version}.json` on
 * Leyyo and on the shared library of NestJS, `ttsc` with `tsconfig.nestia.sdk-{version}.json` on
 * nestia.
 */
export const typeCheck = async (row: Row, version: Exclude<Version, 'v1'>): Promise<TypeCheck> => {
  const [compiler, project] =
    row === 'nestia'
      ? ['ttsc', `tsconfig.nestia.sdk-${version}.json`]
      : ['tsc', `tsconfig.sdk-${version}.json`];
  try {
    const done = await run('npx', ['--no-install', compiler, '-p', project, '--pretty', 'false'], {
      cwd: folderOf(sideOf(row), 'orders'),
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
 * Counts files and folders of a package of a side, given from the folder of the package; a
 * folder counts with every file below it.
 */
export const sizeOf = (side: Side, name: Package, paths: readonly string[]): CodeSize => {
  const files = paths.flatMap((path) => filesBelow(`${folderOf(side, name)}/${path}`));
  return { files: files.length, lines: files.reduce((sum, file) => sum + codeLinesOf(file), 0) };
};
