// The rows of the topic: each is a pair of processes, service B (the stock) and service A (the
// orders), started from `dist/` with fixtures of their own on the shared Kafka and PostgreSQL.
import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { WebSocket } from 'ws';
import { until, type Framework, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

/** A row of the result tables. */
export type Row = 'leyyo' | 'hand' | 'scoped' | 'cls';

/** What a place of the code knew about the call it ran in, as `GET /trail` answers it. */
export interface Seen {
  readonly hop: string;
  readonly correlationId?: string;
  readonly caller?: string;
  readonly language?: string;
}

/** What the caller of a request got. */
export interface Reply {
  readonly status: number;
  readonly statusText: string;
  /** The headers of the answer, their names in lowercase. */
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/** One step of a row: the answer, and what both services noted on their trails for it. */
export interface Step {
  readonly reply: Reply;
  readonly orders: readonly Seen[];
  readonly stock: readonly Seen[];
}

/** The two running services of a row. */
export interface Pair {
  readonly row: Row;
  readonly orders: ShopApp;
  readonly stock: ShopApp;
}

const ENTRIES: Readonly<Record<Row, readonly [Framework, string, string]>> = {
  leyyo: ['leyyo', 'orders.main', 'stock.main'],
  hand: ['nest', 'hand-orders.main', 'hand-stock.main'],
  scoped: ['nest', 'scoped-orders.main', 'scoped-stock.main'],
  cls: ['nest', 'cls-orders.main', 'cls-stock.main'],
};

/** The key of this run's tokens: made when the suite starts, never written anywhere. */
const SECRET = randomBytes(48).toString('base64url');

const encode = (value: Json): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An HS256 access token of the customer `ada-customer`, valid for five minutes. */
const tokenOf = (): string => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://id.velo.example',
    aud: 'velo-shop',
    iat: now,
    exp: now + 300,
    sub: 'ada-customer',
  };
  const text = `${encode({ alg: 'HS256', typ: 'at+jwt' })}.${encode(claims)}`;
  return `${text}.${createHmac('sha256', SECRET).update(text).digest('base64url')}`;
};

/** A port nobody listens on now. */
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

/** The names a row has on the shared servers in a run: its topic domain, its group and its schema. */
export const fixturesOf = (
  run: string,
  name: string,
): { readonly domain: string; readonly group: string; readonly schema: string } => ({
  domain: `nvl-context-${run}-${name}`,
  group: `nvl-context-${run}-${name}`,
  schema: `nvl_context_${run}_${name.replaceAll('-', '_')}`,
});

/**
 * Starts the stock service of a row, then its orders service pointed at it. `name` tells the
 * fixtures of two pairs of one row apart; `env` adds to both processes.
 */
export const startPair = async (
  row: Row,
  run: string,
  name: string = row,
  env: Readonly<Record<string, string>> = {},
): Promise<Pair> => {
  const [framework, ordersEntry, stockEntry] = ENTRIES[row];
  const fixtures = fixturesOf(run, name);
  const grpcPort = await freePort();
  const shared = {
    NODE_ENV: 'production',
    SAMPLE_TOPIC_DOMAIN: fixtures.domain,
    KAFKAJS_NO_PARTITIONER_WARNING: '1',
    ...env,
  };
  const stock = await apps.start(framework, stockEntry, {
    ...shared,
    PRJ_GRPC_PORT: String(grpcPort),
    GRPC_PORT: String(grpcPort),
  });
  const orders = await apps
    .start(framework, ordersEntry, {
      ...shared,
      SECURITY_JWT_SECRET: SECRET,
      JWT_SECRET: SECRET,
      QUEUE_PGBOSS_SCHEMA: fixtures.schema,
      OUTBOX_SCHEMA: fixtures.schema,
      KAFKA_GROUP_ID: fixtures.group,
      STOCK_REMOTE_BASE_URL: stock.url,
      STOCK_REMOTE_GRPC_TARGET: `127.0.0.1:${String(grpcPort)}`,
      STOCK_URL: stock.url,
      STOCK_GRPC_URL: `127.0.0.1:${String(grpcPort)}`,
    })
    .catch(async (e: unknown) => {
      await stock.stop();
      throw e;
    });
  return { row, orders, stock };
};

/** Stops both services of a pair. */
export const stopPair = async (pair: Pair): Promise<void> => {
  await Promise.all([pair.orders.stop(), pair.stock.stop()]);
};

const trailOf = async (app: ShopApp): Promise<Seen[]> =>
  (await app.send({ method: 'GET', path: '/trail' })).body as Seen[];

/** How often each class of a service of a NestJS row was constructed since its start. */
export const constructionsOf = async (app: ShopApp): Promise<Record<string, number>> =>
  (await app.send({ method: 'GET', path: '/constructions' })).body as Record<string, number>;

const replyOf = async (response: Response): Promise<Reply> => {
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers),
    body: isJson ? (JSON.parse(text) as unknown) : text,
  };
};

/**
 * Runs a call against the orders service and waits until its trail has the hops the call is
 * expected to reach (or the time is up); the step holds what both trails gained, whatever came.
 */
const step = async (
  pair: Pair,
  call: () => Promise<Reply>,
  expected: readonly string[],
): Promise<Step> => {
  const [ordersBefore, stockBefore] = await Promise.all([
    trailOf(pair.orders),
    trailOf(pair.stock),
  ]);
  const reply = await call();
  const orders = await until(
    async () => (await trailOf(pair.orders)).slice(ordersBefore.length),
    (seen) => expected.every((hop) => seen.some((s) => s.hop === hop)),
    40_000,
  );
  const stock = (await trailOf(pair.stock)).slice(stockBefore.length);
  return { reply, orders, stock };
};

/** The hops of the orders service an order reaches on a row. */
const ORDER_HOPS: Readonly<Record<Row, readonly string[]>> = {
  leyyo: [
    'orders.service',
    'orders.kafka',
    'orders.queue',
    'orders.scheduled',
    'orders.scheduled-with-id',
    'orders.scheduled-command',
  ],
  hand: ['orders.service', 'orders.kafka', 'orders.queue', 'orders.scheduled'],
  scoped: ['orders.service', 'orders.kafka'],
  cls: ['orders.service', 'orders.kafka', 'orders.queue', 'orders.scheduled'],
};

/**
 * `POST /orders` as the signed-in customer, in Turkish, with the given `Correlation-Id` (none
 * without one); `sku: 'ghost'` is the bike the stock service does not know.
 */
export const order = (pair: Pair, correlationId?: string, sku = 'city-e'): Promise<Step> =>
  step(
    pair,
    async () =>
      replyOf(
        await fetch(`${pair.orders.url}/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept-Language': 'tr',
            Authorization: `Bearer ${tokenOf()}`,
            ...(correlationId === undefined ? {} : { 'Correlation-Id': correlationId }),
          },
          body: JSON.stringify({ sku, quantity: 1 }),
        }),
      ),
    sku === 'ghost' ? ['orders.service'] : ORDER_HOPS[pair.row],
  );

/** The GraphQL query `order(sku)` at `/graphql`, in Turkish, with the given `Correlation-Id`. */
export const graphql = (pair: Pair, correlationId: string): Promise<Step> =>
  step(
    pair,
    async () =>
      replyOf(
        await fetch(`${pair.orders.url}/graphql`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept-Language': 'tr',
            'Correlation-Id': correlationId,
          },
          body: JSON.stringify({ query: '{ order(sku: "city-e") { sku status } }' }),
        }),
      ),
    ['orders.graphql'],
  );

/**
 * The WebSocket message `orders.track` at `/ws`, in the frame of the side, over a connection
 * whose upgrade request carries the given `Correlation-Id`; the reply holds the first frame.
 */
export const track = (pair: Pair, correlationId: string): Promise<Step> =>
  step(
    pair,
    () =>
      new Promise<Reply>((resolve, reject) => {
        const socket = new WebSocket(`${pair.orders.url.replace('http', 'ws')}/ws`, {
          headers: { 'Correlation-Id': correlationId, 'Accept-Language': 'tr' },
        });
        const timer = setTimeout(() => {
          socket.close();
          resolve({ status: 0, statusText: 'no frame', headers: {}, body: undefined });
        }, 5_000);
        socket.once('error', reject);
        socket.once('open', () => {
          const data = { sku: 'city-e' };
          socket.send(
            JSON.stringify(
              pair.row === 'leyyo'
                ? { type: 'orders.track', id: '1', data }
                : { event: 'orders.track', data },
            ),
          );
        });
        socket.once('message', (frame: Buffer) => {
          clearTimeout(timer);
          socket.close();
          resolve({
            status: 0,
            statusText: 'frame',
            headers: {},
            body: JSON.parse(frame.toString('utf8')) as unknown,
          });
        });
      }),
    ['orders.ws'],
  );
