// Roles (nvl-42, nvl-1065), the row of the official packages @nestjs/authentication 1.1.0 and
// @nestjs/authorization 1.0.0: the scenarios of routes.test.ts and current-user.test.ts sent to
// `official/nest`, which verifies the bearer token with the `JwtBearerProvider` of the first (the
// module's `accessToken` settings: key, issuer, audience, `typ`), reads the user from its
// `AuthenticationContext`, and asks the abilities of a `@Policy()` through `@Can()` of the second;
// both modules with their own global guards, as their docs set them up. `local.main` turns both
// global guards off and puts `@UseGuards(AuthenticationGuard, AuthorizationGuard)` on one
// controller. `quick-start.main` keeps the authentication module's own global guard next to the
// `RolesGuard` of the authorization chapter, as the quick start and the chapter write them.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps, official } from './apps.ts';
import { call, KEY_ENV, statuses, tokens } from './tokens.ts';

const SETUP_TIMEOUT_MS = 90_000;
const TEST_TIMEOUT_MS = 60_000;
const JOB_TIMEOUT_MS = 10_000;

interface WhoReport {
  readonly events: readonly string[];
  readonly jobs: readonly string[];
  readonly timers: readonly string[];
}

let row: ShopApp;
let local: ShopApp;
let quickStart: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  [row, local, quickStart, nest] = await Promise.all([
    official.start('nest', 'main', KEY_ENV),
    official.start('nest', 'local.main', KEY_ENV),
    official.start('nest', 'quick-start.main', KEY_ENV),
    apps.start('nest', 'main', KEY_ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([row, local, quickStart, nest].map((a) => a.stop()));
});

/** Compiles a folder of `src/assets/unbuilt` of the official application with its own tsconfig. */
const compile = (folder: string): Promise<{ code: number | null; output: string }> =>
  new Promise((resolve) => {
    const child = spawn('npx', ['tsc', '-p', `src/assets/unbuilt/${folder}`], {
      cwd: official.folderOf('nest'),
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.once('exit', (code) => {
      resolve({ code, output });
    });
  });

const reportWhen = (isDone: (report: WhoReport) => boolean): Promise<WhoReport> =>
  until(
    async () => (await call(row, '/who/report', tokens.admin)).body as WhoReport,
    isDone,
    JOB_TIMEOUT_MS,
  );

const countsOf = async (): Promise<Record<string, number>> =>
  (await call(row, '/counts')).body as Record<string, number>;

describe('roles: the row of @nestjs/authentication and @nestjs/authorization', () => {
  test(
    '[nvl-t1120] no token: 401 with WWW-Authenticate: Bearer realm="api" and errorCode missing_credentials in the body (the hand-written guard of the chapter sends no challenge); the public route answers 200',
    async () => {
      const answer = await call(row, '/reports/sales');
      assert.equal(answer.status, 401);
      assert.equal(answer.challenge, 'Bearer realm="api"');
      assert.deepEqual(answer.body, {
        message: 'Unauthorized',
        statusCode: 401,
        errorCode: 'missing_credentials',
      });
      assert.equal((await call(nest, '/reports/sales')).challenge, null);
      assert.equal((await call(row, '/bikes')).status, 200);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1121] the roles, by the abilities of a @Policy() through @Can(): the same statuses as the hand-written row; the 403 says "Forbidden" and names neither the policy nor the ability',
    async () => {
      const callers = [tokens.admin, tokens.mechanic, tokens.customer, tokens.noRoles];
      assert.deepEqual(await statuses(row, '/reports/sales', callers), [200, 403, 403, 403]);
      assert.deepEqual(await statuses(row, '/workshop/jobs', callers), [200, 200, 403, 403]);
      assert.deepEqual((await call(row, '/reports/sales', tokens.mechanic)).body, {
        message: 'Forbidden',
        statusCode: 403,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1122] an expired token: 401 that says so, in the body ("token expired") and in the challenge (RFC 6750 error="invalid_token"), where the hand-written row answers the body of no token',
    async () => {
      const answer = await call(row, '/reports/sales', tokens.expired);
      assert.equal(answer.status, 401);
      assert.deepEqual(answer.body, {
        message: 'token expired',
        error: 'Unauthorized',
        statusCode: 401,
      });
      assert.equal(
        answer.challenge,
        'Bearer realm="api", error="invalid_token", error_description="token expired"',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1081] a tampered token is 401: a payload rewritten to admin under the old signature, a token signed with another key, and one with alg none',
    async () => {
      const tampered = [tokens.forged, tokens.otherKey, tokens.unsigned];
      assert.deepEqual(await statuses(row, '/reports/sales', tampered), [401, 401, 401]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1123] an admin token of another issuer for another service, signed with the same key: 401 "unexpected issuer", as on Leyyo; the module checks the issuer, the audience and the typ it was given, where JwtModule.register({ secret }) of the chapter checks none (200, nvl-t406)',
    async () => {
      const answer = await call(row, '/reports/sales', tokens.otherService);
      assert.equal(answer.status, 401);
      assert.equal((answer.body as Record<string, unknown>)['message'], 'unexpected issuer');
      assert.equal((await call(nest, '/reports/sales', tokens.otherService)).status, 200);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1083] a new route with no decorator is denied (401 without a token, 403 for every signed-in user), and the start says so in an ERROR line that names the handler and the fix; a route both public and with an ability answers every caller 401, the admin too, with nothing at start',
    async () => {
      const callers = [undefined, tokens.customer, tokens.admin];
      assert.deepEqual(await statuses(row, '/later/stock', callers), [401, 403, 403]);
      assert.match(
        row.output,
        /ERROR \[Authorization\] AuthorizationGuard denies every call to LaterController\.stock: it declares no check\. Add @Can\(\), or @Can\.Anyone\(\) where anyone may call the handler/,
      );
      assert.deepEqual(await statuses(row, '/prices', callers), [401, 401, 401]);
      assert.doesNotMatch(row.output, /ReportsController\.prices|TypeError/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t1084] an ability on the class and another on a method: both are asked, as on Leyyo (the admin alone and the mechanic alone get 403 on the rota); the method without its own keeps the class's",
    async () => {
      const callers = [tokens.admin, tokens.mechanic];
      assert.deepEqual(await statuses(row, '/staff/payroll', callers), [200, 403]);
      assert.deepEqual(await statuses(row, '/staff/rota', callers), [403, 403]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1085] what is logged: no line for a 401 or a 403, as on the other rows',
    async () => {
      const before = row.output.length;
      await call(row, '/reports/sales');
      await call(row, '/reports/sales', tokens.expired);
      await call(row, '/reports/sales', tokens.mechanic);
      await call(row, '/bikes');
      const written = row.output
        .slice(before)
        .split('\n')
        .filter((line) => line !== '');
      assert.deepEqual(written, []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1086] the current user from AuthenticationContext: two levels deep, after a timer, and two callers at once each their own; in the event handler and in a timer after the answer too, as on Leyyo and nestjs-cls',
    async () => {
      const [first, second] = await Promise.all([
        call(row, '/who/later', tokens.mechanic),
        call(row, '/who/later', tokens.admin),
      ]);
      assert.equal(first.body, 'jurgen-weissenborn');
      assert.equal(second.body, 'zofia-wojcik');
      assert.equal((await call(row, '/who/deep', tokens.mechanic)).body, 'jurgen-weissenborn');

      assert.equal((await call(row, '/who/orders', tokens.mechanic, 'POST')).status, 201);
      const report = await reportWhen((r) => r.timers.length > 0);
      assert.deepEqual(report.events, ['jurgen-weissenborn']);
      assert.deepEqual(report.timers, ['jurgen-weissenborn']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1087] the scheduled job runs and reads no user, without an error, and every class stays a singleton: 0 instances for 5 calls (the request-scoped row builds 15)',
    async () => {
      const report = await reportWhen((r) => r.jobs.length > 1);
      assert.ok(report.jobs.length > 1);
      assert.deepEqual([...new Set(report.jobs)], ['(no user)']);

      const before = await countsOf();
      for (let i = 0; i < 5; i++) {
        await call(row, '/who/deep', tokens.mechanic);
      }
      const after = await countsOf();
      for (const name of ['WhoController', 'OrdersService', 'AuditService']) {
        assert.equal((after[name] ?? 0) - (before[name] ?? 0), 0, name);
        assert.equal(after[name], 1, name);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t1088] the authentication package's quick start as it is, with the RolesGuard of the chapter as APP_GUARD: the module's own global guard runs after it, so every route with a role answers 500 (no token, a wrong role and the admin alike), with nothing at start; a route without a role keeps its 401 and 200",
    async () => {
      assert.deepEqual(
        await statuses(quickStart, '/reports/sales', [undefined, tokens.mechanic, tokens.admin]),
        [500, 500, 500],
      );
      assert.match(
        await quickStart.outputMatching(/TypeError/),
        /ERROR \[ExceptionsHandler\] TypeError: Cannot read properties of undefined \(reading 'roles'\)/,
      );
      assert.deepEqual(
        await statuses(quickStart, '/later/stock', [undefined, tokens.customer]),
        [401, 200],
      );
      // The start has no WARN or ERROR line: nothing says the guards run in another order.
      const start = quickStart.output.slice(0, quickStart.output.indexOf('successfully started'));
      assert.doesNotMatch(start, /WARN|ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1110] a typo in an ability name: @Can(ShopPolicy, "viewSalse") does not compile (TS2345), the names of the policy\'s abilities listed in the error',
    async () => {
      const { code, output } = await compile('ability-typo');
      assert.notEqual(code, 0);
      assert.match(
        output,
        /error TS2345: Argument of type '"viewSalse"' is not assignable to parameter of type '"viewSales" \| "viewJobs" \| "manageStaff" \| "editRota"'/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1111] rules per controller (both global guards off, @UseGuards on one controller): that controller keeps 401, 403 and 200; a controller added later with no guard is open to everyone, 200 without a token, with nothing at start, as on the documented row (nvl-t408)',
    async () => {
      assert.deepEqual(
        await statuses(local, '/reports/sales', [undefined, tokens.mechanic, tokens.admin]),
        [401, 403, 200],
      );
      assert.deepEqual(
        await statuses(local, '/later/stock', [undefined, tokens.customer]),
        [200, 200],
      );
      const start = local.output.slice(0, local.output.indexOf('successfully started'));
      assert.doesNotMatch(start, /WARN|ERROR/);
    },
    TEST_TIMEOUT_MS,
  );
});
