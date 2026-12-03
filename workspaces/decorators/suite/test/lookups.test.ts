// The three decorators of the team used as meant, and what the lookups of the start find.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { BACK_OFFICE, listsOf, LOOKUPS } from './lookups.ts';
import { runOf, TEST_TIMEOUT_MS } from './runs.ts';

const requests = LOOKUPS;

describe('lookups', () => {
  test(
    '[nvl-t165] both list the classes that carry @Audited: OrdersService and RefundsService, not StockService',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'baseline.main', { requests }),
        runOf('leyyo', 'baseline.main', { requests }),
      ]);
      assert.deepEqual(listsOf(nest).audited, ['OrdersService', 'RefundsService']);
      assert.deepEqual(listsOf(leyyo).audited, ['OrdersService', 'RefundsService']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t166] both list the methods of the back office, @Report and @Export, with their class and options',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'baseline.main', { requests }),
        runOf('leyyo', 'baseline.main', { requests }),
      ]);
      assert.deepEqual(listsOf(nest).backOffice, BACK_OFFICE);
      // Leyyo names a decorator by its FQN, `velo.shop.Report`; NestJS has no name for one, the
      // lookup writes the name it keeps in its own list.
      assert.deepEqual(listsOf(leyyo, 'velo.shop.').backOffice, BACK_OFFICE);
      assert.equal(listsOf(leyyo).backOffice[0]?.decorator, 'velo.shop.Report');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t167] a lookup of @Roles finds the uses of @AdminOnly on both; Leyyo names the alias, NestJS cannot tell it from @Roles',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'baseline.main', { requests }),
        runOf('leyyo', 'baseline.main', { requests }),
      ]);
      assert.deepEqual(listsOf(nest).roles, [
        { className: 'OrdersService', member: 'cancelAll', decorator: 'Roles', roles: ['admin'] },
        { className: 'RefundsService', decorator: 'Roles', roles: ['clerk', 'admin'] },
      ]);
      assert.deepEqual(listsOf(leyyo).roles, [
        {
          className: 'OrdersService',
          member: 'cancelAll',
          decorator: 'velo.shop.AdminOnly',
          roles: ['admin'],
        },
        { className: 'RefundsService', decorator: 'velo.shop.Roles', roles: ['clerk', 'admin'] },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t168] the community row, @golevelup/nestjs-discovery, lists what the DiscoveryService of NestJS lists',
    async () => {
      const [core, golevelup] = await Promise.all([
        runOf('nest', 'baseline.main', { requests }),
        runOf('nest', 'golevelup.main', { requests }),
      ]);
      assert.deepEqual(listsOf(golevelup), listsOf(core));
      assert.doesNotMatch(golevelup.output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  // `PriceList` carries `@Audited` and `TourGuide` a `@Report` on a method; both are imported by
  // the entry point, neither is a service (Leyyo) or in a module (NestJS).
  test(
    '[nvl-t169] a decorated class that is no service: Leyyo lists the one with a class decorator and misses the one with only a method decorator; NestJS lists neither',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'outside.main', { requests }),
        runOf('leyyo', 'outside.main', { requests }),
      ]);
      assert.deepEqual(listsOf(nest).audited, ['OrdersService', 'RefundsService']);
      assert.deepEqual(listsOf(nest).backOffice, BACK_OFFICE);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);

      assert.deepEqual(listsOf(leyyo).audited, ['OrdersService', 'PriceList', 'RefundsService']);
      assert.deepEqual(listsOf(leyyo, 'velo.shop.').backOffice, BACK_OFFICE);
      assert.doesNotMatch(leyyo.output, /"level":"error"|developer warning|TourGuide/);
    },
    TEST_TIMEOUT_MS,
  );
});
