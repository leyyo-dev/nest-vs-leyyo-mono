import { readdirSync, readFileSync, statSync } from 'node:fs';
import type { Framework, ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

export type Json = Record<string, unknown>;

/** A row of the result tables: one built application. */
export type RowName = 'leyyo' | 'nest' | 'dataui';

/** What a `POST /bikes` carries. */
export interface NewBike {
  readonly sku: string;
  readonly model: string;
  readonly price: number;
}

/** The same steps on each row, each with the address and the method its row serves. */
export interface Row {
  readonly app: ShopApp;
  create(bike: NewBike): Promise<ShopReply>;
  one(id: string): Promise<ShopReply>;
  /** The bikes of the list, every page. */
  list(): Promise<Json[]>;
  /** The bikes under a price, by the filter of the row. */
  cheaper(price: number): Promise<Json[]>;
  patch(id: string, body: Json): Promise<ShopReply>;
  remove(id: string, user?: string): Promise<ShopReply>;
  restore(id: string, user?: string): Promise<ShopReply>;
}

/** The Leyyo list answers `{ items }`; the rows of NestJS an array. */
export const itemsOf = (body: unknown): Json[] =>
  Array.isArray(body) ? (body as Json[]) : (body as { items: Json[] }).items;

const json = (reply: ShopReply): Json[] => itemsOf(reply.body);
const userOf = (user?: string): Record<string, string> =>
  user === undefined ? {} : { 'User-Id': user };

/** Leyyo: the routes of `@leyyo/entity-http`; lists are `{ items, pagination }`. */
const leyyoRow = (app: ShopApp): Row => ({
  app,
  create: (body) => app.send({ method: 'POST', path: '/bikes', body }),
  one: (id) => app.send({ method: 'GET', path: `/bikes/${id}` }),
  list: async () => itemsOf((await app.send({ method: 'GET', path: '/bikes?limit=100' })).body),
  cheaper: async (price) =>
    itemsOf(
      (
        await app.send({
          method: 'POST',
          path: '/bikes/filter?limit=100',
          body: { where: [{ name: 'price', op: 'lt', values: [price] }] },
        })
      ).body,
    ),
  patch: (id, body) => app.send({ method: 'PATCH', path: `/bikes/${id}`, body }),
  remove: (id, user) => app.send({ method: 'DELETE', path: `/bikes/${id}`, headers: userOf(user) }),
  // The route of the restore until `@leyyo/entity` 2.0.136; gone since (prd.11.5).
  restore: (id, user) =>
    app.send({ method: 'POST', path: `/bikes/${id}/recover`, headers: userOf(user) }),
});

/** NestJS as documented: the controller written by hand over a TypeORM repository. */
const nestRow = (app: ShopApp): Row => ({
  app,
  create: (body) => app.send({ method: 'POST', path: '/bikes', body }),
  one: (id) => app.send({ method: 'GET', path: `/bikes/${id}` }),
  list: async () => json(await app.send({ method: 'GET', path: '/bikes' })),
  cheaper: async (price) =>
    json(await app.send({ method: 'GET', path: `/bikes/cheaper-than?price=${String(price)}` })),
  patch: (id, body) => app.send({ method: 'PATCH', path: `/bikes/${id}`, body }),
  remove: (id) => app.send({ method: 'DELETE', path: `/bikes/${id}` }),
  restore: (id) => app.send({ method: 'POST', path: `/bikes/${id}/restore` }),
});

/** NestJS on `@dataui/crud`: its routes and its query language. */
const datauiRow = (app: ShopApp): Row => ({
  ...nestRow(app),
  cheaper: async (price) =>
    json(await app.send({ method: 'GET', path: `/bikes?filter=price||$lt||${String(price)}` })),
  restore: (id) => app.send({ method: 'PATCH', path: `/bikes/${id}/recover` }),
});

/** The entry point of each row and the environment only it gets. */
const ENTRIES: Readonly<Record<RowName, readonly [Framework, string, Record<string, string>]>> = {
  // `development` lets the entity store make its tables at the start, as `synchronize` does for TypeORM.
  leyyo: ['leyyo', 'main', { DEPLOY_ENV: 'development' }],
  nest: ['nest', 'main', {}],
  dataui: ['nest', 'dataui.main', {}],
};
const MAKERS: Readonly<Record<RowName, (app: ShopApp) => Row>> = {
  leyyo: leyyoRow,
  nest: nestRow,
  dataui: datauiRow,
};

/** Starts the application of a row. */
export const startRow = async (name: RowName): Promise<Row> => {
  const [framework, entry, env] = ENTRIES[name];
  return MAKERS[name](await apps.start(framework, entry, env));
};

/** The body of a Leyyo error without what differs per call (`time`, `correlation`). */
export const stable = (reply: ShopReply): Json => {
  const body = { ...(reply.body as Json) };
  delete body['time'];
  delete body['correlation'];
  return body;
};

/** What an application wrote since a point of its output, once it matches (a line may follow the answer). */
export const logSince = async (app: ShopApp, from: number, pattern: RegExp): Promise<string> => {
  const deadline = Date.now() + 3_000;
  while (!pattern.test(app.output.slice(from)) && Date.now() < deadline) {
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
  return app.output.slice(from);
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

/** The code lines of a file of an application that match a pattern. */
export const linesMatching = (framework: Framework, path: string, pattern: RegExp): number =>
  codeLinesOf(readFileSync(`${apps.folderOf(framework)}/src/${path}`, 'utf8')).filter((line) =>
    pattern.test(line),
  ).length;
