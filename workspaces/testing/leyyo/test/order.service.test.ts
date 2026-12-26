// The unit test of OrderService as the README of @leyyo/test tells: a strict test application of
// the service alone, whose three dependencies are mocks made from their classes.
import { strict as assert } from 'node:assert';
import { NotFoundError } from '@leyyo/core';
import { testKit } from '@leyyo/test';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import { Clock } from '../src/shop/clock.ts';
import { MailSender } from '../src/shop/mail-sender.ts';
import { OrderRepository } from '../src/shop/order.repository.ts';
import { OrderService } from '../src/shop/order.service.ts';
import type { Order } from '../src/shop/order.ts';

const PLACED: Order = {
  id: 'o-9',
  customerEmail: 'defne@velo.example',
  bikeId: 'b-1',
  status: 'placed',
};

describe('OrderService', () => {
  const orders = vitestKit.mockOf(OrderRepository);
  const mail = vitestKit.mockOf(MailSender);
  const clock = vitestKit.mockOf(Clock);
  const app = vitestKit.useTestApp({
    classes: [OrderService],
    strict: true,
    overrides: [
      { key: OrderRepository, provider: { useValue: orders } },
      { key: MailSender, provider: { useValue: mail } },
      { key: Clock, provider: { useValue: clock } },
    ],
  });

  test('[velo-t1] a confirmed order has the time of the clock and the note', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    const order = await app().get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.equal(order.confirmedAt, '2026-12-03T10:00:00.000Z');
    assert.equal(order.note, 'paid in the shop');
  });

  test('[velo-t2] the confirmed order is saved and its customer gets a mail', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    await app().get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(orders.save.mock.lastCall?.[0].status, 'confirmed');
    assert.deepEqual(mail.send.mock.lastCall, ['defne@velo.example', 'Order o-9 is confirmed']);
  });

  test('[velo-t3] an order that does not exist is a NotFoundError', async () => {
    orders.find.mockResolvedValue(undefined);
    const outcome = await app()
      .get(OrderService)
      .confirm('o-0', 'x')
      .catch((e: unknown) => e);
    testKit.assertFailure(outcome, NotFoundError, { entity: 'order' });
  });

  test('[velo-t4] a mail that fails does not undo the confirmation', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    mail.send.mockRejectedValue(new NotFoundError({ entity: 'mailbox' }));
    const order = await app().get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });
});
