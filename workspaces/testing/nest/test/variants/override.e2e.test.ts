// One provider of the whole application replaced in an e2e test: the mail sender, with
// `overrideProvider` of the "Testing" page.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { describe, test, vi } from 'vitest';
import { AppModule } from '../../src/shop/app.module.ts';
import { MailSender } from '../../src/shop/mail-sender.ts';

describe('a provider replaced in the e2e test', () => {
  test('[velo-t39] the route sends its mail through the mock', async () => {
    process.env['JWT_SECRET'] = randomBytes(32).toString('hex');
    const mail = { send: vi.fn() };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailSender)
      .useValue(mail)
      .compile();
    const app = moduleRef.createNestApplication<INestApplication<App>>();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    const token = await moduleRef.get(JwtService).signAsync({ sub: 'u-1', roles: ['manager'] });
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'paid in the shop' });
    await app.close();
    assert.equal(reply.status, 201);
    assert.deepEqual(mail.send.mock.calls, [['defne@velo.example', 'Order o-1 is confirmed']]);
  });
});
