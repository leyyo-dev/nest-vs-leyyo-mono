// nvl-49: the e2e test of a protected route, as each side's team writes it: a token, a role, the
// route. The tests of `../leyyo/test` and `../nest/test` are the subject; this file runs each
// side's own test runner as a process, and the two built applications as processes of their own
// to see what the tests should have found.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import type { Framework, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { SignJWT } from 'jose';
import { describe, test } from 'vitest';
import { apps } from './apps.ts';
import { changed, countOf, runTests, TEST_TIMEOUT_MS } from './sides.ts';

const E2E = 'test/orders.e2e.test.ts';
const FOUR = ['velo-t5', 'velo-t6', 'velo-t7', 'velo-t8'];
const LEYYO = apps.folderOf('leyyo');
const NEST = apps.folderOf('nest');

/** A token both applications accept, signed with the key of this run. */
const tokenOf = (secret: string, ...roles: string[]): Promise<string> =>
  new SignJWT({ roles })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
    .setSubject('u-1')
    .setIssuer('https://id.velo.example')
    .setAudience('velo-shop')
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode(secret));

describe('an e2e test of a protected route', () => {
  test(
    '[nvl-t470] both e2e tests pass: a manager, no token, another role, a body without the note',
    async () => {
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, E2E), runTests(NEST, E2E)]);
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, FOUR, []]);
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, FOUR, []]);

      const leyyoCount = countOf('leyyo', E2E);
      const nestCount = countOf('nest', E2E);
      assert.deepEqual([leyyoCount.lines, leyyoCount.setup], [43, 11]);
      assert.deepEqual([nestCount.lines, nestCount.setup], [59, 15]);
      // The token: Leyyo asks `jwtTesting.token` of `@leyyo/security-jwt/testing` (since 2.0.27),
      // NestJS the JwtService of the application; both take the key, the issuer, the audience
      // and the lifetime from what the application attached.
      assert.equal(leyyoCount.naming(/^(const tokenOf|new jose|\.set|\.sign)/), 1);
      assert.equal(leyyoCount.naming(/jwtTesting\.token/), 1);
      assert.equal(nestCount.naming(/tokenOf|\bjwt\b/), 3);
      // The setup the NestJS test repeats from main.ts.
      assert.equal(nestCount.naming(/useGlobalPipes/), 1);
      assert.equal(leyyoCount.naming(/useTestApp/), 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t471] the built applications answer the same four calls as their e2e tests assert: 201, 401, 403 and 422 (Leyyo) or 400 (NestJS)',
    async () => {
      const secret = randomBytes(32).toString('hex');
      const manager = await tokenOf(secret, 'manager');
      const mechanic = await tokenOf(secret, 'mechanic');
      const callsOf = async (side: Framework): Promise<ShopReply[]> => {
        const key = side === 'leyyo' ? 'SECURITY_JWT_SECRET' : 'JWT_SECRET';
        const app = await apps.start(side, 'main', { [key]: secret });
        const send = (token: string | undefined, body: unknown): Promise<ShopReply> =>
          app.send({
            method: 'POST',
            path: '/orders/o-1/confirm',
            body,
            ...(token === undefined ? {} : { headers: { Authorization: `Bearer ${token}` } }),
          });
        try {
          return [
            await send(manager, { note: 'paid in the shop' }),
            await send(undefined, { note: 'paid in the shop' }),
            await send(mechanic, { note: 'paid in the shop' }),
            await send(manager, {}),
          ];
        } finally {
          await app.stop();
        }
      };
      const [leyyo, nest] = await Promise.all([callsOf('leyyo'), callsOf('nest')]);
      assert.deepEqual(
        leyyo.map((r) => r.status),
        [201, 401, 403, 422],
      );
      assert.deepEqual(
        nest.map((r) => r.status),
        [201, 401, 403, 400],
      );
      const names = leyyo.slice(1).map((r) => (r.body as { name: string }).name);
      assert.deepEqual(names, [
        'leyyo.core.UnauthorizedError',
        'leyyo.core.ForbiddenError',
        'leyyo.core.ValidationError',
      ]);
      assert.deepEqual(nest[1]?.body, { message: 'Unauthorized', statusCode: 401 });
      assert.deepEqual(nest[2]?.body, {
        message: 'Forbidden resource',
        error: 'Forbidden',
        statusCode: 403,
      });
      assert.deepEqual(nest[3]?.body, {
        message: ['note must be a string'],
        error: 'Bad Request',
        statusCode: 400,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t472] the test request: Leyyo opens no port and `call` runs the same checks; supertest opens a port and a handler called on the controller skips them',
    async () => {
      const file = 'test/variants/pipeline.e2e.test.ts';
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, file), runTests(NEST, file)]);
      // velo-t30: `listen` is called 0 times (Leyyo) and once with port 0 (supertest).
      // velo-t31: a token of another key and an expired one are 401 on both.
      // velo-t32: Leyyo's `call` answers 401, 403 and the validation error without HTTP; the
      // NestJS controller method confirms the order with no token, no role and no note.
      const ids = ['velo-t30', 'velo-t31', 'velo-t32'];
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, ids, []]);
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, ids, []]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t473] what the e2e test sets up by hand: without the pipe of main.ts the NestJS test accepts the body the built application refuses; the guards can be overridden, and a Leyyo stand-in gives a role without a token',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runTests(NEST, 'test/variants/setup.e2e.test.ts'),
        runTests(LEYYO, 'test/variants/stand-in.e2e.test.ts'),
      ]);
      // velo-t42: `TestSecurityProvider` with `isStandIn: true`, attached in `setup`, takes the
      // place of the shop's JWT provider: no token is the manager (201), a mechanic 403.
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, ['velo-t42'], []]);
      // velo-t35: no `useGlobalPipes` in the test, 201 for a body without the note.
      // velo-t36: `overrideGuard(AuthGuard)` alone, 403 for every call (the role guard has no user).
      // velo-t37: both guards overridden, 201 without a token.
      // velo-t38: a guard that sets the user: a role without a token, 201 and 403.
      const ids = ['velo-t35', 'velo-t36', 'velo-t37', 'velo-t38'];
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, ids, []]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t474] a Leyyo security provider attached on import serves the first test application of a file only; the second fails its start with `leyyo.security.provider.none`',
    async () => {
      const leyyo = await runTests(LEYYO, 'test/variants/attach-on-import.e2e.test.ts');
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, ['velo-t33'], []]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t475] one application for the file keeps the order the first test confirmed, on both sides; one per test does not',
    async () => {
      const file = 'test/variants/state.e2e.test.ts';
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, file), runTests(NEST, file)]);
      for (const side of [leyyo, nest]) {
        assert.deepEqual(side.passed, ['velo-t26', 'velo-t28', 'velo-t29']);
        assert.deepEqual(side.failed, ['velo-t27']);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t476] the e2e tests pass unchanged after the renamed method and after the fourth dependency, on both sides',
    async () => {
      const runs = await Promise.all(
        (['leyyo', 'nest'] as const).flatMap((side) =>
          ['renamed', 'fourth'].map((change) => runTests(changed(side, change, 'e2e'), E2E)),
        ),
      );
      for (const sideRun of runs) {
        assert.deepEqual([sideRun.code, sideRun.passed, sideRun.failed], [0, FOUR, []]);
      }
    },
    TEST_TIMEOUT_MS,
  );
  test(
    '[nvl-t477] one provider of the application is replaced in the e2e test on both sides: `overrideProvider` and `overrides`',
    async () => {
      const file = 'test/variants/override.e2e.test.ts';
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, file), runTests(NEST, file)]);
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, ['velo-t39'], []]);
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, ['velo-t39'], []]);
    },
    TEST_TIMEOUT_MS,
  );
});
