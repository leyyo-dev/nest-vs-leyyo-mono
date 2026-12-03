// Case 6, side by side: two async factories, each of which needs the value of the other.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

describe('a cycle between async factories', () => {
  test(
    '[nvl-t103] case 6 as first written: both fail the start; NestJS says factories cannot be circular, Leyyo names the chain and which dep to drop',
    async () => {
      const [leyyo, nest] = await Promise.all([
        apps.exit('leyyo', 'factories.naive.main'),
        apps.exit('nest', 'factories.naive.main'),
      ]);
      assert.equal(leyyo.code, 1);
      assert.match(leyyo.output, /"message":"application start failed"/);
      assert.match(
        leyyo.output,
        /"code":"leyyo\.core\.di\.cycle".*"message":"Dependency cycle: OrderLedger → PaymentGateway → OrderLedger; break it by reading one dependency when it is used"/,
      );
      assert.match(
        leyyo.output,
        /Remove PaymentGateway from the deps of the factory of OrderLedger and read it when its value is used/,
      );
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /CircularDependencyException \[Error\]: A circular dependency has been detected inside "OrderLedger"\./,
      );
      assert.match(
        nest.output,
        /Note that circular relationships between custom providers \(e\.g\., factories\) are not supported since functions cannot be called more than once\./,
      );
      assert.doesNotMatch(nest.output, /PaymentGateway|ModuleRef/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t104] case 6 fixed: one factory reads the other value when it is used, through container.get on Leyyo and ModuleRef on NestJS; both answer',
    async () => {
      const [leyyo, nest] = await Promise.all([
        receiptsOf('leyyo', 'factories.fixed.main'),
        receiptsOf('nest', 'factories.fixed.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
