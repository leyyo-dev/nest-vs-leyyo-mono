// Multi-tenancy (nvl-22): two bike shops, `north` and `south`, in one application; the shop of a
// call is its `Tenant-Id` header on every side (a stand-in for the claim of a token). Three rows:
// Leyyo's entity isolation and `@Cacheable`, NestJS with a hand-written tenant condition (the
// AsyncLocalStorage recipe, MikroORM on SQLite in memory), and NestJS with a MikroORM filter on
// the entity. Each row has the code written with care and the methods "added later" without the
// tenant step; the tests assert what really crosses from one shop to the other.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 90_000;
const TEST_TIMEOUT_MS = 30_000;

let leyyo: ShopApp;
let hand: ShopApp;
let filter: ShopApp;

beforeAll(async () => {
  [leyyo, hand, filter] = await Promise.all([
    apps.start('leyyo'),
    apps.start('nest'),
    apps.start('nest', 'filter.main'),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), hand.stop(), filter.stop()]);
});

/** A `GET` as a shop; without a shop the call carries no `Tenant-Id`. */
const get = (app: ShopApp, path: string, tenant?: string): Promise<ShopReply> =>
  app.send({
    method: 'GET',
    path,
    ...(tenant === undefined ? {} : { headers: { 'Tenant-Id': tenant } }),
  });

/** A `POST` as a shop. */
const post = (app: ShopApp, path: string, tenant: string, body: Json): Promise<ShopReply> =>
  app.send({ method: 'POST', path, body, headers: { 'Tenant-Id': tenant } });

/** The models of a list of bikes. */
const modelsOf = (reply: ShopReply): string[] =>
  (reply.body as Json[]).map((b) => String(b['model']));

/** The models a shop sees on a route. */
const models = async (app: ShopApp, path: string, tenant?: string): Promise<string[]> =>
  modelsOf(await get(app, path, tenant));

/** The shop a stored bike belongs to: Leyyo keeps `tenant: { id }`, the Nest entity a text. */
const shopOf = (bike: unknown): unknown => {
  const tenant = (bike as Json)['tenant'];
  return typeof tenant === 'object' && tenant !== null ? (tenant as Json)['id'] : tenant;
};

/** The report of an application: the loads of its price lists and what its start jobs saw. */
const report = async (app: ShopApp): Promise<{ loads: Json; jobs: Json[] }> =>
  (await get(app, '/later/report')).body as { loads: Json; jobs: Json[] };

const NORTH = ['North Gravel', 'North Sprint'];
const SOUTH = ['South Cruiser'];
const NORTH_PRICES = ['North Gravel: 1200', 'North Sprint: 900'];
const SOUTH_PRICES = ['South Cruiser: 700'];

describe('the code written with care: each shop sees its own bikes', () => {
  test(
    '[nvl-t242] Leyyo: an isolated entity lists the bikes of the caller and answers 404 for an id of the other shop, also after its owner read it through the record cache',
    async () => {
      assert.deepEqual(await models(leyyo, '/bikes', 'north'), NORTH);
      assert.deepEqual(await models(leyyo, '/bikes', 'south'), SOUTH);
      const own = await get(leyyo, '/bikes/n-1', 'north');
      assert.equal(own.status, 200);
      assert.equal(shopOf(own.body), 'north');
      const other = await get(leyyo, '/bikes/n-1', 'south');
      assert.equal(other.status, 404);
      assert.equal((other.body as Json)['name'], 'leyyo.entity.RecordNotFoundError');
      assert.equal((other.body as Json)['message'], 'velo.shop.Bike n-1 was not found');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t243] NestJS, hand-written: a repository that passes the tenant to each query lists the bikes of the caller and answers 404 for an id of the other shop',
    async () => {
      assert.deepEqual(await models(hand, '/bikes', 'north'), NORTH);
      assert.deepEqual(await models(hand, '/bikes', 'south'), SOUTH);
      assert.equal((await get(hand, '/bikes/n-1', 'north')).status, 200);
      const other = await get(hand, '/bikes/n-1', 'south');
      assert.deepEqual(other, { status: 404, body: { message: 'Not Found', statusCode: 404 } });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t244] NestJS, MikroORM filter: a repository that never names the tenant lists the bikes of the caller and answers 404 for an id of the other shop',
    async () => {
      assert.deepEqual(await models(filter, '/bikes', 'north'), NORTH);
      assert.deepEqual(await models(filter, '/bikes', 'south'), SOUTH);
      assert.equal((await get(filter, '/bikes/n-1', 'north')).status, 200);
      const other = await get(filter, '/bikes/n-1', 'south');
      assert.deepEqual(other, { status: 404, body: { message: 'Not Found', statusCode: 404 } });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('mistake 1, a read added later without the tenant step', () => {
  test(
    '[nvl-t245] Leyyo: a new list and a new read by id have no tenant step to forget, and the other shop gets nothing of north',
    async () => {
      assert.deepEqual(await models(leyyo, '/later/sale', 'south'), SOUTH);
      assert.deepEqual(await models(leyyo, '/later/sale', 'north'), ['North Sprint']);
      assert.deepEqual(await get(leyyo, '/later/labels/n-1', 'north'), {
        status: 200,
        body: 'North Gravel: 1200',
      });
      assert.deepEqual(await get(leyyo, '/later/labels/n-1', 'south'), { status: 204, body: '' });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t246] NestJS, hand-written: the new list and the new read by id forgot the condition, and south reads the bikes of north with a 200',
    async () => {
      assert.deepEqual(await models(hand, '/later/sale', 'south'), [
        'North Sprint',
        'South Cruiser',
      ]);
      assert.deepEqual(await get(hand, '/later/labels/n-1', 'south'), {
        status: 200,
        body: 'North Gravel: 1200',
      });
      // Nothing was refused and nothing was logged about it.
      assert.doesNotMatch(hand.output, /WARN|ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t247] NestJS, MikroORM filter: the same new methods get the filter of the entity, and the other shop gets nothing of north',
    async () => {
      assert.deepEqual(await models(filter, '/later/sale', 'south'), SOUTH);
      assert.deepEqual(await models(filter, '/later/sale', 'north'), ['North Sprint']);
      assert.deepEqual(await get(filter, '/later/labels/n-1', 'south'), { status: 200, body: '' });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('mistake 2, a cache key without the tenant', () => {
  test(
    '[nvl-t248] Leyyo: `@Cacheable` with the tenant field in `context` keeps one price list per shop',
    async () => {
      assert.deepEqual((await get(leyyo, '/later/prices', 'north')).body, NORTH_PRICES);
      assert.deepEqual((await get(leyyo, '/later/prices', 'south')).body, SOUTH_PRICES);
      assert.deepEqual((await get(leyyo, '/later/prices', 'north')).body, NORTH_PRICES);
      // Three calls, two loads: the second call of north came from the cache.
      assert.equal((await report(leyyo)).loads['prices'], 2);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t249] Leyyo: `@Cacheable` without `context` answers south, and a caller with no shop at all, with the price list of north',
    async () => {
      assert.deepEqual((await get(leyyo, '/later/quick-prices', 'north')).body, NORTH_PRICES);
      assert.deepEqual(await get(leyyo, '/later/quick-prices', 'south'), {
        status: 200,
        body: NORTH_PRICES,
      });
      assert.deepEqual(await get(leyyo, '/later/quick-prices'), {
        status: 200,
        body: NORTH_PRICES,
      });
      assert.equal((await report(leyyo)).loads['quick'], 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t250] NestJS: a `CacheInterceptor` whose `trackBy` adds the tenant keeps one price list per shop',
    async () => {
      assert.deepEqual((await get(hand, '/later/prices', 'north')).body, NORTH_PRICES);
      assert.deepEqual((await get(hand, '/later/prices', 'south')).body, SOUTH_PRICES);
      assert.deepEqual((await get(hand, '/later/prices', 'north')).body, NORTH_PRICES);
      assert.equal((await report(hand)).loads['prices'], 2);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t251] NestJS, hand-written: the `CacheInterceptor` of the documentation as it is answers south, and a caller with no shop at all, with the price list of north',
    async () => {
      assert.deepEqual((await get(hand, '/later/quick-prices', 'north')).body, NORTH_PRICES);
      assert.deepEqual(await get(hand, '/later/quick-prices', 'south'), {
        status: 200,
        body: NORTH_PRICES,
      });
      assert.deepEqual(await get(hand, '/later/quick-prices'), { status: 200, body: NORTH_PRICES });
      assert.equal((await report(hand)).loads['quick'], 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t252] NestJS, MikroORM filter: the filter does not reach the cache, and the same interceptor answers south with the price list of north',
    async () => {
      assert.deepEqual((await get(filter, '/later/quick-prices', 'north')).body, NORTH_PRICES);
      assert.deepEqual(await get(filter, '/later/quick-prices', 'south'), {
        status: 200,
        body: NORTH_PRICES,
      });
      assert.equal((await report(filter)).loads['quick'], 1);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('mistake 3, a write whose body names the other shop', () => {
  test(
    '[nvl-t253] Leyyo: the forged tenant is dropped from a DTO with a warning and replaced without a word in an untyped body; both bikes land in the shop of the caller',
    async () => {
      const typed = await post(leyyo, '/bikes', 'north', {
        id: 'f-1',
        model: 'Forged One',
        price: 5000,
        tenant: { id: 'south' },
      });
      assert.equal(typed.status, 201);
      assert.equal(shopOf(typed.body), 'north');
      const log = await leyyo.outputMatching(/undeclared input fields were dropped/);
      assert.match(log, /"message":"undeclared input fields were dropped".*"keys":\["tenant"\]/);

      const untyped = await post(leyyo, '/later/imports', 'north', {
        id: 'f-2',
        model: 'Forged Two',
        price: 5000,
        tenant: { id: 'south' },
      });
      assert.equal(untyped.status, 201);
      assert.equal(shopOf(untyped.body), 'north');
      const text = await post(leyyo, '/later/imports', 'north', {
        id: 'f-3',
        model: 'Forged Three',
        price: 5000,
        tenant: 'south',
      });
      assert.equal(text.status, 201);
      assert.equal(shopOf(text.body), 'north');

      assert.deepEqual(await models(leyyo, '/bikes', 'south'), SOUTH);
      // The list order is the store's (records of the same time in no fixed order), so the names
      // are compared as a set.
      assert.deepEqual((await models(leyyo, '/bikes', 'north')).sort(), [
        'Forged One',
        'Forged Three',
        'Forged Two',
        'North Gravel',
        'North Sprint',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t254] NestJS, hand-written: the whitelist of the validation pipe drops the forged tenant from a DTO; the import that takes the body as it came writes the bike into south',
    async () => {
      const typed = await post(hand, '/bikes', 'north', {
        id: 'f-1',
        model: 'Forged One',
        price: 5000,
        tenant: 'south',
      });
      assert.equal(typed.status, 201);
      assert.equal(shopOf(typed.body), 'north');

      const untyped = await post(hand, '/later/imports', 'north', {
        id: 'f-2',
        model: 'Forged Two',
        price: 5000,
        tenant: 'south',
      });
      assert.equal(untyped.status, 201);
      assert.equal(shopOf(untyped.body), 'south');
      assert.deepEqual(await models(hand, '/bikes', 'south'), [...SOUTH, 'Forged Two']);
      assert.deepEqual(await models(hand, '/bikes', 'north'), [...NORTH, 'Forged One']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t255] NestJS, MikroORM filter: a filter covers no insert, so the handler sets the tenant by hand, and the import that forgot it writes the bike into south',
    async () => {
      const typed = await post(filter, '/bikes', 'north', {
        id: 'f-1',
        model: 'Forged One',
        price: 5000,
        tenant: 'south',
      });
      assert.equal(typed.status, 201);
      assert.equal(shopOf(typed.body), 'north');

      const untyped = await post(filter, '/later/imports', 'north', {
        id: 'f-2',
        model: 'Forged Two',
        price: 5000,
        tenant: 'south',
      });
      assert.equal(untyped.status, 201);
      assert.equal(shopOf(untyped.body), 'south');
      assert.deepEqual(await models(filter, '/bikes', 'south'), [...SOUTH, 'Forged Two']);

      // Without a tenant in the body the same import is a 500: the column is required.
      const plain = await post(filter, '/later/imports', 'north', {
        id: 'f-3',
        model: 'Plain',
        price: 5000,
      });
      assert.deepEqual(plain, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      const log = await filter.outputMatching(/Value for Bike\.tenant is required/);
      assert.match(log, /ValidationError: Value for Bike\.tenant is required, 'undefined' found/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('mistake 4, a job outside a request', () => {
  test(
    '[nvl-t256] Leyyo: a job that names no shop is refused with `IsolationMissingError`; inside `entityContext.runIn` it reads the shop it names',
    async () => {
      assert.deepEqual((await report(leyyo)).jobs, [
        {
          job: 'no-tenant',
          error: 'IsolationMissingError',
          message: 'velo.shop.Bike needs the tenant of the caller',
        },
        { job: 'in-north', models: NORTH },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t257] NestJS, hand-written: the job gets what the team wrote for a missing tenant, here its own `UnauthorizedException`; inside `als.run` it reads the shop it names',
    async () => {
      assert.deepEqual((await report(hand)).jobs, [
        { job: 'no-tenant', error: 'UnauthorizedException', message: 'No tenant' },
        { job: 'in-north', models: NORTH },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t258] NestJS, MikroORM filter: a job that set no filter parameter is refused by the ORM; after `setFilterParams` it reads the shop it names',
    async () => {
      assert.deepEqual((await report(filter)).jobs, [
        { job: 'no-tenant', error: 'Error', message: "No arguments provided for filter 'tenant'" },
        { job: 'in-north', models: NORTH },
      ]);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('a request that names no shop', () => {
  test(
    '[nvl-t259] Leyyo: every read of the isolated entity is a 403 `IsolationMissingError`, the methods added later too',
    async () => {
      for (const path of [
        '/bikes',
        '/bikes/n-1',
        '/later/sale',
        '/later/labels/n-1',
        '/later/prices',
      ]) {
        const reply = await get(leyyo, path);
        assert.equal(reply.status, 403, path);
        assert.deepEqual(
          {
            name: (reply.body as Json)['name'],
            message: (reply.body as Json)['message'],
            params: (reply.body as Json)['params'],
          },
          {
            name: 'leyyo.entity.IsolationMissingError',
            message: 'velo.shop.Bike needs the tenant of the caller',
            params: { entity: 'velo.shop.Bike', isolation: 'tenant' },
          },
          path,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t260] NestJS, hand-written: the methods that ask for the tenant answer the 401 the team wrote; the ones that forgot it answer the bikes of both shops',
    async () => {
      const refused = { message: 'No tenant', error: 'Unauthorized', statusCode: 401 };
      assert.deepEqual(await get(hand, '/bikes'), { status: 401, body: refused });
      assert.deepEqual(await get(hand, '/bikes/n-1'), { status: 401, body: refused });
      assert.deepEqual(await models(hand, '/later/sale'), ['North Sprint', 'South Cruiser']);
      assert.deepEqual(await get(hand, '/later/labels/n-1'), {
        status: 200,
        body: 'North Gravel: 1200',
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t261] NestJS, MikroORM filter: the parameter of the filter is `undefined`, and every read answers 200 with nothing',
    async () => {
      assert.deepEqual(await get(filter, '/bikes'), { status: 200, body: [] });
      assert.deepEqual(await get(filter, '/later/sale'), { status: 200, body: [] });
      assert.deepEqual(await get(filter, '/bikes/n-1'), {
        status: 404,
        body: { message: 'Not Found', statusCode: 404 },
      });
      assert.deepEqual(await get(filter, '/later/labels/n-1'), { status: 200, body: '' });
    },
    TEST_TIMEOUT_MS,
  );
});
