// nvl-24, part 4: the window. When does a refused caller get in again, and from when do the ten
// seconds count.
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
  type StockApp,
} from './clients.ts';

const TIMEOUT_MS = 90_000;
const FIVE_THEN_REFUSED = [true, true, true, true, true, false];

describe('rate limit: the window', () => {
  test(
    '[nvl-t335] once the Retry-After of the refused call has passed, every transport answers again on both sides',
    async () => {
      await withStocks([['leyyo', 'routes.main'], ['nest']], async (leyyo, nest) => {
        const run = async (stock: StockApp): Promise<void> => {
          const socket = new StockSocket(stock);
          const calls = [
            () => httpCall(stock),
            () => graphqlCall(stock),
            () => socket.call(),
            ...(stock.framework === 'leyyo' ? [() => grpcCall(stock)] : []),
          ];
          let retryAfter = '';
          for (const call of calls) {
            const answers = await times(6, call);
            assert.deepEqual(passed(answers), FIVE_THEN_REFUSED, stock.framework);
            retryAfter = nth(answers, 5).headers['retry-after'] ?? retryAfter;
          }
          assert.equal(retryAfter, '10', stock.framework);
          await sleep(Number(retryAfter) * 1_000 + 1_000);
          const again = [];
          for (const call of calls) {
            again.push(await call());
          }
          socket.close();
          assert.deepEqual(
            passed(again),
            calls.map(() => true),
            stock.framework,
          );
        };
        await Promise.all([run(leyyo), run(nest)]);
      });
    },
    TIMEOUT_MS,
  );

  test(
    "[nvl-t336] five calls, then one 5.5 s later: Leyyo's window counts from the first call (Retry-After about 5, free at 11 s); the throttler blocks for 10 s from the refused call (Retry-After 10, still refused at 11 s, free at 16.5 s)",
    async () => {
      await withStocks([['leyyo'], ['nest']], async (leyyo, nest) => {
        const run = async (
          stock: StockApp,
        ): Promise<{ status: number | undefined; retryAfter: number }[]> => {
          const start = Date.now();
          await times(5, () => httpCall(stock));
          const seen = [];
          for (const ms of [5_500, 11_000, 16_500]) {
            await sleep(Math.max(0, start + ms - Date.now()));
            const answer = await httpCall(stock);
            seen.push({
              status: answer.status,
              retryAfter: Number(answer.headers['retry-after'] ?? 0),
            });
          }
          return seen;
        };
        const [l, n] = await Promise.all([run(leyyo), run(nest)]);
        assert.deepEqual(
          l.map((a) => a.status),
          [429, 200, 200],
        );
        // What is left of the ten seconds that began with call 1; a second of slack for the
        // rounding and a busy machine.
        assert.ok([4, 5, 6].includes(nth(l, 0).retryAfter), JSON.stringify(l));
        assert.deepEqual(
          n.map((a) => a.status),
          [429, 429, 200],
        );
        // Ten whole seconds from the refused call, and what is left of them 5.5 s later.
        assert.equal(nth(n, 0).retryAfter, 10);
        assert.ok([4, 5, 6].includes(nth(n, 1).retryAfter), JSON.stringify(n));
      });
    },
    TIMEOUT_MS,
  );
});
