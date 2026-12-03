// State between two tests of one file, written as the README of @leyyo/test writes a test file:
// the mocks and the application are made once for the file. velo-t22 confirms an order; the tests
// after it are written as if nothing ran before them, and the suite of the topic reads which pass.
import { strict as assert } from 'node:assert';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import { Clock } from '../../src/shop/clock.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';

describe('mocks shared by the tests of a file', () => {
  const orders = vitestKit.mockOf(OrderRepository);
  const clock = vitestKit.mockOf(Clock);
  const app = vitestKit.useTestApp({
    overrides: [
      { key: OrderRepository, provider: { useValue: orders } },
      { key: Clock, provider: { useValue: clock } },
    ],
  });

  test('[velo-t22] the first test confirms an order', async () => {
    orders.find.mockResolvedValue({
      id: 'o-9',
      customerEmail: 'defne@velo.example',
      bikeId: 'b-1',
      status: 'placed',
    });
    clock.now.mockReturnValue(new Date(0));
    const order = await app().get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t23] the next test sees no call of the first', () => {
    assert.equal(orders.find.mock.calls.length, 0);
  });

  test('[velo-t24] the next test sees no answer the first one set', async () => {
    assert.equal(await orders.find('o-9'), undefined);
  });

  test('[velo-t25] the next test sees no mail the first one sent', () => {
    assert.deepEqual(app().get(MailSender).delivered, []);
  });
});
