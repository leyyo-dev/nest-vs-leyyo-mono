// Roles (nvl-42), the current user below the handler without passing `req`: Leyyo reads
// `caller.userId` of `@leyyo/caller`; NestJS as documented injects the request into a
// request-scoped provider (`Scope.REQUEST`, `@Inject(REQUEST)`), or passes the user down as a
// parameter; the community row keeps it in the store of `nestjs-cls`. Each reads it two levels
// deep, after a timer, in an event handler and in a job nobody called.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { call, KEY_ENV, tokens } from './tokens.ts';

const SETUP_TIMEOUT_MS = 90_000;
const TEST_TIMEOUT_MS = 60_000;
const JOB_TIMEOUT_MS = 10_000;

interface WhoReport {
  readonly events: readonly string[];
  readonly jobs: readonly string[];
  readonly timers: readonly string[];
}

let leyyo: ShopApp;
let scoped: ShopApp;
let cls: ShopApp;

beforeAll(async () => {
  [leyyo, scoped, cls] = await Promise.all([
    apps.start('leyyo', 'main', KEY_ENV),
    apps.start('nest', 'main', KEY_ENV),
    apps.start('nest', 'cls.main', KEY_ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), scoped.stop(), cls.stop()]);
});

const reportOf = async (app: ShopApp): Promise<WhoReport> =>
  (await call(app, '/who/report', tokens.admin)).body as WhoReport;

/** The report once it is as far as a scenario needs, or as it is when the time is up. */
const reportWhen = (app: ShopApp, isDone: (report: WhoReport) => boolean): Promise<WhoReport> =>
  until(() => reportOf(app), isDone, JOB_TIMEOUT_MS);

const countsOf = async (app: ShopApp): Promise<Record<string, number>> =>
  (await call(app, '/counts')).body as Record<string, number>;

/** How many instances of each class a number of calls of `GET /who/deep` created. */
const createdBy = async (app: ShopApp, calls: number): Promise<Record<string, number>> => {
  const before = await countsOf(app);
  for (let i = 0; i < calls; i++) {
    await call(app, '/who/deep', tokens.mechanic);
  }
  const after = await countsOf(app);
  return Object.fromEntries(
    ['WhoController', 'OrdersService', 'AuditService'].map((name) => [
      name,
      (after[name] ?? 0) - (before[name] ?? 0),
    ]),
  );
};

describe('roles: the current user below the handler', () => {
  test(
    '[nvl-t414] two levels deep, nothing passed: every row names the caller, and two callers at once each get their own; passing the user down as a parameter on NestJS does too',
    async () => {
      for (const app of [leyyo, scoped, cls]) {
        const [first, second] = await Promise.all([
          call(app, '/who/later', tokens.mechanic),
          call(app, '/who/later', tokens.admin),
        ]);
        assert.equal(first.body, 'jurgen-weissenborn');
        assert.equal(second.body, 'zofia-wojcik');
        assert.equal((await call(app, '/who/deep', tokens.mechanic)).body, 'jurgen-weissenborn');
      }
      assert.equal((await call(scoped, '/passed/deep', tokens.admin)).body, 'zofia-wojcik');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t415] in an event handler and in a timer that fires after the answer: Leyyo and nestjs-cls name the caller in both; the request-scoped row names it in the timer, but its event handler sees no user',
    async () => {
      for (const app of [leyyo, scoped, cls]) {
        assert.equal((await call(app, '/who/orders', tokens.mechanic, 'POST')).status, 201);
      }
      const [onLeyyo, onScoped, onCls] = await Promise.all([
        reportWhen(leyyo, (r) => r.timers.length > 0),
        reportWhen(scoped, (r) => r.timers.length > 0),
        reportWhen(cls, (r) => r.timers.length > 0),
      ]);
      assert.deepEqual(onLeyyo.events, ['jurgen-weissenborn']);
      assert.deepEqual(onLeyyo.timers, ['jurgen-weissenborn']);
      assert.deepEqual(onCls.events, ['jurgen-weissenborn']);
      assert.deepEqual(onCls.timers, ['jurgen-weissenborn']);
      assert.deepEqual(onScoped.events, ['(no user)']);
      assert.deepEqual(onScoped.timers, ['jurgen-weissenborn']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t416] in a scheduled job, where there is no user: the jobs of Leyyo and of nestjs-cls run and read no user, without an error; the job that injects the request-scoped service never runs, and NestJS says so at start (WARN Cannot register interval)',
    async () => {
      const [onLeyyo, onCls] = await Promise.all([
        reportWhen(leyyo, (r) => r.jobs.length > 1),
        reportWhen(cls, (r) => r.jobs.length > 1),
      ]);
      assert.ok(onLeyyo.jobs.length > 1);
      assert.deepEqual([...new Set(onLeyyo.jobs)], ['(no user)']);
      assert.ok(onCls.jobs.length > 1);
      assert.deepEqual([...new Set(onCls.jobs)], ['(no user)']);

      // The other two ran at least twice by now; this one has not run once.
      assert.deepEqual((await reportOf(scoped)).jobs, []);
      assert.equal((await countsOf(scoped))['StockJob'], undefined);
      assert.match(
        scoped.output,
        /WARN \[Scheduler\] Cannot register interval "StockJob@run" because it is defined in a non static provider\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t417] instances created per request: the request-scoped row builds the service, the service above it and the controller again for every call (15 for 5 calls); Leyyo and nestjs-cls build none',
    async () => {
      assert.deepEqual(await createdBy(scoped, 5), {
        WhoController: 5,
        OrdersService: 5,
        AuditService: 5,
      });
      const none = { WhoController: 0, OrdersService: 0, AuditService: 0 };
      assert.deepEqual(await createdBy(leyyo, 5), none);
      assert.deepEqual(await createdBy(cls, 5), none);
      assert.equal((await countsOf(leyyo))['AuditService'], 1);
      assert.equal((await countsOf(cls))['AuditService'], 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t418] the community row keeps the routes: nestjs-cls answers 401 without a token, 403 for a wrong role and 200 for the right one, as the documented row',
    async () => {
      assert.deepEqual(
        [
          (await call(cls, '/reports/sales')).status,
          (await call(cls, '/reports/sales', tokens.mechanic)).status,
          (await call(cls, '/reports/sales', tokens.admin)).status,
        ],
        [401, 403, 200],
      );
    },
    TEST_TIMEOUT_MS,
  );
});
