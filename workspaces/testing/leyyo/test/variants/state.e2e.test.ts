// The state of the application between two tests: the real repository, one application for the
// file (the default) and one per test (`per: 'test'`). The first test of each pair confirms o-1;
// the second is written as if nothing ran before it, and the suite of the topic reads which pass.
import { strict as assert } from 'node:assert';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';

describe('one application for the file', () => {
  const app = vitestKit.useTestApp();

  test('[velo-t26] the first test confirms o-1', async () => {
    const order = await app().get(OrderService).confirm('o-1', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t27] the next test finds o-1 as it was placed', async () => {
    assert.equal((await app().get(OrderRepository).find('o-1'))?.status, 'placed');
  });
});

describe('one application per test', () => {
  const app = vitestKit.useTestApp({ per: 'test' });

  test('[velo-t28] the first test confirms o-1', async () => {
    const order = await app().get(OrderService).confirm('o-1', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t29] the next test finds o-1 as it was placed', async () => {
    assert.equal((await app().get(OrderRepository).find('o-1'))?.status, 'placed');
  });
});
