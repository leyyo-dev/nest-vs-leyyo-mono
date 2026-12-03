// The servers of the topic (`ly-postgres`, `ly-kafka-test`, `ly-redis`) and the request mix both
// applications get. Every name of a test file starts with `nvl-metrics-{run}` (`nvl_metrics_{run}`
// for the schema) and is removed at its end.
import { strict as assert } from 'node:assert';
import { Kafka, logLevel, type Admin } from 'kafkajs';
import pg from 'pg';
import { createClient } from 'redis';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

const BROKERS = process.env['BROKER_KAFKA_BROKERS'];
const CACHE_URL = process.env['CACHE_REDIS_URL'];
const QUEUE_URL = process.env['QUEUE_BULLMQ_URL'];

/** Whether a server of the mix is missing: the suite is skipped without the three of them. */
export const IS_SERVER_MISSING =
  process.env['SQL_POSTGRES_HOST'] === undefined ||
  BROKERS === undefined ||
  CACHE_URL === undefined ||
  QUEUE_URL === undefined;

/** The ids of the five bikes of the shop; no other number of the mix looks like them. */
const BIKE_IDS = [410001, 410002, 410003, 410004, 410005] as const;
/** A bike the shop does not have. */
const MISSING_BIKE_ID = 410999;
/** The order ids of the mix. */
const ORDER_IDS = ['order-777001', 'order-777002', 'order-777003'] as const;

/** A scrape as Prometheus makes it: one GET, with a bearer token when it has one. */
export interface ScrapeReply {
  readonly status: number;
  readonly contentType: string | null;
  readonly challenge: string | null;
  readonly text: string;
}

/** What `GET /seen` of both applications answers. */
interface Seen {
  readonly events: number;
  readonly jobs: number;
  readonly ticks: number;
}

const statement = async (sql: string): Promise<void> => {
  const client = new pg.Client({
    host: process.env['SQL_POSTGRES_HOST'],
    port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
    database: process.env['SQL_POSTGRES_DATABASE'],
    user: process.env['SQL_POSTGRES_USER'],
    password: process.env['SQL_POSTGRES_PASSWORD'],
  });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};

/** Removes the keys of a run from one Redis database, by their prefix only. */
const deleteKeys = async (url: string, prefix: string): Promise<void> => {
  const client = createClient({ url });
  await client.connect();
  try {
    for await (const keys of client.scanIterator({ MATCH: `${prefix}*`, COUNT: 500 })) {
      if (keys.length > 0) {
        await client.unlink(keys);
      }
    }
  } finally {
    await client.close();
  }
};

/** The fixtures of one test file: a schema with the bikes, and the names of its applications. */
export class Fixtures {
  private readonly _admin: Admin;
  /** The schema of the bikes. */
  readonly schema: string;
  private readonly _prefix: string;

  /** @param run - The name of the run, lowercase letters only. */
  constructor(run: string) {
    this.schema = `nvl_metrics_${run}`;
    this._prefix = `nvl-metrics-${run}`;
    this._admin = new Kafka({
      clientId: 'nvl-metrics-suite',
      brokers: (BROKERS ?? '').split(';'),
      logLevel: logLevel.NOTHING,
    }).admin();
  }

  /** Creates the schema with its five bikes and connects the Kafka admin client. */
  async create(): Promise<void> {
    const rows = BIKE_IDS.map((id) => `(${String(id)}, 'Velo ${String(id)}')`).join(', ');
    await statement(
      `DROP SCHEMA IF EXISTS ${this.schema} CASCADE;
       CREATE SCHEMA ${this.schema};
       CREATE TABLE ${this.schema}.bikes (id integer PRIMARY KEY, name text NOT NULL);
       INSERT INTO ${this.schema}.bikes VALUES ${rows}`,
    );
    await this._admin.connect();
  }

  /** The topic of the order events of an application of this run. */
  topicOf(name: string): string {
    return `${this._prefix}-${name}.order-placed`;
  }

  /**
   * The environment of an application of this run: its schema, its topic domain, the prefix of
   * its cache keys and of its queue. The servers' own keys come from the suite's environment.
   */
  envOf(name: string, env: Readonly<Record<string, string>> = {}): Record<string, string> {
    return {
      SAMPLE_SCHEMA: this.schema,
      SHOP_TOPIC_DOMAIN: `${this._prefix}-${name}`,
      CACHE_REDIS_PREFIX: `${this._prefix}-${name}`,
      QUEUE_BULLMQ_KEY_PREFIX: `${this._prefix}-${name}`,
      KAFKAJS_NO_PARTITIONER_WARNING: '1',
      // Leyyo waits 5 s between failing readiness and stopping; no scenario measures the shutdown.
      INFRA_DRAIN_DELAY_MS: '0',
      ...env,
    };
  }

  /** Creates the topic of a Nest application, as its operators would; Leyyo creates its own. */
  async createTopic(name: string): Promise<void> {
    await this._admin.createTopics({
      topics: [{ topic: this.topicOf(name), numPartitions: 1 }],
      waitForLeaders: true,
    });
  }

  /** Drops the schema, the topics, the consumer groups and the Redis keys of this run. */
  async drop(groups: readonly string[] = []): Promise<void> {
    await statement(`DROP SCHEMA IF EXISTS ${this.schema} CASCADE`);
    const topics = (await this._admin.listTopics()).filter((t) => t.startsWith(this._prefix));
    await this._admin.deleteTopics({ topics });
    const listed = (await this._admin.listGroups()).groups.map((g) => g.groupId);
    const mine = listed.filter((g) => g.startsWith(this._prefix) || groups.includes(g));
    // A group that still has a member is refused; it is left for the run that owns it.
    await this._admin.deleteGroups(mine).catch(() => undefined);
    await this._admin.disconnect();
    await deleteKeys(CACHE_URL ?? '', this._prefix);
    await deleteKeys(QUEUE_URL ?? '', this._prefix);
  }
}

/** Sends one GET as Prometheus scrapes: the status, two headers and the text. */
export const scrape = async (app: ShopApp, path: string, token?: string): Promise<ScrapeReply> => {
  const response = await fetch(`${app.url}${path}`, {
    headers: token === undefined ? {} : { Authorization: `Bearer ${token}` },
  });
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    challenge: response.headers.get('www-authenticate'),
    text: await response.text(),
  };
};

/** What the background parts of an application did so far. */
const seenOf = async (app: ShopApp): Promise<Seen> =>
  (await app.send({ method: 'GET', path: '/seen' })).body as Seen;

/**
 * The request mix, the same for every application: each of the five bikes twice (the first read
 * misses the cache and asks the database), a bike the shop does not have, an id that is no
 * number, three made-up paths and three orders (an event on Kafka and a job on the queue each);
 * then it waits until the events and the jobs of this round were handled and the cron job ran
 * twice more. Answers the statuses in the order of the requests.
 */
export const runMix = async (app: ShopApp): Promise<number[]> => {
  const before = await seenOf(app);
  const statuses: number[] = [];
  const get = async (path: string): Promise<void> => {
    statuses.push((await app.send({ method: 'GET', path })).status);
  };
  for (const id of [...BIKE_IDS, ...BIKE_IDS, MISSING_BIKE_ID]) {
    await get(`/bikes/${String(id)}`);
  }
  await get('/bikes/not-a-number');
  for (const path of ['/nope/410001', '/nope/410002', '/wp-login.php']) {
    await get(path);
  }
  for (const orderId of ORDER_IDS) {
    const body = { orderId, bikeId: BIKE_IDS[0], quantity: 1 };
    statuses.push((await app.send({ method: 'POST', path: '/orders', body })).status);
  }
  const isDone = (seen: Seen): boolean =>
    seen.events >= before.events + ORDER_IDS.length &&
    seen.jobs >= before.jobs + ORDER_IDS.length &&
    seen.ticks >= before.ticks + 2;
  const after = await until(() => seenOf(app), isDone, 40_000);
  assert.ok(isDone(after), `the mix did not finish: ${JSON.stringify({ before, after })}`);
  return statuses;
};

/** The label values of a scrape that carry an id of the mix: a bike id or an order id. */
export const idsIn = (text: string): string[] =>
  [...text.matchAll(/="([^"]*)"/g)]
    .map((m) => m[1] ?? '')
    .filter((value) => /4100\d\d|4109\d\d|order-777|not-a-number|wp-login/.test(value));
