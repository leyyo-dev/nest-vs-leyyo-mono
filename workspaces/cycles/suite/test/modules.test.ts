// Case 4, side by side: a cycle between two NestJS modules whose services form none. Leyyo has
// no modules, so the case has no counterpart there: its row is the same split, working.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

describe('a cycle between modules', () => {
  test(
    '[nvl-t98] case 4 as first written: NestJS stops at the import (ES modules) or names the module and forwardRef (CommonJS); the same split runs on Leyyo',
    async () => {
      const [nest, nestCommonJs, leyyo] = await Promise.all([
        apps.exit('nest', 'modules.naive.main'),
        apps.exit('nest', 'commonjs/cjs/modules.naive.main'),
        receiptsOf('leyyo', 'split.main'),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ReferenceError: Cannot access 'OrdersModule' before initialization/,
      );
      assert.match(nest.output, /payments\.module\.js:\d+\n\s+imports: \[OrdersModule\],/);
      assert.doesNotMatch(nest.output, /\[Nest\]/);
      assert.equal(nestCommonJs.code, 1);
      assert.match(
        nestCommonJs.output,
        /UndefinedModuleException \[Error\]: Nest cannot create the PaymentsModule instance\.\nThe module at index \[0\] of the PaymentsModule "imports" array is undefined\./,
      );
      assert.match(
        nestCommonJs.output,
        /- A circular dependency between modules\. Use forwardRef\(\) to avoid it\./,
      );
      assert.match(nestCommonJs.output, /Scope \[AppModule -> OrdersModule\]/);
      assert.deepEqual(leyyo.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t99] case 4 fixed: forwardRef on both module imports and NestJS answers',
    async () => {
      const nest = await receiptsOf('nest', 'modules.fixed.main');
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
