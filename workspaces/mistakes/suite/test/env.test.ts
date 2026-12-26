// Mistake 6, side by side: a key of the environment that is missing, and one that is no number.
// NestJS twice: `@nestjs/config` with the class-validator function of its docs, and with a Joi schema.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, loggedErrorOf, runOf, TEST_TIMEOUT_MS } from './runs.ts';

describe('the environment', () => {
  test(
    '[nvl-t113] mistake 6, SHOP_CURRENCY missing: all three fail the start and name the key; only Leyyo adds a fix, which offers no default for a field that has none; none has a key of the error',
    async () => {
      const env = { SHOP_MAX_ITEMS: '3' };
      const [nest, joi, leyyo] = await Promise.all([
        runOf('nest', 'env.main', { env }),
        runOf('nest', 'env-joi.main', { env }),
        runOf('leyyo', 'env.main', { env }),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ERROR \[ExceptionHandler\] Error: An instance of EnvironmentVariables has failed the validation:\n - property SHOP_CURRENCY has failed the following constraints: isString/,
      );
      assert.doesNotMatch(nest.output, /SHOP_MAX_ITEMS/);

      assert.equal(joi.code, 1);
      assert.match(
        joi.output,
        /ERROR \[ExceptionHandler\] Error: Config validation error: SHOP_CURRENCY: "SHOP_CURRENCY" is required/,
      );

      assert.equal(leyyo.code, 1);
      const error = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(error?.name, 'leyyo.core.ConfigLoadError');
      assert.equal(error.message, 'Config could not be loaded');
      // Told apart by its class: no key, so no page of the key either.
      assert.equal(error.code, undefined);
      assert.equal(error.address, undefined);
      assert.equal(error.params['count'], 1);
      assert.match(String(error.params['hint']), /every key that does not fit is listed/);
      assert.equal(
        error.params['fix'],
        'Correct these keys (the environment, a .env file read with --env-file, or the config files); the fix of each says whether it may be left unset:\nSHOP_CURRENCY: required, not set (a value of leyyo.core.PlainText)',
      );
      const item = error.items?.[0];
      assert.equal(item?.name, 'leyyo.core.ConfigValueError');
      assert.equal(item.params['key'], 'SHOP_CURRENCY');
      assert.equal(item.params['section'], 'velo.shop.ShopConfig');
      // The field has no default, and the fix of the item offers none.
      assert.equal(item.params['fix'], 'Set SHOP_CURRENCY to a value of leyyo.core.PlainText.');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t114] mistake 6, SHOP_MAX_ITEMS=many: all three fail the start and name the key and the type; none shows the value; with both keys right all three answer',
    async () => {
      const env = { SHOP_CURRENCY: 'EUR', SHOP_MAX_ITEMS: 'many' };
      const [nest, joi, leyyo] = await Promise.all([
        runOf('nest', 'env.main', { env }),
        runOf('nest', 'env-joi.main', { env }),
        runOf('leyyo', 'env.main', { env }),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        / - property SHOP_MAX_ITEMS has failed the following constraints: min, isInt/,
      );
      assert.equal(joi.code, 1);
      assert.match(
        joi.output,
        /Error: Config validation error: SHOP_MAX_ITEMS: "SHOP_MAX_ITEMS" must be a number/,
      );
      assert.equal(leyyo.code, 1);
      const error = loggedErrorOf(leyyo.output, 'application start failed');
      assert.match(
        String(error?.params['fix']),
        /\nSHOP_MAX_ITEMS: must be a value of leyyo\.core\.Integer$/,
      );
      for (const run of [nest, joi, leyyo]) {
        assert.doesNotMatch(run.output, /many/);
      }

      const good = { env: { SHOP_CURRENCY: 'EUR', SHOP_MAX_ITEMS: '3' }, requests: [get('/shop')] };
      const answers = await Promise.all([
        runOf('nest', 'env.main', good),
        runOf('nest', 'env-joi.main', good),
        runOf('leyyo', 'env.main', good),
      ]);
      for (const run of answers) {
        assert.deepEqual(run.replies, [{ status: 200, body: { currency: 'EUR', maxItems: 3 } }]);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
