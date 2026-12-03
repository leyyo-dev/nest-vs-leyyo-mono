// Part B (nvl-35): the inventory moves on and publishes a new SDK, the orders service still has
// the old one. Compile is the unchanged orders source type-checked against the new SDK; run is
// the orders service built against the first SDK, called while the new inventory runs.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  availability,
  each,
  place,
  probe,
  stable,
  TEST_TIMEOUT_MS,
  typeCheck,
  withShop,
} from './rows.ts';

const INVENTORY = 'nest-vs-leyyo-sdk-leyyo-inventory';
const ORDERS = 'nest-vs-leyyo-sdk-leyyo-orders';
const RETIRED_BODY =
  '{"statusCode":410,"error":"Gone","message":"Article retired-fixie is retired, city-e replaces it","sku":"retired-fixie","replacedBy":"city-e"}';

describe('the inventory changes, orders keeps the old SDK', () => {
  test(
    '[nvl-t373] an answer gains a field: the unchanged orders source compiles against the new SDK on every row',
    async () => {
      const checks = await each((row) => typeCheck(row, 'added'));
      assert.deepEqual(
        [checks.leyyo.code, checks.nest.code, checks.nestia.code],
        [0, 0, 0],
        JSON.stringify(checks),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t374] an answer gains a field: every orders service with the old SDK answers as before; only Leyyo says in its log, once, that it dropped the field',
    async () => {
      const results = await each((row) =>
        withShop(row, 'added', async ({ orders, inventory }) => ({
          wire: await inventory.send({ method: 'GET', path: '/inventory/gravel-one' }),
          reply: await availability(orders, 'gravel-one'),
          again: [await availability(orders, 'road-pro'), await availability(orders, 'city-e')],
          log: await orders.outputMatching(/undeclared/, 500),
        })),
      );
      for (const result of Object.values(results)) {
        assert.deepEqual(result.wire, {
          status: 200,
          body: { sku: 'gravel-one', available: 4, warehouse: 'izmir' },
        });
        assert.deepEqual(result.reply, { status: 200, body: { sku: 'gravel-one', available: 4 } });
      }
      // Three calls, one warning.
      const warnings = results.leyyo.log.split('\n').filter((line) => line.includes('undeclared'));
      assert.equal(warnings.length, 1);
      const line = JSON.parse(warnings[0] ?? '{}') as {
        level: string;
        message: string;
        fields: unknown;
      };
      assert.deepEqual(
        [line.level, line.message, line.fields],
        [
          'warn',
          'undeclared input fields were dropped',
          {
            key: 'leyyo.core.dto.input.dropped',
            type: 'velo.inventory.Stock',
            keys: ['warehouse'],
            fix: 'Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict().',
          },
        ],
      );
      assert.doesNotMatch(results.nest.log, /warehouse/);
      assert.doesNotMatch(results.nestia.log, /warehouse/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t375] an answer field is renamed: the unchanged orders source stops compiling against the new SDK on every row, the shared library of NestJS too',
    async () => {
      const checks = await each((row) => typeCheck(row, 'renamed'));
      for (const check of Object.values(checks)) {
        assert.notEqual(check.code, 0);
        assert.match(check.output, /Property 'available' does not exist on type 'Stock'/);
        assert.equal(check.output.match(/error TS/g)?.length, 1, check.output);
      }
      assert.match(
        checks.leyyo.output,
        /src\/orders\/orders\.controller\.ts\(\d+,\d+\): error TS2339/,
      );
      assert.match(
        checks.nest.output,
        /src\/orders\/orders\.controller\.ts\(\d+,\d+\): error TS2339/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t376] an answer field is renamed: with the old SDK Leyyo answers a 502 and names the field in its log, NestJS answers a 200 without the number, nestia a 500 that names the field',
    async () => {
      const results = await each((row) =>
        withShop(row, 'renamed', async ({ orders }) => ({
          reply: await availability(orders, 'gravel-one'),
          log: await orders.outputMatching(/cannot be read/, 500),
        })),
      );
      assert.deepEqual(stable(results.leyyo.reply), {
        status: 502,
        body: {
          name: 'leyyo.core.InternalError',
          message: 'Internal error',
          params: {},
          status: 502,
          services: [ORDERS],
        },
      });
      assert.match(results.leyyo.log, /"keys":\["inStock"\]/);
      assert.match(results.leyyo.log, /"name":"leyyo\.http\.HttpClientBodyError"/);
      assert.match(
        results.leyyo.log,
        /TypeMismatchError: Expected leyyo\.core\.Integer at \$\.available, got undefined/,
      );
      assert.deepEqual(results.nest.reply, { status: 200, body: { sku: 'gravel-one' } });
      assert.doesNotMatch(results.nest.log, /available|inStock|ERROR|WARN/);
      assert.deepEqual(results.nestia.reply, {
        status: 500,
        body: {
          path: '$input.available',
          reason:
            'Error on TypedRoute.Get(): invalid type on $input.available, expect to be number',
          expected: 'number',
          message: 'Response body data is not following the promised type.',
        },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t377] a route gains an error class: the unchanged orders source compiles against the new SDK on every row, so nothing tells the caller',
    async () => {
      const checks = await each((row) => typeCheck(row, 'new-error'));
      assert.deepEqual(
        [checks.leyyo.code, checks.nest.code, checks.nestia.code],
        [0, 0, 0],
        JSON.stringify(checks),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t378] a route gains an error class: with the old SDK the catch of Leyyo holds the class of the status with the name and the params of the new error; the NestJS rows hold their HTTP error',
    async () => {
      const results = await each((row) =>
        withShop(row, 'new-error', async ({ orders }) => ({
          finding: await probe(orders, 'retired-fixie'),
          order: await place(orders, 'retired-fixie'),
        })),
      );
      assert.deepEqual(results.leyyo.finding, {
        caught: 'GoneError',
        isOutOfStock: false,
        name: 'velo.inventory.SkuRetiredError',
        message: 'Article retired-fixie is retired, city-e replaces it',
        status: 410,
        sku: 'retired-fixie',
      });
      assert.deepEqual(stable(results.leyyo.order), {
        status: 410,
        body: {
          name: 'velo.inventory.SkuRetiredError',
          message: 'Article retired-fixie is retired, city-e replaces it',
          params: { sku: 'retired-fixie', replacedBy: 'city-e' },
          status: 410,
          services: [INVENTORY, ORDERS],
        },
      });
      assert.deepEqual(results.nest, {
        finding: {
          caught: 'AxiosError',
          isOutOfStock: false,
          name: 'ERR_BAD_REQUEST',
          message: 'Request failed with status code 410',
          status: 410,
          sku: 'retired-fixie',
        },
        order: { status: 500, body: { statusCode: 500, message: 'Internal server error' } },
      });
      assert.deepEqual(results.nestia, {
        finding: {
          caught: 'HttpError',
          isOutOfStock: false,
          name: 'Error',
          message: RETIRED_BODY,
          status: 410,
          sku: 'retired-fixie',
        },
        order: { status: 410, body: { path: '/inventory/reservations', message: RETIRED_BODY } },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t379] a route gains an error class: once the new SDK is installed, with no line of orders changed, the catch of Leyyo holds SkuRetiredError itself; the NestJS rows hold what they held',
    async () => {
      const findings = await each((row) =>
        withShop(row, 'new-error', ({ orders }) => probe(orders, 'retired-fixie'), {
          ordersOptions: '--conditions=sdk-new-error',
        }),
      );
      assert.deepEqual(
        [findings.leyyo.caught, findings.nest.caught, findings.nestia.caught],
        ['SkuRetiredError', 'AxiosError', 'HttpError'],
      );
      assert.equal(findings.leyyo.name, 'velo.inventory.SkuRetiredError');
    },
    TEST_TIMEOUT_MS,
  );
});
