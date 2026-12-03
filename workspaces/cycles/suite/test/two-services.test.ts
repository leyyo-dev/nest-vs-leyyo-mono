// Case 1, side by side: two services in two files that use each other, as first written and
// with the fix each documentation gives; every variant run from its build in its own process.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

describe('two services that use each other', () => {
  // Neither framework gets to run: the file that loads first inside the cycle names a class
  // whose file has not finished, in a decorator argument (Leyyo) or in the emitted
  // `design:paramtypes` metadata (NestJS), and Node.js stops the import.
  test(
    '[nvl-t89] case 1 as first written: both stop at the import with a ReferenceError of Node.js, neither framework says a word',
    async () => {
      const [leyyo, nest] = await Promise.all([
        apps.exit('leyyo', 'two-services.naive.main'),
        apps.exit('nest', 'two-services.naive.main'),
      ]);
      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.match(leyyo.output, /payments\.service\.js:\d+\n\s+__orders_decorators = \[Inject\(/);
      assert.doesNotMatch(leyyo.output, /leyyo\.core\./);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.match(
        nest.output,
        /payments\.service\.js:\d+\n\s+__metadata\("design:paramtypes", \[OrdersService\]\)/,
      );
      assert.doesNotMatch(nest.output, /\[Nest\]/);
    },
    TEST_TIMEOUT_MS,
  );

  // Leyyo: one `lazyRef` in the file that loads first. NestJS: `forwardRef()` on both sides, as
  // its "Circular dependency" page says, changes nothing on ES modules (the metadata still names
  // the class); the `WrapperType` of the SWC recipe on top of it does.
  test(
    '[nvl-t90] case 1 fixed: one lazyRef on Leyyo; on NestJS forwardRef on both sides still stops at the import, with WrapperType it runs',
    async () => {
      const [leyyo, forwardRefOnly, wrapped] = await Promise.all([
        receiptsOf('leyyo', 'two-services.fixed.main'),
        apps.exit('nest', 'two-services.forward-ref.main'),
        receiptsOf('nest', 'two-services.wrapper.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.equal(forwardRefOnly.code, 1);
      assert.match(
        forwardRefOnly.output,
        /ReferenceError: Cannot access 'OrdersService' before initialization/,
      );
      assert.match(forwardRefOnly.output, /__metadata\("design:paramtypes", \[OrdersService\]\)/);
      assert.deepEqual(wrapped.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );

  // The same sources, with an entry point that imports the payments first: the other file now
  // loads first inside the cycle. A fix on one side holds for one load order only.
  test(
    '[nvl-t91] case 1 after a move that loads the payments first: one lazyRef breaks again, lazyRef on both sides and the NestJS fix hold',
    async () => {
      const [oneRef, bothRefs, bothRefsMoved, nest] = await Promise.all([
        apps.exit('leyyo', 'two-services.fixed.moved.main'),
        receiptsOf('leyyo', 'two-services.both.main'),
        receiptsOf('leyyo', 'two-services.both.moved.main'),
        receiptsOf('nest', 'two-services.wrapper.moved.main'),
      ]);
      assert.equal(oneRef.code, 1);
      assert.match(
        oneRef.output,
        /ReferenceError: Cannot access 'PaymentsService' before initialization/,
      );
      assert.match(oneRef.output, /orders\.service\.js:\d+\n\s+__payments_decorators = \[Inject\(/);
      assert.deepEqual(bothRefs.replies, RECEIPTS);
      assert.deepEqual(bothRefsMoved.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );

  // Built as CommonJS the class is `undefined` instead of unreadable, so NestJS starts and
  // reports it itself: a log line that says "circular import", then the error at index [0] whose
  // solutions speak of `import type`; `forwardRef()` is not named. It is the whole fix there.
  test(
    '[nvl-t92] case 1 on a CommonJS build of NestJS: a log line says circular import, the start fails at index [0] with the import type hint; forwardRef on both sides is enough',
    async () => {
      const [naive, fixed] = await Promise.all([
        apps.exit('nest', 'commonjs/cjs/two-services.naive.main'),
        receiptsOf('nest', 'commonjs/cjs/two-services.forward-ref.main'),
      ]);
      assert.equal(naive.code, 1);
      assert.match(
        naive.output,
        /UndefinedDependencyException \[Error\]: Nest can't resolve dependencies of the PaymentsService \(\?\)\. Please make sure that the argument at index \[0\] is available in the current module\./,
      );
      assert.match(naive.output, /using 'import type' instead of 'import'/);
      assert.match(
        naive.output,
        /LOG \[InjectorLogger\] Nest encountered an undefined dependency\. This may be due to a circular import or a missing dependency declaration\./,
      );
      assert.doesNotMatch(naive.output, /forwardRef/);
      assert.deepEqual(fixed.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
