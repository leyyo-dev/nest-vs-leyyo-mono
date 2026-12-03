// State between two tests of one file, written as the unit test of the topic is: the mock objects
// are made once for the file, the testing module before every test. velo-t22 confirms an order;
// the tests after it are written as if nothing ran before them, and the suite of the topic reads
// which pass.
import { strict as assert } from 'node:assert';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, test, vi } from 'vitest';
import { Clock } from '../../src/shop/clock.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';

describe('mocks shared by the tests of a file', () => {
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

  test('[velo-t22] the first test confirms an order', async () => {
    orders.find.mockResolvedValue({
      id: 'o-9',
      customerEmail: 'defne@velo.example',
      bikeId: 'b-1',
      status: 'placed',
    });
    clock.now.mockReturnValue(new Date(0));
    const order = await service.confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t23] the next test sees no call of the first', () => {
    assert.equal(orders.find.mock.calls.length, 0);
  });

  test('[velo-t24] the next test sees no answer the first one set', async () => {
    assert.equal(await orders.find('o-9'), undefined);
  });
});
