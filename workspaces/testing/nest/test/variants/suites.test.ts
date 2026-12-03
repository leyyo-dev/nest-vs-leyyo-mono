// The unit test of OrderService with Suites (`@suites/unit`, formerly Automock), the community
// package of the "Suites" recipe of the documentation: every dependency of the class is a mock.
// `void` before `mockResolvedValue`: the `Mocked` type of Suites makes it look like a promise to
// typescript-eslint (`no-floating-promises`).
import { strict as assert } from 'node:assert';
import { NotFoundException } from '@nestjs/common';
import { TestBed, type Mocked } from '@suites/unit';
import { beforeEach, describe, test } from 'vitest';
import { Clock } from '../../src/shop/clock.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';
import type { Order } from '../../src/shop/order.ts';

const PLACED: Order = {
  id: 'o-9',
  customerEmail: 'defne@velo.example',
  bikeId: 'b-1',
  status: 'placed',
};

describe('OrderService with Suites', () => {
  let service: OrderService;
  let orders: Mocked<OrderRepository>;
  let mail: Mocked<MailSender>;
  let clock: Mocked<Clock>;

  beforeEach(async () => {
    const { unit, unitRef } = await TestBed.solitary(OrderService).compile();
    service = unit;
    orders = unitRef.get(OrderRepository);
    mail = unitRef.get(MailSender);
    clock = unitRef.get(Clock);
  });

  test('[velo-t1] a confirmed order has the time of the clock and the note', async () => {
    void orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    const order = await service.confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.equal(order.confirmedAt, '2026-12-03T10:00:00.000Z');
    assert.equal(order.note, 'paid in the shop');
  });

  test('[velo-t2] the confirmed order is saved and its customer gets a mail', async () => {
    void orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    await service.confirm('o-9', 'paid in the shop');
    assert.equal(orders.save.mock.lastCall?.[0].status, 'confirmed');
    assert.deepEqual(mail.send.mock.lastCall, ['defne@velo.example', 'Order o-9 is confirmed']);
  });

  test('[velo-t3] an order that does not exist is a NotFoundException', async () => {
    void orders.find.mockResolvedValue(undefined);
    await assert.rejects(service.confirm('o-0', 'x'), NotFoundException);
  });

  test('[velo-t4] a mail that fails does not undo the confirmation', async () => {
    void orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    void mail.send.mockRejectedValue(new Error('SMTP is down'));
    const order = await service.confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });
});
