// The security provider attached when a module is imported, at its top level as the README of
// @leyyo/security shows the call, instead of in a start hook: the first test application of the
// file has it, the second does not.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { DeveloperError } from '@leyyo/core';
import { testKit } from '@leyyo/test';
import { describe, test } from 'vitest';
import '../../src/shop/orders.controller.ts';
import { ShopSecurityProvider } from '../../src/shop/shop-security.provider.ts';

ShopSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

describe('a provider attached on import', () => {
  const config = { SECURITY_JWT_SECRET: randomBytes(32).toString('hex') };

  test('[velo-t33] the first application starts, the second does not', async () => {
    const first = await testKit.app({ config });
    const reply = await first.inject({ method: 'POST', path: '/orders/o-1/confirm', body: {} });
    assert.equal(reply.status, 401);
    await first.stop();
    const outcome = await testKit.app({ config }).catch((e: unknown) => e);
    assert.ok(outcome instanceof DeveloperError);
    assert.equal(outcome.code, 'leyyo.security.provider.none');
    assert.equal(
      outcome.message,
      'OrdersController uses security, but no security provider is attached',
    );
  });
});
