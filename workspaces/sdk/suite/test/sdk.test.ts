// Part A (nvl-35): two services and the SDK between them, from the seat of the developer of the
// orders service. What is written per package, what a failure of the inventory is in the `catch`
// of orders (also through a third service), in which language, and what travels with the call.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopReply } from '@leyyo/vs-nest-shared/testing';
import {
  availability,
  each,
  place,
  probe,
  sizeOf,
  stable,
  startOrders,
  startRecorder,
  TEST_TIMEOUT_MS,
  withShop,
  type Finding,
} from './rows.ts';

const INVENTORY = 'vs-nest-sdk-leyyo-inventory';
const ORDERS = 'vs-nest-sdk-leyyo-orders';

describe('one service calls another through its SDK', () => {
  test(
    '[nvl-t362] the orders service of every row places an order and answers a sold-out article with what is left',
    async () => {
      const replies = await each((row) =>
        withShop(row, 'v1', async ({ orders }) => [
          await place(orders, 'gravel-one'),
          await place(orders, 'city-e'),
          await availability(orders, 'road-pro'),
        ]),
      );
      const expected: ShopReply[] = [
        { status: 201, body: { result: 'placed', reservationId: 'reservation-000001' } },
        { status: 201, body: { result: 'sold-out', sku: 'city-e', available: 0 } },
        { status: 200, body: { sku: 'road-pro', available: 2 } },
      ];
      assert.deepEqual(replies.leyyo, expected);
      assert.deepEqual(replies.nest, expected);
      assert.deepEqual(replies.nestia, expected);
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t363] what each row writes, per package: the SDK, the service that serves it, the caller', () => {
    const sizes = {
      leyyo: {
        sdk: sizeOf('leyyo', 'inventory-sdk', [
          'src/leyyo/guard.ts',
          'src/leyyo/namespace.ts',
          'src/v1',
        ]),
        server: sizeOf('leyyo', 'inventory', ['src/server/v1']),
        client: sizeOf('leyyo', 'orders', ['src/client']),
        remote: sizeOf('leyyo', 'orders', ['src/client/inventory.remote.ts']),
      },
      nest: {
        sdk: sizeOf('nest', 'inventory-sdk', ['src/v1']),
        sdkClient: sizeOf('nest', 'inventory-sdk', [
          'src/v1/inventory.client.ts',
          'src/v1/inventory-client.module.ts',
        ]),
        server: sizeOf('nest', 'inventory', ['src/server/v1']),
        client: sizeOf('nest', 'orders', ['src/app.module.ts']),
      },
      nestia: {
        sdkWritten: {
          files: 2,
          lines:
            sizeOf('nest', 'inventory', ['src/assets/nestia/nestia.config.ts']).lines +
            sizeOf('nest', 'inventory-sdk', ['commands/pack-nestia.cjs']).lines,
        },
        sdkGenerated: sizeOf('nest', 'inventory', ['src/assets/nestia/sdk/v1']),
        server: sizeOf('nest', 'inventory', [
          'src/assets/nestia/server/v1',
          'src/assets/nestia/shared/sku-not-found.exception.ts',
          'src/assets/nestia/shared/out-of-stock.exception.ts',
        ]),
      },
    };
    assert.deepEqual(sizes, {
      leyyo: {
        sdk: { files: 10, lines: 106 },
        server: { files: 1, lines: 39 },
        client: { files: 3, lines: 26 },
        remote: { files: 1, lines: 6 },
      },
      nest: {
        sdk: { files: 7, lines: 95 },
        sdkClient: { files: 2, lines: 38 },
        server: { files: 2, lines: 39 },
        client: { files: 1, lines: 13 },
      },
      nestia: {
        sdkWritten: { files: 2, lines: 32 },
        sdkGenerated: { files: 9, lines: 88 },
        server: { files: 5, lines: 88 },
      },
    });
  });

  test(
    '[nvl-t364] what the catch of orders holds when the inventory answers OutOfStockError: its class with its params, or an HTTP error',
    async () => {
      const findings = await each((row) =>
        withShop(row, 'v1', ({ orders }) => probe(orders, 'city-e')),
      );
      const expected: Record<string, Finding> = {
        leyyo: {
          caught: 'OutOfStockError',
          isOutOfStock: true,
          name: 'velo.inventory.OutOfStockError',
          message: 'Only 0 of city-e left',
          status: 409,
          sku: 'city-e',
          available: 0,
        },
        nest: {
          caught: 'AxiosError',
          isOutOfStock: false,
          name: 'ERR_BAD_REQUEST',
          message: 'Request failed with status code 409',
          status: 409,
          sku: 'city-e',
          available: 0,
        },
        nestia: {
          caught: 'HttpError',
          isOutOfStock: false,
          name: 'Error',
          message:
            '{"statusCode":409,"error":"Conflict","message":"Only 0 of city-e left","sku":"city-e","available":0}',
          status: 409,
          sku: 'city-e',
          available: 0,
        },
      };
      assert.deepEqual(findings, expected);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t365] through a third service that catches nothing (C → B → A) only Leyyo still has OutOfStockError and its params in the catch',
    async () => {
      const results = await each((row) =>
        withShop(
          row,
          'v1',
          async ({ orders }) => ({
            finding: await probe(orders, 'city-e'),
            order: await place(orders, 'city-e'),
          }),
          { hasRegional: true },
        ),
      );
      assert.deepEqual(results.leyyo, {
        finding: {
          caught: 'OutOfStockError',
          isOutOfStock: true,
          name: 'velo.inventory.OutOfStockError',
          message: 'Only 0 of city-e left',
          status: 409,
          sku: 'city-e',
          available: 0,
        },
        order: { status: 201, body: { result: 'sold-out', sku: 'city-e', available: 0 } },
      });
      // The regional service answers its own 500 for the AxiosError it did not catch.
      assert.deepEqual(results.nest, {
        finding: {
          caught: 'AxiosError',
          isOutOfStock: false,
          name: 'ERR_BAD_RESPONSE',
          message: 'Request failed with status code 500',
          status: 500,
        },
        order: { status: 500, body: { statusCode: 500, message: 'Internal server error' } },
      });
      // The regional service answers the 409 around the first body as a string; the article and
      // the count are one level deeper than the catch of orders reads.
      assert.deepEqual(results.nestia, {
        finding: {
          caught: 'HttpError',
          isOutOfStock: false,
          name: 'Error',
          message:
            '{"path":"/inventory/reservations","message":"{\\"statusCode\\":409,\\"error\\":\\"Conflict\\",\\"message\\":\\"Only 0 of city-e left\\",\\"sku\\":\\"city-e\\",\\"available\\":0}"}',
          status: 409,
        },
        order: { status: 201, body: { result: 'sold-out' } },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t366] an error of the inventory that orders does not catch: what the caller of orders gets; on Leyyo the error itself without the services it went through, which only two services told to trust their HTTP callers add',
    async () => {
      const replies = await each((row) =>
        withShop(row, 'v1', async ({ orders }) => place(orders, 'ghost')),
      );
      const passed = {
        name: 'velo.inventory.SkuNotFoundError',
        message: 'Article ghost is not sold here',
        params: { sku: 'ghost' },
        status: 404,
      };
      assert.deepEqual(stable(replies.leyyo), { status: 404, body: passed });
      // The chain of services is for callers inside the platform, and a hop over HTTP is not one
      // by default: the inventory has to trust orders, and orders its own caller.
      const trusting = { SERVER_IS_BAGGAGE_TRUSTED: 'true' };
      const chains = await Promise.all(
        (
          [
            [trusting, {}],
            [{}, trusting],
            [trusting, trusting],
            [{ PROPAGATION_TRUSTED_KINDS: 'http' }, { PROPAGATION_TRUSTED_KINDS: 'http' }],
          ] as const
        ).map(([inventoryEnv, ordersEnv]) =>
          withShop('leyyo', 'v1', async ({ orders }) => stable(await place(orders, 'ghost')), {
            inventoryEnv,
            ordersEnv,
          }),
        ),
      );
      assert.deepEqual(
        chains.map((reply) => (reply.body as { services?: string[] }).services),
        [undefined, [ORDERS], [INVENTORY, ORDERS], [INVENTORY, ORDERS]],
      );
      assert.deepEqual(chains[2], {
        status: 404,
        body: { ...passed, services: [INVENTORY, ORDERS] },
      });
      assert.deepEqual(replies.nest, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.deepEqual(replies.nestia, {
        status: 404,
        body: {
          path: '/inventory/reservations',
          message:
            '{"message":"Article ghost is not sold here","error":"Not Found","statusCode":404}',
        },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t367] the language of the caller: Leyyo sends it on, and the inventory answers in it once it trusts its callers; the NestJS rows send nothing',
    async () => {
      const turkish = { 'Accept-Language': 'tr' };
      const untrusted = await each((row) =>
        withShop(row, 'v1', async ({ orders, inventory }) => ({
          caught: (await probe(orders, 'city-e', turkish)).message,
          direct: (
            (
              await inventory.send({
                method: 'POST',
                path: '/inventory/reservations',
                body: { sku: 'city-e', quantity: 1 },
                headers: turkish,
              })
            ).body as { message: string }
          ).message,
        })),
      );
      // The Leyyo inventory has the Turkish text and gives it to a caller that asks for it itself.
      assert.deepEqual(untrusted.leyyo, {
        caught: 'Only 0 of city-e left',
        direct: 'city-e ürününden yalnızca 0 adet kaldı',
      });
      assert.deepEqual(untrusted.nest, {
        caught: 'Request failed with status code 409',
        direct: 'Only 0 of city-e left',
      });
      assert.equal(untrusted.nestia.direct, 'Only 0 of city-e left');

      const trusted = await withShop(
        'leyyo',
        'v1',
        async ({ orders }) => ({
          caught: (await probe(orders, 'city-e', turkish)).message,
          passed: stable(await place(orders, 'ghost', turkish)).body as { message: string },
        }),
        { inventoryEnv: { SERVER_IS_BAGGAGE_TRUSTED: 'true' } },
      );
      assert.equal(trusted.caught, 'city-e ürününden yalnızca 0 adet kaldı');
      assert.equal(trusted.passed.message, 'ghost ürünü satılmıyor');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t368] a failure inside the inventory is a bare 500 on the wire on every row and keeps its cause in the log of the inventory; neither 500 of Leyyo names a service',
    async () => {
      const results = await each((row) =>
        withShop(row, 'v1', async ({ orders, inventory }) => ({
          wire: await inventory.send({ method: 'GET', path: '/inventory/ledger-lost' }),
          caller: await availability(orders, 'ledger-lost'),
          finding: await probe(orders, 'ledger-lost'),
          log: await inventory.outputMatching(/ENOENT/),
        })),
      );
      const cause = "ENOENT: no such file or directory, open '/var/lib/velo/ledger-lost.json'";
      for (const result of Object.values(results)) {
        assert.equal(result.wire.status, 500);
        assert.equal(result.caller.status, 500);
        assert.doesNotMatch(
          JSON.stringify([result.wire, result.caller, result.finding]),
          /ENOENT|var\/lib/,
        );
        assert.ok(result.log.includes(cause));
      }
      assert.deepEqual(stable(results.leyyo.wire).body, {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
        params: {},
        status: 500,
      });
      assert.deepEqual(stable(results.leyyo.caller).body, {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
        params: {},
        status: 500,
      });
      const nestBody = { statusCode: 500, message: 'Internal server error' };
      assert.deepEqual(results.nest.wire.body, nestBody);
      assert.deepEqual(results.nest.caller.body, nestBody);
      assert.deepEqual(results.nestia.wire.body, nestBody);
      assert.deepEqual(results.nestia.caller.body, {
        path: '/inventory/ledger-lost',
        message: '{"statusCode":500,"message":"Internal server error"}',
      });
      assert.deepEqual(
        [results.leyyo.finding.caught, results.nest.finding.caught, results.nestia.finding.caught],
        ['InternalServerError', 'AxiosError', 'HttpError'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t369] an inventory that does not answer in time: what the catch holds and what the caller of orders gets, a 504 named `leyyo.core.GatewayTimeoutError` on Leyyo and a 500 on the NestJS rows',
    async () => {
      const results = await each((row) =>
        withShop(
          row,
          'v1',
          async ({ orders, inventory }) => ({
            finding: await probe(orders, 'slow-tandem'),
            caller: await availability(orders, 'slow-tandem'),
            address: inventory.url,
          }),
          { timeoutMs: 400 },
        ),
      );
      assert.deepEqual(results.leyyo.finding, {
        caught: 'HttpClientTimeoutError',
        isOutOfStock: false,
        name: 'leyyo.http.HttpClientTimeoutError',
        message: `POST ${results.leyyo.address}/inventory/reservations did not answer within 400 ms`,
        status: 504,
      });
      assert.deepEqual(stable(results.leyyo.caller), {
        status: 504,
        body: {
          name: 'leyyo.core.GatewayTimeoutError',
          message: 'Gateway timeout',
          params: {},
          status: 504,
        },
      });
      assert.deepEqual(results.nest.finding, {
        caught: 'AxiosError',
        isOutOfStock: false,
        name: 'ECONNABORTED',
        message: 'timeout of 400ms exceeded',
      });
      assert.deepEqual(results.nestia.finding, {
        caught: 'DOMException',
        isOutOfStock: false,
        name: 'TimeoutError',
        message: 'The operation was aborted due to timeout',
      });
      const nestBody = { statusCode: 500, message: 'Internal server error' };
      assert.deepEqual(results.nest.caller, { status: 500, body: nestBody });
      assert.deepEqual(results.nestia.caller, { status: 500, body: nestBody });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t370] an inventory that is not there: every orders service starts without it, and what its catch holds at the first call',
    async () => {
      const results = await each(async (row) => {
        const recorder = await startRecorder();
        const address = recorder.url;
        await recorder.close();
        const orders = await startOrders(row, address);
        try {
          return {
            finding: await probe(orders, 'gravel-one'),
            caller: await availability(orders, 'gravel-one'),
            address,
          };
        } finally {
          await orders.stop();
        }
      });
      assert.deepEqual(results.leyyo.finding, {
        caught: 'HttpClientNetworkError',
        isOutOfStock: false,
        name: 'leyyo.http.HttpClientNetworkError',
        message: `POST ${results.leyyo.address}/inventory/reservations could not reach the server`,
        status: 502,
      });
      assert.equal(results.leyyo.caller.status, 502);
      assert.equal(
        (results.leyyo.caller.body as { name: string }).name,
        'leyyo.core.InternalError',
      );
      assert.deepEqual(results.nest.finding, {
        caught: 'AxiosError',
        isOutOfStock: false,
        name: 'ECONNREFUSED',
        message: `connect ECONNREFUSED ${results.nest.address.replace('http://', '')}`,
      });
      assert.deepEqual(results.nestia.finding, {
        caught: 'TypeError',
        isOutOfStock: false,
        name: 'TypeError',
        message: 'fetch failed',
      });
      const nestBody = { statusCode: 500, message: 'Internal server error' };
      assert.deepEqual(results.nest.caller, { status: 500, body: nestBody });
      assert.deepEqual(results.nestia.caller, { status: 500, body: nestBody });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t371] what travels with the call without code: Leyyo sends the correlation id, the language, the time left and the hops; the NestJS rows send none',
    async () => {
      const sent = await each(async (row) => {
        const recorder = await startRecorder();
        const orders = await startOrders(row, recorder.url);
        try {
          await place(orders, 'gravel-one', {
            'Correlation-Id': 'nvl-corr-371',
            'Accept-Language': 'tr',
          });
          const headers = recorder.requests[0] ?? {};
          return Object.fromEntries(
            ['correlation-id', 'baggage', 'request-timeout', 'via', 'accept-language'].map(
              (name) => [name, headers[name]],
            ),
          );
        } finally {
          await orders.stop();
          await recorder.close();
        }
      });
      assert.deepEqual(sent.leyyo, {
        'correlation-id': 'nvl-corr-371',
        baggage:
          'leyyo.core.Call.language=%22tr%22,leyyo.core.Call.locale=%22tr%22,leyyo.caller.Caller.language=%22tr%22,leyyo.caller.Caller.locale=%22tr%22',
        'request-timeout': '3',
        via: `1.1 ${ORDERS}`,
        'accept-language': '*',
      });
      const nothing = {
        'correlation-id': undefined,
        baggage: undefined,
        'request-timeout': undefined,
        via: undefined,
      };
      assert.deepEqual(sent.nest, { ...nothing, 'accept-language': undefined });
      assert.deepEqual(sent.nestia, { ...nothing, 'accept-language': '*' });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t372] the correlation id a caller gave orders is in the log line of the Leyyo inventory and in the error orders answers; the NestJS inventories never see it',
    async () => {
      const id = 'nvl-corr-372';
      const results = await each((row) =>
        withShop(row, 'v1', async ({ orders, inventory }) => ({
          reply: await place(orders, 'ghost', { 'Correlation-Id': id }),
          log: (await inventory.outputMatching(/reserving/))
            .split('\n')
            .filter((line) => line.includes('reserving')),
        })),
      );
      assert.equal(results.leyyo.log.length, 1);
      const line = JSON.parse(results.leyyo.log[0] ?? '{}') as {
        context: { correlationId: string };
      };
      assert.equal(line.context.correlationId, id);
      assert.equal((results.leyyo.reply.body as { correlation: string }).correlation, id);
      for (const row of ['nest', 'nestia'] as const) {
        assert.equal(results[row].log.length, 1);
        assert.match(results[row].log[0] ?? '', /LOG \[InventoryController\] reserving ghost$/);
        assert.doesNotMatch(JSON.stringify(results[row]), /nvl-corr-372/);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
