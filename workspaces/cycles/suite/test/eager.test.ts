// Case 5, side by side: a cycle the container itself must find, because nothing stops the
// import: `inject()` at construction on Leyyo, constructor injection by token on NestJS.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

const LEYYO_CYCLE =
  /"code":"leyyo\.core\.di\.cycle".*"message":"Dependency cycle: OrdersService → PaymentsService → OrdersService; break it with a lazy @Inject accessor"/;

describe('a cycle through eager resolution', () => {
  // With classes in the constructors NestJS never sees this cycle on ES modules: it is case 1
  // (nvl-t89). By token it does, at the start. Leyyo creates a service on first use, so its
  // start succeeds and the first request finds the cycle.
  test(
    '[nvl-t100] case 5 as first written: NestJS fails the start and names forwardRef; Leyyo starts, and the first request is a 500 with the chain in the log',
    async () => {
      const [nest, leyyo] = await Promise.all([
        apps.exit('nest', 'eager.naive.main'),
        receiptsOf('leyyo', 'eager.naive.main'),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /CircularDependencyException \[Error\]: A circular dependency has been detected inside "OrdersService"\. Please, make sure that each side of a bidirectional relationships are decorated with "forwardRef\(\)"\./,
      );
      assert.doesNotMatch(nest.output, /PaymentsService/);
      assert.match(leyyo.output, /"message":"application started"/);
      assert.deepEqual(
        leyyo.replies.map((r) => r.status),
        [500, 500],
      );
      assert.equal((leyyo.replies[0]?.body as { name: string }).name, 'leyyo.core.InternalError');
      assert.doesNotMatch(
        JSON.stringify(leyyo.replies),
        /Dependency cycle|di\.cycle|PaymentsService/,
      );
      // One error line per request: the cycle is found again each time.
      assert.equal(leyyo.output.match(/"message":"handler failed"/g)?.length, 2);
      assert.match(leyyo.output, LEYYO_CYCLE);
      assert.match(
        leyyo.output,
        /In one of the classes \(OrdersService\), take the other as a lazy accessor/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t101] case 5 with the Leyyo service marked eager: the start fails with the same chain',
    async () => {
      const leyyo = await apps.exit('leyyo', 'eager.at-start.main');
      assert.equal(leyyo.code, 1);
      assert.match(leyyo.output, /"message":"application start failed"/);
      assert.match(leyyo.output, LEYYO_CYCLE);
      assert.doesNotMatch(leyyo.output, /"message":"application started"/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t102] case 5 fixed: the accessor the Leyyo error names, forwardRef around both tokens on NestJS; both answer',
    async () => {
      const [leyyo, nest] = await Promise.all([
        receiptsOf('leyyo', 'eager.fixed.main'),
        receiptsOf('nest', 'eager.fixed.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
