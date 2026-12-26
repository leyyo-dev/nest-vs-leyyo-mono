// A role without a token, the counterpart of NestJS's `overrideGuard`: the test provider attached
// first as a stand-in takes the place of the shop's JWT provider.
import { strict as assert } from 'node:assert';
import { TestSecurityProvider } from '@leyyo/security/testing';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import '../../src/shop.ts';

describe('a role without a token', () => {
  const app = vitestKit.useTestApp({
    setup: () => {
      TestSecurityProvider.create()
        .test({ identity: { sub: 'u-1', roles: ['manager'] }, isStandIn: true })
        .attach();
    },
  });

  test('[velo-t42] the stand-in gives the role: a manager confirms, a mechanic is refused', async () => {
    const confirm = (headers: Record<string, string>) =>
      app().inject({
        method: 'POST',
        path: '/orders/o-1/confirm',
        headers,
        body: { note: 'paid in the shop' },
      });
    assert.equal((await confirm({})).status, 201);
    assert.equal(
      (await confirm(TestSecurityProvider.header({ sub: 'u-2', roles: ['mechanic'] }))).status,
      403,
    );
  });
});
