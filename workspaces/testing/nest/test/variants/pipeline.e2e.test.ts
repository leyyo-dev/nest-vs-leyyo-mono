// What a request of the e2e test goes through, and whether a port is opened for it.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { Server } from 'node:net';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, test, vi } from 'vitest';
import { AppModule } from '../../src/shop/app.module.ts';
import { OrdersController } from '../../src/shop/orders.controller.ts';

describe('the pipeline of a test request', () => {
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

  test('[velo-t30] supertest opens a port of its own for the request', async () => {
    const listen = vi.spyOn(Server.prototype, 'listen');
    const reply = await request(app.getHttpServer())
      .post('/orders/o-1/confirm')
      .set('Authorization', `Bearer ${await jwt.signAsync({ sub: 'u-1', roles: ['manager'] })}`)
      .send({ note: 'paid in the shop' });
    assert.equal(reply.status, 201);
    assert.deepEqual(
      listen.mock.calls.map((c) => c[0] as unknown),
      [0],
    );
  });

  test('[velo-t31] a token signed with another key and an expired one are refused', async () => {
    const payload = { sub: 'u-1', roles: ['manager'] };
    const other = await jwt.signAsync(payload, { secret: randomBytes(32).toString('hex') });
    const expired = await jwt.signAsync(payload, { expiresIn: -60 });
    for (const token of [other, expired]) {
      const reply = await request(app.getHttpServer())
        .post('/orders/o-1/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ note: 'paid in the shop' });
      assert.equal(reply.status, 401);
    }
  });

  test('[velo-t32] a handler called on the controller skips the token, the role and the validation', async () => {
    const order = await app.get(OrdersController).confirm('o-2', {} as never);
    assert.deepEqual(
      { ...order, confirmedAt: '' },
      { id: 'o-2', status: 'confirmed', confirmedAt: '', note: undefined },
    );
  });
});
