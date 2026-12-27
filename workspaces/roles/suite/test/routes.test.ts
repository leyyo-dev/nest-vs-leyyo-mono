// Roles (nvl-42), the routes: a route by role on Leyyo (`@leyyo/security` with the `jwt` scheme)
// and on NestJS as its authentication and authorization chapters write it (a hand-written
// `AuthGuard` on `@nestjs/jwt`, `RolesGuard` with `Reflector`, `@Roles()`, `@Public()`). Each side
// runs twice: with its rules for the whole app (`main`) and with the rules on each controller
// (`local.main`). The tokens are signed here with a key made for this run.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { call, errorOf, KEY_ENV, statuses, tokens } from './tokens.ts';

const SETUP_TIMEOUT_MS = 90_000;
const TEST_TIMEOUT_MS = 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let leyyo: ShopApp;
let nest: ShopApp;
let leyyoLocal: ShopApp;
let leyyoLocalDev: ShopApp;
let nestLocal: ShopApp;
let nestFeature: ShopApp;

beforeAll(async () => {
  [leyyo, nest, leyyoLocal, leyyoLocalDev, nestLocal, nestFeature] = await Promise.all([
    apps.start('leyyo', 'main', KEY_ENV),
    apps.start('nest', 'main', KEY_ENV),
    // Vitest sets NODE_ENV=test, which Leyyo reads as the environment; each run states its own.
    apps.start('leyyo', 'local.main', { ...KEY_ENV, DEPLOY_ENV: 'production' }),
    apps.start('leyyo', 'local.main', { ...KEY_ENV, DEPLOY_ENV: 'development' }),
    apps.start('nest', 'local.main', KEY_ENV),
    apps.start('nest', 'feature.main', KEY_ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all(
    [leyyo, nest, leyyoLocal, leyyoLocalDev, nestLocal, nestFeature].map((a) => a.stop()),
  );
});

/** Compiles a folder of `src/assets/unbuilt` of an application with its own tsconfig. */
const compile = (
  framework: 'leyyo' | 'nest',
  folder: string,
): Promise<{ code: number | null; output: string }> =>
  new Promise((resolve) => {
    const child = spawn('npx', ['tsc', '-p', `src/assets/unbuilt/${folder}`], {
      cwd: apps.folderOf(framework),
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

describe('roles: a route by role', () => {
  test(
    '[nvl-t402] no token: both answer 401; Leyyo names the middleware and asks with WWW-Authenticate: Bearer, NestJS answers "Unauthorized" without a challenge; the public route answers on both',
    async () => {
      const [onLeyyo, onNest] = await Promise.all([
        call(leyyo, '/reports/sales'),
        call(nest, '/reports/sales'),
      ]);
      assert.equal(onLeyyo.status, 401);
      assert.deepEqual(errorOf(onLeyyo.body), {
        name: 'leyyo.core.UnauthorizedError',
        message: 'Unauthorized',
        params: { middleware: 'leyyo.security.Authenticate' },
        status: 401,
      });
      assert.equal(onLeyyo.challenge, 'Bearer');
      assert.equal(onNest.status, 401);
      assert.deepEqual(onNest.body, { message: 'Unauthorized', statusCode: 401 });
      assert.equal(onNest.challenge, null);

      assert.equal((await call(leyyo, '/bikes')).status, 200);
      assert.equal((await call(nest, '/bikes')).status, 200);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t403] a wrong role is 403 and the right one 200 on both; a route of two roles takes either; a token without roles is 403; the 403 of Leyyo names the rule, the one of NestJS says "Forbidden resource"',
    async () => {
      const callers = [tokens.admin, tokens.mechanic, tokens.customer, tokens.noRoles];
      for (const app of [leyyo, nest]) {
        assert.deepEqual(await statuses(app, '/reports/sales', callers), [200, 403, 403, 403]);
        assert.deepEqual(await statuses(app, '/workshop/jobs', callers), [200, 200, 403, 403]);
      }
      const [onLeyyo, onNest] = await Promise.all([
        call(leyyo, '/reports/sales', tokens.mechanic),
        call(nest, '/reports/sales', tokens.mechanic),
      ]);
      assert.deepEqual(errorOf(onLeyyo.body), {
        name: 'leyyo.core.ForbiddenError',
        message: 'Forbidden',
        params: { middleware: 'leyyo.security.HasRole' },
        status: 403,
      });
      assert.equal(onLeyyo.challenge, null);
      assert.deepEqual(onNest.body, {
        message: 'Forbidden resource',
        error: 'Forbidden',
        statusCode: 403,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t404] an expired token is 401 on both; Leyyo says so (leyyo.security.TokenExpiredError), NestJS answers the same body as for no token',
    async () => {
      const [onLeyyo, onNest] = await Promise.all([
        call(leyyo, '/reports/sales', tokens.expired),
        call(nest, '/reports/sales', tokens.expired),
      ]);
      assert.equal(onLeyyo.status, 401);
      assert.deepEqual(errorOf(onLeyyo.body), {
        name: 'leyyo.security.TokenExpiredError',
        message: 'Token expired',
        params: {},
        status: 401,
      });
      assert.equal(onLeyyo.challenge, 'Bearer');
      assert.equal(onNest.status, 401);
      assert.deepEqual(onNest.body, { message: 'Unauthorized', statusCode: 401 });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t405] a tampered token is 401 on both: a payload rewritten to admin under the old signature, a token signed with another key, and one with alg none',
    async () => {
      const tampered = [tokens.forged, tokens.otherKey, tokens.unsigned];
      assert.deepEqual(await statuses(leyyo, '/reports/sales', tampered), [401, 401, 401]);
      assert.deepEqual(await statuses(nest, '/reports/sales', tampered), [401, 401, 401]);
      const onLeyyo = await call(leyyo, '/reports/sales', tokens.forged);
      assert.deepEqual(errorOf(onLeyyo.body), {
        name: 'leyyo.security.TokenInvalidError',
        message: 'Token invalid',
        params: {},
        status: 401,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t406] an admin token of another issuer for another service, signed with the same key: 401 on Leyyo, whose setup has to name its issuers and audiences; 200 on NestJS, whose JwtModule.register({ secret }) of the chapter checks neither',
    async () => {
      assert.equal((await call(leyyo, '/reports/sales', tokens.otherService)).status, 401);
      const onNest = await call(nest, '/reports/sales', tokens.otherService);
      assert.equal(onNest.status, 200);
      assert.equal(onNest.body, 'sales');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t407] a new route with no decorator, rules for the whole app: closed without a token (401) and open to every signed-in user, whatever the role, on both',
    async () => {
      const callers = [undefined, tokens.customer, tokens.admin];
      assert.deepEqual(await statuses(leyyo, '/later/stock', callers), [401, 200, 200]);
      assert.deepEqual(await statuses(nest, '/later/stock', callers), [401, 200, 200]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t408] a new route with no decorator, rules per controller: open to everyone on NestJS, with nothing in the log; on Leyyo the start warns (leyyo.server.route.unsecured), the route answers 500 with DEPLOY_ENV=production, each 500 and its log line with a correlation id of the call (the request's own when it sent one), and 200 with DEPLOY_ENV=development",
    async () => {
      const callers = [undefined, tokens.customer];
      // The controller that binds its guards still works in each application.
      for (const app of [leyyoLocal, leyyoLocalDev, nestLocal]) {
        assert.deepEqual(
          await statuses(app, '/reports/sales', [undefined, tokens.mechanic, tokens.admin]),
          [401, 403, 200],
        );
      }
      assert.deepEqual(await statuses(nestLocal, '/later/stock', callers), [200, 200]);
      assert.doesNotMatch(nestLocal.output, /WARN|ERROR/);

      assert.deepEqual(await statuses(leyyoLocal, '/later/stock', callers), [500, 500]);
      assert.deepEqual(await statuses(leyyoLocalDev, '/later/stock', callers), [200, 200]);
      for (const app of [leyyoLocal, leyyoLocalDev]) {
        assert.match(app.output, /"level":"warn".*"code":"leyyo\.server\.route\.unsecured"/);
        assert.match(
          app.output,
          /GET \/later\/stock of LocalLaterController\.stock has neither security nor @Public/,
        );
      }
      const closed = await call(leyyoLocal, '/later/stock');
      assert.deepEqual(errorOf(closed.body), {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
        params: {},
        status: 500,
      });
      // Since `@leyyo/server` 2.0.73 the 500 of a closed route is answered in a call context of
      // its own: an id per call, not the id of the application's start (as up to 2.0.72), and the
      // id the request brought when it brought one.
      const again = await call(leyyoLocal, '/later/stock', tokens.customer);
      const correlation = String((closed.body as Record<string, unknown>)['correlation']);
      const correlationAgain = String((again.body as Record<string, unknown>)['correlation']);
      assert.match(correlation, UUID);
      assert.match(correlationAgain, UUID);
      assert.notEqual(correlationAgain, correlation);
      const started = /"message":"config loaded".*"correlationId":"([^"]+)"/.exec(
        leyyoLocal.output,
      );
      assert.ok(started);
      assert.notEqual(started[1], correlation);
      assert.notEqual(started[1], correlationAgain);
      const sent = 'c0ffee00-4408-4a11-9d0c-0123456789ab';
      const brought = await fetch(`${leyyoLocal.url}/later/stock`, {
        headers: { 'Correlation-Id': sent },
      });
      assert.equal(brought.status, 500);
      assert.equal(((await brought.json()) as Record<string, unknown>)['correlation'], sent);
      const log = await leyyoLocal.outputMatching(new RegExp(`"correlationId":"${sent}"`));
      assert.match(log, /"level":"error".*"message":"a closed route was called"/);
      assert.match(log, /"code":"leyyo\.http\.unsecured-route"/);
      for (const id of [correlation, correlationAgain, sent]) {
        assert.match(
          log,
          new RegExp(
            `"message":"a closed route was called".*"context":\\{"kind":"http","contextId":\\d+,"correlationId":"${id}"\\}`,
          ),
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t409] a role on a route nobody authenticates: on NestJS @Roles without the guards is read by nobody and the route answers everyone 200; Leyyo does not start (leyyo.security.auth.no-authentication) and names the method',
    async () => {
      assert.deepEqual(
        await statuses(nestLocal, '/payroll', [undefined, tokens.customer]),
        [200, 200],
      );
      assert.equal((await call(nestLocal, '/payroll')).body, 'payroll');

      const stopped = await apps.exit('leyyo', 'no-auth.main');
      assert.notEqual(stopped.code, 0);
      assert.match(stopped.output, /"message":"application start failed"/);
      assert.match(stopped.output, /"code":"leyyo\.security\.auth\.no-authentication"/);
      assert.match(
        stopped.output,
        /PayrollController\.payroll checks the caller but does not authenticate the caller/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t410] a route both public and with a role: NestJS starts and answers every caller 500, the admin too (the RolesGuard of the chapter reads user.roles of no user); Leyyo does not start (leyyo.security.auth.no-authentication)',
    async () => {
      assert.deepEqual(
        await statuses(nest, '/prices', [undefined, tokens.customer, tokens.admin]),
        [500, 500, 500],
      );
      assert.deepEqual((await call(nest, '/prices', tokens.admin)).body, {
        statusCode: 500,
        message: 'Internal server error',
      });
      const log = await nest.outputMatching(/TypeError/);
      assert.match(
        log,
        /ERROR \[ExceptionsHandler\] TypeError: Cannot read properties of undefined \(reading 'roles'\)/,
      );

      const stopped = await apps.exit('leyyo', 'public-role.main');
      assert.notEqual(stopped.code, 0);
      assert.match(stopped.output, /"code":"leyyo\.security\.auth\.no-authentication"/);
      assert.match(
        stopped.output,
        /PricesController\.prices checks the caller but does not authenticate the caller/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t411] a typo in a role name: @HasRole("admn") of Leyyo without declared names starts without a word and refuses everyone, the admin too (403); the Role enum of the NestJS chapter does not compile (TS2551), and neither does a constant of the team on Leyyo, nor @HasRole("admn") where the application declares its names (SecurityNames, TS2345, since @leyyo/security 2.0.61)',
    async () => {
      assert.deepEqual(
        await statuses(leyyo, '/refunds', [tokens.admin, tokens.mechanic]),
        [403, 403],
      );
      assert.doesNotMatch(leyyo.output, /admn|refunds/);

      const [onNest, onLeyyo, onNames] = await Promise.all([
        compile('nest', 'role-typo'),
        compile('leyyo', 'role-typo'),
        compile('leyyo', 'role-typo-names'),
      ]);
      assert.notEqual(onNest.code, 0);
      assert.match(onNest.output, /Property 'Admn' does not exist on type 'typeof Role'/);
      assert.notEqual(onLeyyo.code, 0);
      assert.match(onLeyyo.output, /Property 'Admn' does not exist on type/);
      assert.notEqual(onNames.code, 0);
      assert.match(
        onNames.output,
        /TS2345: Argument of type '"admn"' is not assignable to parameter of type '"admin" \| "mechanic" \| "customer"'/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t412] a role on the class and another on a method: Leyyo asks for both (the admin alone and the mechanic alone get 403), NestJS takes the one of the method instead (getAllAndOverride: the mechanic gets 200, the admin 403); the method without its own keeps the role of the class on both',
    async () => {
      const callers = [tokens.admin, tokens.mechanic];
      assert.deepEqual(await statuses(leyyo, '/staff/payroll', callers), [200, 403]);
      assert.deepEqual(await statuses(nest, '/staff/payroll', callers), [200, 403]);
      assert.deepEqual(await statuses(leyyo, '/staff/rota', callers), [403, 403]);
      assert.deepEqual(await statuses(nest, '/staff/rota', callers), [403, 200]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t413] what is logged: neither side writes a line for a 401 or a 403',
    async () => {
      for (const app of [leyyo, nest]) {
        const before = app.output.length;
        await call(app, '/reports/sales');
        await call(app, '/reports/sales', tokens.expired);
        await call(app, '/reports/sales', tokens.mechanic);
        await call(app, '/bikes');
        const written = app.output
          .slice(before)
          .split('\n')
          .filter((line) => line !== '' && !line.includes('StockScheduler'));
        assert.deepEqual(written, []);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1000] A20, the guards listed as APP_GUARD in the staff module only: on NestJS they guard the catalogue of another module too, which answers 401 without a token and 200 to any signed-in caller; on Leyyo, which has no modules, the rules on one controller never reach another one: that one keeps no rule, which the start warns of and production answers 500 until it says @Public or a rule (nvl-t408), development 200 (the rules of the whole app are pipeline.use, a call named for the app)',
    async () => {
      // NestJS: the staff routes are guarded as meant, and so is the catalogue.
      assert.deepEqual(
        await statuses(nestFeature, '/staff/payroll', [undefined, tokens.customer, tokens.admin]),
        [401, 403, 200],
      );
      assert.deepEqual(
        await statuses(nestFeature, '/catalog', [undefined, tokens.customer, tokens.admin]),
        [401, 200, 200],
      );
      // Leyyo, the rules on each controller: the guarded controller asks for a token, the other
      // has no rule of its own and none comes from elsewhere.
      assert.deepEqual(
        await statuses(leyyoLocal, '/reports/sales', [undefined, tokens.admin]),
        [401, 200],
      );
      assert.deepEqual(await statuses(leyyoLocal, '/later/stock', [undefined]), [500]);
      assert.deepEqual(await statuses(leyyoLocalDev, '/later/stock', [undefined]), [200]);
    },
    TEST_TIMEOUT_MS,
  );
});
