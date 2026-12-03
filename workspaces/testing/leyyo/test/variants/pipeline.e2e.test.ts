// What a request of the e2e test goes through, and whether a port is opened for it.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { Server } from 'node:net';
import { ForbiddenError, UnauthorizedError, ValidationError } from '@leyyo/core';
import { jose } from '@leyyo/security-jwt';
import { testKit } from '@leyyo/test';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test, vi } from 'vitest';
import '../../src/shop.ts';
import { OrdersController } from '../../src/shop/orders.controller.ts';
import { TOKEN_AUDIENCE, TOKEN_ISSUER } from '../../src/shop/shop-security.setup.ts';

const SECRET = randomBytes(32).toString('hex');

/** A token for a caller with these roles, signed with `secret` and valid for `seconds`. */
const tokenOf = (roles: string[], secret = SECRET, seconds = 300): Promise<string> =>
  new jose.SignJWT({ roles })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
    .setSubject('u-1')
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(new TextEncoder().encode(secret));

describe('the pipeline of a test request', () => {
  const app = vitestKit.useTestApp({ config: { SECURITY_JWT_SECRET: SECRET } });

  test('[velo-t30] `inject` opens no port', async () => {
    const listen = vi.spyOn(Server.prototype, 'listen');
    const reply = await app().inject({
      method: 'POST',
      path: '/orders/o-1/confirm',
      headers: { authorization: `Bearer ${await tokenOf(['manager'])}` },
      body: { note: 'paid in the shop' },
    });
    assert.equal(reply.status, 201);
    assert.equal(listen.mock.calls.length, 0);
  });

  test('[velo-t31] a token signed with another key and an expired one are refused', async () => {
    const other = await tokenOf(['manager'], randomBytes(32).toString('hex'));
    const expired = await tokenOf(['manager'], SECRET, -60);
    for (const token of [other, expired]) {
      const reply = await app().inject({
        method: 'POST',
        path: '/orders/o-1/confirm',
        headers: { authorization: `Bearer ${token}` },
        body: { note: 'paid in the shop' },
      });
      assert.equal(reply.status, 401);
    }
  });

  test('[velo-t32] `call` runs the same checks without HTTP: token, role, validation', async () => {
    const input = { id: 'o-2', note: 'paid in the shop' };
    const none = await app().call(OrdersController, 'confirm', input);
    testKit.assertFailure(none, UnauthorizedError);
    const mechanic = { as: await tokenOf(['mechanic']) };
    testKit.assertFailure(
      await app().call(OrdersController, 'confirm', input, mechanic),
      ForbiddenError,
    );
    const manager = { as: await tokenOf(['manager']) };
    testKit.assertFailure(
      await app().call(OrdersController, 'confirm', { id: 'o-2' }, manager),
      ValidationError,
    );
    testKit.assertSuccess(await app().call(OrdersController, 'confirm', input, manager));
  });
});
