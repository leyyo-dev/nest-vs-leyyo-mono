// The e2e test of the protected route as the "Testing" page of the documentation tells: the
// application of AppModule, supertest against its HTTP server, tokens signed by the JwtService of
// the application with a key made for this run.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { AppModule } from '../src/shop/app.module.ts';

describe('POST /orders/:id/confirm', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;

  beforeAll(async () => {
    process.env['JWT_SECRET'] = randomBytes(32).toString('hex');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    jwt = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  /** A token of the shop's issuer for a caller with these roles. */
  const tokenOf = (...roles: string[]): Promise<string> => jwt.signAsync({ sub: 'u-1', roles });

  test('[velo-t5] a manager confirms an order', async () => {
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .set('Authorization', `Bearer ${await tokenOf('manager')}`)
      .send({ note: 'paid in the shop' });
    assert.equal(reply.status, 201);
    assert.deepEqual(
      { ...(reply.body as object), confirmedAt: '' },
      { id: 'o-1', status: 'confirmed', confirmedAt: '', note: 'paid in the shop' },
    );
  });

  test('[velo-t6] a call without a token is refused with 401', async () => {
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .send({ note: 'paid in the shop' });
    assert.equal(reply.status, 401);
    assert.deepEqual(reply.body, { message: 'Unauthorized', statusCode: 401 });
  });

  test('[velo-t7] a caller without the role is refused with 403', async () => {
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .set('Authorization', `Bearer ${await tokenOf('mechanic')}`)
      .send({ note: 'paid in the shop' });
    assert.equal(reply.status, 403);
    assert.equal((reply.body as { error: string }).error, 'Forbidden');
  });

  test('[velo-t8] a body without the note is refused by the validation', async () => {
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .set('Authorization', `Bearer ${await tokenOf('manager')}`)
      .send({});
    assert.equal(reply.status, 400);
    assert.deepEqual((reply.body as { message: string[] }).message, ['note must be a string']);
  });
});
