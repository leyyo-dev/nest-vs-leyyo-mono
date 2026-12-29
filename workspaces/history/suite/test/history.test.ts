// The history of a record (nvl-55), "who changed this bike, and when?", on a real PostgreSQL
// (`ly-postgres`, `SQL_POSTGRES_*`; every test is skipped without it). Two signed-in users create,
// change and delete bikes; then the history of each bike is read. Four rows, each a built
// application writing to tables of its own in the schema `nvl_history`, which the suite creates
// and drops: Leyyo's entity layer with a handler of its outbox (`EntityOutbox`); NestJS with the special
// columns of TypeORM only, with a TypeORM subscriber a team writes (the user from `nestjs-cls`),
// and with the community package `@nest-toolbox/typeorm-audit-log`.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import pg from 'pg';
import { until, type Framework, type ShopApp } from '@leyyo/vs-nest-shared/testing';
import { apps } from './apps.ts';
import { KEY_ENV, tokens, USERS } from './tokens.ts';

type Json = Record<string, unknown>;

/** A row of the result tables that keeps a history: one built application. */
type Row = 'leyyo' | 'subscriber' | 'audit';

const ENTRIES: Readonly<Record<Row | 'plain', readonly [Framework, string]>> = {
  leyyo: ['leyyo', 'main'],
  plain: ['nest', 'main'],
  subscriber: ['nest', 'subscriber.main'],
  audit: ['nest', 'audit-patched.main'],
};
const ROWS: readonly Row[] = ['leyyo', 'subscriber', 'audit'];

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 180_000;
const TEST_TIMEOUT_MS = 60_000;
/** How long a history may take to show an entry: Leyyo's relay looks at the outbox every second. */
const HISTORY_TIMEOUT_MS = 8_000;
/** How long a test waits before it says an entry never came. */
const SETTLE_MS = 2_500;

/**
 * The table of the handler of Leyyo's row, as a team migrates it. The table of the key ring is made
 * by the deploy step (nvl-t657).
 */
const HISTORIES_TABLE = `CREATE TABLE nvl_history.histories (
    entity text NOT NULL,
    record_id text NOT NULL,
    revision integer NOT NULL,
    event text NOT NULL,
    at timestamptz NOT NULL,
    by jsonb NOT NULL,
    is_system boolean NOT NULL,
    fields jsonb NOT NULL,
    "values" jsonb NOT NULL,
    PRIMARY KEY (entity, record_id, revision, event)
  )`;

/** What happened to a bike, in the words of the suite. */
type What = 'created' | 'updated' | 'deleted';

/** A changed field: what it was and what it became. */
interface Change {
  readonly before?: unknown;
  readonly after?: unknown;
}

/** One entry of a history, read the same way from every row. */
interface Entry {
  readonly what: What;
  readonly who: string | null;
  readonly at: string;
  /** The fields the entry holds values of. */
  readonly changed: Readonly<Record<string, Change>>;
  /** The entry as the application answered it. */
  readonly raw: Json;
}

/** What a task of the Leyyo application printed, and how it ended. */
interface TaskRun {
  readonly code: number | null;
  readonly output: string;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const WHAT: Readonly<Record<string, What>> = {
  'record-created': 'created',
  'record-updated': 'updated',
  'record-trashed': 'deleted',
  'record-removed': 'deleted',
  created: 'created',
  updated: 'updated',
  removed: 'deleted',
  CREATE: 'created',
  UPDATE: 'updated',
  DELETE: 'deleted',
};

/** The entries of each row's own shape, oldest first. */
const ENTRIES_OF: Readonly<Record<Row, (body: readonly Json[]) => Entry[]>> = {
  leyyo: (body) =>
    body.map((raw) => ({
      what: WHAT[String(raw['event'])] ?? 'updated',
      who: ((raw['by'] as Json)['user'] as string | undefined) ?? null,
      at: String(raw['at']),
      changed: raw['values'] as Record<string, Change>,
      raw,
    })),
  subscriber: (body) =>
    body.map((raw) => ({
      what: WHAT[String(raw['action'])] ?? 'updated',
      who: raw['userId'] as string | null,
      at: String(raw['at']),
      changed: raw['changes'] as Record<string, Change>,
      raw,
    })),
  // The package answers the newest first.
  audit: (body) =>
    body
      .map((raw) => ({
        what: WHAT[String(raw['action'])] ?? 'updated',
        who: raw['userId'] as string | null,
        at: String(raw['timestamp']),
        changed: Object.fromEntries(
          ((raw['diff'] ?? []) as { field: string; oldValue: unknown; newValue: unknown }[]).map(
            (d) => [d.field, { before: d.oldValue, after: d.newValue }],
          ),
        ),
        raw,
      }))
      .reverse(),
};

let pool: pg.Pool;
let running = {} as Record<Row | 'plain', ShopApp>;
let schemaDryRun: TaskRun = { code: null, output: '' };
let tablesAfterDryRun: string[] = [];
let schemaTask: TaskRun = { code: null, output: '' };
let tablesAfterTask: string[] = [];
let schemaAgain: TaskRun = { code: null, output: '' };

/**
 * Runs a task of the Leyyo application as `leyyo run {task}` starts it: `LEYYO_TASK`, its options
 * as the JSON array `LEYYO_TASK_ARGS`, and its entry.
 */
const runTask = (task: string, args: readonly string[] = []): Promise<TaskRun> =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['dist/main.js'], {
      cwd: apps.folderOf('leyyo'),
      env: {
        ...process.env,
        ...KEY_ENV,
        LEYYO_TASK: task,
        LEYYO_TASK_ARGS: JSON.stringify(args),
        NO_COLOR: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.once('exit', (code) => {
      resolve({ code, output });
    });
  });

/** The tables of the schema of the topic, by name. */
const tablesNow = async (): Promise<string[]> => {
  const { rows } = await pool.query<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = 'nvl_history' ORDER BY table_name`,
  );
  return rows.map((r) => r.name);
};

const send = async (
  row: Row | 'plain',
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  user: keyof typeof tokens,
  body?: Json,
): Promise<{ status: number; body: unknown }> =>
  running[row].send({
    method,
    path,
    headers: { Authorization: `Bearer ${tokens[user]}` },
    ...(body === undefined ? {} : { body }),
  });

/** A new bike of a row, as zofia adds it; the frame number is unique in the row's table. */
const addBike = async (row: Row | 'plain', frameNo: string, more: Json = {}): Promise<string> => {
  const reply = await send(row, 'POST', '/bikes', 'zofia', {
    model: 'Rondine',
    price: 1200,
    frameNo: `${row}-${frameNo}`,
    ownerEmail: 'ada@velo.example',
    ...more,
  });
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  return String((reply.body as Json)['id']);
};

const historyNow = async (row: Row, id: string): Promise<Entry[]> => {
  const reply = await send(row, 'GET', `/bikes/${id}/history`, 'zofia');
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  return ENTRIES_OF[row](reply.body as Json[]);
};

/** The history of a bike once it has `count` entries, or as it is when the time is up. */
const historyOf = (row: Row, id: string, count: number): Promise<Entry[]> =>
  until(
    () => historyNow(row, id),
    (entries) => entries.length >= count,
    HISTORY_TIMEOUT_MS,
  );

/** The histories of one bike per row, read after every late entry had its time to arrive. */
const settled = async (ids: Readonly<Record<Row, string>>): Promise<Record<Row, Entry[]>> => {
  await sleep(SETTLE_MS);
  const entries = await Promise.all(ROWS.map((row) => historyNow(row, ids[row])));
  return Object.fromEntries(ROWS.map((row, i) => [row, entries[i]])) as Record<Row, Entry[]>;
};

const bikeOf = async (row: Row | 'plain', id: string): Promise<Json> =>
  (await send(row, 'GET', `/bikes/${id}`, 'zofia')).body as Json;

/** One bike per history row, made the same way. */
const bikePerRow = async (frameNo: string, more: Json = {}): Promise<Record<Row, string>> => {
  const ids = await Promise.all(ROWS.map((row) => addBike(row, frameNo, more)));
  return Object.fromEntries(ROWS.map((row, i) => [row, ids[i]])) as Record<Row, string>;
};

const whatOf = (entries: readonly Entry[]): What[] => entries.map((e) => e.what);
const whoOf = (entries: readonly Entry[]): (string | null)[] => entries.map((e) => e.who);

describe.skipIf(HOST === undefined)('history', () => {
  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await pool.query('DROP SCHEMA IF EXISTS nvl_history CASCADE');
    await pool.query('CREATE SCHEMA nvl_history');
    // Leyyo's deploy step on the empty schema: its dry run, the step, and the step again
    // (nvl-t657).
    schemaDryRun = await runTask('entity.schema', ['--dry-run']);
    tablesAfterDryRun = await tablesNow();
    schemaTask = await runTask('entity.schema');
    tablesAfterTask = await tablesNow();
    schemaAgain = await runTask('entity.schema');
    await pool.query(HISTORIES_TABLE);
    // One after the other: `synchronize` of the NestJS rows makes their tables at start, and two
    // of the rows share the table of the bikes.
    for (const row of Object.keys(ENTRIES) as (Row | 'plain')[]) {
      const [framework, entry] = ENTRIES[row];
      running = { ...running, [row]: await apps.start(framework, entry, KEY_ENV) };
    }
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all(Object.values(running).map((app) => app.stop()));
    await pool.query('DROP SCHEMA IF EXISTS nvl_history CASCADE');
    await pool.end();
  });

  test(
    '[nvl-t642] with no history code: the NestJS record says when it was created and changed and how often; the Leyyo record also says who, and from which route',
    async () => {
      const ids = {
        plain: await addBike('plain', 'columns'),
        leyyo: await addBike('leyyo', 'columns'),
      };
      await send('plain', 'PATCH', `/bikes/${ids.plain}`, 'jurgen', { price: 1100 });
      await send('leyyo', 'PATCH', `/bikes/${ids.leyyo}`, 'jurgen', { price: 1100 });
      const nest = await bikeOf('plain', ids.plain);
      assert.deepEqual(Object.keys(nest).sort(), [
        'createdAt',
        'frameNo',
        'id',
        'model',
        'ownerEmail',
        'price',
        'updatedAt',
        'version',
      ]);
      assert.equal(nest['version'], 2);
      assert.ok(String(nest['updatedAt']) > String(nest['createdAt']));
      // No route of the documented row answers a history.
      const history = await send('plain', 'GET', `/bikes/${ids.plain}/history`, 'zofia');
      assert.equal(history.status, 404);
      assert.equal((history.body as Json)['message'], `Cannot GET /bikes/${ids.plain}/history`);

      const leyyo = await bikeOf('leyyo', ids.leyyo);
      assert.deepEqual(leyyo['createdBy'], {
        user: USERS.zofia,
        kind: 'http',
        source: 'POST /bikes',
      });
      assert.deepEqual(leyyo['updatedBy'], {
        user: USERS.jurgen,
        kind: 'http',
        source: 'PATCH /bikes/:id',
      });
      assert.equal(leyyo['_revision'], 2);
      assert.ok(String(leyyo['updatedAt']) > String(leyyo['createdAt']));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t643] two users create, change twice and delete a bike: Leyyo and the subscriber keep four entries with who and when; the community package keeps three and loses the delete',
    async () => {
      const started = Date.now();
      const ids = await bikePerRow('scenario');
      for (const row of ROWS) {
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', { price: 1100 });
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'zofia', { model: 'Rondine SL' });
        const removed = await send(row, 'DELETE', `/bikes/${ids[row]}`, 'jurgen');
        assert.equal(removed.status, 200, JSON.stringify(removed.body));
      }
      const histories = await settled(ids);
      for (const row of ['leyyo', 'subscriber'] as const) {
        assert.deepEqual(whatOf(histories[row]), ['created', 'updated', 'updated', 'deleted'], row);
        assert.deepEqual(
          whoOf(histories[row]),
          [USERS.zofia, USERS.jurgen, USERS.zofia, USERS.jurgen],
          row,
        );
        // When: inside the test, and in the order of the changes.
        const times = histories[row].map((e) => Date.parse(e.at));
        assert.deepEqual([...times].sort(), times, row);
        assert.ok(
          times.every((t) => t >= started - 1000 && t <= Date.now() + 1000),
          row,
        );
      }
      assert.deepEqual(
        histories.leyyo.map((e) => e.raw['event']),
        ['record-created', 'record-updated', 'record-updated', 'record-trashed'],
      );
      // The package: `repository.remove(bike)` leaves no entry of the bike.
      assert.deepEqual(whatOf(histories.audit), ['created', 'updated', 'updated']);
      assert.deepEqual(whoOf(histories.audit), [USERS.zofia, USERS.jurgen, USERS.zofia]);
      // TypeORM clears the id of a removed entity, so the package files the entry under 'unknown'.
      const { rows } = await pool.query<{ entityId: string; userId: string | null }>(
        `SELECT "entityId", "userId" FROM nvl_history.audit_logs WHERE action = 'DELETE'`,
      );
      assert.ok(rows.length > 0);
      assert.ok(
        rows.every((r) => r.entityId === 'unknown' && r.userId === USERS.jurgen),
        JSON.stringify(rows),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t644] what changed: every row keeps the old and the new price and no unchanged field; the package adds `updatedAt` and `version` to each change',
    async () => {
      const ids = await bikePerRow('what');
      for (const row of ROWS) {
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', { price: 1100 });
      }
      const [leyyo, subscriber, audit] = await Promise.all(
        ROWS.map(async (row) => (await historyOf(row, ids[row], 2))[1]),
      );
      assert.deepEqual(leyyo?.changed, { price: { before: 1200, after: 1100 } });
      assert.deepEqual(leyyo.raw['fields'], ['price']);
      assert.deepEqual(subscriber?.changed, { price: { before: 1200, after: 1100 } });
      assert.deepEqual(Object.keys(audit?.changed ?? {}).sort(), ['price', 'updatedAt', 'version']);
      assert.deepEqual(audit?.changed['price'], { before: 1200, after: 1100 });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t645] a field with `@IgnoreHistory` (without `@InHistory` up to @leyyo/entity 2.0.152): Leyyo names the change and keeps neither value, and the created entry leaves the field out; both NestJS rows keep every column',
    async () => {
      const ids = await bikePerRow('frame');
      for (const row of ROWS) {
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', { frameNo: `${row}-frame-new` });
      }
      const [leyyo, subscriber, audit] = await Promise.all(
        ROWS.map((row) => historyOf(row, ids[row], 2)),
      );
      assert.deepEqual(leyyo?.[1]?.raw['fields'], ['frameNo']);
      assert.deepEqual(leyyo[1].changed, {});
      assert.deepEqual(Object.keys(leyyo[0]?.changed ?? {}).sort(), [
        'model',
        'ownerEmail',
        'price',
      ]);
      assert.ok(!JSON.stringify(leyyo).includes('leyyo-frame'));
      assert.deepEqual(subscriber?.[1]?.changed, {
        frameNo: { before: 'subscriber-frame', after: 'subscriber-frame-new' },
      });
      assert.deepEqual(audit?.[1]?.changed['frameNo'], {
        before: 'audit-frame',
        after: 'audit-frame-new',
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t646] a job nobody called writes a bike: every row keeps the entries without a user; Leyyo also says it was the application, at its ready stage',
    async () => {
      for (const row of ROWS) {
        const id = String((await send(row, 'GET', '/later/job-bike', 'zofia')).body);
        const entries = await historyOf(row, id, 2);
        assert.deepEqual(whatOf(entries), ['created', 'updated'], row);
        assert.deepEqual(whoOf(entries), [null, null], row);
        assert.deepEqual(entries[1]?.changed['price'], { before: 100, after: 90 }, row);
      }
      const id = String((await send('leyyo', 'GET', '/later/job-bike', 'zofia')).body);
      const [created] = await historyNow('leyyo', id);
      assert.deepEqual(created?.raw['by'], { kind: 'app', source: 'ready' });
      assert.equal(created.raw['isSystem'], false);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t647] two writes that must happen together, the second fails: TypeORM and `repositories.transaction` of Leyyo roll the first back; Leyyo and the subscriber keep no entry of it while the package keeps one',
    async () => {
      const ids = await bikePerRow('swap');
      const missing: Readonly<Record<Row, string | number>> = {
        leyyo: 'missing',
        subscriber: 999_999,
        audit: 999_999,
      };
      for (const row of ROWS) {
        const first = row === 'leyyo' ? ids[row] : Number(ids[row]);
        const reply = await send(row, 'POST', '/later/swaps', 'jurgen', {
          first,
          second: missing[row],
        });
        assert.equal(reply.status, 404, `${row} ${JSON.stringify(reply.body)}`);
      }
      const histories = await settled(ids);
      // Every row: the price is as it was.
      for (const row of ROWS) {
        assert.equal((await bikeOf(row, ids[row]))['price'], 1200, row);
      }
      assert.deepEqual(whatOf(histories.subscriber), ['created']);
      // The package writes on a connection of its own: an entry of a change that never happened.
      assert.deepEqual(whatOf(histories.audit), ['created', 'updated']);
      assert.deepEqual(histories.audit[1]?.changed['price'], { before: 1200, after: 0 });
      // Leyyo: the event of the first write was in the transaction, so it is gone with the write.
      // Up to 2026-12-11 the sample had no transaction: the bike cost 0 and its entry said so.
      assert.equal((await bikeOf('leyyo', ids.leyyo))['_revision'], 1);
      assert.deepEqual(whatOf(histories.leyyo), ['created']);
      const { rows } = await pool.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM nvl_history.outbox WHERE value->'data'->>'id' = $1`,
        [ids.leyyo],
      );
      assert.equal(rows[0]?.waiting, 0);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1151] two writes that must happen together, both succeed: the transaction of every row commits both, with one entry for each bike',
    async () => {
      const first = await bikePerRow('swap-1');
      const second = await bikePerRow('swap-2', { price: 900 });
      for (const row of ROWS) {
        const idOf = (id: string): string | number => (row === 'leyyo' ? id : Number(id));
        const reply = await send(row, 'POST', '/later/swaps', 'jurgen', {
          first: idOf(first[row]),
          second: idOf(second[row]),
        });
        assert.ok(reply.status < 300, `${row} ${JSON.stringify(reply.body)}`);
      }
      const histories = { first: await settled(first), second: await settled(second) };
      for (const row of ROWS) {
        assert.equal((await bikeOf(row, first[row]))['price'], 900, row);
        assert.equal((await bikeOf(row, second[row]))['price'], 1200, row);
        assert.deepEqual(whatOf(histories.first[row]), ['created', 'updated'], row);
        assert.deepEqual(whatOf(histories.second[row]), ['created', 'updated'], row);
        assert.deepEqual(histories.first[row][1]?.changed['price'], { before: 1200, after: 900 });
        assert.deepEqual(histories.second[row][1]?.changed['price'], { before: 900, after: 1200 });
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t648] a write the database refuses (a taken frame number): no row keeps an entry of it, and no event of it waits in the outbox of Leyyo',
    async () => {
      await bikePerRow('taken');
      const ids = await bikePerRow('free');
      const statuses: Partial<Record<Row, number>> = {};
      for (const row of ROWS) {
        const reply = await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', {
          price: 1,
          frameNo: `${row}-taken`,
        });
        statuses[row] = reply.status;
      }
      // The conflict itself is the topic of `workspaces/conflict`.
      assert.deepEqual(statuses, { leyyo: 409, subscriber: 500, audit: 500 });
      const histories = await settled(ids);
      for (const row of ROWS) {
        assert.deepEqual(whatOf(histories[row]), ['created'], row);
        assert.equal((await bikeOf(row, ids[row]))['price'], 1200, row);
      }
      const { rows } = await pool.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM nvl_history.outbox WHERE value->'data'->>'id' = $1`,
        [ids.leyyo],
      );
      assert.equal(rows[0]?.waiting, 0);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t649] a new price for every bike of a model: the loop of the Leyyo sample keeps an entry per bike; `repository.update(criteria)` changes both NestJS bikes and neither row keeps an entry',
    async () => {
      const first = await bikePerRow('bulk-1', { model: 'Birk' });
      const second = await bikePerRow('bulk-2', { model: 'Birk' });
      for (const row of ROWS) {
        const reply = await send(row, 'POST', '/later/discounts', 'jurgen', {
          model: 'Birk',
          price: 450,
        });
        assert.equal(Number(reply.body), 2, row);
      }
      const histories = { first: await settled(first), second: await settled(second) };
      for (const row of ROWS) {
        assert.equal((await bikeOf(row, first[row]))['price'], 450, row);
        assert.equal((await bikeOf(row, second[row]))['price'], 450, row);
      }
      for (const bike of ['first', 'second'] as const) {
        assert.deepEqual(whatOf(histories[bike].leyyo), ['created', 'updated']);
        assert.equal(histories[bike].leyyo[1]?.who, USERS.jurgen);
        assert.deepEqual(histories[bike].leyyo[1].changed['price'], { before: 1200, after: 450 });
        assert.deepEqual(whatOf(histories[bike].subscriber), ['created']);
        assert.deepEqual(whatOf(histories[bike].audit), ['created']);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t650] a service method added later sets a price by id: Leyyo keeps the entry, its repository has one way to write; `repository.update(id, ...)` leaves no entry in either NestJS row',
    async () => {
      const ids = await bikePerRow('quick');
      for (const row of ROWS) {
        await send(row, 'POST', `/later/quick-prices/${ids[row]}`, 'jurgen');
        assert.equal((await bikeOf(row, ids[row]))['price'], 2, row);
      }
      const histories = await settled(ids);
      assert.deepEqual(whatOf(histories.leyyo), ['created', 'updated']);
      assert.equal(histories.leyyo[1]?.who, USERS.jurgen);
      assert.deepEqual(
        (histories.leyyo[1].raw['by'] as Json)['source'],
        'POST /later/quick-prices/:id',
      );
      assert.deepEqual(whatOf(histories.subscriber), ['created']);
      assert.deepEqual(whatOf(histories.audit), ['created']);
      // TypeORM's own columns still moved: the row says it changed, the history does not.
      assert.equal((await bikeOf('subscriber', ids.subscriber))['version'], 2);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t651] a bike deleted by id: Leyyo keeps `record-removed` with the user; `repository.delete(id)` leaves no entry in either NestJS row',
    async () => {
      const ids = await bikePerRow('quick-remove');
      for (const row of ROWS) {
        await send(row, 'DELETE', `/later/quick/${ids[row]}`, 'jurgen');
        assert.equal((await send(row, 'GET', `/bikes/${ids[row]}`, 'zofia')).status, 404, row);
      }
      const histories = await settled(ids);
      assert.deepEqual(
        histories.leyyo.map((e) => e.raw['event']),
        ['record-created', 'record-removed'],
      );
      assert.equal(histories.leyyo[1]?.who, USERS.jurgen);
      assert.deepEqual(whatOf(histories.subscriber), ['created']);
      assert.deepEqual(whatOf(histories.audit), ['created']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t652] a price written with a statement of the service's own: no row keeps an entry; on Leyyo the revision and `updatedBy` stay, and the next entry starts from a value the history never saw",
    async () => {
      const ids = await bikePerRow('raw');
      for (const row of ROWS) {
        await send(row, 'POST', `/later/raw-prices/${ids[row]}`, 'jurgen');
        assert.equal((await bikeOf(row, ids[row]))['price'], 1, row);
      }
      const histories = await settled(ids);
      for (const row of ROWS) {
        assert.deepEqual(whatOf(histories[row]), ['created'], row);
      }
      const leyyo = await bikeOf('leyyo', ids.leyyo);
      assert.equal(leyyo['_revision'], 1);
      assert.equal((leyyo['updatedBy'] as Json)['user'], USERS.zofia);
      assert.equal((await bikeOf('subscriber', ids.subscriber))['version'], 1);
      // The next change through the repository: 1200 was the last price the history knew.
      await send('leyyo', 'PATCH', `/bikes/${ids.leyyo}`, 'zofia', { price: 900 });
      const [, next] = await historyOf('leyyo', ids.leyyo, 2);
      assert.deepEqual(next?.changed['price'], { before: 1, after: 900 });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t653] the owner's email in the history: Leyyo keeps it as a protected payload; the subscriber as written keeps it in clear; the package masks it in the values and keeps it in clear in `diff`",
    async () => {
      const ids = await bikePerRow('email');
      for (const row of ROWS) {
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', {
          ownerEmail: 'grace@velo.example',
        });
      }
      const [leyyo, subscriber, audit] = await Promise.all(
        ROWS.map((row) => historyOf(row, ids[row], 2)),
      );
      const leyyoText = JSON.stringify(leyyo);
      assert.ok(!leyyoText.includes('velo.example'), leyyoText);
      const email = leyyo?.[1]?.raw['values'] as Record<string, Json>;
      assert.equal(email['ownerEmail']?.['isProtected'], true);
      assert.match(String(email['ownerEmail']['before']), /^[\w-]{40,}$/);
      assert.match(String(email['ownerEmail']['after']), /^[\w-]{40,}$/);
      // Nor in the table of the handler, nor in the outbox it came from.
      const { rows } = await pool.query<{ clear: number }>(
        `SELECT count(*)::int AS clear FROM nvl_history.histories WHERE "values"::text LIKE '%velo.example%'`,
      );
      assert.equal(rows[0]?.clear, 0);

      assert.deepEqual(subscriber?.[1]?.changed['ownerEmail'], {
        before: 'ada@velo.example',
        after: 'grace@velo.example',
      });
      assert.equal((subscriber[1].raw['snapshot'] as Json)['ownerEmail'], 'grace@velo.example');

      assert.equal((audit?.[1]?.raw['oldValues'] as Json)['ownerEmail'], 'ada@***mple');
      assert.equal((audit?.[1]?.raw['newValues'] as Json)['ownerEmail'], 'grac***mple');
      assert.deepEqual(audit?.[1]?.changed['ownerEmail'], {
        before: 'ada@velo.example',
        after: 'grace@velo.example',
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t654] the bike as it was between its two changes: no row has a read for it; the entries of both NestJS rows hold the whole row, those of Leyyo every field but the one with `@IgnoreHistory`',
    async () => {
      const ids = await bikePerRow('past');
      for (const row of ROWS) {
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', { price: 1100 });
        await send(row, 'PATCH', `/bikes/${ids[row]}`, 'zofia', {
          model: 'Rondine SL',
          frameNo: `${row}-past-new`,
        });
      }
      const [leyyo, subscriber, audit] = await Promise.all(
        ROWS.map(async (row) => (await historyOf(row, ids[row], 3)).slice(0, 2)),
      );
      // NestJS: the entry of the first change is the bike of that time.
      const snapshot = subscriber?.[1]?.raw['snapshot'] as Json;
      assert.deepEqual(
        [snapshot['model'], snapshot['price'], snapshot['frameNo'], snapshot['version']],
        ['Rondine', 1100, 'subscriber-past', 2],
      );
      const newValues = audit?.[1]?.raw['newValues'] as Json;
      assert.deepEqual(
        [newValues['model'], newValues['price'], newValues['frameNo'], newValues['version']],
        ['Rondine', 1100, 'audit-past', 2],
      );
      // Leyyo: the `after` values of the entries so far, laid over each other.
      const then: Json = {};
      for (const entry of leyyo ?? []) {
        for (const [field, change] of Object.entries(entry.changed)) {
          then[field] = change.after;
        }
      }
      assert.deepEqual(Object.keys(then).sort(), ['model', 'ownerEmail', 'price']);
      assert.deepEqual([then['model'], then['price']], ['Rondine', 1100]);
      // No route reads a bike at a time, on any row.
      for (const row of ROWS) {
        const reply = await send(row, 'GET', `/bikes/${ids[row]}?at=2026-01-01T00:00:00Z`, 'zofia');
        assert.equal((reply.body as Json)['price'], 1100, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t655] when the entry is there: the subscriber writes it in the transaction of the change, so the next read has it; Leyyo writes the event in that transaction and its relay keeps it within its interval',
    async () => {
      const subscriber = await addBike('subscriber', 'moment');
      assert.deepEqual(whatOf(await historyNow('subscriber', subscriber)), ['created']);
      const leyyo = await addBike('leyyo', 'moment');
      assert.deepEqual(whatOf(await historyOf('leyyo', leyyo, 1)), ['created']);
      // Once kept, the event has left the outbox.
      const { rows } = await pool.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM nvl_history.outbox WHERE value->'data'->>'id' = $1`,
        [leyyo],
      );
      assert.equal(rows[0]?.waiting, 0);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t656] the community package as its README sets it up: it installs on NestJS 12 with TypeORM 1.1 and the application does not start',
    async () => {
      const exit = await apps.exit('nest', 'audit.main');
      assert.notEqual(exit.code, 0);
      assert.match(
        exit.output,
        /Nest can't resolve dependencies of the AuditLogModule \(\?, AuditLogSubscriber, AuditLogService\)\. Please make sure that the argument Function at index \[0\] is available in the AuditLogModule module\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t657] Leyyo, the key ring of the protected values in the entity store: the deploy step `leyyo run entity.schema` makes its table on an empty schema with the tables of the entities, and runs again unchanged; its `--dry-run` on the empty schema exits 0, shows the same plan (protection_keys, outbox, bikes, trashes) and makes no table; neither run warns about ProtectionKey.masterId',
    () => {
      /** The plan a run printed: its lines that are no log line, below the head line. */
      const planOf = (output: string): string[] =>
        output
          .split('\n')
          .filter((l) => l !== '' && !l.startsWith('{'))
          .slice(1);
      assert.equal(schemaTask.code, 0, schemaTask.output);
      assert.match(schemaTask.output, /^entity\.schema: ensured$/m);
      assert.match(
        schemaTask.output,
        /collection protection_keys {2}\[leyyo\.protect\.ProtectionKey\]/,
      );
      assert.match(schemaTask.output, /collection bikes {2}\[velo\.shop\.Bike\]/);
      assert.match(schemaTask.output, /collection outbox/);
      assert.deepEqual(tablesAfterTask, ['bikes', 'outbox', 'protection_keys']);
      assert.equal(schemaAgain.code, 0, schemaAgain.output);
      assert.match(schemaAgain.output, /^entity\.schema: ensured$/m);
      // The dry run of the same step, on the schema still empty: the plan of the first deploy,
      // read before the deploy (it exited 1 before @leyyo/protect 2.0.21 with
      // @leyyo/protect-entity 2.0.12, the key ring finding no table).
      assert.equal(schemaDryRun.code, 0, schemaDryRun.output);
      assert.match(schemaDryRun.output, /^entity\.schema --dry-run: nothing changed$/m);
      const plan = planOf(schemaDryRun.output);
      assert.deepEqual(
        plan.filter((l) => /^ {2}collection /.test(l)).map((l) => l.trim().split(' ')[1]),
        ['protection_keys', 'outbox', 'bikes'],
      );
      assert.ok(plan.includes('  collection protection_keys  [leyyo.protect.ProtectionKey]'));
      assert.ok(plan.includes('  collection bikes  [velo.shop.Bike]'));
      assert.deepEqual(plan, planOf(schemaTask.output));
      assert.deepEqual(tablesAfterDryRun, []);
      for (const run of [schemaDryRun, schemaTask, schemaAgain]) {
        assert.doesNotMatch(run.output, /"message":"task failed"/);
        assert.doesNotMatch(run.output, /ProtectionHost\.load failed/);
        assert.doesNotMatch(run.output, /does not exist/);
        assert.doesNotMatch(run.output, /ends with Id/);
        assert.doesNotMatch(run.output, /masterId/);
        assert.doesNotMatch(run.output, /"level":"error"/);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t658] the history outlives the bike: after the delete the bike is a 404 on every row and its history still answers',
    async () => {
      const ids = await bikePerRow('gone');
      for (const row of ROWS) {
        await send(row, 'DELETE', `/bikes/${ids[row]}`, 'jurgen');
        assert.equal((await send(row, 'GET', `/bikes/${ids[row]}`, 'zofia')).status, 404, row);
      }
      const histories = await settled(ids);
      assert.deepEqual(whatOf(histories.leyyo), ['created', 'deleted']);
      assert.deepEqual(whatOf(histories.subscriber), ['created', 'deleted']);
      // The removed row, whole, in the entry of the subscriber.
      assert.equal(
        (histories.subscriber[1]?.raw['snapshot'] as Json)['frameNo'],
        'subscriber-gone',
      );
      assert.deepEqual(whatOf(histories.audit), ['created']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t659] a change that changes nothing (the same price again): no row writes or keeps an entry; the NestJS `version` stays 1 and the Leyyo record is as it was, `_revision` 1, with no event in the outbox',
    async () => {
      const ids = await bikePerRow('same');
      const before = await bikeOf('leyyo', ids.leyyo);
      for (const row of ROWS) {
        const reply = await send(row, 'PATCH', `/bikes/${ids[row]}`, 'jurgen', { price: 1200 });
        assert.equal(reply.status, 200, row);
      }
      const histories = await settled(ids);
      assert.deepEqual(whatOf(histories.subscriber), ['created']);
      assert.deepEqual(whatOf(histories.audit), ['created']);
      assert.equal((await bikeOf('subscriber', ids.subscriber))['version'], 1);
      assert.deepEqual(whatOf(histories.leyyo), ['created']);
      // The record did not move: the same revision, time and user of its last change.
      const leyyo = await bikeOf('leyyo', ids.leyyo);
      assert.equal(leyyo['_revision'], 1);
      assert.equal((leyyo['updatedBy'] as Json)['user'], USERS.zofia);
      assert.deepEqual(leyyo, before);
      // Nothing waits in the outbox either; with the history above, no event was written.
      const { rows } = await pool.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM nvl_history.outbox WHERE value->'data'->>'id' = $1`,
        [ids.leyyo],
      );
      assert.equal(rows[0]?.waiting, 0);
    },
    TEST_TIMEOUT_MS,
  );
});
