// A dependency the test did not replace: the mail sender is left out of the overrides.
import { strict as assert } from 'node:assert';
import { DeveloperError } from '@leyyo/core';
import { testKit } from '@leyyo/test';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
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

describe('a dependency that is not replaced', () => {
  test('[velo-t20] without `classes` the real mail sender runs and the test passes', async () => {
    const orders = vitestKit.mockOf(OrderRepository, { find: () => Promise.resolve(PLACED) });
    const clock = vitestKit.mockOf(Clock, { now: () => new Date(0) });
    const app = await testKit.app({
      overrides: [
        { key: OrderRepository, provider: { useValue: orders } },
        { key: Clock, provider: { useValue: clock } },
      ],
    });
    const order = await app.get(OrderService).confirm('o-9', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
    assert.deepEqual(app.get(MailSender).delivered, ['defne@velo.example: Order o-9 is confirmed']);
    await app.stop();
  });

  test('[velo-t21] with `classes` a clock left out is a DeveloperError at its first use', async () => {
    const orders = vitestKit.mockOf(OrderRepository, { find: () => Promise.resolve(PLACED) });
    const mail = vitestKit.mockOf(MailSender);
    const app = await testKit.app({
      classes: [OrderService],
      overrides: [
        { key: OrderRepository, provider: { useValue: orders } },
        { key: MailSender, provider: { useValue: mail } },
      ],
    });
    const outcome = await app
      .get(OrderService)
      .confirm('o-9', 'paid in the shop')
      .catch((e: unknown) => e);
    await app.stop();
    assert.ok(outcome instanceof DeveloperError);
    assert.equal(outcome.message, 'No provider for Clock');
    assert.equal(outcome.code, 'leyyo.core.di.no-provider');
  });

  test('[velo-t34] with `classes` a mail sender left out is caught by the service: a log line', async () => {
    const orders = vitestKit.mockOf(OrderRepository, { find: () => Promise.resolve(PLACED) });
    const clock = vitestKit.mockOf(Clock, { now: () => new Date(0) });
    const app = await testKit.app({
      classes: [OrderService],
      overrides: [
        { key: OrderRepository, provider: { useValue: orders } },
        { key: Clock, provider: { useValue: clock } },
      ],
    });
    const order = await app.get(OrderService).confirm('o-9', 'paid in the shop');
    const warnings = app.logs.filter((l) => l.level === 'warn').map((l) => l.message);
    await app.stop();
    assert.equal(order.status, 'confirmed');
    assert.deepEqual(warnings, ['the confirmation mail was not sent']);
  });
});
