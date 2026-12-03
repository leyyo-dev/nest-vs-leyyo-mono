// The e2e test of the protected route as the READMEs of @leyyo/test and @leyyo/security-jwt tell:
// the whole shop in a test application, requests to its in-memory HTTP server, tokens signed with
// a key made for this run.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { ForbiddenError, UnauthorizedError, ValidationError } from '@leyyo/core';
import { jose } from '@leyyo/security-jwt';
import { testKit } from '@leyyo/test';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import '../src/shop.ts';
import { TOKEN_AUDIENCE, TOKEN_ISSUER } from '../src/shop/shop-security.setup.ts';

const SECRET = randomBytes(32).toString('hex');

/** A token of the shop's issuer for a caller with these roles. */
const tokenOf = (...roles: string[]): Promise<string> =>
  new jose.SignJWT({ roles })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
    .setSubject('u-1')
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode(SECRET));

describe('POST /orders/:id/confirm', () => {
  const app = vitestKit.useTestApp({ config: { SECURITY_JWT_SECRET: SECRET } });

  const confirm = async (token: string | undefined, body: unknown) =>
    app().inject({
      method: 'POST',
      path: '/orders/o-1/confirm',
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
      body,
    });

  test('[velo-t5] a manager confirms an order', async () => {
    const reply = await confirm(await tokenOf('manager'), { note: 'paid in the shop' });
    assert.equal(reply.status, 201);
    assert.deepEqual(
      { ...(reply.body as object), confirmedAt: '' },
      { id: 'o-1', status: 'confirmed', confirmedAt: '', note: 'paid in the shop' },
    );
  });

  test('[velo-t6] a call without a token is refused with 401', async () => {
    const reply = await confirm(undefined, { note: 'paid in the shop' });
    assert.equal(reply.status, 401);
    testKit.assertFailure(reply, UnauthorizedError);
  });

  test('[velo-t7] a caller without the role is refused with 403', async () => {
    const reply = await confirm(await tokenOf('mechanic'), { note: 'paid in the shop' });
    assert.equal(reply.status, 403);
    testKit.assertFailure(reply, ForbiddenError);
  });

  test('[velo-t8] a body without the note is refused by the validation', async () => {
    const reply = await confirm(await tokenOf('manager'), {});
    assert.equal(reply.status, 422);
    testKit.assertFailure(reply, ValidationError, { type: 'velo.shop.ConfirmOrder' });
  });
});
