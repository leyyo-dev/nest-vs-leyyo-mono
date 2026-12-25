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
/**
 * The test of the start tries: a start that fails on the ninth try takes 13.5 to 27 s, and the
 * cases with fewer tries and a late database follow it.
 */
const START_TRIES_TEST_MS = 150_000;
/**
 * The default start tries since `@leyyo/core` 2.0.295 (`CONNECTIONS_START_TRIES`, 9; 6 up to
 * 2.0.282), with waits up to `CONNECTIONS_START_MAX_WAIT_MS` (4000 by default; none up to 2.0.282).
 */
const DEFAULT_TRIES = 9;
/** The shortest and the longest sum of the eight waits between the 9 default start tries. */
const WAITS_MIN_MS = 13_500;
const WAITS_MAX_MS = 27_000;
/** What a start may take on top of its waits: loading the process and the refused tries. */
const START_OVERHEAD_MS = 2000;
/** The steps of the waits between the start tries; each wait is between half of its step and it. */
const STEPS_MS = [1000, 2000, 4000, 4000, 4000, 4000, 4000, 4000] as const;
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
const startTry = (attempt: number | string, tries = DEFAULT_TRIES): RegExp =>
  new RegExp(
    `"message":"a required connection did not open at start; it is tried again","fields":\\{"area":"sql","connection":"main","attempt":${String(attempt)},"tries":${String(tries)},"waitMs":(\\d+)\\},"error":\\{"name":"leyyo\\.sql\\.SqlUnavailableError"`,
    'g',
  );
/** Any failed start try, whatever its number and the number of tries. */
const START_TRY =
  /"message":"a required connection did not open at start; it is tried again","fields":\{"area":"sql","connection":"main","attempt":\d+,"tries":\d+,"waitMs":\d+\}/g;

/**
 * The waits of the failed start tries 1 to `count`, each asserted inside its range: half of its
 * step (1 s, 2 s, then 4 s each) up to the whole step.
 */
const startWaitsOf = (output: string, count: number, tries = DEFAULT_TRIES): number[] => {
  const waits = Array.from({ length: count }, (_, index) =>
    Number(new RegExp(startTry(index + 1, tries).source).exec(output)?.[1]),
  );
  for (const [index, waitMs] of waits.entries()) {
    const stepMs = STEPS_MS[index] ?? Number.NaN;
    assert.ok(
      waitMs >= stepMs / 2 && waitMs <= stepMs,
      `wait ${String(index + 1)}: ${waits.join(', ')}`,
    );
  }
  return waits;
};

/** A failing health check of the connection: logged at warn once per outage. */
const CHECK_FAILED =
  /"level":"warn","logger":"leyyo\.infra\.HealthService","message":"a health check failed","fields":\{"check":"sql-main"\}/g;
/** The first passing probe after the outage, at info. */
const CHECK_PASSES =
  /"level":"info","logger":"leyyo\.infra\.HealthService","message":"a health check passes again","fields":\{"check":"sql-main"\}/g;
/** A health check line of any level and wording. */
const CHECK_LINE = /"message":"a health check [^"]*"/g;

const sumOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0);
const START_FAILED = /"message":"application start failed"/g;
const REFUSED = /Caused by: Error: connect ECONNREFUSED 127\.0\.0\.1:\d+/g;

/** `durationMs` of the line `application start failed`. */
const startDurationOf = (output: string): number =>
  Number(/"message":"application start failed","fields":\{"durationMs":(\d+)\}/.exec(output)?.[1]);

/**
 * What the log of Leyyo says about a start that used up the tries of its eager connection: one
 * failure, a `LifecycleHookError` of the hook with the connection's last error and the refused
 * connection in its causes, and no time limit of the hook.
 */
const assertStartFailure = (output: string): void => {
  assert.equal(countOf(output, START_FAILED), 1);
  assert.match(
    output,
    /"message":"application start failed","fields":\{"durationMs":\d+\},"error":\{"name":"leyyo\.core\.LifecycleHookError","message":"bootstrap hook SqlHost\.connect failed","params":\{"stage":"bootstrap","target":"SqlHost","member":"connect"\}/,
  );
  assert.match(
    output,
    /Caused by: SqlUnavailableError: SQL database main is unavailable \(connect\)/,
  );
  assert.match(
    output,
    /"causes":\[\{"name":"leyyo\.sql\.SqlUnavailableError","message":"SQL database main is unavailable \(connect\)","group":"connection","params":\{"connection":"main","driver":"postgres","op":"connect"\}\},\{"name":"Error","message":"connect ECONNREFUSED 127\.0\.0\.1:\d+","fields":\{"code":"ECONNREFUSED"/,
  );
  assert.doesNotMatch(output, /LifecycleTimeoutError/);
  assert.doesNotMatch(output, /did not finish within/);
  assert.doesNotMatch(output, /http server listening/);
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
        // One error line per try; since @nestjs/typeorm 12.0.4 the last one no longer says
        // `Retrying`, as no try follows it.
        assert.equal(
          countOf(app.output, /ERROR \[TypeOrmModule\] Unable to connect to the database\./g),
          10,
        );
        assert.equal(
          countOf(
            app.output,
            /ERROR \[TypeOrmModule\] Unable to connect to the database\. Retrying \(\d+\)\.\.\./g,
          ),
          9,
        );
        assert.doesNotMatch(app.output, /Retrying \(10\)/);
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
      assert.equal(countOf(app.output, /Unable to connect to the database\./g), 3);
      // The third try says no `Retrying` (@nestjs/typeorm 12.0.4).
      assert.equal(countOf(app.output, /Unable to connect to the database\. Retrying/g), 2);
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
    '[nvl-t687] Leyyo, the defaults: the process starts and serves; liveness and startup say UP, and the first readiness probe opens the connection and says DEGRADED (200) with the database down, before any statement, with one warning of the failed check for all the probes of the outage; the database route is a 503 named leyyo.core.ServiceUnavailableError',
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
        // Liveness and startup do not ask the database: nothing has failed yet.
        assert.doesNotMatch(app.output, /"message":"a health check failed"/);
        // The first readiness probe opens the idle required connection, with no statement sent.
        assert.deepEqual(await probe(app, '/infra/ready'), {
          status: 200,
          body: { status: 'DEGRADED' },
        });
        const checked = await app.outputMatching(/"message":"a health check failed"/);
        assert.match(
          checked,
          /"message":"a health check failed","fields":\{"check":"sql-main"\},"error":\{"name":"leyyo\.sql\.SqlUnavailableError","group":"connection","message":"SQL database main is unavailable \(connect\)"/,
        );
        assert.equal(countOf(checked, CHECK_FAILED), 1);
        assert.equal(countOf(checked, REFUSED), 1);
        assert.equal(countOf(app.output, /"message":"handler failed"/g), 0);
        assert.deepEqual(await probe(app, '/about'), { status: 200, body: 'Velo' });
        assertUnavailable(await probe(app, '/bikes'));
        const output = await app.outputMatching(/"message":"handler failed"/);
        assert.match(output, /"name":"leyyo\.sql\.SqlUnavailableError"/);
        assert.match(output, /SQL database main is unavailable \(connect\)/);
        assert.match(output, /Caused by: Error: connect ECONNREFUSED 127\.0\.0\.1:\d+/);
        // The probes after it say the same, and the connection is marked down once.
        assert.deepEqual(await watch(app, '/infra/ready'), ['200 DEGRADED']);
        assert.equal(countOf(app.output, CONNECTION_DOWN), 1);
        // One warning for the outage: the failing checks after the first log at debug, which
        // the default level does not print.
        assert.equal(countOf(app.output, CHECK_FAILED), 1);
        assert.equal(countOf(app.output, CHECK_LINE), 1);
        assert.deepEqual(await probe(app, '/infra/live'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/infra/startup'), {
          status: 200,
          body: { status: 'UP' },
        });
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
    '[nvl-t689] Leyyo with INFRA_CRITICAL_REQUIRED=true, no statement ever sent: readiness is 503 DOWN from the first probe while the database is down, with one warning of the failed check for the outage, and turns 200 UP on its own when it comes up, with one info line that the check passes again',
    async () => {
      const proxy = await newProxy();
      const app = await spawnApp(
        'leyyo',
        'main',
        through(SCHEMA, proxy, { INFRA_CRITICAL_REQUIRED: 'true' }),
      );
      try {
        assert.equal(await listensWithin(app, START_MS), true);
        // The first probe opens the idle required connection: 503 with the database down.
        assert.deepEqual(await probe(app, '/infra/ready'), {
          status: 503,
          body: { status: 'DOWN' },
        });
        assert.deepEqual(await probe(app, '/infra/live'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(app, '/infra/startup'), {
          status: 200,
          body: { status: 'UP' },
        });
        assert.deepEqual(await watch(app, '/infra/ready'), ['503 DOWN']);
        assert.equal(countOf(app.output, CONNECTION_DOWN), 1);
        assert.equal(countOf(app.output, CONNECTION_BACK), 0);
        // One warning for the whole outage, however many probes failed.
        assert.equal(countOf(app.output, CHECK_FAILED), 1);
        assert.equal(countOf(app.output, CHECK_LINE), 1);
        await proxy.open();
        // A pod taken out of the service gets no request, so no statement: the background try
        // of the connection is what brings the readiness back.
        await app.outputMatching(new RegExp(CONNECTION_BACK.source), BACK_MS);
        assert.match(app.output, /"message":"connection opened on its first use"/);
        assert.equal(proxy.connections, 1);
        assert.deepEqual(await readyOf(app, 'UP'), { status: 200, body: { status: 'UP' } });
        // The probe that passes again says so once, at info.
        await app.outputMatching(new RegExp(CHECK_PASSES.source));
        assert.equal(countOf(app.output, CHECK_PASSES), 1);
        assert.equal(countOf(app.output, CHECK_FAILED), 1);
        assert.equal(countOf(app.output, CHECK_LINE), 2);
        assert.equal(countOf(app.output, /"message":"handler failed"/g), 0);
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
    '[nvl-t690] Leyyo with SQL_POSTGRES_EAGER=true: the start makes all 9 default tries, a warning per failed try with its wait (0.5 to 1 s, 1 to 2 s, then 2 to 4 s each), listening on nothing meanwhile, and after 13.5 to 27 s of waits exits with 1 and a LifecycleHookError that has the refused connection in its causes, no time limit of the hook; a database that comes up at the fifth failed try is found by the sixth and the same process starts; CONNECTIONS_START_TRIES=4 uses its tries up in 3.5 to 7 s, =1 fails on the first; a database up after the second failed try lets the same process start',
    async () => {
      // The default, `CONNECTIONS_START_TRIES` 9. Two processes at once: the database of the
      // first stays down, the database of the second comes up at its fifth failed try.
      const proxy = await newProxy();
      const env = through(SCHEMA, proxy, { SQL_POSTGRES_EAGER: 'true' });
      const upProxy = await newProxy();
      const app = await spawnApp('leyyo', 'main', env);
      const up = await spawnApp(
        'leyyo',
        'main',
        through(SCHEMA, upProxy, { SQL_POSTGRES_EAGER: 'true' }),
      );
      /** No port: liveness, readiness and every route are a refused connection. */
      const assertNoPort = async (): Promise<void> => {
        assert.deepEqual(await probe(app, '/infra/live'), { error: 'ECONNREFUSED' });
        assert.deepEqual(await probe(app, '/infra/ready'), { error: 'ECONNREFUSED' });
        assert.deepEqual(await probe(app, '/about'), { error: 'ECONNREFUSED' });
      };
      try {
        await app.outputMatching(new RegExp(startTry(2).source), 10_000);
        await assertNoPort();
        // The fifth failed try comes after the first four waits, 5.5 to 11 s.
        await up.outputMatching(new RegExp(startTry(5).source), 11_000 + START_OVERHEAD_MS);
        assert.equal(countOf(up.output, START_TRY), 5);
        assert.equal(await listensWithin(up, 300), false);
        await upProxy.open();
        const openedAt = Date.now();
        // Watched from now on: the other process may fail its start before or after this one
        // listens.
        const upListens = listensWithin(up, STEPS_MS[4] + START_OVERHEAD_MS).then((listens) => ({
          listens,
          afterMs: Date.now() - openedAt,
        }));
        // Past the 10 s that a bootstrap hook has without the waits: the eighth failed try comes
        // after seven waits, 11.5 to 23 s; still running, no port.
        await app.outputMatching(new RegExp(startTry(8).source), 23_000 + START_OVERHEAD_MS);
        assert.equal(app.isRunning, true);
        await assertNoPort();

        // The database stays down: eight failed tries with a wait each, then the ninth fails
        // the start.
        assert.deepEqual(await app.exited(), { code: 1, signal: null });
        await app.outputMatching(START_FAILED);
        assert.equal(countOf(app.output, START_TRY), 8);
        assert.equal(countOf(app.output, startTry('\\d+')), 8);
        const waits = startWaitsOf(app.output, 8);
        assertStartFailure(app.output);
        // The refused connection of every try: eight warnings and the failure.
        assert.equal(countOf(app.output, REFUSED), 9);
        const waitedMs = sumOf(waits);
        assert.ok(waitedMs >= WAITS_MIN_MS && waitedMs <= WAITS_MAX_MS, waits.join(', '));
        const defaultMs = startDurationOf(app.output);
        assert.ok(
          defaultMs >= waitedMs && defaultMs < waitedMs + START_OVERHEAD_MS,
          `${String(defaultMs)} of ${String(waitedMs)}`,
        );

        // The database up at the fifth failed try: the sixth try, after the fifth wait (2 to
        // 4 s), opens the connection and the process starts, every time.
        const upWaits = startWaitsOf(up.output, 5);
        const fifthWaitMs = upWaits[4] ?? Number.NaN;
        const found = await upListens;
        assert.equal(found.listens, true);
        const foundMs = found.afterMs;
        // Not sooner than the wait: nothing looks at the database between two tries.
        assert.ok(
          foundMs >= fifthWaitMs - 1000 && foundMs < fifthWaitMs + START_OVERHEAD_MS,
          `${String(foundMs)} of ${String(fifthWaitMs)}`,
        );
        assert.equal(countOf(up.output, START_TRY), 5);
        assert.equal(countOf(up.output, START_FAILED), 0);
        assert.doesNotMatch(up.output, /LifecycleTimeoutError/);
        assert.equal(countOf(up.output, REFUSED), 5);
        assert.deepEqual(await probe(up, '/infra/ready'), { status: 200, body: { status: 'UP' } });
        assert.deepEqual(await probe(up, '/bikes'), { status: 200, body: BIKES });
        assert.equal(countOf(up.output, /"message":"handler failed"/g), 0);
      } finally {
        await app.stop();
        await up.stop();
        await upProxy.close();
      }

      // `CONNECTIONS_START_TRIES=4` (the default of `@leyyo/core` 2.0.183 and 2.0.184): three
      // waits, and the fourth failure ends the start.
      const four = await spawnApp('leyyo', 'main', { ...env, CONNECTIONS_START_TRIES: '4' });
      assert.deepEqual(await four.exited(), { code: 1, signal: null });
      await four.outputMatching(START_FAILED);
      assert.equal(countOf(four.output, START_TRY), 3);
      const fourWaits = startWaitsOf(four.output, 3, 4);
      assertStartFailure(four.output);
      // The refused connection of every try: three warnings and the failure.
      assert.equal(countOf(four.output, REFUSED), 4);
      const totalMs = sumOf(fourWaits);
      const tookMs = startDurationOf(four.output);
      assert.ok(tookMs >= totalMs && tookMs >= 3500, `${String(tookMs)} of ${String(totalMs)}`);
      assert.ok(tookMs < totalMs + 2000, `${String(tookMs)} of ${String(totalMs)}`);

      // `CONNECTIONS_START_TRIES=1`: one try, as up to `@leyyo/core` 2.0.182.
      const once = await spawnApp('leyyo', 'main', { ...env, CONNECTIONS_START_TRIES: '1' });
      assert.deepEqual(await once.exited(), { code: 1, signal: null });
      await once.outputMatching(START_FAILED);
      assert.equal(countOf(once.output, START_TRY), 0);
      assertStartFailure(once.output);
      assert.equal(countOf(once.output, REFUSED), 1);
      assert.ok(startDurationOf(once.output) < 1000, String(startDurationOf(once.output)));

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
    START_TRIES_TEST_MS,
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
