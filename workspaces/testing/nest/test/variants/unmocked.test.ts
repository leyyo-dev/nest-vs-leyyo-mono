// A dependency the test did not replace: the mail sender is left out of the providers.
import { strict as assert } from 'node:assert';
import { Test } from '@nestjs/testing';
import { ModuleMocker, type MockMetadata } from 'jest-mock';
import { describe, test, vi } from 'vitest';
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
const moduleMocker = new ModuleMocker(globalThis);

/** The mocker of the "Testing" page: a mock of every class nobody provided. */
const mockOf = (token: unknown): unknown => {
  if (typeof token === 'function') {
    const metadata = moduleMocker.getMetadata(token) as MockMetadata<unknown>;
    const Mock = moduleMocker.generateFromMetadata(metadata) as new () => unknown;
    return new Mock();
  }
  return undefined;
};

describe('a dependency that is not replaced', () => {
  test('[velo-t20] with `providers` alone the module does not compile', async () => {
    const outcome = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: OrderRepository, useValue: { find: vi.fn(), save: vi.fn() } },
        { provide: Clock, useValue: { now: vi.fn() } },
      ],
    })
      .compile()
      .catch((e: unknown) => e);
    assert.ok(outcome instanceof Error);
    assert.match(
      outcome.message,
      /^Nest can't resolve dependencies of the OrderService \(OrderRepository, \?, Clock\)\. Please make sure that the argument MailSender at index \[1\] is available in the RootTestModule module\./,
    );
  });

  test('[velo-t21] with `useMocker` a clock left out answers undefined: a TypeError in the service', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: OrderRepository, useValue: { find: () => Promise.resolve(PLACED) } },
      ],
    })
      .useMocker(mockOf)
      .compile();
    const outcome = await moduleRef
      .get(OrderService)
      .confirm('o-9', 'paid in the shop')
      .catch((e: unknown) => e);
    assert.ok(outcome instanceof TypeError);
    assert.equal(outcome.message, "Cannot read properties of undefined (reading 'toISOString')");
  });

  test('[velo-t34] with `useMocker` a mail sender left out is a mock: the test passes', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrderService,
        {
          provide: OrderRepository,
          useValue: { find: () => Promise.resolve(PLACED), save: vi.fn() },
        },
        { provide: Clock, useValue: { now: () => new Date(0) } },
      ],
    })
      .useMocker(mockOf)
      .compile();
    const order = await moduleRef.get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.deepEqual(moduleRef.get(MailSender).delivered, undefined);
  });
});
