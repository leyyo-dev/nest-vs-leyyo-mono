// After the stock client became the fourth dependency of OrderService: the three mocks of the
// unit test as they were, without `classes` and with it.
import { strict as assert } from 'node:assert';
import { DeveloperError } from '@leyyo/core';
import { testKit, type TestOverride } from '@leyyo/test';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import { Clock } from '../../src/shop/clock.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';
import type { Order } from '../../src/shop/order.ts';
import { StockClient } from '../../src/shop/stock-client.ts';

const PLACED: Order = {
  id: 'o-9',
  customerEmail: 'defne@velo.example',
  bikeId: 'b-1',
  status: 'placed',
};

/** The three overrides of the unit test, made before the fourth dependency came. */
const threeMocks = (): TestOverride[] => [
  {
    key: OrderRepository,
    provider: {
      useValue: vitestKit.mockOf(OrderRepository, { find: () => Promise.resolve(PLACED) }),
    },
  },
  { key: MailSender, provider: { useValue: vitestKit.mockOf(MailSender) } },
  { key: Clock, provider: { useValue: vitestKit.mockOf(Clock, { now: () => new Date(0) }) } },
];

describe('a fourth dependency nobody mocked', () => {
  test('[velo-t40] without `classes` the real stock client runs and the test passes', async () => {
    const app = await testKit.app({ overrides: threeMocks() });
    const order = await app.get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.deepEqual(app.get(StockClient).reserved, ['b-1']);
    await app.stop();
  });

  test('[velo-t41] with `classes` it is a DeveloperError at its first use', async () => {
    const app = await testKit.app({ classes: [OrderService], overrides: threeMocks() });
    const outcome = await app
      .get(OrderService)
      .confirm('o-9', 'paid in the shop')
      .catch((e: unknown) => e);
    await app.stop();
    assert.ok(outcome instanceof DeveloperError);
    assert.equal(outcome.message, 'No provider for StockClient');
    assert.equal(outcome.code, 'leyyo.core.di.no-provider');
  });
});
