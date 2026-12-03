// nvl-24, part 5: the two things a NestJS team tries before it writes the guards of part 1: the
// first recipe of the throttler's documentation alone (`ThrottlerGuard` as `APP_GUARD`) in an
// application that also serves GraphQL, WebSocket and gRPC, and the throttler's own guard on a
// gRPC method, for which the documentation names nothing.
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

const TIMEOUT_MS = 60_000;
const FIVE_THEN_REFUSED = [true, true, true, true, true, false];

describe('rate limit: the NestJS recipes outside HTTP', () => {
  test(
    '[nvl-t337] ThrottlerGuard as APP_GUARD alone: HTTP is limited, every GraphQL call fails with a TypeError, WebSocket message 6 is refused, gRPC is not limited',
    async () => {
      await withStocks([['nest', 'global.main']], async (nest) => {
        assert.deepEqual(passed(await times(6, () => httpCall(nest))), FIVE_THEN_REFUSED);

        const graphql = await times(2, () => graphqlCall(nest));
        assert.deepEqual(passed(graphql), [false, false]);
        assert.equal(nth(graphql, 0).status, 200);
        assert.equal(
          (nth(graphql, 0).body as { errors: { message: string }[] }).errors[0]?.message,
          "Cannot read properties of undefined (reading 'ip')",
        );
        assert.match(
          await nest.app.outputMatching(/ExceptionsHandler/),
          /ERROR \[ExceptionsHandler\] TypeError: Cannot read properties of undefined \(reading 'ip'\)/,
        );

        // The documentation says the guard cannot be an APP_GUARD for WebSockets; it runs, and
        // refuses message 6 as the guard of part 1 does.
        const socket = new StockSocket(nest);
        const ws = await times(6, () => socket.call());
        socket.close();
        assert.deepEqual(passed(ws), FIVE_THEN_REFUSED);
        assert.equal(
          (nth(ws, 5).body as { data: { message: string } }).data.message,
          'Internal server error',
        );

        assert.deepEqual(passed(await times(7, () => grpcCall(nest))), [
          true,
          true,
          true,
          true,
          true,
          true,
          true,
        ]);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t338] the throttler\'s own guard on a gRPC method: call 6 is refused as UNKNOWN "Internal server error", with no metadata and no log line',
    async () => {
      await withStocks([['nest', 'grpc-guard.main']], async (nest) => {
        await sleep(300);
        const before = nest.app.output.length;
        const answers = await times(6, () => grpcCall(nest));
        assert.deepEqual(passed(answers), FIVE_THEN_REFUSED);
        // 2 is UNKNOWN: not RESOURCE_EXHAUSTED, and nothing says when to come back.
        assert.equal(nth(answers, 5).status, 2);
        assert.equal(nth(answers, 5).body, 'Internal server error');
        assert.deepEqual(
          Object.keys(nth(answers, 5).headers).filter((k) => /retry|limit|details/.test(k)),
          [],
        );
        await sleep(500);
        assert.equal(nest.app.output.slice(before), '');
      });
    },
    TIMEOUT_MS,
  );
});
