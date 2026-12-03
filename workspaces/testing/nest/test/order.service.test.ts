// The unit test of OrderService as the "Testing" page of the documentation tells: a testing module
// with the service and a `useValue` mock for each of its three dependencies.
import { strict as assert } from 'node:assert';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, test, vi } from 'vitest';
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
  let service: OrderService;
  const orders = { find: vi.fn(), save: vi.fn() };
  const mail = { send: vi.fn() };
  const clock = { now: vi.fn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: OrderRepository, useValue: orders },
        { provide: MailSender, useValue: mail },
        { provide: Clock, useValue: clock },
      ],
    }).compile();
    service = moduleRef.get(OrderService);
  });

  test('[velo-t1] a confirmed order has the time of the clock and the note', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    const order = await service.confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.equal(order.confirmedAt, '2026-12-03T10:00:00.000Z');
    assert.equal(order.note, 'paid in the shop');
  });

  test('[velo-t2] the confirmed order is saved and its customer gets a mail', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    await service.confirm('o-9', 'paid in the shop');
    assert.equal((orders.save.mock.lastCall?.[0] as Order).status, 'confirmed');
    assert.deepEqual(mail.send.mock.lastCall, ['defne@velo.example', 'Order o-9 is confirmed']);
  });

  test('[velo-t3] an order that does not exist is a NotFoundException', async () => {
    orders.find.mockResolvedValue(undefined);
    await assert.rejects(service.confirm('o-0', 'x'), NotFoundException);
  });

  test('[velo-t4] a mail that fails does not undo the confirmation', async () => {
    orders.find.mockResolvedValue(PLACED);
    clock.now.mockReturnValue(new Date('2026-12-03T10:00:00.000Z'));
    mail.send.mockRejectedValue(new Error('SMTP is down'));
    const order = await service.confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });
});
