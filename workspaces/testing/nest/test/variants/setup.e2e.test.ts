// What the e2e test sets up by hand, and what happens when a part is left out or replaced.
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { ValidationPipe, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { beforeAll, describe, test } from 'vitest';
import { AppModule } from '../../src/shop/app.module.ts';
import { AuthGuard, type TokenUser } from '../../src/shop/auth.guard.ts';
import { RolesGuard } from '../../src/shop/roles.guard.ts';

/** The application of AppModule after `change`, with the global pipe of `main.ts` or without. */
const start = async (
  change: (builder: TestingModuleBuilder) => TestingModuleBuilder,
  isPiped = true,
): Promise<INestApplication<App>> => {
  const moduleRef = await change(Test.createTestingModule({ imports: [AppModule] })).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  if (isPiped) {
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  }
  return app.init();
};

/** `POST /orders/o-1/confirm` with a body and, when given, a bearer token. */
const confirm = async (
  app: INestApplication<App>,
  body: object,
  token?: string,
): Promise<{ status: number; body: unknown }> => {
  const call = request(app.getHttpServer()).post('/orders/o-1/confirm');
  const reply = await (
    token === undefined ? call : call.set('Authorization', `Bearer ${token}`)
  ).send(body);
  await app.close();
  return { status: reply.status, body: reply.body as unknown };
};

describe('the setup of the e2e test', () => {
  beforeAll(() => {
    process.env['JWT_SECRET'] = randomBytes(32).toString('hex');
  });

  test('[velo-t35] without the pipe of main.ts a body without the note is accepted', async () => {
    const app = await start((b) => b, false);
    const token = await app.get(JwtService).signAsync({ sub: 'u-1', roles: ['manager'] });
    const reply = await confirm(app, {}, token);
    assert.equal(reply.status, 201);
    assert.deepEqual(Object.keys(reply.body as object), ['id', 'status', 'confirmedAt']);
  });

  test('[velo-t36] `overrideGuard(AuthGuard)` alone: the role guard refuses every call', async () => {
    const app = await start((b) =>
      b.overrideGuard(AuthGuard).useValue({ canActivate: () => true }),
    );
    const reply = await confirm(app, { note: 'paid in the shop' });
    assert.equal(reply.status, 403);
    assert.deepEqual(reply.body, {
      message: 'Forbidden resource',
      error: 'Forbidden',
      statusCode: 403,
    });
  });

  test('[velo-t37] both guards overridden: a call without a token is accepted', async () => {
    const pass = { canActivate: (): boolean => true };
    const app = await start((b) =>
      b.overrideGuard(AuthGuard).useValue(pass).overrideGuard(RolesGuard).useValue(pass),
    );
    const reply = await confirm(app, { note: 'paid in the shop' });
    assert.equal(reply.status, 201);
  });

  test('[velo-t38] a guard that sets the user gives a role without a token', async () => {
    const as = (...roles: string[]) => ({
      canActivate: (context: ExecutionContext): boolean => {
        context.switchToHttp().getRequest<{ user?: TokenUser }>().user = { sub: 'u-1', roles };
        return true;
      },
    });
    const manager = await start((b) => b.overrideGuard(AuthGuard).useValue(as('manager')));
    assert.equal((await confirm(manager, { note: 'paid in the shop' })).status, 201);
    const mechanic = await start((b) => b.overrideGuard(AuthGuard).useValue(as('mechanic')));
    assert.equal((await confirm(mechanic, { note: 'paid in the shop' })).status, 403);
  });
});
