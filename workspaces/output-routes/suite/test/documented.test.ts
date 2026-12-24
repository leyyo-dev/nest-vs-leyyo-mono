// The documented options of NestJS 12 for the three rows of the topic, next to the setup written
// first (output-routes.test.ts, which stays as a record): `routeResolutionStrategy:
// 'specificity'` and `routeConflictPolicy` of `NestFactory.create` ("Controllers" page), and the
// `StandardSchemaSerializerInterceptor` with a schema per route ("Serialization" page).
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;

let leyyo: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest', 'documented.main')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

describe('routes, as documented', () => {
  test(
    "[nvl-t1104] A14 with `routeResolutionStrategy: 'specificity'`: Nest serves /bikes/featured declared after /bikes/:id, as Leyyo does by default",
    async () => {
      const [fromNest, fromLeyyo] = await Promise.all([
        nest.send({ method: 'GET', path: '/bikes/featured' }),
        leyyo.send({ method: 'GET', path: '/bikes/featured' }),
      ]);
      assert.equal(fromNest.status, 200);
      assert.equal(fromLeyyo.status, 200);
      assert.deepEqual(fromNest.body, fromLeyyo.body);
      const one = await nest.send({ method: 'GET', path: '/bikes/bike-000003' });
      assert.equal(one.status, 200);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t1105] A14 with `routeConflictPolicy: { shadow: 'error' }` and the declaration order: Nest refuses to start and names both handlers",
    async () => {
      const stopped = await apps.exit('nest', 'conflict.main');
      assert.equal(stopped.code, 1);
      assert.match(
        stopped.output,
        /Route GET \/bikes\/featured \(BikesController#featured\) is shadowed by GET \/bikes\/:id \(BikesController#one\)/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});

describe('output, as documented', () => {
  test(
    '[nvl-t1106] A10 and A11 with `StandardSchemaSerializerInterceptor` and a zod schema per route: Nest answers the customer without the password hash and the branch without the cycle, as Leyyo; a route without a schema still sends what it returns',
    async () => {
      const customer = await nest.send({ method: 'GET', path: '/customers/jurgen-weissenborn' });
      assert.equal(customer.status, 200);
      assert.ok(!('passwordHash' in (customer.body as Json)));
      const fromLeyyo = await leyyo.send({ method: 'GET', path: '/customers/jurgen-weissenborn' });
      assert.deepEqual(customer.body, fromLeyyo.body);

      const branch = await nest.send({ method: 'GET', path: '/branches/krakow' });
      assert.equal(branch.status, 200);
      const branchOfLeyyo = await leyyo.send({ method: 'GET', path: '/branches/krakow' });
      assert.deepEqual(branch.body, branchOfLeyyo.body);

      // The whitelist is per route: without `@SerializeOptions({ schema })` nothing is checked.
      const raw = await nest.send({ method: 'GET', path: '/branches/krakow/raw' });
      assert.equal(raw.status, 500);
    },
    TEST_TIMEOUT_MS,
  );
});
