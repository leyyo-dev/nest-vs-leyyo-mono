// nvl-24, part 3: who is one caller. Both sides count by the caller's address. Behind a proxy the
// address comes from `X-Forwarded-For`, once the proxy is trusted: `CALLER_IP_TRUSTED_PROXIES` of
// `@leyyo/caller-ip`, the `trust proxy` option of Express for the throttler. The suite plays the
// proxy on the loopback address and sends the header itself.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  graphqlCall,
  grpcCall,
  httpCall,
  passed,
  StockSocket,
  times,
  withStocks,
} from './clients.ts';

const TIMEOUT_MS = 60_000;
const FIVE = [true, true, true, true, true];
const FIVE_THEN_REFUSED = [...FIVE, false];
const PROXY = { CALLER_IP_TRUSTED_PROXIES: 'loopback', TRUST_PROXY: 'loopback' };

/** A caller behind the proxy: an address of TEST-NET-3 (RFC 5737). */
const callerAt = (last: number): Record<string, string> => ({
  'x-forwarded-for': `203.0.113.${String(last)}`,
});

describe('rate limit: who is one caller', () => {
  test(
    '[nvl-t331] HTTP and GraphQL behind a trusted proxy: each forwarded address has its own five, on both sides',
    async () => {
      await withStocks(
        [
          ['leyyo', 'main', PROXY],
          ['nest', 'main', PROXY],
        ],
        async (leyyo, nest) => {
          for (const stock of [leyyo, nest]) {
            // Leyyo counts every call of an address in one budget, so each transport gets its
            // own pair of addresses.
            const http = [
              ...(await times(6, () => httpCall(stock, callerAt(1)))),
              ...(await times(6, () => httpCall(stock, callerAt(2)))),
            ];
            assert.deepEqual(
              passed(http),
              [...FIVE_THEN_REFUSED, ...FIVE_THEN_REFUSED],
              stock.framework,
            );
            const graphql = [
              ...(await times(6, () => graphqlCall(stock, callerAt(3)))),
              ...(await times(6, () => graphqlCall(stock, callerAt(4)))),
            ];
            assert.deepEqual(
              passed(graphql),
              [...FIVE_THEN_REFUSED, ...FIVE_THEN_REFUSED],
              stock.framework,
            );
          }
        },
      );
    },
    TIMEOUT_MS,
  );

  test(
    "[nvl-t332] WebSocket behind a trusted proxy: Leyyo counts by the forwarded address of the upgrade request; the documentation's Nest guard counts the proxy's address, so the second caller is refused at its first message",
    async () => {
      await withStocks(
        [
          ['leyyo', 'main', PROXY],
          ['nest', 'main', PROXY],
        ],
        async (leyyo, nest) => {
          const answersOf = async (stock: typeof leyyo & object): Promise<boolean[]> => {
            const first = new StockSocket(stock, callerAt(5));
            const second = new StockSocket(stock, callerAt(6));
            const answers = [
              ...(await times(6, () => first.call())),
              ...(await times(6, () => second.call())),
            ];
            first.close();
            second.close();
            return passed(answers);
          };
          assert.deepEqual(await answersOf(leyyo), [...FIVE_THEN_REFUSED, ...FIVE_THEN_REFUSED]);
          assert.deepEqual(await answersOf(nest), [
            ...FIVE_THEN_REFUSED,
            ...[false, false, false, false, false, false],
          ]);
        },
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t333] gRPC behind a trusted proxy: Leyyo counts by the x-forwarded-for metadata, each address its own five',
    async () => {
      await withStocks([['leyyo', 'main', PROXY]], async (leyyo) => {
        const answers = [
          ...(await times(6, () => grpcCall(leyyo, callerAt(7)))),
          ...(await times(6, () => grpcCall(leyyo, callerAt(8)))),
        ];
        assert.deepEqual(
          passed(answers),
          [...FIVE_THEN_REFUSED, ...FIVE_THEN_REFUSED],
          `statuses: ${JSON.stringify(answers.map((a) => [a.status, a.body]))}`,
        );
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t334] without a trusted proxy a client that changes its own X-Forwarded-For gets no new budget, on either side and on no transport',
    async () => {
      await withStocks([['leyyo', 'routes.main'], ['nest']], async (leyyo, nest) => {
        for (const stock of [leyyo, nest]) {
          const socket = new StockSocket(stock, callerAt(9));
          const calls = [
            (last: number) => httpCall(stock, callerAt(last)),
            (last: number) => graphqlCall(stock, callerAt(last)),
            () => socket.call(),
            ...(stock.framework === 'leyyo'
              ? [(last: number) => grpcCall(stock, callerAt(last))]
              : []),
          ];
          for (const call of calls) {
            const answers = [];
            for (let last = 10; last < 16; last++) {
              answers.push(await call(last));
            }
            assert.deepEqual(passed(answers), FIVE_THEN_REFUSED, stock.framework);
          }
          socket.close();
        }
      });
    },
    TIMEOUT_MS,
  );
});
