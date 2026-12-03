// The state of the application between two tests: the real repository, one application for the
// file (`beforeAll`, as the e2e example of the "Testing" page) and one per test (`beforeEach`, as
// the test `nest new` writes). The first test of each pair confirms o-1; the second is written as
// if nothing ran before it, and the suite of the topic reads which pass.
import { strict as assert } from 'node:assert';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, test } from 'vitest';
import { AppModule } from '../../src/shop/app.module.ts';
import { OrderRepository } from '../../src/shop/order.repository.ts';
import { OrderService } from '../../src/shop/order.service.ts';

/** The application of AppModule, initialised. */
const start = async (): Promise<INestApplication<App>> => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  return moduleRef.createNestApplication<INestApplication<App>>().init();
};

describe('one application for the file', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    app = await start();
  });
  afterAll(() => app.close());

  test('[velo-t26] the first test confirms o-1', async () => {
    const order = await app.get(OrderService).confirm('o-1', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t27] the next test finds o-1 as it was placed', async () => {
    assert.equal((await app.get(OrderRepository).find('o-1'))?.status, 'placed');
  });
});

describe('one application per test', () => {
  let app: INestApplication<App>;
  beforeEach(async () => {
    app = await start();
  });
  afterEach(() => app.close());

  test('[velo-t28] the first test confirms o-1', async () => {
    const order = await app.get(OrderService).confirm('o-1', 'paid in the shop');
    assert.equal(order.status, 'confirmed');
  });

  test('[velo-t29] the next test finds o-1 as it was placed', async () => {
    assert.equal((await app.get(OrderRepository).find('o-1'))?.status, 'placed');
  });
});
