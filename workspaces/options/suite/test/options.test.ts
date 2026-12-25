// A19, the options of a package: a price list of another team that needs the application's
// config (its currency) and connects once at the start. NestJS: a `ConfigurableModuleBuilder`
// module with `forRoot` and `forRootAsync`, configured from `@nestjs/config` as its documentation
// writes it. Leyyo: the package reads its own `@Config` (`PRICES_*`); the application imports it.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 60_000;
const ENV = { PRICES_CURRENCY: 'EUR' };

let leyyo: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([
    apps.start('leyyo', 'main', ENV),
    apps.start('nest', 'main', ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

const getOf = async (app: ShopApp, path: string): Promise<[number, unknown]> => {
  const reply = await app.send({ method: 'GET', path });
  return [reply.status, reply.body];
};

describe('the options of a package', () => {
  test(
    '[nvl-t1008] configured once: both answer the price in the currency of the config and connect once',
    async () => {
      for (const app of [leyyo, nest]) {
        assert.deepEqual(await getOf(app, '/prices/city-e'), [
          200,
          { model: 'city-e', price: 600, currency: 'EUR' },
        ]);
        assert.deepEqual(await getOf(app, '/probe/connections'), [200, { count: 1 }]);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1009] two feature modules that each import the configured price list: NestJS builds it twice and connects twice; Leyyo has one price list for the process',
    async () => {
      const [leyyoTwo, nestTwo] = await Promise.all([
        apps.start('leyyo', 'two-features.main', ENV),
        apps.start('nest', 'two-features.main', ENV),
      ]);
      try {
        assert.deepEqual(await getOf(nestTwo, '/probe/connections'), [200, { count: 2 }]);
        assert.deepEqual(await getOf(leyyoTwo, '/probe/connections'), [200, { count: 1 }]);
        assert.deepEqual(await getOf(nestTwo, '/orders/quote'), [200, { price: 600 }]);
        assert.deepEqual(await getOf(leyyoTwo, '/orders/quote'), [200, { price: 600 }]);
      } finally {
        await Promise.all([leyyoTwo.stop(), nestTwo.stop()]);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1128] the two feature modules as the documentation writes them, the price list configured once in a core module that exports it: NestJS has one price list and one connection, as Leyyo',
    async () => {
      const nestOnce = await apps.start('nest', 'two-features-once.main', ENV);
      try {
        assert.deepEqual(await getOf(nestOnce, '/probe/connections'), [200, { count: 1 }]);
        assert.deepEqual(await getOf(nestOnce, '/orders/quote'), [200, { price: 600 }]);
      } finally {
        await nestOnce.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1010] `forRootAsync` without `imports: [ConfigModule]`: NestJS does not start, "can\'t resolve dependencies" with a `?` for the ConfigService; Leyyo has no such step',
    async () => {
      // `exit` passes the environment of the suite on.
      process.env['PRICES_CURRENCY'] = ENV.PRICES_CURRENCY;
      const exit = await apps.exit('nest', 'no-import.main').finally(() => {
        delete process.env['PRICES_CURRENCY'];
      });
      assert.notEqual(exit.code, 0);
      assert.match(exit.output, /can't resolve dependencies of the CONFIGURABLE_MODULE_OPTIONS/);
      assert.match(exit.output, /\(\?\)/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1011] the currency missing from the environment: neither starts; NestJS throws from the factory of the options, Leyyo names the key',
    async () => {
      const [leyyoExit, nestExit] = await Promise.all([
        apps.exit('leyyo', 'main'),
        apps.exit('nest', 'main'),
      ]);
      assert.notEqual(nestExit.code, 0);
      assert.match(nestExit.output, /Configuration key "PRICES_CURRENCY" does not exist/);
      assert.notEqual(leyyoExit.code, 0);
      assert.match(leyyoExit.output, /PRICES_CURRENCY/);
    },
    TEST_TIMEOUT_MS,
  );
});
