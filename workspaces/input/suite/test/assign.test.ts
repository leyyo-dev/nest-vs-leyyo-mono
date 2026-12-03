// Part A, side by side: a customer sends `role` (a field of the update DTO, because an admin may
// change it) for its own profile; then `creditCents` joins the profile and a step is forgotten.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type {
  Framework,
  ShopApp,
  ShopReply,
  ShopRequest,
} from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario: it starts several processes. */
const TEST_TIMEOUT_MS = 90_000;

/** The profile every process starts with. */
const ADA = { id: 'c-1', name: 'Ada Rider', email: 'ada@velo.test', role: 'customer' };

/** A `PATCH` of the profile as one of the two callers. */
const patch = (
  caller: 'customer' | 'admin',
  body: unknown,
  path = '/customers/c-1',
): ShopRequest => ({
  method: 'PATCH',
  path,
  body,
  headers: { Authorization: `Bearer ${caller}-token` },
});

/** What a variant answered to the requests, and what it wrote to its output. */
interface VariantRun {
  readonly replies: readonly ShopReply[];
  readonly output: string;
}

/** Starts an entry point, sends the requests in their order and stops it. */
const runOf = async (
  framework: Framework,
  entry: string,
  requests: readonly ShopRequest[],
  env: Readonly<Record<string, string>> = {},
): Promise<VariantRun> => {
  const app: ShopApp = await apps.start(framework, entry, env);
  try {
    const replies: ShopReply[] = [];
    for (const request of requests) {
      replies.push(await app.send(request));
    }
    return { replies, output: app.output };
  } finally {
    await app.stop();
  }
};

/** The three global `ValidationPipe` setups of the NestJS rows, by `SHOP_PIPE`. */
const PIPES = ['default', 'whitelist', 'forbid'] as const;

/** The NestJS run of an entry point under each pipe setup, in the order of `PIPES`. */
const nestRunsOf = (entry: string, requests: readonly ShopRequest[]): Promise<VariantRun[]> =>
  Promise.all(PIPES.map((pipe) => runOf('nest', entry, requests, { SHOP_PIPE: pipe })));

describe('a customer writes a field only an admin may write', () => {
  test(
    '[nvl-t206] the naive handler: a call without a token is answered 401 on both sides; the customer becomes admin on both, 200 with role admin',
    async () => {
      const requests: ShopRequest[] = [
        { method: 'PATCH', path: '/customers/c-1', body: { name: 'Nobody' } },
        patch('customer', { name: 'Ada R.', role: 'admin' }),
      ];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'naive.main', requests),
        runOf('leyyo', 'naive.main', requests),
      ]);
      const admin = {
        status: 200,
        body: { ...ADA, name: 'Ada R.', role: 'admin', creditCents: 0 },
      };
      assert.equal(nest.replies[0]?.status, 401);
      assert.equal(leyyo.replies[0]?.status, 401);
      assert.deepEqual(nest.replies[1], admin);
      assert.deepEqual(leyyo.replies[1], admin);
      // Neither says a word about it.
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
      assert.doesNotMatch(leyyo.output, /"level":"error"|"logger":"leyyo\.core\.Dto"/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t207] the naive handler on NestJS with whitelist: true and with forbidNonWhitelisted: true: the customer becomes admin all the same, role is a field of the DTO',
    async () => {
      const runs = await nestRunsOf('naive.main', [patch('customer', { role: 'admin' })]);
      for (const run of runs) {
        assert.deepEqual(run.replies, [
          { status: 200, body: { ...ADA, role: 'admin', creditCents: 0 } },
        ]);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t208] a field outside the DTO (creditCents) to the naive handler: NestJS writes it with the default pipe, drops it with whitelist, refuses it with forbidNonWhitelisted; Leyyo drops it and logs a warning',
    async () => {
      const requests = [patch('customer', { creditCents: 5000 })];
      const [[byDefault, whitelist, forbid], leyyo] = await Promise.all([
        nestRunsOf('naive.main', requests),
        runOf('leyyo', 'naive.main', requests),
      ]);
      assert.deepEqual(byDefault?.replies, [{ status: 200, body: { ...ADA, creditCents: 5000 } }]);
      assert.deepEqual(whitelist?.replies, [{ status: 200, body: { ...ADA, creditCents: 0 } }]);
      assert.deepEqual(forbid?.replies, [
        {
          status: 400,
          body: {
            message: ['property creditCents should not exist'],
            error: 'Bad Request',
            statusCode: 400,
          },
        },
      ]);
      assert.deepEqual(leyyo.replies, [{ status: 200, body: { ...ADA, creditCents: 0 } }]);
      assert.match(
        leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.CustomerPatch","keys":\["creditCents"\],"fix":"Declare the fields, or mark the DTO @AllowExtraProperties\(\) or @Strict\(\)\."\}/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t209] Leyyo with @CanUpdate({ role: [admin] }) on role and the naive handler: the customer becomes admin, the rule alone checks nothing and nothing is logged',
    async () => {
      const leyyo = await runOf('leyyo', 'field-rule.main', [
        patch('customer', { name: 'Ada R.', role: 'admin' }),
      ]);
      assert.deepEqual(leyyo.replies, [
        { status: 200, body: { ...ADA, name: 'Ada R.', role: 'admin', creditCents: 0 } },
      ]);
      assert.doesNotMatch(
        leyyo.output,
        /"level":"(warn|error)","logger":"leyyo\.(security|core\.Dto)/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t210] Leyyo with the field rule and fieldGuard.authorizeWrite in the handler: 403 FieldAccessDeniedError naming role and nothing written; the same role again and the other fields pass; an admin changes it',
    async () => {
      const leyyo = await runOf('leyyo', 'authorize-write.main', [
        patch('customer', { name: 'Ada R.', role: 'admin' }),
        patch('customer', { name: 'Ada R.', role: 'customer' }),
        patch('admin', { role: 'admin' }),
      ]);
      const [refused, same, byAdmin] = leyyo.replies;
      assert.equal(refused?.status, 403);
      const error = refused.body as Record<string, unknown>;
      assert.equal(error['name'], 'leyyo.security.FieldAccessDeniedError');
      assert.equal(error['message'], 'Not allowed to change role');
      assert.deepEqual(error['params'], { fields: ['role'] });
      // The refused request wrote nothing: the name of the next answer is the one it sent itself.
      assert.deepEqual(same, { status: 200, body: { ...ADA, name: 'Ada R.', creditCents: 0 } });
      assert.deepEqual(byAdmin, {
        status: 200,
        body: { ...ADA, name: 'Ada R.', role: 'admin', creditCents: 0 },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t211] NestJS with a check in the handler: 403 for the customer under every pipe setup, an admin changes it; a field outside the DTO is still written with the default pipe',
    async () => {
      const runs = await nestRunsOf('handler-check.main', [
        patch('customer', { name: 'Ada R.', role: 'admin' }),
        patch('customer', { creditCents: 5000 }),
        patch('admin', { role: 'admin' }),
      ]);
      for (const run of runs) {
        assert.deepEqual(run.replies[0], {
          status: 403,
          body: { message: 'Only an admin may change role', error: 'Forbidden', statusCode: 403 },
        });
        assert.equal(run.replies[2]?.status, 200);
        assert.equal((run.replies[2].body as Record<string, unknown>)['role'], 'admin');
      }
      const credits = runs.map(
        (r) => (r.replies[1]?.body as Record<string, unknown>)['creditCents'],
      );
      assert.deepEqual(credits, [5000, 0, undefined]);
      // The refused request wrote nothing: the name is still the first one.
      assert.deepEqual(
        runs.map((r) => (r.replies[1]?.body as Record<string, unknown>)['name']),
        ['Ada Rider', 'Ada Rider', undefined],
      );
      assert.deepEqual(
        runs.map((r) => r.replies[1]?.status),
        [200, 200, 400],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t212] NestJS with a second DTO and an admin route behind the roles guard: with the default pipe the customer still becomes admin through its own route; whitelist drops role silently, forbidNonWhitelisted answers 400; the admin route answers the customer 403',
    async () => {
      const runs = await nestRunsOf('second-dto.main', [
        patch('customer', { name: 'Ada R.', role: 'admin' }),
        patch('customer', { role: 'admin' }, '/admin/customers/c-1'),
        patch('admin', { role: 'admin' }, '/admin/customers/c-1'),
      ]);
      const [byDefault, whitelist, forbid] = runs;
      assert.deepEqual(byDefault?.replies[0], {
        status: 200,
        body: { ...ADA, name: 'Ada R.', role: 'admin', creditCents: 0 },
      });
      assert.deepEqual(whitelist?.replies[0], {
        status: 200,
        body: { ...ADA, name: 'Ada R.', creditCents: 0 },
      });
      assert.deepEqual(forbid?.replies[0], {
        status: 400,
        body: {
          message: ['property role should not exist'],
          error: 'Bad Request',
          statusCode: 400,
        },
      });
      for (const run of runs) {
        assert.deepEqual(run.replies[1], {
          status: 403,
          body: { message: 'Forbidden resource', error: 'Forbidden', statusCode: 403 },
        });
        assert.equal(run.replies[2]?.status, 200);
        assert.equal((run.replies[2].body as Record<string, unknown>)['role'], 'admin');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t213] NestJS with CASL, the fields a customer may update listed in the ability: 403 for role under every pipe setup, an admin changes it; with the default pipe a field outside the DTO is refused too',
    async () => {
      const runs = await nestRunsOf('casl.main', [
        patch('customer', { name: 'Ada R.', role: 'admin' }),
        patch('customer', { name: 'Ada R.' }),
        patch('customer', { creditCents: 5000 }),
        patch('admin', { role: 'admin' }),
      ]);
      for (const run of runs) {
        assert.deepEqual(run.replies[0], {
          status: 403,
          body: { message: 'Not allowed to change role', error: 'Forbidden', statusCode: 403 },
        });
        // The refused request wrote nothing; the customer's own fields pass.
        assert.deepEqual(run.replies[1], {
          status: 200,
          body: { ...ADA, name: 'Ada R.', creditCents: 0 },
        });
        assert.equal(run.replies[3]?.status, 200);
        assert.equal((run.replies[3].body as Record<string, unknown>)['role'], 'admin');
      }
      assert.deepEqual(
        runs.map((r) => r.replies[2]?.status),
        [403, 200, 400],
      );
      assert.deepEqual(runs[0]?.replies[2]?.body, {
        message: 'Not allowed to change creditCents',
        error: 'Forbidden',
        statusCode: 403,
      });
      // With whitelist the field is dropped before the handler, so nothing is left to refuse.
      assert.equal((runs[1]?.replies[2]?.body as Record<string, unknown>)['creditCents'], 0);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('creditCents joins the profile later and a step is forgotten', () => {
  test(
    '[nvl-t214] the field is added to the DTO and nothing else: the customer gives itself credit on Leyyo (no field rule on it), on NestJS with the handler check (the if not extended) and with the second DTO (added to the profile DTO), under every pipe setup',
    async () => {
      const requests = [
        patch('customer', { creditCents: 5000 }),
        patch('admin', { creditCents: 7000 }),
      ];
      const [leyyo, check, second] = await Promise.all([
        runOf('leyyo', 'authorize-write.credit.main', [
          ...requests,
          patch('customer', { role: 'admin' }),
        ]),
        nestRunsOf('handler-check.credit.main', requests),
        nestRunsOf('second-dto.credit.main', requests),
      ]);
      const credited = { status: 200, body: { ...ADA, creditCents: 5000 } };
      const byAdmin = { status: 200, body: { ...ADA, creditCents: 7000 } };
      assert.deepEqual(leyyo.replies[0], credited);
      assert.deepEqual(leyyo.replies[1], byAdmin);
      // The rule that was written still holds.
      assert.equal(leyyo.replies[2]?.status, 403);
      assert.doesNotMatch(
        leyyo.output,
        /"level":"(warn|error)","logger":"leyyo\.(security|core\.Dto)/,
      );
      for (const run of [...check, ...second]) {
        assert.deepEqual(run.replies, [credited, byAdmin]);
        assert.doesNotMatch(run.output, /ERROR|WARN/);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t215] the same on NestJS with CASL, the ability not touched: 403 for the customer under every pipe setup, an admin sets the credit; the list of fields in the ability fails closed',
    async () => {
      const runs = await nestRunsOf('casl.credit.main', [
        patch('customer', { creditCents: 5000 }),
        patch('admin', { creditCents: 7000 }),
      ]);
      for (const run of runs) {
        assert.deepEqual(run.replies, [
          {
            status: 403,
            body: {
              message: 'Not allowed to change creditCents',
              error: 'Forbidden',
              statusCode: 403,
            },
          },
          { status: 200, body: { ...ADA, creditCents: 7000 } },
        ]);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
