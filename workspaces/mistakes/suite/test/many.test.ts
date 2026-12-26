// Five start-time mistakes in one application, side by side (nvl-25): three wrong keys of the
// environment, a service that is not registered and two decorators in conflict. How many does one
// start report, and how many starts until the application runs when the developer fixes what
// was reported and starts again.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, loggedErrorOf, post, runOf, TEST_TIMEOUT_MS, type VariantRun } from './runs.ts';

/** `SHOP_CURRENCY` missing, `SHOP_MAX_ITEMS` no number, `SHOP_STOCK_PORT` no port. */
const WRONG_ENV = { SHOP_MAX_ITEMS: 'many', SHOP_STOCK_PORT: '99999' };
const RIGHT_ENV = { SHOP_CURRENCY: 'EUR', SHOP_MAX_ITEMS: '3', SHOP_STOCK_PORT: '7399' };

/** How each of the five mistakes shows in an output, on either side. */
const MARKS = {
  currency: /SHOP_CURRENCY/,
  maxItems: /SHOP_MAX_ITEMS/,
  stockPort: /SHOP_STOCK_PORT/,
  provider: /StockService/,
  conflict: /cannot be used together|decorator\.conflict|@Param|@Body/,
} as const;

type Mistake = keyof typeof MARKS;

/** The mistakes an output mentions, in the order it mentions them. */
const reportedBy = (run: VariantRun): Mistake[] =>
  (Object.keys(MARKS) as Mistake[])
    .map((mistake) => ({ mistake, at: run.output.search(MARKS[mistake]) }))
    .filter((found) => found.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((found) => found.mistake);

const BIKE = { id: 'city-e', name: 'City E', priceCents: 159_800, currency: 'EUR' };

describe('five mistakes at once', () => {
  test(
    '[nvl-t123] one start: Leyyo reports all five in one error (the keys, the conflict, the service; since @leyyo/core 2.0.302, one before: the conflict at the import), NestJS three (the keys of the environment, in their order), with class-validator and with Joi',
    async () => {
      const [leyyo, nest, joi] = await Promise.all([
        runOf('leyyo', 'many.naive.main', { env: WRONG_ENV }),
        runOf('nest', 'many.naive.main', { env: WRONG_ENV }),
        runOf('nest', 'many.joi.main', { env: WRONG_ENV }),
      ]);
      assert.equal(leyyo.code, 1);
      // Since `@leyyo/core` 2.0.302 a conflict found at the import waits for the start's checks
      // (nvl-1016); up to 2.0.301 the import failed on it alone.
      assert.deepEqual(reportedBy(leyyo), [
        'currency',
        'maxItems',
        'stockPort',
        'conflict',
        'provider',
      ]);
      const failed = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(failed?.name, 'leyyo.core.StartCheckError');
      assert.deepEqual(
        (failed.items ?? []).map((i) => i.name),
        ['leyyo.core.ConfigLoadError', 'leyyo.core.DeveloperError', 'leyyo.core.DeveloperError'],
      );
      assert.deepEqual(
        (failed.items ?? []).map((i) => i.code),
        [undefined, 'leyyo.core.decorator.conflict', 'leyyo.core.di.no-provider'],
      );

      assert.equal(nest.code, 1);
      assert.deepEqual(reportedBy(nest), ['currency', 'maxItems', 'stockPort']);
      assert.match(
        nest.output,
        / - property SHOP_CURRENCY has failed the following constraints: isString \n,An instance of EnvironmentVariables has failed the validation:\n - property SHOP_MAX_ITEMS has failed the following constraints: min, isInt \n,An instance of EnvironmentVariables has failed the validation:\n - property SHOP_STOCK_PORT has failed the following constraints: max /,
      );

      assert.equal(joi.code, 1);
      assert.deepEqual(reportedBy(joi), ['currency', 'maxItems', 'stockPort']);
      assert.match(
        joi.output,
        /Error: Config validation error: SHOP_CURRENCY: "SHOP_CURRENCY" is required\nSHOP_MAX_ITEMS: "SHOP_MAX_ITEMS" must be a number\nSHOP_STOCK_PORT: "SHOP_STOCK_PORT" must be a valid port/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t124] fix what was reported and start again: Leyyo runs at the second start with all five reported in the first (since @leyyo/core 2.0.302; at the third before, 1 then 4); NestJS runs at the third with four reported (3, 1) and the conflict still in it',
    async () => {
      const requests = [get('/bikes/city-e')];
      // Leyyo: the keys, the conflict and the service in one error, then it runs. Up to
      // `@leyyo/core` 2.0.301 the conflict failed the import alone and the rest came in a second
      // start (since 2.0.295 in one StartCheckError; on 2.0.216 the service took a third).
      const leyyo = [
        await runOf('leyyo', 'many.naive.main', { env: WRONG_ENV }),
        await runOf('leyyo', 'many.fixed.main', { env: RIGHT_ENV, requests }),
      ];
      assert.deepEqual(leyyo.map(reportedBy), [
        ['currency', 'maxItems', 'stockPort', 'conflict', 'provider'],
        [],
      ]);
      const failed = loggedErrorOf(leyyo[0]?.output ?? '', 'application start failed');
      assert.equal(failed?.name, 'leyyo.core.StartCheckError');
      assert.equal(failed.message, 'The start found 3 problems');
      const [config, conflict, provider] = failed.items ?? [];
      assert.equal(config?.name, 'leyyo.core.ConfigLoadError');
      assert.equal(config.params['count'], 3);
      assert.equal(
        config.params['fix'],
        'Correct these keys (the environment, a .env file read with --env-file, or the config files); the fix of each says whether it may be left unset:\nSHOP_CURRENCY: required, not set (a value of leyyo.core.PlainText)\nSHOP_MAX_ITEMS: must be a value of leyyo.core.Integer\nSHOP_STOCK_PORT: Must be a port number (1-65535)',
      );
      assert.equal(conflict?.code, 'leyyo.core.decorator.conflict');
      assert.equal(provider?.code, 'leyyo.core.di.no-provider');
      assert.equal(
        provider.message,
        'No provider for StockService, required by the @Inject accessor ShopController._stock',
      );
      assert.deepEqual(
        leyyo.map((run) => run.isListening),
        [false, true],
      );
      assert.deepEqual(leyyo[1]?.replies, [{ status: 200, body: BIKE }]);

      // NestJS: the three keys in one error, then the service; then it runs.
      const nest = [
        await runOf('nest', 'many.naive.main', { env: WRONG_ENV }),
        await runOf('nest', 'many.naive.main', { env: RIGHT_ENV }),
        await runOf('nest', 'many.fixed-provider.main', {
          env: RIGHT_ENV,
          requests: [
            ...requests,
            post('/bikes/city-e/reviews', { id: 'from-body', comment: 'fast' }),
          ],
        }),
      ];
      assert.deepEqual(nest.map(reportedBy), [
        ['currency', 'maxItems', 'stockPort'],
        ['provider'],
        [],
      ]);
      assert.match(
        nest[1]?.output ?? '',
        /Nest can't resolve dependencies of the ShopController \(\?, ConfigService\)\. Please make sure that the argument StockService at index \[0\] is available in the AppModule module\./,
      );
      assert.deepEqual(
        nest.map((run) => run.isListening),
        [false, false, true],
      );
      assert.deepEqual(nest[2]?.replies, [
        { status: 200, body: BIKE },
        // The fifth mistake was never reported and is still there: the path wins.
        { status: 201, body: { bikeId: 'city-e', comment: 'fast' } },
      ]);
      assert.doesNotMatch(nest[2].output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );
});
