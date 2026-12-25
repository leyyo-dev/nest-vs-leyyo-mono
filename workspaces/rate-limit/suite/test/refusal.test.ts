// nvl-24, part 1: 5 calls in 10 seconds per caller, the same on four transports. Six calls from
// one address, one transport per scenario and a new process per scenario: is call 6 refused, with
// what, and what tells the caller the limit and when to come back.
// Leyyo: `pipeline.use(registry.get(RateLimit))` of `@leyyo/caller-limit`, one limit for every
// call. NestJS: `@nestjs/throttler` with a guard per transport, as its documentation writes them.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  graphqlCall,
  grpcCall,
  httpCall,
  nth,
  passed,
  sleep,
  StockSocket,
  times,
  withStocks,
} from './clients.ts';

type Json = Record<string, unknown>;

const TIMEOUT_MS = 60_000;
const FIVE_THEN_REFUSED = [true, true, true, true, true, false];
const STOCK = { bikeId: 'bike-000001', isInStock: true };

/** The fields of a body that do not change from call to call. */
const pick = (body: unknown, names: readonly string[]): Json =>
  Object.fromEntries(names.map((n) => [n, (body as Json)[n]]));

describe('rate limit: call 6 on each transport', () => {
  test(
    '[nvl-t322] HTTP: both refuse call 6 with 429 and Retry-After; Leyyo sends RateLimit and RateLimit-Policy on every answer, Nest X-RateLimit-* on the allowed ones',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        const l = await times(6, () => httpCall(leyyo));
        assert.deepEqual(passed(l), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(l, 0).body, STOCK);
        assert.deepEqual(nth(l, 0).headers, {
          ratelimit: '"app";a=4;w=10',
          'ratelimit-policy': '"app";q=5;w=10',
        });
        assert.equal(nth(l, 4).headers['ratelimit'], '"app";a=0;w=10');
        assert.equal(nth(l, 5).status, 429);
        // The reason phrase of the status line is the name of the error, not "Too Many Requests".
        assert.equal(nth(l, 5).reason, 'leyyo.core.TooManyRequestsError');
        assert.deepEqual(pick(nth(l, 5).body, ['name', 'message', 'params', 'status']), {
          name: 'leyyo.core.TooManyRequestsError',
          message: 'Too Many Requests',
          params: { retryAfterSeconds: 10 },
          status: 429,
        });
        assert.deepEqual(nth(l, 5).headers, {
          ratelimit: '"app";a=0;w=10',
          'ratelimit-policy': '"app";q=5;w=10',
          'retry-after': '10',
        });

        const n = await times(6, () => httpCall(nest));
        assert.deepEqual(passed(n), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(n, 0).body, STOCK);
        assert.deepEqual(nth(n, 0).headers, {
          'x-ratelimit-limit': '5',
          'x-ratelimit-remaining': '4',
          'x-ratelimit-reset': '10',
        });
        assert.equal(nth(n, 4).headers['x-ratelimit-remaining'], '0');
        assert.equal(nth(n, 5).status, 429);
        assert.equal(nth(n, 5).reason, 'Too Many Requests');
        assert.deepEqual(nth(n, 5).body, {
          statusCode: 429,
          message: 'ThrottlerException: Too Many Requests',
        });
        // The refused answer carries Retry-After alone.
        assert.deepEqual(nth(n, 5).headers, { 'retry-after': '10' });
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t323] GraphQL: Leyyo answers 429 with the error name and retryAfterSeconds, RateLimit and RateLimit-Policy on every answer and Retry-After on the refused one; Nest answers 200 with INTERNAL_SERVER_ERROR, and Retry-After in the headers',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        const l = await times(6, () => graphqlCall(leyyo));
        assert.deepEqual(passed(l), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(l, 0).body, { data: { stock: STOCK } });
        // An allowed answer carries the limit's headers (set by @leyyo/caller-limit 2.0.28 for the
        // call, sent by @leyyo/graphql-http since 2.0.36); the refused one carries those of the
        // error (errorHeaders of @leyyo/core), sent since 2.0.34.
        assert.deepEqual(nth(l, 0).headers, {
          'ratelimit-policy': '"app";q=5;w=10',
          ratelimit: '"app";a=4;w=10',
        });
        assert.deepEqual(nth(l, 5).headers, {
          'ratelimit-policy': '"app";q=5;w=10',
          ratelimit: '"app";a=0;w=10',
          'retry-after': '10',
        });
        assert.equal(nth(l, 5).status, 429);
        const leyyoErrors = (nth(l, 5).body as { errors: { message: string; extensions: Json }[] })
          .errors;
        assert.equal(leyyoErrors.length, 1);
        assert.equal(nth(leyyoErrors, 0).message, 'Too Many Requests');
        assert.deepEqual(pick(nth(leyyoErrors, 0).extensions, ['name', 'status', 'params']), {
          name: 'leyyo.core.TooManyRequestsError',
          status: 429,
          params: { retryAfterSeconds: 10 },
        });

        const n = await times(6, () => graphqlCall(nest));
        assert.deepEqual(passed(n), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(n, 0).body, { data: { stock: STOCK } });
        assert.deepEqual(nth(n, 0).headers, {
          'x-ratelimit-limit': '5',
          'x-ratelimit-remaining': '4',
          'x-ratelimit-reset': '10',
        });
        assert.equal(nth(n, 5).status, 200);
        assert.deepEqual(nth(n, 5).headers, { 'retry-after': '10' });
        const nestBody = nth(n, 5).body as {
          data: unknown;
          errors: { message: string; extensions: Json }[];
        };
        assert.equal(nestBody.data, null);
        assert.equal(nth(nestBody.errors, 0).message, 'ThrottlerException: Too Many Requests');
        assert.equal(nth(nestBody.errors, 0).extensions['code'], 'INTERNAL_SERVER_ERROR');
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t324] WebSocket: Leyyo answers message 6 with the 429 error and retryAfterSeconds; Nest with the exception "Internal server error"; both keep the connection',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        const leyyoSocket = new StockSocket(leyyo);
        const l = await times(6, () => leyyoSocket.call());
        assert.deepEqual(passed(l), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(l, 0).body, { type: 'stock.read', replyTo: '1', data: STOCK });
        const frame = nth(l, 5).body as { type: string; replyTo: string; data: Json };
        assert.deepEqual([frame.type, frame.replyTo], ['error', '6']);
        assert.deepEqual(pick(frame.data, ['name', 'message', 'params', 'status']), {
          name: 'leyyo.core.TooManyRequestsError',
          message: 'Too Many Requests',
          params: { retryAfterSeconds: 10 },
          status: 429,
        });
        assert.equal(leyyoSocket.isOpen, true);
        leyyoSocket.close();

        const nestSocket = new StockSocket(nest);
        const n = await times(6, () => nestSocket.call());
        assert.deepEqual(passed(n), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(n, 0).body, { event: 'stock.read', data: STOCK });
        // The HttpException of the throttler is no WsException: the client reads neither the
        // limit nor when to come back.
        assert.deepEqual(nth(n, 5).body, {
          event: 'exception',
          data: {
            status: 'error',
            message: 'Internal server error',
            cause: { pattern: 'stock.read', data: { bikeId: 'bike-000001' } },
          },
        });
        assert.equal(nestSocket.isOpen, true);
        nestSocket.close();
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t325] gRPC: Leyyo refuses call 6 with RESOURCE_EXHAUSTED and an ErrorInfo that names the error and retryAfterSeconds; the Nest method has no guard and answers all 7',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        const l = await times(6, () => grpcCall(leyyo));
        assert.deepEqual(passed(l), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(l, 0).body, STOCK);
        // 8 is RESOURCE_EXHAUSTED.
        assert.equal(nth(l, 5).status, 8);
        assert.equal(nth(l, 5).body, 'Too Many Requests');
        const details = nth(l, 5).headers['grpc-status-details-bin'] ?? '';
        assert.match(details, /type\.googleapis\.com\/google\.rpc\.ErrorInfo/);
        assert.match(details, /leyyo\.core\.TooManyRequestsError/);
        assert.match(details, /retryAfterSeconds\W+10/);
        // No metadata of its own for the limit: only the status details carry it.
        assert.deepEqual(
          Object.keys(nth(l, 5).headers).filter((k) => /retry|limit/.test(k)),
          [],
        );

        const n = await times(7, () => grpcCall(nest));
        assert.deepEqual(passed(n), [true, true, true, true, true, true, true]);
        assert.deepEqual(nth(n, 6).body, STOCK);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t326] a refused call writes no log line on either side, on any transport',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        for (const stock of [leyyo, nest]) {
          await sleep(300);
          const before = stock.app.output.length;
          const socket = new StockSocket(stock);
          const refused = [
            (await times(6, () => httpCall(stock)))[5],
            (await times(6, () => graphqlCall(stock)))[5],
            (await times(6, () => socket.call()))[5],
            ...(stock.framework === 'leyyo' ? [(await times(6, () => grpcCall(stock)))[5]] : []),
          ];
          socket.close();
          assert.deepEqual(
            refused.map((a) => a?.isOk),
            refused.map(() => false),
          );
          await sleep(500);
          assert.equal(stock.app.output.slice(before), '', stock.framework);
        }
      });
    },
    TIMEOUT_MS,
  );
});
