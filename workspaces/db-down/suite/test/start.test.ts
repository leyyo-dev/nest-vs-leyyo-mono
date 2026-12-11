// nvl-57, the database down at start (`ly-postgres` behind a proxy of the suite; skipped without
// `SQL_POSTGRES_*`). Every scenario starts an application while its proxy refuses connections, as
// a database that is not up yet does, and opens the proxy later. Nest: `@nestjs/typeorm` as its
// documentation sets it up, with the probes of `@nestjs/terminus`. Leyyo: `@leyyo/sql-postgres`
// with the probes of `@leyyo/app-infra`.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { createSchema, dropSchema, HOST, newProxy, through } from './database.ts';
import { countOf, listensWithin, probe, sleep, spawnApp, type Probe } from './processes.ts';

const START_MS = 20_000;
const LONG_TEST_MS = 90_000;
const TEST_MS = 60_000;
/** Longer than `INFRA_CACHE_TTL_MS` (2 s), so a new report is made. */
const REPORT_MS = 8_000;
/** How long a scenario watches a readiness that does not change. */
const WATCH_MS = 8_000;

const BIKES = [
  { id: 1, name: 'Velo One' },
  { id: 2, name: 'Velo Two' },
];

/** Reads `/infra/ready` of Leyyo until it has the status, or the time is up. */
const readyOf = (app: ShopApp, status: string): Promise<Probe> =>
  until(
    () => probe(app, '/infra/ready'),
    (p) => (p.body as { status?: string } | undefined)?.status === status,
    REPORT_MS,
  );

/** The distinct answers of a probe over the watch time, as `{http status} {body.status}`. */
const watch = async (app: ShopApp, path: string): Promise<string[]> => {
  const seen = new Set<string>();
  const deadline = Date.now() + WATCH_MS;
  while (Date.now() < deadline) {
    const p = await probe(app, path);
    seen.add(`${String(p.status)} ${String((p.body as { status?: string } | undefined)?.status)}`);
    await sleep(500);
  }
  return [...seen];
};

/** How long the background tries of a connection may take to find the database (1 s doubling). */
const BACK_MS = 40_000;
const CONNECTION_DOWN =
  /"message":"connection down","fields":\{"area":"sql","connection":"main","required":true\}/g;
const CONNECTION_BACK =
  /"message":"connection back","fields":\{"area":"sql","connection":"main"\}/g;

/** What Leyyo answers on a route whose statement found the database down. */
const assertUnavailable = (p: Probe): void => {
  assert.equal(p.status, 503);
  const body = p.body as { name: string; message: string; status: number };
  assert.deepEqual(
    { name: body.name, message: body.message, status: body.status },
    { name: 'leyyo.core.ServiceUnavailableError', message: 'Service unavailable', status: 503 },
  );
};

/** A failed try of a required connection at start: its error and the wait before the next one. */
const startTry = (attempt: number | string): RegExp =>
  new RegExp(
    `"message":"a required connection did not open at start; it is tried again","fields":\\{"area":"sql","connection":"main","attempt":${String(attempt)},"tries":4,"waitMs":(\\d+)\\},"error":\\{"name":"leyyo\\.sql\\.SqlUnavailableError"`,
    'g',
  );
const START_TRY = startTry('\\d+');
const START_FAILED = /"message":"application start failed"/g;
const REFUSED = /Caused by: Error: connect ECONNREFUSED 127\.0\.0\.1:\d+/g;

/** `durationMs` of the line `application start failed`. */
const startDurationOf = (output: string): number =>
  Number(/"message":"application start failed","fields":\{"durationMs":(\d+)\}/.exec(output)?.[1]);

/** What the log of Leyyo says about a start that failed on its eager connection. */
const assertStartFailure = (output: string): void => {
  assert.match(
    output,
    /"name":"leyyo\.core\.LifecycleHookError","message":"bootstrap hook SqlHost\.connect failed"/,
  );
  assert.match(
    output,
    /Caused by: SqlUnavailableError: SQL database main is unavailable \(connect\)/,
  );
};

/** The schema of this file; the other test file runs at the same time on its own. */
const SCHEMA = 'nvl_db_down_start';

describe.skipIf(HOST === undefined)('db-down: at start', () => {
  beforeAll(() => createSchema(SCHEMA), START_MS);

  afterAll(() => dropSchema(SCHEMA));

  test(
    '[nvl-t682] NestJS, the defaults of TypeOrmModule: the process tries 10 times 3 s apart, listens on nothing meanwhile, and exits with 1',
    async () => {
      const proxy = await newProxy();
      const startedAt = Date.now();
      const app = await spawnApp('nest', 'main', through(SCHEMA, proxy));
      try {
        await app.outputMatching(/Retrying \(2\)/, 10_000);
        // No port yet: liveness, readiness and every route are a refused connection.
        assert.deepEqual(await probe(app, '/health/live'), { error: 'ECONNREFUSED' });
        assert.deepEqual(await probe(app, '/health'), { error: 'ECONNREFUSED' });
        assert.deepEqual(await probe(app, '/about'), { error: 'ECONNREFUSED' });
        const exit = await app.exited();
        assert.deepEqual(exit, { code: 1, signal: null });
        await app.outputMatching(/ERROR \[ExceptionHandler\]/);
        assert.equal(
          countOf(
            app.output,
            /ERROR \[TypeOrmModule\] Unable to connect to the database\. Retrying \(\d+\)\.\.\./g,
          ),
          10,
        );
        assert.match(
          app.output,
          /ERROR \[ExceptionHandler\] Error: connect ECONNREFUSED 127\.0\.0\.1:\d+/,
        );
        assert.doesNotMatch(app.output, /Nest application successfully started/);
        // Nine waits of `retryDelay` (3000 ms).
        assert.ok(Date.now() - startedAt >= 25_000, String(Date.now() - startedAt));
      } finally {
        await app.stop();
      }
    },
    LONG_TEST_MS,
  );

  test(
    '[nvl-t683] NestJS, retryAttempts 3 and retryDelay 200: three tries, then exit 1',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'nest',
        'main',
        through(SCHEMA, proxy, { DATABASE_RETRY_ATTEMPTS: '3', DATABASE_RETRY_DELAY_MS: '200' }),
      );
      const exit = await app.exited();
      assert.deepEqual(exit, { code: 1, signal: null });
      await app.outputMatching(/ERROR \[ExceptionHandler\]/);
      assert.equal(countOf(app.output, /Unable to connect to the database\. Retrying/g), 3);
    },
    TEST_MS,
  );

  test(
    '[nvl-t684] NestJS, the database comes up while the module retries (retryDelay 500): the same process starts to listen and its readiness is 200',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'nest',
        'main',
        through(SCHEMA, proxy, { DATABASE_RETRY_ATTEMPTS: '60', DATABASE_RETRY_DELAY_MS: '500' }),
      );
      try {
        await app.outputMatching(/Retrying \(2\)/, 10_000);
        assert.equal(await listensWithin(app, 300), false);
        await proxy.open();
        assert.equal(await listensWithin(app, START_MS), true);
        const ready = await probe(app, '/health');
        assert.equal(ready.status, 200);
        assert.deepEqual((ready.body as { status: string }).status, 'ok');
        assert.deepEqual((await probe(app, '/bikes')).body, BIKES);
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t685] NestJS, SIGTERM while the module retries: the process ends by the signal, with no exit code',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp('nest', 'main', through(SCHEMA, proxy));
      await app.outputMatching(/Retrying \(1\)/, 10_000);
      app.signal('SIGTERM');
      assert.deepEqual(await app.exited(), { code: null, signal: 'SIGTERM' });
    },
    TEST_MS,
  );

  test(
    '[nvl-t686] NestJS with manualInitialization: the process starts, readiness is 503 "Driver not Connected", the database route a 500, and neither changes when the database is up',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'nest',
        'main',
        through(SCHEMA, proxy, { DATABASE_MANUAL_INITIALIZATION: 'true' }),
      );
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        const down = {
          about: await probe(app, '/about'),
          live: await probe(app, '/health/live'),
          ready: await probe(app, '/health'),
          bikes: await probe(app, '/bikes'),
        };
        assert.deepEqual(down.about, { status: 200, body: 'Velo' });
        assert.equal(down.live.status, 200);
        assert.equal(down.ready.status, 503);
        assert.equal(
          (down.ready.body as { error: { database: { message: string } } }).error.database.message,
          'Driver not Connected',
        );
        assert.deepEqual(down.bikes, {
          status: 500,
          body: { statusCode: 500, message: 'Internal server error' },
        });
        assert.match(
          await app.outputMatching(/EntityMetadataNotFoundError/),
          /EntityMetadataNotFoundError: No metadata for "Bike" was found/,
        );
        await proxy.open();
        // Nobody calls `DataSource.initialize()`: that and its retries are the team's code.
        assert.deepEqual(await watch(app, '/health'), ['503 error']);
        assert.equal((await probe(app, '/bikes')).status, 500);
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t687] Leyyo, the defaults: the process starts and serves; liveness, startup and readiness say UP though the database is down, the database route is a 503 named leyyo.core.ServiceUnavailableError, and readiness is DEGRADED (200) only after that failed statement',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp('leyyo', 'main', through(SCHEMA, proxy));
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        assert.match(app.output, /"message":"connection left for its first use"/);
        assert.deepEqual(await probe(app, '/infra/live'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/infra/startup'), {
          status: 200,
          body: { status: 'UP' },
        });
        // The connection has not opened yet, so its check does not run: UP with the database down.
        assert.deepEqual(await probe(app, '/infra/ready'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/about'), { status: 200, body: 'Velo' });
        assertUnavailable(await probe(app, '/bikes'));
        const output = await app.outputMatching(/"message":"handler failed"/);
        assert.match(output, /"name":"leyyo\.sql\.SqlUnavailableError"/);
        assert.match(output, /SQL database main is unavailable \(connect\)/);
        assert.match(output, /Caused by: Error: connect ECONNREFUSED 127\.0\.0\.1:\d+/);
        assert.deepEqual(await readyOf(app, 'DEGRADED'), {
          status: 200,
          body: { status: 'DEGRADED' },
        });
        assert.match(
          app.output,
          /"message":"a health check failed","fields":\{"check":"sql-main"\}/,
        );
      } finally {
        await app.stop();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t688] Leyyo, the defaults, the database comes up after a failed first statement: readiness is DEGRADED while it is down and turns UP with no statement, the connection is opened in the background',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp('leyyo', 'main', through(SCHEMA, proxy));
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        assertUnavailable(await probe(app, '/bikes'));
        assert.equal((await readyOf(app, 'DEGRADED')).status, 200);
        // While the database stays down the background tries change nothing.
        assert.deepEqual(await watch(app, '/infra/ready'), ['200 DEGRADED']);
        assert.equal(countOf(app.output, CONNECTION_DOWN), 1);
        assert.equal(countOf(app.output, CONNECTION_BACK), 0);
        await proxy.open();
        // No statement is sent: the connection the failed check marked down is opened in the
        // background, and readiness follows.
        await app.outputMatching(new RegExp(CONNECTION_BACK.source), BACK_MS);
        assert.match(app.output, /"message":"connection opened on its first use"/);
        assert.equal(proxy.connections, 1);
        assert.equal(countOf(app.output, /"message":"handler failed"/g), 1);
        assert.deepEqual(await readyOf(app, 'UP'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
        assert.equal(countOf(app.output, CONNECTION_BACK), 1);
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t689] Leyyo with INFRA_CRITICAL_REQUIRED=true, the database comes up after a failed first statement: readiness is 503 DOWN while it is down and turns 200 UP with no statement',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'leyyo',
        'main',
        through(SCHEMA, proxy, { INFRA_CRITICAL_REQUIRED: 'true' }),
      );
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        // Before the first statement: 200 UP with the database down, critical or not.
        assert.deepEqual(await probe(app, '/infra/ready'), { status: 200, body: { status: 'UP' } });
        assertUnavailable(await probe(app, '/bikes'));
        assert.deepEqual(await readyOf(app, 'DOWN'), { status: 503, body: { status: 'DOWN' } });
        assert.deepEqual(await watch(app, '/infra/ready'), ['503 DOWN']);
        assert.equal(countOf(app.output, CONNECTION_DOWN), 1);
        await proxy.open();
        // A pod taken out of the service gets no request, so no statement: the background try
        // of the connection is what brings the readiness back.
        await app.outputMatching(new RegExp(CONNECTION_BACK.source), BACK_MS);
        assert.equal(proxy.connections, 1);
        assert.equal(countOf(app.output, /"message":"handler failed"/g), 1);
        assert.deepEqual(await readyOf(app, 'UP'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t690] Leyyo with SQL_POSTGRES_EAGER=true: the start tries the connection 4 times (waits of 0.5 to 1 s, 1 to 2 s and 2 to 4 s, a warning per failed try), listens on nothing meanwhile and exits with 1; with CONNECTIONS_START_TRIES=1 it fails on the first try; a database that comes up during the tries lets the same process start',
    async () => {
      // The default, `CONNECTIONS_START_TRIES` 4, and the database stays down.
      const proxy = await newProxy();
      const env = through(SCHEMA, proxy, { SQL_POSTGRES_EAGER: 'true' });
      const app = await spawnApp('leyyo', 'main', env);
      await app.outputMatching(new RegExp(startTry(2).source), 10_000);
      // No port yet: liveness, readiness and every route are a refused connection.
      assert.deepEqual(await probe(app, '/infra/live'), { error: 'ECONNREFUSED' });
      assert.deepEqual(await probe(app, '/infra/ready'), { error: 'ECONNREFUSED' });
      assert.deepEqual(await probe(app, '/about'), { error: 'ECONNREFUSED' });
      assert.deepEqual(await app.exited(), { code: 1, signal: null });
      await app.outputMatching(START_FAILED);
      assert.equal(countOf(app.output, START_TRY), 3);
      // Each wait is half of its step (1 s, 2 s, 4 s) plus a random part of the other half.
      const waits = [1, 2, 3].map((attempt) =>
        Number(new RegExp(startTry(attempt).source).exec(app.output)?.[1]),
      );
      for (const [index, stepMs] of [1000, 2000, 4000].entries()) {
        const waitMs = waits[index] ?? Number.NaN;
        assert.ok(
          waitMs >= stepMs / 2 && waitMs <= stepMs,
          `wait ${String(index + 1)}: ${waits.join(', ')}`,
        );
      }
      assert.equal(countOf(app.output, START_FAILED), 1);
      assertStartFailure(app.output);
      // The refused connection of every try: three warnings and the failure.
      assert.equal(countOf(app.output, REFUSED), 4);
      const totalMs = waits.reduce((sum, waitMs) => sum + waitMs, 0);
      const tookMs = startDurationOf(app.output);
      assert.ok(tookMs >= totalMs && tookMs >= 3500, `${String(tookMs)} of ${String(totalMs)}`);
      assert.ok(tookMs < totalMs + 2000, `${String(tookMs)} of ${String(totalMs)}`);
      assert.doesNotMatch(app.output, /http server listening/);

      // `CONNECTIONS_START_TRIES=1`: one try, as up to `@leyyo/core` 2.0.182.
      const once = await spawnApp('leyyo', 'main', { ...env, CONNECTIONS_START_TRIES: '1' });
      assert.deepEqual(await once.exited(), { code: 1, signal: null });
      await once.outputMatching(START_FAILED);
      assert.equal(countOf(once.output, START_TRY), 0);
      assert.equal(countOf(once.output, START_FAILED), 1);
      assertStartFailure(once.output);
      assert.equal(countOf(once.output, REFUSED), 1);
      assert.ok(startDurationOf(once.output) < 1000, String(startDurationOf(once.output)));
      assert.doesNotMatch(once.output, /http server listening/);

      // The database comes up after the second failed try: the third opens the connection.
      const late = await spawnApp('leyyo', 'main', env);
      try {
        await late.outputMatching(new RegExp(startTry(2).source), 10_000);
        assert.equal(await listensWithin(late, 300), false);
        await proxy.open();
        assert.equal(await listensWithin(late, START_MS), true);
        assert.equal(countOf(late.output, START_TRY), 2);
        assert.equal(countOf(late.output, START_FAILED), 0);
        assert.deepEqual(await probe(late, '/infra/ready'), {
          status: 200,
          body: { status: 'UP' },
        });
        assert.deepEqual(await probe(late, '/bikes'), { status: 200, body: BIKES });
        assert.equal(countOf(late.output, /"message":"handler failed"/g), 0);
      } finally {
        await late.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t691] Leyyo, an eager connection marked .optional(): the process starts DEGRADED (200), the database route is a 503, and when the database comes up readiness turns UP with no statement and no restart',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'leyyo',
        'optional.main',
        through(SCHEMA, proxy, { SQL_POSTGRES_EAGER: 'true' }),
      );
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        assert.match(
          app.output,
          /"message":"connection down","fields":\{"area":"sql","connection":"main","required":false\}/,
        );
        assert.deepEqual(await probe(app, '/infra/live'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/infra/ready'), {
          status: 200,
          body: { status: 'DEGRADED' },
        });
        assert.deepEqual(await probe(app, '/about'), { status: 200, body: 'Velo' });
        assertUnavailable(await probe(app, '/bikes'));
        await proxy.open();
        // The connection is opened again in the background; no request asks for it.
        await app.outputMatching(/"message":"connection back"/, 30_000);
        assert.match(app.output, /"message":"connection back"/);
        assert.deepEqual(await readyOf(app, 'UP'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t700] NestJS on Prisma (the extra row): the process starts with the database down, readiness is 503, the database route a 500; when the database comes up both recover with no restart',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp('nest', 'prisma.main', through(SCHEMA, proxy));
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        assert.deepEqual(await probe(app, '/about'), { status: 200, body: 'Velo' });
        const ready = await probe(app, '/health');
        assert.equal(ready.status, 503);
        assert.match(
          (ready.body as { error: { database: { message: string } } }).error.database.message,
          /Can't reach database server at 127\.0\.0\.1:\d+/,
        );
        assert.deepEqual(await probe(app, '/bikes'), {
          status: 500,
          body: { statusCode: 500, message: 'Internal server error' },
        });
        await proxy.open();
        assert.equal((await probe(app, '/health')).status, 200);
        assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
        assert.match(app.output, /PrismaClientKnownRequestError/);
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );
});
