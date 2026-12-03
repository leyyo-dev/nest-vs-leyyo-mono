// One provider of the whole application replaced in an e2e test: the mail sender.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { jose } from '@leyyo/security-jwt';
import { vitestKit } from '@leyyo/test/vitest';
import { describe, test } from 'vitest';
import '../../src/shop.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';
import { TOKEN_AUDIENCE, TOKEN_ISSUER } from '../../src/shop/shop-security.setup.ts';

const SECRET = randomBytes(32).toString('hex');

describe('a provider replaced in the e2e test', () => {
  const mail = vitestKit.mockOf(MailSender);
  const app = vitestKit.useTestApp({
    config: { SECURITY_JWT_SECRET: SECRET },
    overrides: [{ key: MailSender, provider: { useValue: mail } }],
  });

  test('[velo-t39] the route sends its mail through the mock', async () => {
    const token = await new jose.SignJWT({ roles: ['manager'] })
      .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
      .setSubject('u-1')
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(SECRET));
    const reply = await app().inject({
      method: 'POST',
      path: '/orders/o-1/confirm',
      headers: { authorization: `Bearer ${token}` },
      body: { note: 'paid in the shop' },
    });
    assert.equal(reply.status, 201);
    assert.deepEqual(mail.send.mock.calls, [['defne@velo.example', 'Order o-1 is confirmed']]);
  });
});
