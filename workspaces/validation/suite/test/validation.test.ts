// Input validation, side by side: every scenario sends the same request to the NestJS application
// (the documented default: a global `ValidationPipe({ whitelist: true, transform: true })` and
// nothing more) and to the Leyyo application, both started from their build as `npm start`
// starts them, and asserts what each really answers. Where Nest does not show a reported pitfall
// on its current major, the test records what it does instead.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { veloModels, veloPeople } from '@leyyo/test-velo';
import type { ShopApp, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;

/** A model of the Velo dictionary, as the shop's bikes use it. */
const modelOf = (id: string): string => {
  const model = veloModels.find((m) => m.id === id);
  assert.ok(model !== undefined, `${id} is a model of the Velo dictionary`);
  return model.id;
};

/** A customer of the Velo dictionary; the shops know it by this id. */
const customerOf = (id: string): string => {
  const person = veloPeople.find((p) => p.id === id);
  assert.ok(person !== undefined && !person.isStaff, `${id} is a customer of Velo`);
  return person.id;
};

const ZOFIA = customerOf('zofia-wojcik');
const JURGEN = customerOf('jurgen-weissenborn');
const RONDINE = 'bike-000001';
const REIGER = 'bike-000003';

let leyyo: ShopApp;
let nest: ShopApp;

/** The same request to both applications. */
const both = async (request: ShopRequest): Promise<{ leyyo: ShopReply; nest: ShopReply }> => {
  const [fromLeyyo, fromNest] = await Promise.all([leyyo.send(request), nest.send(request)]);
  return { leyyo: fromLeyyo, nest: fromNest };
};

const jsonOf = (reply: ShopReply): Json => reply.body as Json;
const listOf = (reply: ShopReply): Json[] => reply.body as Json[];

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

describe('the same shop on both frameworks', () => {
  test(
    '[samples-t1] a valid request answers the same on both',
    async () => {
      const bike = await both({ method: 'GET', path: `/bikes/${RONDINE}` });
      assert.equal(bike.leyyo.status, 200);
      assert.deepEqual(bike.nest.body, bike.leyyo.body);
      assert.equal(jsonOf(bike.leyyo)['model'], modelOf('corvelli-rondine'));
      const order = await both({
        method: 'POST',
        path: '/orders',
        body: { customerId: ZOFIA, lines: [{ bikeId: RONDINE, quantity: 2 }] },
      });
      assert.equal(order.leyyo.status, 201);
      assert.equal(order.nest.status, 201);
      assert.equal(jsonOf(order.leyyo)['totalCents'], 499_800);
      assert.equal(jsonOf(order.nest)['totalCents'], 499_800);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('input', () => {
  // A6. The Stack Overflow question on validating nested objects with class-validator (~193k views):
  // the lines are typed `OrderLineDto[]` and that class has rules, but without @ValidateNested()
  // and @Type(() => OrderLineDto) nothing checks them, and nothing says so.
  test(
    '[samples-t2] A6 a line of an order with a wrong quantity: Nest places it, Leyyo answers 422 at the line',
    async () => {
      const reply = await both({
        method: 'POST',
        path: '/orders',
        body: { customerId: ZOFIA, lines: [{ bikeId: RONDINE, quantity: 'many' }] },
      });
      // Nest: the order is placed; the total is NaN, which JSON writes as null.
      assert.equal(reply.nest.status, 201);
      assert.deepEqual(jsonOf(reply.nest)['lines'], [{ bikeId: RONDINE, quantity: 'many' }]);
      assert.equal(jsonOf(reply.nest)['totalCents'], null);
      // Leyyo: a DTO inside a DTO is checked with nothing more to write, at its path.
      assert.equal(reply.leyyo.status, 422);
      const items = jsonOf(reply.leyyo)['items'] as Json[];
      assert.deepEqual(
        items.map((i) => (i['params'] as Json)['path']),
        ['$.lines[0].quantity'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // A7. The Stack Overflow questions on a boolean that is always true (`?active=false`) and the
  // class-transformer issues on `@Type(() => Boolean)`: the usual fix for a query boolean turns
  // the text "false" into `Boolean('false')`, which is true.
  test(
    '[samples-t3] A7 ?inStock=false with @Type(() => Boolean): Nest filters for true, Leyyo for false',
    async () => {
      const reply = await both({ method: 'GET', path: '/bikes?inStock=false' });
      assert.equal(reply.nest.status, 200);
      assert.deepEqual(
        listOf(reply.nest).map((b) => b['inStock']),
        [true, true],
      );
      assert.equal(reply.leyyo.status, 200);
      assert.deepEqual(
        listOf(reply.leyyo).map((b) => b['inStock']),
        [false, false],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // A7, the other half: without a conversion (no @Type, no global enableImplicitConversion, as
  // the default setup leaves it) Nest does not flip the value; it refuses the text "false".
  test(
    '[samples-t4] A7 ?isElectric=false without a conversion: Nest answers 400, Leyyo filters',
    async () => {
      const reply = await both({ method: 'GET', path: '/bikes?isElectric=false' });
      assert.equal(reply.nest.status, 400);
      assert.deepEqual(jsonOf(reply.nest)['message'], ['isElectric must be a boolean value']);
      assert.equal(reply.leyyo.status, 200);
      assert.deepEqual(
        listOf(reply.leyyo).map((b) => b['isElectric']),
        [false, false],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // A8. class-validator issues on @IsOptional letting null through: the field is typed
  // `string | undefined`, @IsOptional() skips every rule for null too, so the handler gets a null
  // the type says cannot be there.
  test(
    '[samples-t5] A8 an optional nickname sent as null: Nest stores null, Leyyo reads no value',
    async () => {
      const reply = await both({
        method: 'PATCH',
        path: `/customers/${ZOFIA}`,
        body: { nickname: null },
      });
      assert.equal(reply.nest.status, 200);
      assert.equal(jsonOf(reply.nest)['nickname'], null);
      // Leyyo: `string | undefined` takes null as "not sent"; a field that may be cleared is
      // declared `string | null`.
      assert.equal(reply.leyyo.status, 200);
      assert.equal(jsonOf(reply.leyyo)['nickname'], 'Zosia');
    },
    TEST_TIMEOUT_MS,
  );

  // A9. The whitelist surprises of ValidationPipe. With `whitelist: true` Nest drops a field the
  // DTO does not know, silently, as Leyyo does by default: the mass assignment of `isAdmin` is
  // stopped on both. Nest shows no pitfall here.
  test(
    '[samples-t6] A9 a sign-up with isAdmin: both drop the field, so both keep isAdmin false',
    async () => {
      const reply = await both({
        method: 'POST',
        path: '/customers',
        body: {
          givenName: 'Ana',
          familyName: 'Souza',
          email: 'ana.souza@mail.example',
          password: 'pw-123456',
          isAdmin: true,
        },
      });
      assert.equal(reply.nest.status, 201);
      assert.equal(jsonOf(reply.nest)['isAdmin'], false);
      assert.equal(reply.leyyo.status, 201);
      assert.equal(jsonOf(reply.leyyo)['isAdmin'], false);
    },
    TEST_TIMEOUT_MS,
  );

  // A9, the reject mode: Nest refuses unknown fields only with `forbidNonWhitelisted`, an option
  // of the pipe (global, or a pipe per route); Leyyo sets it per DTO, `@Dto({ extra: 'reject' })`.
  test(
    '[samples-t7] A9 a review that claims isVerified: Nest drops it silently, Leyyo refuses it per DTO',
    async () => {
      const reply = await both({
        method: 'POST',
        path: '/reviews',
        body: { bikeId: REIGER, rating: 5, text: 'Climbs like a lift', isVerified: true },
      });
      assert.equal(reply.nest.status, 201);
      assert.equal(jsonOf(reply.nest)['isVerified'], false);
      assert.equal(reply.leyyo.status, 422);
      const items = jsonOf(reply.leyyo)['items'] as Json[];
      assert.deepEqual(
        items.map((i) => [(i['params'] as Json)['path'], (i['params'] as Json)['reason']]),
        [['$.isVerified', 'unknown field']],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // C1. A body that is no object (an array, null, a string) to a DTO whose fields are all
  // optional. Nest refuses it: class-validator ("object is expected") and the strict JSON parser
  // of Express. Leyyo read it as `{}` and answered 200 up to @leyyo/server 2.0.36 (todo
  // server-366); since 2.0.37 it answers one 422 at `$`.
  test(
    '[samples-t8] C1 a body that is no object to an all-optional DTO: Nest answers 400, Leyyo one 422 at $',
    async () => {
      for (const body of [[], null, 'x']) {
        const reply = await both({ method: 'PATCH', path: `/customers/${JURGEN}`, body });
        assert.equal(reply.nest.status, 400, JSON.stringify(body));
        assert.equal(reply.leyyo.status, 422, JSON.stringify(body));
        const items = jsonOf(reply.leyyo)['items'] as Json[];
        assert.deepEqual(
          items.map((i) => [i['name'], (i['params'] as Json)['path']]),
          [['leyyo.core.TypeMismatchError', '$']],
          JSON.stringify(body),
        );
      }
    },
    TEST_TIMEOUT_MS,
  );
});

// A7 written as documented (nvl-1066): the validation chapter converts a query boolean either by
// the primitive conversion of the global `ValidationPipe` with `transform: true`, for a parameter
// typed `boolean`, or with `ParseBoolPipe` (`application/validation.md`, "Auto-transformation"
// and "Explicit conversion"). `@Type(() => Boolean)` of samples-t3 is not in the documentation;
// that row is kept as "first written".
describe('A7, NestJS as documented', () => {
  let documented: ShopApp;

  beforeAll(async () => {
    documented = await apps.start('nest', 'documented.main');
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await documented.stop();
  });

  test(
    '[nvl-t1099] A7 ?inStock=false by the primitive conversion of the ValidationPipe: Nest filters for false, as Leyyo does',
    async () => {
      const reply = await documented.send({ method: 'GET', path: '/bikes?inStock=false' });
      assert.equal(reply.status, 200);
      assert.deepEqual(
        listOf(reply).map((b) => b['inStock']),
        [false, false],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1100] A7 ?isElectric=false with ParseBoolPipe: Nest filters for false, as Leyyo does',
    async () => {
      const reply = await documented.send({ method: 'GET', path: '/bikes?isElectric=false' });
      assert.equal(reply.status, 200);
      assert.deepEqual(
        listOf(reply).map((b) => b['isElectric']),
        [false, false],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // The global `ValidationPipe` runs before the pipe of the parameter, and with `transform: true`
  // its primitive conversion has already made `false` of any text but "true" by the time
  // `ParseBoolPipe` sees the value; the chapter offers `ParseBoolPipe` for a setup without
  // auto-transformation.
  test(
    '[nvl-t1101] A7 a text that is no boolean (?inStock=maybe, ?isElectric=maybe): both documented ways read it as false next to the global transform, Leyyo answers 422',
    async () => {
      for (const [field, path] of [
        ['inStock', '/bikes?inStock=maybe'],
        ['isElectric', '/bikes?isElectric=maybe'],
      ] as const) {
        const reply = await documented.send({ method: 'GET', path });
        assert.equal(reply.status, 200, path);
        assert.deepEqual(
          listOf(reply).map((b) => b[field]),
          [false, false],
          path,
        );
        const fromLeyyo = await leyyo.send({ method: 'GET', path });
        assert.equal(fromLeyyo.status, 422, path);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
