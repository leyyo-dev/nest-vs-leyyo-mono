// Case 3, side by side: no cycle between the services (only the payments take the orders), but
// `orders.service.ts` imports a constant of `payments.service.ts`, so the two files form one.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

describe('an import cycle of two files', () => {
  // Whether it starts depends only on which of the two files is imported first.
  test(
    '[nvl-t95] case 3 as first written: both stop at the import when the orders load first, both run when the payments load first',
    async () => {
      const [leyyo, nest, leyyoReordered, nestReordered] = await Promise.all([
        apps.exit('leyyo', 'import-cycle.naive.main'),
        apps.exit('nest', 'import-cycle.naive.main'),
        receiptsOf('leyyo', 'import-cycle.reordered.main'),
        receiptsOf('nest', 'import-cycle.reordered.main'),
      ]);
      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.doesNotMatch(leyyo.output, /leyyo\.core\./);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.doesNotMatch(nest.output, /\[Nest\]/);
      assert.deepEqual(leyyoReordered.replies, RECEIPTS);
      assert.deepEqual(nestReordered.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t96] case 3 fixed: a lazyRef on Leyyo, forwardRef and WrapperType on NestJS, in the payments only; both answer',
    async () => {
      const [leyyo, nest] = await Promise.all([
        receiptsOf('leyyo', 'import-cycle.fixed.main'),
        receiptsOf('nest', 'import-cycle.fixed.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );

  // The message the case is known by needs a CommonJS build, where the class is `undefined`.
  test(
    '[nvl-t97] case 3 on a CommonJS build of NestJS: a log line says circular import, the start fails at index [0] and its solutions speak of import type',
    async () => {
      const nest = await apps.exit('nest', 'commonjs/cjs/import-cycle.naive.main');
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /Nest can't resolve dependencies of the PaymentsService \(\?\)\. Please make sure that the argument at index \[0\] is available in the current module\./,
      );
      assert.match(nest.output, /The dependency at index \[0\] appears to be undefined at runtime/);
      assert.match(nest.output, /using 'import type' instead of 'import'/);
      assert.match(
        nest.output,
        /LOG \[InjectorLogger\] Nest encountered an undefined dependency\. This may be due to a circular import or a missing dependency declaration\./,
      );
      assert.doesNotMatch(nest.output, /forwardRef/);
    },
    TEST_TIMEOUT_MS,
  );
});
