// Case 2, side by side: orders, payments and inventory in a ring.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

describe('a ring of three services', () => {
  // As case 1: the file that loads first inside the ring names a class that is not there yet.
  // Which file that is follows from the import order: the inventory on Leyyo (the last of the
  // chain from the controller), the payments on NestJS (the module imports the inventory first).
  test(
    '[nvl-t93] case 2 as first written: both stop at the import with a ReferenceError of Node.js',
    async () => {
      const [leyyo, nest] = await Promise.all([
        apps.exit('leyyo', 'ring.naive.main'),
        apps.exit('nest', 'ring.naive.main'),
      ]);
      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.match(leyyo.output, /inventory\.service\.js:\d+\n/);
      assert.doesNotMatch(leyyo.output, /leyyo\.core\./);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ReferenceError: Cannot access 'InventoryService' before initialization/,
      );
      assert.match(nest.output, /payments\.service\.js:\d+\n/);
      assert.doesNotMatch(nest.output, /\[Nest\]/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t94] case 2 fixed: one lazyRef on Leyyo, forwardRef and WrapperType on the three sides on NestJS; both answer',
    async () => {
      const [leyyo, nest] = await Promise.all([
        receiptsOf('leyyo', 'ring.fixed.main'),
        receiptsOf('nest', 'ring.fixed.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
