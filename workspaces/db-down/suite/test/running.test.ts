// nvl-57, the database going away under a running application, a slow database, and a shutdown
// while it is down (`ly-postgres` behind a proxy of the suite; skipped without `SQL_POSTGRES_*`).
// Every scenario starts the application with its proxy open, sends a first statement, and then
// closes the proxy (new connections refused, the open ones cut) or makes it slow.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type Framework, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { createSchema, dropSchema, HOST, newProxy, through } from './database.ts';
import type { DatabaseProxy } from './database-proxy.ts';
import { listensWithin, probe, sleep, spawnApp, type Probe } from './processes.ts';

const START_MS = 20_000;
const TEST_MS = 90_000;
/** Longer than `INFRA_CACHE_TTL_MS` (2 s), so a new report is made. */
const REPORT_MS = 8_000;

const BIKES = [
  { id: 1, name: 'Velo One' },
  { id: 2, name: 'Velo Two' },
];
const READY = { leyyo: '/infra/ready', nest: '/health' } as const;
const LIVE = { leyyo: '/infra/live', nest: '/health/live' } as const;

/** The status word of a probe's answer: `UP`, `DEGRADED`, `DOWN` of Leyyo, `ok`, `error` of Nest. */
const wordOf = (p: Probe): string | undefined =>
  (p.body as { status?: string } | undefined)?.status;

/** Reads the readiness until it has the status word, or the time is up. */
const readyOf = (framework: Framework, app: ShopApp, word: string): Promise<Probe> =>
  until(
    () => probe(app, READY[framework]),
    (p) => wordOf(p) === word,
    REPORT_MS,
  );

/** An application that runs with the database up and has used it once. */
const startUsed = async (
  framework: Framework,
  entry: string,
  env: Readonly<Record<string, string>> = {},
): Promise<{ app: ShopApp; proxy: DatabaseProxy }> => {
  const proxy = await newProxy();
  await proxy.open();
  const app = await spawnApp(framework, entry, through(SCHEMA, proxy, env));
  assert.equal(await listensWithin(app, START_MS), true, app.output);
  assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
  return { app, proxy };
};

/** What an application answered while the database was away and after it came back. */
interface Away {
  /** `GET /bikes/count`, a statement of two seconds, cut half a second in. */
  readonly inFlight: Probe;
  readonly next: Probe;
  readonly ready: Probe;
  readonly live: Probe;
  readonly about: Probe;
  /** The readiness once the database is back, with no statement sent. */
  readonly readyBack: Probe;
  readonly bikesBack: Probe;
  readonly output: string;
}

/** Takes the database away under a statement in flight and brings it back. */
const awayAndBack = async (
  framework: Framework,
  env: Readonly<Record<string, string>>,
  wordDown: string,
  wordUp: string,
): Promise<Away> => {
  const { app, proxy } = await startUsed(framework, 'main', env);
  try {
    const running = probe(app, '/bikes/count');
    await sleep(500);
    await proxy.close();
    const inFlight = await running;
    const next = await probe(app, '/bikes');
    const ready = await readyOf(framework, app, wordDown);
    const live = await probe(app, LIVE[framework]);
    const about = await probe(app, '/about');
    await proxy.open();
    const readyBack = await readyOf(framework, app, wordUp);
    const bikesBack = await probe(app, '/bikes');
    return { inFlight, next, ready, live, about, readyBack, bikesBack, output: app.output };
  } finally {
    await app.stop();
    await proxy.close();
  }
};

/** The fields of Leyyo's error answer a client reads. */
const errorOf = (p: Probe): unknown => {
  const body = p.body as { name: string; message: string; status: number };
  return { http: p.status, name: body.name, message: body.message, status: body.status };
};

const LEYYO_UNAVAILABLE = {
  http: 503,
  name: 'leyyo.core.ServiceUnavailableError',
  message: 'Service unavailable',
  status: 503,
};
const NEST_ERROR = { status: 500, body: { statusCode: 500, message: 'Internal server error' } };

/** The schema of this file; the other test file runs at the same time on its own. */
const SCHEMA = 'nvl_db_down_running';

describe.skipIf(HOST === undefined)('db-down: while running', () => {
  beforeAll(() => createSchema(SCHEMA), START_MS);

  afterAll(() => dropSchema(SCHEMA));

  test(
    '[nvl-t692] NestJS, the database goes away and comes back: the statement in flight and the next are 500, readiness 503 with the address of the database in its answer, liveness 200; back, readiness and the route recover with no restart',
    async () => {
      const away = await awayAndBack('nest', {}, 'error', 'ok');
      assert.deepEqual(away.inFlight, NEST_ERROR);
      assert.deepEqual(away.next, NEST_ERROR);
      assert.match(away.output, /QueryFailedError: Connection terminated unexpectedly/);
      assert.equal(away.ready.status, 503);
      const body = away.ready.body as {
        status: string;
        error: { database: { status: string; message: string; code: string } };
      };
      assert.equal(body.status, 'error');
      assert.equal(body.error.database.status, 'down');
      assert.equal(body.error.database.code, 'ECONNREFUSED');
      // The answer of the probe names the host and the port of the database to every caller.
      assert.match(body.error.database.message, /^connect ECONNREFUSED 127\.0\.0\.1:\d+$/);
      assert.match(
        away.output,
        /ERROR Health Check has failed! \{"database":\{"message":"connect ECONNREFUSED/,
      );
      assert.equal(away.live.status, 200);
      assert.deepEqual(away.about, { status: 200, body: 'Velo' });
      assert.equal(away.readyBack.status, 200);
      assert.deepEqual(away.bikesBack, { status: 200, body: BIKES });
    },
    TEST_MS,
  );

  test(
    '[nvl-t693] Leyyo, the defaults, the database goes away and comes back: the statement in flight and the next are 503 leyyo.core.ServiceUnavailableError, readiness DEGRADED with 200 and nothing but the status, liveness UP; back, readiness turns UP on its own probe, with no statement and no restart',
    async () => {
      const away = await awayAndBack('leyyo', {}, 'DEGRADED', 'UP');
      assert.deepEqual(errorOf(away.inFlight), LEYYO_UNAVAILABLE);
      assert.deepEqual(errorOf(away.next), LEYYO_UNAVAILABLE);
      assert.match(away.output, /"message":"A PostgreSQL connection failed"/);
      assert.match(
        away.output,
        /"message":"connection down","fields":\{"area":"sql","connection":"main","required":true\}/,
      );
      assert.deepEqual(away.ready, { status: 200, body: { status: 'DEGRADED' } });
      assert.match(
        away.output,
        /"message":"a health check failed","fields":\{"check":"sql-main"\}/,
      );
      assert.deepEqual(away.live, { status: 200, body: { status: 'UP' } });
      assert.deepEqual(away.about, { status: 200, body: 'Velo' });
      assert.deepEqual(away.readyBack, { status: 200, body: { status: 'UP' } });
      assert.match(away.output, /"message":"connection back"/);
      assert.deepEqual(away.bikesBack, { status: 200, body: BIKES });
    },
    TEST_MS,
  );

  test(
    '[nvl-t694] Leyyo with INFRA_CRITICAL_REQUIRED=true, the database goes away and comes back: readiness is 503 DOWN while it is away and 200 UP again on its own probe',
    async () => {
      const away = await awayAndBack('leyyo', { INFRA_CRITICAL_REQUIRED: 'true' }, 'DOWN', 'UP');
      assert.deepEqual(errorOf(away.next), LEYYO_UNAVAILABLE);
      assert.deepEqual(away.ready, { status: 503, body: { status: 'DOWN' } });
      assert.deepEqual(away.live, { status: 200, body: { status: 'UP' } });
      assert.deepEqual(away.readyBack, { status: 200, body: { status: 'UP' } });
      assert.deepEqual(away.bikesBack, { status: 200, body: BIKES });
    },
    TEST_MS,
  );

  test(
    '[nvl-t695] NestJS, a database that answers after 1.5 s: readiness is 503 "timeout of 1000ms exceeded", liveness 200, a statement still answers; fast again, readiness is 200',
    async () => {
      const { app, proxy } = await startUsed('nest', 'main');
      try {
        proxy.delay(1_500);
        const ready = await probe(app, '/health');
        assert.equal(ready.status, 503);
        assert.equal(
          (ready.body as { error: { database: { message: string } } }).error.database.message,
          'timeout of 1000ms exceeded',
        );
        assert.equal((await probe(app, '/health/live')).status, 200);
        assert.deepEqual(await probe(app, '/bikes'), { status: 200, body: BIKES });
        proxy.delay(0);
        assert.equal((await readyOf('nest', app, 'ok')).status, 200);
      } finally {
        await app.stop();
        await proxy.close();
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t696] Leyyo, a database that answers after 3 s: readiness is DEGRADED (200) by default and 503 DOWN with INFRA_CRITICAL_REQUIRED, the log says "did not finish within 2000 ms", liveness UP, a statement still answers; fast again, readiness is UP',
    async () => {
      const plain = await startUsed('leyyo', 'main');
      const critical = await startUsed('leyyo', 'main', { INFRA_CRITICAL_REQUIRED: 'true' });
      try {
        plain.proxy.delay(3_000);
        critical.proxy.delay(3_000);
        const [ready, readyCritical] = await Promise.all([
          readyOf('leyyo', plain.app, 'DEGRADED'),
          readyOf('leyyo', critical.app, 'DOWN'),
        ]);
        assert.deepEqual(ready, { status: 200, body: { status: 'DEGRADED' } });
        assert.deepEqual(readyCritical, { status: 503, body: { status: 'DOWN' } });
        assert.match(
          plain.app.output,
          /"name":"leyyo\.infra\.HealthCheckTimeoutError","message":"Health check sql-main did not finish within 2000 ms"/,
        );
        assert.deepEqual(await probe(plain.app, '/infra/live'), {
          status: 200,
          body: { status: 'UP' },
        });
        // The check that ran out of time does not mark the connection down.
        assert.deepEqual(await probe(plain.app, '/bikes'), { status: 200, body: BIKES });
        plain.proxy.delay(0);
        critical.proxy.delay(0);
        const back = await until(
          () => probe(plain.app, '/infra/ready'),
          (p) => wordOf(p) === 'UP',
          20_000,
        );
        assert.deepEqual(back, { status: 200, body: { status: 'UP' } });
        const backCritical = await until(
          () => probe(critical.app, '/infra/ready'),
          (p) => wordOf(p) === 'UP',
          20_000,
        );
        assert.deepEqual(backCritical, { status: 200, body: { status: 'UP' } });
      } finally {
        await Promise.all([plain.app.stop(), critical.app.stop()]);
        await Promise.all([plain.proxy.close(), critical.proxy.close()]);
      }
    },
    TEST_MS,
  );

  test(
    '[nvl-t697] NestJS, SIGTERM while the database is down: the process ends by the signal and logs nothing after it',
    async () => {
      const { app, proxy } = await startUsed('nest', 'main');
      await proxy.close();
      assert.deepEqual(await probe(app, '/bikes'), NEST_ERROR);
      await app.outputMatching(/ExceptionsHandler/);
      const before = app.output.length;
      app.signal('SIGTERM');
      assert.deepEqual(await app.exited(), { code: null, signal: 'SIGTERM' });
      assert.equal(app.output.slice(before), '');
    },
    TEST_MS,
  );

  test(
    '[nvl-t698] Leyyo, SIGTERM while the database is down, the defaults: the process drains and exits with 0, no hook failed',
    async () => {
      // The default drain delay (5 s) holds here.
      const { app, proxy } = await startUsed('leyyo', 'main', { INFRA_DRAIN_DELAY_MS: '5000' });
      await proxy.close();
      assert.deepEqual(errorOf(await probe(app, '/bikes')), LEYYO_UNAVAILABLE);
      await app.outputMatching(/"message":"handler failed"/);
      const before = app.output.length;
      app.signal('SIGTERM');
      // Readiness fails first, so the load balancer stops sending.
      await app.outputMatching(/"message":"shutting down"/);
      assert.equal((await probe(app, '/infra/ready')).status, 503);
      assert.deepEqual(await app.exited(), { code: 0, signal: null });
      const after = (await app.outputMatching(/"message":"application stopped"/)).slice(before);
      assert.match(after, /"message":"application stopped","fields":\{"hooks":\d+,"failed":0\}/);
      assert.doesNotMatch(after, /"level":"error"/);
    },
    TEST_MS,
  );

  test(
    '[nvl-t699] readiness not wired: without TerminusModule and without the import of @leyyo/app-infra both applications run, answer 404 to the probes and go on failing their database route',
    async () => {
      const nest = await startUsed('nest', 'bare.main');
      const leyyo = await startUsed('leyyo', 'bare.main');
      try {
        await Promise.all([nest.proxy.close(), leyyo.proxy.close()]);
        assert.equal((await probe(nest.app, '/health')).status, 404);
        assert.equal((await probe(nest.app, '/health/live')).status, 404);
        assert.equal((await probe(leyyo.app, '/infra/ready')).status, 404);
        assert.equal((await probe(leyyo.app, '/infra/live')).status, 404);
        assert.deepEqual(await probe(nest.app, '/bikes'), NEST_ERROR);
        assert.deepEqual(errorOf(await probe(leyyo.app, '/bikes')), LEYYO_UNAVAILABLE);
        assert.deepEqual(await probe(nest.app, '/about'), { status: 200, body: 'Velo' });
        assert.deepEqual(await probe(leyyo.app, '/about'), { status: 200, body: 'Velo' });
      } finally {
        await Promise.all([nest.app.stop(), leyyo.app.stop()]);
      }
    },
    TEST_MS,
  );
});
