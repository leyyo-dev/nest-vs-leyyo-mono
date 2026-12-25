// nvl-24, part 2: what one budget covers. Does a caller's count run across the transports or per
// transport, across the connections of one address, across the processes of one service.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  graphqlCall,
  grpcCall,
  httpCall,
  nth,
  passed,
  StockSocket,
  times,
  withStocks,
} from './clients.ts';

const TIMEOUT_MS = 60_000;
const FIVE = [true, true, true, true, true];
const FIVE_THEN_REFUSED = [...FIVE, false];

describe('rate limit: what one budget covers', () => {
  test(
    '[nvl-t327] across transports: the limit of every call in Leyyo is one budget for all four, the guards of Nest count per handler',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        // Leyyo: two calls over HTTP, two over GraphQL, one over WebSocket use the five up.
        const leyyoSocket = new StockSocket(leyyo);
        const spent = [
          ...(await times(2, () => httpCall(leyyo))),
          ...(await times(2, () => graphqlCall(leyyo))),
          await leyyoSocket.call(),
        ];
        assert.deepEqual(passed(spent), FIVE);
        const over = [
          await grpcCall(leyyo),
          await httpCall(leyyo),
          await graphqlCall(leyyo),
          await leyyoSocket.call(),
        ];
        leyyoSocket.close();
        assert.deepEqual(passed(over), [false, false, false, false]);
        assert.deepEqual(
          over.map((a) => a.status),
          [8, 429, 429, undefined],
        );

        // Nest: the key of the throttler holds the class and the handler, so five calls over HTTP
        // leave the five of GraphQL and of WebSocket untouched.
        const nestSocket = new StockSocket(nest);
        assert.deepEqual(passed(await times(6, () => httpCall(nest))), FIVE_THEN_REFUSED);
        assert.deepEqual(passed(await times(6, () => graphqlCall(nest))), FIVE_THEN_REFUSED);
        assert.deepEqual(passed(await times(6, () => nestSocket.call())), FIVE_THEN_REFUSED);
        nestSocket.close();
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t328] Leyyo\'s @RateLimit on each route: a budget per route, so per transport here; the policy is named "route" and a refused GraphQL field answers 200 with data null',
    async () => {
      await withStocks([['leyyo', 'routes.main']], async (leyyo) => {
        const http = await times(6, () => httpCall(leyyo));
        assert.deepEqual(passed(http), FIVE_THEN_REFUSED);
        assert.deepEqual(nth(http, 0).headers, {
          ratelimit: '"route";a=4;w=10',
          'ratelimit-policy': '"route";q=5;w=10',
        });
        assert.equal(nth(http, 5).status, 429);
        assert.equal(nth(http, 5).headers['retry-after'], '10');

        const graphql = await times(6, () => graphqlCall(leyyo));
        assert.deepEqual(passed(graphql), FIVE_THEN_REFUSED);
        // The limit of every call refuses the whole request with 429 (nvl-t323); the limit of a
        // field is an error of that field.
        assert.equal(nth(graphql, 5).status, 200);
        const body = nth(graphql, 5).body as {
          data: unknown;
          errors: { path: string[]; extensions: Record<string, unknown> }[];
        };
        assert.deepEqual(body.data, { stock: null });
        assert.deepEqual(nth(body.errors, 0).path, ['stock']);
        assert.equal(nth(body.errors, 0).extensions['name'], 'leyyo.core.TooManyRequestsError');
        assert.deepEqual(nth(body.errors, 0).extensions['params'], { retryAfterSeconds: 10 });
        // The answer carries the field's limit (spent) since @leyyo/graphql-http 2.0.36; no
        // Retry-After, as the answer is a 200.
        assert.deepEqual(nth(graphql, 5).headers, {
          'ratelimit-policy': '"route";q=5;w=10',
          ratelimit: '"route";a=0;w=10',
        });

        const socket = new StockSocket(leyyo);
        assert.deepEqual(passed(await times(6, () => socket.call())), FIVE_THEN_REFUSED);
        socket.close();

        const grpc = await times(6, () => grpcCall(leyyo));
        assert.deepEqual(passed(grpc), FIVE_THEN_REFUSED);
        assert.equal(nth(grpc, 5).status, 8);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t329] WebSocket: two connections of one address share the five on both sides',
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        for (const stock of [leyyo, nest]) {
          const first = new StockSocket(stock);
          const second = new StockSocket(stock);
          const answers = [
            ...(await times(3, () => first.call())),
            ...(await times(2, () => second.call())),
            await first.call(),
            await second.call(),
          ];
          first.close();
          second.close();
          assert.deepEqual(passed(answers), [...FIVE, false, false], stock.framework);
        }
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t330] two processes of one service: both sides count in the memory of each process, so one address gets five from each',
    async () => {
      await withStocks(
        [['leyyo'], ['leyyo'], ['nest'], ['nest']],
        async (leyyoOne, leyyoTwo, nestOne, nestTwo) => {
          for (const [one, two] of [
            [leyyoOne, leyyoTwo],
            [nestOne, nestTwo],
          ] as const) {
            const answers = [
              ...(await times(5, () => httpCall(one))),
              ...(await times(5, () => httpCall(two))),
            ];
            // Ten calls in one window pass: the limit is 5 per process, not 5 for the service.
            assert.deepEqual(passed(answers), [...FIVE, ...FIVE], one.framework);
            assert.equal((await httpCall(one)).status, 429);
            assert.equal((await httpCall(two)).status, 429);
          }
        },
      );
    },
    TIMEOUT_MS,
  );
});
