import { readdirSync, readFileSync, statSync } from 'node:fs';
import type { Framework, ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/**
 * The rows of the topic: Leyyo; NestJS hand-written with a query DTO and an allow-list; NestJS as
 * first written (the pipes of the "Pipes" chapter, any field name); `nestjs-paginate` with its
 * defaults; `nestjs-paginate` with `throwOnInvalidFilter`.
 */
export type Row = 'leyyo' | 'nest' | 'naive' | 'paginate' | 'strict';

/** The time limit of a scenario and of the start of the five processes. */
export const TEST_TIMEOUT_MS = 120_000;

const ENTRY_OF: Readonly<Record<Row, string>> = {
  leyyo: 'main',
  nest: 'main',
  naive: 'naive.main',
  paginate: 'paginate.main',
  strict: 'paginate.main',
};

/** The five applications of the topic, one process per row. */
export type Shop = Readonly<Record<Row, ShopApp>>;

/** Starts every row; the Leyyo application serves its API document. */
export const startShop = async (): Promise<Shop> => {
  const rows = Object.keys(ENTRY_OF) as Row[];
  const started = await Promise.all(
    rows.map((row) =>
      apps.start(row === 'leyyo' ? 'leyyo' : 'nest', ENTRY_OF[row], {
        API_DOC_IS_SERVED: 'true',
        PAGINATE_THROW: String(row === 'strict'),
      }),
    ),
  );
  return Object.fromEntries(rows.map((row, index) => [row, started[index]])) as Shop;
};

/** Stops every row. */
export const stopShop = async (shop: Shop | undefined): Promise<void> => {
  await Promise.all(Object.values(shop ?? {}).map((app) => app.stop()));
};

/** `GET /customers` with a query string. */
export const list = (app: ShopApp, query = ''): Promise<ShopReply> =>
  app.send({ method: 'GET', path: `/customers${query === '' ? '' : `?${query}`}` });

/** `POST /customers/filter` with a body and a query string. */
export const filter = (app: ShopApp, body: unknown, query = ''): Promise<ShopReply> =>
  app.send({
    method: 'POST',
    path: `/customers/filter${query === '' ? '' : `?${query}`}`,
    body,
  });

/** A JSON object of an answer or of a document, read by key. */
export type Json = Readonly<Record<string, unknown>>;

/** A value as a JSON object; an empty one for anything else. */
export const objectOf = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {};

/** A value of a JSON document at a path of keys. */
export const at = (value: unknown, ...path: readonly (string | number)[]): unknown =>
  path.reduce<unknown>(
    (current, key) =>
      Array.isArray(current) ? (current as unknown[])[Number(key)] : objectOf(current)[key],
    value,
  );

/** The records of a list answer: `items` of the hand-written rows, `data` of `nestjs-paginate`. */
export const recordsOf = (reply: ShopReply): Json[] => {
  const body = objectOf(reply.body);
  const records = body['items'] ?? body['data'];
  return Array.isArray(records) ? records.map(objectOf) : [];
};

/** The customers of a list answer by the two digits of their ids, `01` to `25`. */
export const idsOf = (reply: ShopReply): string =>
  recordsOf(reply)
    .map((record) => String(record['id']).slice(-2))
    .join(' ');

/** The status of an answer and how its list was cut, on one line. */
export const cutOf = (reply: ShopReply): string => {
  const body = objectOf(reply.body);
  const cut = objectOf(body['pagination'] ?? body['meta']);
  const numbers = Object.entries(cut)
    .filter(([, value]) => typeof value === 'number')
    .map(([key, value]) => `${key} ${String(value)}`);
  return [String(reply.status), `${String(recordsOf(reply).length)} records`, ...numbers].join(
    ', ',
  );
};

/**
 * The status and the message of an error answer: `message` of NestJS, `name` and `params` of Leyyo,
 * and for a Leyyo `ValidationError` the name and the path of each of its `items`.
 */
export const errorOf = (reply: ShopReply): string => {
  const body = objectOf(reply.body);
  const items = Array.isArray(body['items'])
    ? (body['items'] as unknown[]).map((i) => {
        const item = objectOf(i);
        return `${String(item['name'])} ${String(objectOf(item['params'])['path'])}`;
      })
    : [];
  const said =
    'name' in body
      ? `${String(body['name'])} ${JSON.stringify(body['params'])}`
      : JSON.stringify(body['message']);
  return `${String(reply.status)} ${said}${items.length > 0 ? ` [${items.join(', ')}]` : ''}`;
};

/** The `Link` header of `GET /customers` with a query string; an empty text without one. */
export const linkOf = async (app: ShopApp, query: string): Promise<string> => {
  const response = await fetch(`${app.url}/customers?${query}`);
  await response.arrayBuffer();
  return response.headers.get('link') ?? '';
};

/** The OpenAPI document of a row. */
export const documentOf = async (app: ShopApp, row: Row): Promise<unknown> =>
  (await app.send({ method: 'GET', path: row === 'leyyo' ? '/infra/openapi.json' : '/docs-json' }))
    .body;

/** The lines of a source text that are code: no blank lines, no comments. */
const codeLinesOf = (text: string): number => {
  let isInBlock = false;
  let lines = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (isInBlock) {
      isInBlock = !line.includes('*/');
    } else if (line.startsWith('/*')) {
      isInBlock = !line.includes('*/');
    } else if (line !== '' && !line.startsWith('//')) {
      lines += 1;
    }
  }
  return lines;
};

const filesBelow = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => filesBelow(`${path}/${name}`))
    : [path];

/** The files and code lines of an application, given as files and folders below its `src/`. */
export const sizeOf = (framework: Framework, paths: readonly string[]): string => {
  const root = `${apps.folderOf(framework)}/src/`;
  const files = paths.flatMap((path) => filesBelow(`${root}${path}`));
  const lines = files.reduce((sum, file) => sum + codeLinesOf(readFileSync(file, 'utf8')), 0);
  return `${String(files.length)} files, ${String(lines)} lines`;
};
