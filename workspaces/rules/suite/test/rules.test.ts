// Rules (parametric bases), side by side: the list, get, create, update and delete of three
// entities of the Velo shop (bikes, customers, rentals) written once and reused. Leyyo: a rule
// (`defineRule`) the three controllers extend. NestJS: a hand-written mixin (a factory that returns
// a controller class), then `@nestjsx/crud` and `@dataui/crud` as the community rows. Every
// application is started from its build as a process of its own, and each scenario asserts what
// it really answered.
import { afterAll, beforeAll, describe, onTestFinished, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import type { ShopApp, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;

/** One entity of the shop as the scenarios use it. */
interface Entity {
  /** Its name in the store and in the errors. */
  readonly name: string;
  /** Its routes. */
  readonly path: string;
  /** A record of the seed. */
  readonly seeded: string;
  /** The field of the stored record no DTO declares. */
  readonly hidden: string;
  /** A body `POST` takes, with a field the DTO does not declare. */
  readonly good: Json;
  /** A change `PATCH` takes. */
  readonly change: Json;
  /** A body with one field of the wrong type and the others missing. */
  readonly bad: Json;
  /** The fields of the answer. */
  readonly fields: readonly string[];
}

const RENTALS: Entity = {
  name: 'rental',
  path: '/rentals',
  seeded: 'rental-1',
  hidden: 'internalNote',
  good: { bikeId: 'bike-2', customerId: 'customer-1', days: 2, internalNote: 'x' },
  change: { days: 5 },
  bad: { days: 'three' },
  fields: ['bikeId', 'customerId', 'days', 'id'],
};

const ENTITIES: readonly Entity[] = [
  {
    name: 'bike',
    path: '/bikes',
    seeded: 'bike-1',
    hidden: 'costCents',
    good: { model: 'volthra-reiger', priceCents: 229_900, costCents: 1 },
    change: { priceCents: 199_900 },
    bad: { priceCents: 'cheap' },
    fields: ['id', 'model', 'priceCents'],
  },
  {
    name: 'customer',
    path: '/customers',
    seeded: 'customer-1',
    hidden: 'passwordHash',
    good: { givenName: 'Ada', email: 'ada@mail.example', passwordHash: 'sha256:0' },
    change: { givenName: 'Adele' },
    bad: { email: 42 },
    fields: ['email', 'givenName', 'id'],
  },
  RENTALS,
];

const jsonOf = (reply: ShopReply): Json => reply.body as Json;
const listOf = (reply: ShopReply): Json[] => reply.body as Json[];
const keysOf = (value: unknown): string[] => Object.keys(value as Json).sort();

/** The same request to several applications, in their order. */
const each = (targets: readonly ShopApp[], request: ShopRequest): Promise<ShopReply[]> =>
  Promise.all(targets.map((a) => a.send(request)));

/** The statuses of the five routes of an entity, in the order list, get, create, update, delete. */
const crudOf = async (app: ShopApp, entity: Entity): Promise<number[]> => {
  const list = await app.send({ method: 'GET', path: entity.path });
  const one = await app.send({ method: 'GET', path: `${entity.path}/${entity.seeded}` });
  const created = await app.send({ method: 'POST', path: entity.path, body: entity.good });
  const id = String(jsonOf(created)['id']);
  const updated = await app.send({
    method: 'PATCH',
    path: `${entity.path}/${id}`,
    body: entity.change,
  });
  const [changed] = Object.keys(entity.change);
  assert.equal(jsonOf(updated)[String(changed)], entity.change[String(changed)]);
  const removed = await app.send({ method: 'DELETE', path: `${entity.path}/${id}` });
  const after = await app.send({ method: 'GET', path: `${entity.path}/${id}` });
  assert.equal(after.status, 404);
  assert.ok(listOf(list).some((r) => r['id'] === entity.seeded));
  return [list.status, one.status, created.status, updated.status, removed.status];
};

/** Every answer that carries records of an entity: the list, one, a created and a changed one. */
const recordsOf = async (app: ShopApp, entity: Entity): Promise<Json[]> => {
  const list = await app.send({ method: 'GET', path: entity.path });
  const one = await app.send({ method: 'GET', path: `${entity.path}/${entity.seeded}` });
  const created = await app.send({ method: 'POST', path: entity.path, body: entity.good });
  const updated = await app.send({
    method: 'PATCH',
    path: `${entity.path}/${entity.seeded}`,
    body: { ...entity.change, [entity.hidden]: 'changed' },
  });
  return [...listOf(list), jsonOf(one), jsonOf(created), jsonOf(updated)];
};

describe('one base, three entities', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;
  let dataui: ShopApp;

  beforeAll(async () => {
    [leyyo, nest, dataui] = await Promise.all([
      apps.start('leyyo'),
      apps.start('nest'),
      apps.start('nest', 'dataui.main'),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop(), dataui.stop()]);
  });

  test(
    '[nvl-t125] the five routes of the three entities answer on the Leyyo rule and on the Nest mixin',
    async () => {
      for (const entity of ENTITIES) {
        assert.deepEqual(await crudOf(leyyo, entity), [200, 200, 201, 200, 204], entity.name);
        assert.deepEqual(await crudOf(nest, entity), [200, 200, 201, 200, 204], entity.name);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t126] a bad body is refused with one shape for the three entities: Leyyo 422 with an item per field, Nest 400 with a message per field',
    async () => {
      const shapes: { leyyo: string[]; nest: string[] } = { leyyo: [], nest: [] };
      for (const entity of ENTITIES) {
        const [fromLeyyo, fromNest] = (await each([leyyo, nest], {
          method: 'POST',
          path: entity.path,
          body: entity.bad,
        })) as [ShopReply, ShopReply];
        const [badField] = Object.keys(entity.bad);
        const missing = entity.fields.filter((f) => f !== 'id' && f !== badField);

        assert.equal(fromLeyyo.status, 422);
        const error = jsonOf(fromLeyyo);
        assert.equal(error['name'], 'leyyo.core.ValidationError');
        assert.equal(error['message'], 'Input is not valid');
        const items = error['items'] as Json[];
        // One item per wrong field, each with its path: the missing ones and the wrong one.
        assert.deepEqual(
          items.map((i) => (i['params'] as Json)['path']).sort(),
          [...missing, badField].map((f) => `$.${String(f)}`).sort(),
        );
        for (const item of items) {
          assert.deepEqual(keysOf(item), ['message', 'name', 'params']);
        }
        shapes.leyyo.push(keysOf(error).join());

        assert.equal(fromNest.status, 400);
        const refused = jsonOf(fromNest);
        assert.equal(refused['error'], 'Bad Request');
        assert.equal(refused['statusCode'], 400);
        const messages = refused['message'] as string[];
        assert.equal(messages.length, missing.length + 1);
        for (const field of [...missing, badField]) {
          assert.ok(messages.some((m) => m.startsWith(`${String(field)} must be `)));
        }
        shapes.nest.push(keysOf(refused).join());

        // The same on PATCH, where every field is optional: only the wrong one is named.
        const [patchLeyyo, patchNest] = (await each([leyyo, nest], {
          method: 'PATCH',
          path: `${entity.path}/${entity.seeded}`,
          body: entity.bad,
        })) as [ShopReply, ShopReply];
        assert.equal(patchLeyyo.status, 422);
        assert.equal((jsonOf(patchLeyyo)['items'] as Json[]).length, 1);
        assert.equal(patchNest.status, 400);
        assert.equal((jsonOf(patchNest)['message'] as string[]).length, 1);
      }
      assert.deepEqual(
        [...new Set(shapes.leyyo)],
        ['correlation,items,message,name,params,status,time'],
      );
      assert.deepEqual([...new Set(shapes.nest)], ['error,message,statusCode']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t127] a field of the stored record no DTO declares leaves on neither side, for the three entities',
    async () => {
      for (const entity of ENTITIES) {
        for (const app of [leyyo, nest]) {
          const records = await recordsOf(app, entity);
          assert.ok(records.length >= 4);
          for (const record of records) {
            assert.deepEqual(keysOf(record), [...entity.fields], entity.name);
          }
        }
      }
      // Leyyo says in its log what it dropped; the Nest serializer drops without a line.
      const log = await leyyo.outputMatching(/undeclared output fields were dropped/);
      assert.match(
        log,
        /"undeclared output fields were dropped","fields":\{"key":"leyyo\.core\.dto\.output\.dropped","type":"velo\.shop\.Customer","keys":\["passwordHash"\],"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns\."\}/,
      );
      assert.doesNotMatch(nest.output, /passwordHash/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t128] a missing id is a 404 with one body shape on get, update and delete of the three entities',
    async () => {
      for (const entity of ENTITIES) {
        const requests: ShopRequest[] = [
          { method: 'GET', path: `${entity.path}/nope` },
          { method: 'PATCH', path: `${entity.path}/nope`, body: entity.change },
          { method: 'DELETE', path: `${entity.path}/nope` },
        ];
        for (const request of requests) {
          const [fromLeyyo, fromNest] = (await each([leyyo, nest], request)) as [
            ShopReply,
            ShopReply,
          ];
          assert.equal(fromLeyyo.status, 404);
          const { time, correlation, ...rest } = jsonOf(fromLeyyo);
          assert.equal(typeof time, 'number');
          assert.equal(typeof correlation, 'string');
          assert.deepEqual(rest, {
            name: 'leyyo.core.NotFoundError',
            message: 'Not Found',
            params: { entity: entity.name, id: 'nope' },
            status: 404,
          });
          assert.equal(fromNest.status, 404);
          assert.deepEqual(jsonOf(fromNest), {
            message: `${entity.name} nope not found`,
            error: 'Not Found',
            statusCode: 404,
          });
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  // The maintained fork of the community package. Its routes need a service per entity; over a
  // store that is not TypeORM the application writes that service's base itself.
  test(
    '[nvl-t133] @dataui/crud 5.3.4 runs on NestJS 12: the same validation, output and 404 for the three entities; its delete answers 200',
    async () => {
      for (const entity of ENTITIES) {
        const refused = await dataui.send({ method: 'POST', path: entity.path, body: entity.bad });
        assert.equal(refused.status, 400);
        assert.deepEqual(keysOf(refused.body), ['error', 'message', 'statusCode']);
        const missing = await dataui.send({ method: 'GET', path: `${entity.path}/nope` });
        assert.equal(missing.status, 404);
        assert.deepEqual(jsonOf(missing), {
          message: `${entity.name} nope not found`,
          error: 'Not Found',
          statusCode: 404,
        });
        for (const record of await recordsOf(dataui, entity)) {
          assert.deepEqual(keysOf(record), [...entity.fields], entity.name);
        }
        assert.deepEqual(await crudOf(dataui, entity), [200, 200, 201, 200, 200], entity.name);
      }
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the mixin as first written', () => {
  let naive: ShopApp;
  let nest: ShopApp;

  beforeAll(async () => {
    [naive, nest] = await Promise.all([apps.start('nest', 'naive.main'), apps.start('nest')]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([naive.stop(), nest.stop()]);
  });

  // The factory knows the body's class only as a value, so `design:paramtypes` says `Object` and
  // the global ValidationPipe has nothing to check; nothing at build or at start says so.
  test(
    '[nvl-t129] a Nest mixin whose bodies are typed by type parameters checks nothing: a number is stored as the email, with 201',
    async () => {
      const body = { givenName: 'Ada', email: 42 };
      const accepted = await naive.send({ method: 'POST', path: '/customers', body });
      assert.equal(accepted.status, 201);
      assert.equal(jsonOf(accepted)['email'], 42);
      const stored = await naive.send({
        method: 'GET',
        path: `/customers/${String(jsonOf(accepted)['id'])}`,
      });
      assert.equal(jsonOf(stored)['email'], 42);
      assert.doesNotMatch(naive.output, /WARN|ERROR/);

      const refused = await nest.send({ method: 'POST', path: '/customers', body });
      assert.equal(refused.status, 400);
      assert.deepEqual(jsonOf(refused)['message'], ['email must be an email']);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('a partial body', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;

  beforeAll(async () => {
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'patch-keys.main', { API_DOC_IS_SERVED: 'true' }),
      apps.start('nest', 'patch-keys.main'),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop()]);
  });

  // What the base of each side has to know for its update. Up to `@leyyo/core` 2.0.159 a Leyyo
  // input typed by a DTO class carried every declared field, the ones the request left out as
  // `undefined`, so `{ ...stored, ...input }` would wipe them. Since 2.0.160 a field left out is
  // absent: the DTO class and the `Partial<NewBike> & Id` the rule types its PATCH with both
  // carry only what was sent (and the id of the path), as the Nest body does (`PartialType`,
  // `whitelist`, `transform`).
  test(
    '[nvl-t136] the keys a PATCH handler gets for a body with one field: only the one sent on every form, a Leyyo DTO class and a Leyyo Partial type (each with the id of the path) and Nest',
    async () => {
      const body = { priceCents: 5 };
      const [fromLeyyo, fromNest] = (await each([leyyo, nest], {
        method: 'PATCH',
        path: '/patch-keys/dto/bike-1',
        body,
      })) as [ShopReply, ShopReply];
      assert.deepEqual(fromLeyyo.body, ['id', 'priceCents']);
      assert.deepEqual(fromNest.body, ['priceCents']);
      const partial = await leyyo.send({
        method: 'PATCH',
        path: '/patch-keys/partial/bike-1',
        body,
      });
      assert.deepEqual(partial.body, ['id', 'priceCents']);
    },
    TEST_TIMEOUT_MS,
  );

  // The price of the shorter form on the Leyyo side: the server checks both inputs the same; the
  // OpenAPI document describes both, the one typed by an expression with less in its body.
  test(
    '[nvl-t137] an input typed by a type expression is checked by the Leyyo server and has its parameter, a body and 422 in its OpenAPI document, as the DTO class, and the Partial part of its body names the fields',
    async () => {
      const bad = { priceCents: 'cheap' };
      for (const form of ['dto', 'partial']) {
        const refused = await leyyo.send({
          method: 'PATCH',
          path: `/patch-keys/${form}/bike-1`,
          body: bad,
        });
        assert.equal(refused.status, 422, form);
      }
      const document = jsonOf(await leyyo.send({ method: 'GET', path: '/infra/openapi.json' }));
      const paths = document['paths'] as Record<string, Record<string, Json>>;
      const ofDto = paths['/patch-keys/dto/{id}']?.['patch'] ?? {};
      const ofPartial = paths['/patch-keys/partial/{id}']?.['patch'] ?? {};
      assert.deepEqual(
        (ofDto['parameters'] as Json[]).map((p) => [p['name'], p['in']]),
        [['id', 'path']],
      );
      assert.ok(ofDto['requestBody'] !== undefined);
      assert.deepEqual(keysOf(ofDto['responses']), ['200', '422']);
      // Since @leyyo/doc-openapi 2.0.37 (doc-173) the input typed by an expression has its path
      // parameter, a body and the 422 too; the body is the whole type, so it names the id the
      // path fills. Since doc-t257 `Partial<velo.shop.NewBike>` is a schema of its own, with the
      // fields of NewBike and none of them required (up to doc-openapi 2.0.44 an empty schema).
      assert.deepEqual(ofPartial['parameters'], [
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      ]);
      const partialBody = ofPartial['requestBody'] as Json;
      assert.equal(partialBody['required'], true);
      assert.deepEqual(((partialBody['content'] as Json)['application/json'] as Json)['schema'], {
        allOf: [
          { $ref: '#/components/schemas/velo.shop.PartialNewBike' },
          { $ref: '#/components/schemas/velo.shop.Id' },
        ],
      });
      const partialSchema = ((document['components'] as Json)['schemas'] as Json)[
        'velo.shop.PartialNewBike'
      ] as Json;
      assert.deepEqual(keysOf(partialSchema['properties']).sort(), ['model', 'priceCents']);
      assert.equal(partialSchema['required'], undefined);
      assert.deepEqual(keysOf(ofPartial['responses']), ['200', '422']);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('one entity with one different rule', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;
  let plain: ShopApp;
  let dataui: ShopApp;

  beforeAll(async () => {
    [leyyo, nest, plain, dataui] = await Promise.all([
      apps.start('leyyo', 'kept.main'),
      apps.start('nest', 'kept.main'),
      apps.start('nest', 'kept-plain.main'),
      apps.start('nest', 'dataui.kept.main'),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop(), plain.stop(), dataui.stop()]);
  });

  test(
    '[nvl-t130] rentals without their delete route: Leyyo answers 405 with Allow, the Nest mixin and @dataui/crud 404; the other routes and entities stay',
    async () => {
      const request: ShopRequest = { method: 'DELETE', path: `/rentals/${RENTALS.seeded}` };
      const [fromLeyyo, fromNest, fromDataui] = (await each([leyyo, nest, dataui], request)) as [
        ShopReply,
        ShopReply,
        ShopReply,
      ];
      assert.equal(fromLeyyo.status, 405);
      assert.equal(jsonOf(fromLeyyo)['name'], 'leyyo.core.MethodNotAllowedError');
      assert.deepEqual(jsonOf(fromLeyyo)['params'], {
        method: 'DELETE',
        path: '/rentals/rental-1',
        allow: 'GET, HEAD, PATCH, OPTIONS',
      });
      const raw = await fetch(`${leyyo.url}/rentals/${RENTALS.seeded}`, { method: 'DELETE' });
      assert.equal(raw.headers.get('allow'), 'GET, HEAD, PATCH, OPTIONS');
      for (const reply of [fromNest, fromDataui]) {
        assert.equal(reply.status, 404);
        assert.deepEqual(jsonOf(reply), {
          message: 'Cannot DELETE /rentals/rental-1',
          error: 'Not Found',
          statusCode: 404,
        });
      }
      for (const app of [leyyo, nest, dataui]) {
        const still = await app.send({ method: 'GET', path: `/rentals/${RENTALS.seeded}` });
        assert.equal(still.status, 200);
        const changed = await app.send({
          method: 'PATCH',
          path: `/rentals/${RENTALS.seeded}`,
          body: RENTALS.change,
        });
        assert.equal(changed.status, 200);
        const bike = await app.send({ method: 'DELETE', path: '/bikes/bike-2' });
        assert.equal(bike.status, app === dataui ? 200 : 204);
      }
    },
    TEST_TIMEOUT_MS,
  );

  // An override that only changes the body of the handler. On TC39 decorators the rule's route,
  // input and output belong to the member name and the override keeps them; a Nest override is a
  // new function without the metadata the mixin's method carries.
  test(
    '[nvl-t131] a handler of the base overridden as plain TypeScript: Leyyo keeps the route and its checks, the Nest route is gone (404) until its decorators are repeated',
    async () => {
      const body = { givenName: 'Ada', email: 'ADA@Mail.Example' };
      const request: ShopRequest = { method: 'POST', path: '/customers', body };
      const [fromLeyyo, fromNest, fromPlain] = (await each([leyyo, nest, plain], request)) as [
        ShopReply,
        ShopReply,
        ShopReply,
      ];
      assert.equal(fromLeyyo.status, 201);
      assert.equal(jsonOf(fromLeyyo)['email'], 'ada@mail.example');
      assert.deepEqual(keysOf(fromLeyyo.body), ['email', 'givenName', 'id']);
      assert.equal(fromNest.status, 201);
      assert.equal(jsonOf(fromNest)['email'], 'ada@mail.example');

      assert.equal(fromPlain.status, 404);
      assert.deepEqual(jsonOf(fromPlain), {
        message: 'Cannot POST /customers',
        error: 'Not Found',
        statusCode: 404,
      });
      // Nothing warns: the start log maps the four routes that are left and ends as usual.
      assert.doesNotMatch(plain.output, /Mapped \{\/customers, POST\}/);
      assert.match(plain.output, /Mapped \{\/customers, GET\}/);
      assert.match(plain.output, /Nest application successfully started/);
      assert.doesNotMatch(plain.output, /WARN|ERROR/);

      // The overridden handlers still check their input on both sides.
      const bad = { givenName: 'Ada', email: 42 };
      const [badLeyyo, badNest] = (await each([leyyo, nest], {
        method: 'POST',
        path: '/customers',
        body: bad,
      })) as [ShopReply, ShopReply];
      assert.equal(badLeyyo.status, 422);
      assert.equal(badNest.status, 400);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('a second base stacked on the first', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;

  beforeAll(async () => {
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'stacked.main'),
      apps.start('nest', 'stacked.main'),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop()]);
  });

  // `rules(Crud(...), Counted(...))` on Leyyo, `CountedController(CrudController(...))` on Nest:
  // both give the controller the five routes and `GET /bikes/count`, and both answer it. Leyyo
  // mounts the six routes and its router sorts a fixed part before a parameter, so `/bikes/count`
  // is found before `/bikes/:id` (since `@leyyo/server` 2.0.69; up to 2.0.68 it answered the
  // route as `/bikes/:id`, a 404 for the bike `count`). Nest registers the routes of the outer
  // mixin first, so Express reaches `count` before `:id`.
  test(
    '[nvl-t138] two bases on one controller: both keep the five routes and both serve GET /bikes/count',
    async () => {
      for (const app of [leyyo, nest]) {
        const one = await app.send({ method: 'GET', path: '/bikes/bike-1' });
        assert.equal(one.status, 200);
        const created = await app.send({
          method: 'POST',
          path: '/bikes',
          body: { model: 'volthra-vos', priceCents: 429_900 },
        });
        assert.equal(created.status, 201);
      }
      const fromNest = await nest.send({ method: 'GET', path: '/bikes/count' });
      assert.equal(fromNest.status, 200);
      assert.equal(Number(fromNest.body), 3);

      assert.match(
        leyyo.output,
        /"http server listening","fields":\{"provider":"node","port":\d+,"routes":6\}/,
      );
      const fromLeyyo = await leyyo.send({ method: 'GET', path: '/bikes/count' });
      assert.equal(fromLeyyo.status, 200);
      assert.equal(Number(fromLeyyo.body), 3);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('@nestjsx/crud on NestJS 12', () => {
  let nestjsx: ShopApp;

  beforeAll(async () => {
    nestjsx = await apps.start('nest', 'nestjsx.main');
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await nestjsx.stop();
  });

  // The package (5.0.0-alpha.3 of 2022, its last release) installs and starts. It reads
  // `CUSTOM_ROUTE_AGRS_METADATA` of `@nestjs/common/constants`, a name NestJS has since corrected
  // to `CUSTOM_ROUTE_ARGS_METADATA`, so the parsed request never reaches a handler: every route
  // that reads it (here the three with `:id`) fails.
  test(
    '[nvl-t132] @nestjsx/crud 5.0.0-alpha.3 installs and starts on NestJS 12; list and create answer, every route with an id is a 500',
    async () => {
      assert.match(nestjsx.output, /Mapped \{\/rentals\/:id, DELETE\}/);
      assert.match(nestjsx.output, /Nest application successfully started/);
      for (const entity of ENTITIES) {
        const list = await nestjsx.send({ method: 'GET', path: entity.path });
        assert.equal(list.status, 200);
        const created = await nestjsx.send({
          method: 'POST',
          path: entity.path,
          body: entity.good,
        });
        assert.equal(created.status, 201);
        const refused = await nestjsx.send({ method: 'POST', path: entity.path, body: entity.bad });
        assert.equal(refused.status, 400);
        const requests: ShopRequest[] = [
          { method: 'GET', path: `${entity.path}/${entity.seeded}` },
          { method: 'PATCH', path: `${entity.path}/${entity.seeded}`, body: entity.change },
          { method: 'DELETE', path: `${entity.path}/${entity.seeded}` },
        ];
        for (const request of requests) {
          const reply = await nestjsx.send(request);
          assert.equal(reply.status, 500, `${request.method} ${request.path}`);
          assert.deepEqual(jsonOf(reply), { statusCode: 500, message: 'Internal server error' });
        }
      }
      const log = await nestjsx.outputMatching(/Cannot read properties of null/);
      assert.match(log, /TypeError: Cannot read properties of null \(reading 'parsed'\)/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the routes as each side lists them', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;

  beforeAll(async () => {
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'openapi.main', { API_DOC_IS_SERVED: 'true' }),
      apps.start('nest', 'openapi.main'),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop()]);
  });

  /** `METHOD path` of every operation of an OpenAPI document. */
  const operationsOf = (document: Json): Map<string, Json> => {
    const found = new Map<string, Json>();
    for (const [path, methods] of Object.entries(document['paths'] as Record<string, Json>)) {
      for (const [method, operation] of Object.entries(methods)) {
        found.set(`${method.toUpperCase()} ${path}`, operation as Json);
      }
    }
    return found;
  };

  const schemaOf = (holder: unknown): unknown =>
    (
      ((holder as Json | undefined)?.['content'] as Json | undefined)?.['application/json'] as
        Json | undefined
    )?.['schema'];

  const EXPECTED = ENTITIES.flatMap((e) => [
    `GET ${e.path}`,
    `POST ${e.path}`,
    `GET ${e.path}/{id}`,
    `PATCH ${e.path}/{id}`,
    `DELETE ${e.path}/{id}`,
  ]).sort();

  // Neither side writes anything for the document beyond attaching it: no doc decorator in the
  // base, none on a DTO. The Nest application is built with tsc as the rest of this repository,
  // so without the CLI plugin of `nest build`.
  test(
    '[nvl-t134] the OpenAPI document with no hand work: both list the 15 routes; Leyyo types every answer and the POST body per entity, and the PATCH body with its fields and the id, @nestjs/swagger none',
    async () => {
      const fromLeyyo = jsonOf(await leyyo.send({ method: 'GET', path: '/infra/openapi.json' }));
      const fromNest = jsonOf(await nest.send({ method: 'GET', path: '/docs-json' }));
      const leyyoOps = operationsOf(fromLeyyo);
      const nestOps = operationsOf(fromNest);
      assert.deepEqual([...leyyoOps.keys()].sort(), EXPECTED);
      assert.deepEqual([...nestOps.keys()].sort(), EXPECTED);

      const leyyoSchemas = (fromLeyyo['components'] as Json)['schemas'] as Json;
      for (const entity of ENTITIES) {
        const name = `velo.shop.${entity.name[0]?.toUpperCase() ?? ''}${entity.name.slice(1)}`;
        const ref = { $ref: `#/components/schemas/${name}` };
        const answers = (key: string): Json => leyyoOps.get(key)?.['responses'] as Json;
        assert.deepEqual(schemaOf(answers(`GET ${entity.path}`)['200']), {
          type: 'array',
          items: ref,
        });
        assert.deepEqual(schemaOf(answers(`GET ${entity.path}/{id}`)['200']), ref);
        assert.deepEqual(schemaOf(answers(`POST ${entity.path}`)['201']), ref);
        assert.deepEqual(schemaOf(answers(`PATCH ${entity.path}/{id}`)['200']), ref);
        assert.deepEqual(schemaOf(answers(`GET ${entity.path}/{id}`)['404']), {
          $ref: '#/components/schemas/leyyo.core.NotFoundError',
        });
        assert.deepEqual(schemaOf(answers(`POST ${entity.path}`)['422']), {
          $ref: '#/components/schemas/leyyo.core.ValidationError',
        });
        assert.deepEqual(keysOf((leyyoSchemas[name] as Json)['properties']), [...entity.fields]);
        // Since @leyyo/doc-openapi 2.0.37 a body that is the whole input class is a $ref to its
        // component (doc-t227); the component holds the required fields.
        const newName = name.replace('velo.shop.', 'velo.shop.New');
        assert.deepEqual(schemaOf(leyyoOps.get(`POST ${entity.path}`)?.['requestBody']), {
          $ref: `#/components/schemas/${newName}`,
        });
        assert.deepEqual(
          [...((leyyoSchemas[newName] as Json)['required'] as string[])].sort(),
          entity.fields.filter((f) => f !== 'id'),
        );
        // The rule types its PATCH by a type expression (`Partial<New...> & Id`): since
        // @leyyo/doc-openapi 2.0.37 (doc-173) the document has its parameter, a body and the 422;
        // since doc-t257 the Partial part is a schema with the fields, none required (nvl-t137).
        const patch = leyyoOps.get(`PATCH ${entity.path}/{id}`) ?? {};
        assert.deepEqual(patch['parameters'], [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ]);
        const partialName = newName.replace('velo.shop.', 'velo.shop.Partial');
        assert.deepEqual(schemaOf(patch['requestBody']), {
          allOf: [
            { $ref: `#/components/schemas/${partialName}` },
            { $ref: '#/components/schemas/velo.shop.Id' },
          ],
        });
        const partialSchema = leyyoSchemas[partialName] as Json;
        assert.deepEqual(
          keysOf(partialSchema['properties']).sort(),
          entity.fields.filter((f) => f !== 'id'),
        );
        assert.equal(partialSchema['required'], undefined);
        assert.deepEqual(keysOf(patch['responses']), ['200', '404', '422']);

        for (const key of [`POST ${entity.path}`, `PATCH ${entity.path}/{id}`]) {
          assert.equal(nestOps.get(key)?.['requestBody'], undefined, key);
        }
        for (const [key, operation] of nestOps) {
          for (const answer of Object.values(operation['responses'] as Json)) {
            assert.equal(schemaOf(answer), undefined, key);
          }
        }
      }
      assert.deepEqual((fromNest['components'] as Json)['schemas'], {});
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1138] the route list at start on a developer machine (NODE_ENV=development, which `npm run dev` of `leyyo new` runs in): Leyyo logs a line per route too, 15 in all; under the suites (NODE_ENV=test) and on a deployed service only the count',
    async () => {
      const dev = await apps.start('leyyo', 'main', { NODE_ENV: 'development' });
      onTestFinished(() => dev.stop());
      const lines = dev.output
        .split('\n')
        .filter((l) => l.startsWith('{'))
        .map((l) => JSON.parse(l) as { message?: string; fields?: Record<string, unknown> });
      const routes = lines
        .filter((l) => l.message === 'route')
        .map(
          (l) =>
            `${String(l.fields?.['method'])} ${String(l.fields?.['path']).replace(':id', '{id}')}`,
        );
      assert.deepEqual(routes.sort(), EXPECTED);
      assert.equal(
        lines.find((l) => l.message === 'http server listening')?.fields?.['routes'],
        15,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t135] the route list at start: Nest logs a line per route of the mixin, 15 in all; Leyyo logs none (only the advice of a plain-array list, once per list route), and its build manifest lists the five routes of the rule for each of the three controllers, typed with the rule's own expressions",
    async () => {
      const mapped = [...nest.output.matchAll(/Mapped \{(\S+), (\w+)\} route/g)].map(
        (m) => `${String(m[2])} ${String(m[1]).replace(':id', '{id}')}`,
      );
      assert.deepEqual(mapped.sort(), EXPECTED);
      // Since `@leyyo/server` of 2026-12-24 a list route that answers a plain array is named once at
      // the start, as advice to answer `{ items, pagination }`; the rows answer plain arrays, as
      // NestJS does. No other line names a route.
      const lines = leyyo.output.split('\n');
      const isListAdvice = (l: string): boolean =>
        l.includes('"code":"leyyo.server.route.output.list"');
      assert.deepEqual(
        lines
          .filter(isListAdvice)
          .map(
            (l) => (JSON.parse(l) as { error: { params: { route: string } } }).error.params.route,
          )
          .sort(),
        ['GET /bikes', 'GET /customers', 'GET /rentals'],
      );
      assert.doesNotMatch(
        lines.filter((l) => !isListAdvice(l)).join('\n'),
        /\/rentals|\/bikes|\/customers/,
      );

      const manifest = JSON.parse(
        await readFile(`${apps.folderOf('leyyo')}/dist/leyyo.manifest.json`, 'utf8'),
      ) as {
        entries: {
          kind: string;
          name: string;
          file: string;
          routes?: { verb: string; path: string; output?: string }[];
        }[];
      };
      const controllerOf = (file: string) =>
        manifest.entries.find((e) => e.kind === 'controller' && e.file === file);
      const routesOf = (file: string): number | undefined => controllerOf(file)?.routes?.length;
      // Since `@leyyo/cli-manifest` of 2026-12-24 the routes of the rule are listed for each
      // controller on it; their types are the rule's own expressions, not the DTOs of the area.
      for (const area of ['bikes', 'customers', 'rentals']) {
        assert.deepEqual(
          controllerOf(`src/${area}/${area}.controller.ts`)?.routes?.map(
            (r) => `${r.verb} ${r.path}`,
          ),
          [
            `GET /${area}`,
            `GET /${area}/:id`,
            `POST /${area}`,
            `PATCH /${area}/:id`,
            `DELETE /${area}/:id`,
          ],
        );
      }
      assert.equal(
        controllerOf('src/bikes/bikes.controller.ts')?.routes?.[0]?.output,
        'arrayType(toNode(o.dto))',
      );
      // A controller written by hand in the same build has its routes there.
      assert.equal(routesOf('src/patch-keys/patch-keys.controller.ts'), 2);
      assert.ok(manifest.entries.some((e) => e.kind === 'rule' && e.name === 'Crud'));
    },
    TEST_TIMEOUT_MS,
  );
});
