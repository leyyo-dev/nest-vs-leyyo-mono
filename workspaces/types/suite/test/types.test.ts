// Generics and interfaces as DTOs, side by side: every scenario sends the same request to the
// Leyyo application, to the NestJS application as its documentation writes it (class-validator,
// class-transformer, `@nestjs/swagger`) and to the same NestJS routes written with typia and nestia
// (the community row, built by `ttsc`), all started from their build, and asserts what each really
// answers. No speed is measured here.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import type { ShopApp, ShopReply, ShopRequest } from '@leyyo/vs-nest-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;
const run = promisify(execFile);

let leyyo: ShopApp;
let nest: ShopApp;
let typia: ShopApp;
/** The Standard Schema row: zod schemas on the route (NestJS 12). */
let zod: ShopApp;

/** The same request to the three applications. */
const all = async (
  request: ShopRequest,
): Promise<{ leyyo: ShopReply; nest: ShopReply; typia: ShopReply }> => {
  const [fromLeyyo, fromNest, fromTypia] = await Promise.all([
    leyyo.send(request),
    nest.send(request),
    typia.send(request),
  ]);
  return { leyyo: fromLeyyo, nest: fromNest, typia: fromTypia };
};

const post = (path: string, body: unknown): ShopRequest => ({ method: 'POST', path, body });
const get = (path: string): ShopRequest => ({ method: 'GET', path });
const jsonOf = (reply: ShopReply): Json => reply.body as Json;
const at = (value: unknown, ...path: (string | number)[]): unknown =>
  path.reduce<unknown>(
    (v, key) => (v as Record<string | number, unknown> | undefined)?.[key],
    value,
  );

/** The items of an error body of Leyyo, as `path: message` lines. */
const problemsOf = (reply: ShopReply): string[] =>
  (jsonOf(reply)['items'] as Json[]).map((i) => String(i['message'])).sort();
/** The messages of a 400 of the `ValidationPipe`. */
const messagesOf = (reply: ShopReply): string[] => jsonOf(reply)['message'] as string[];
/** The errors of a 400 of nestia's `@TypedBody`. */
const errorsOf = (reply: ShopReply): Json[] => jsonOf(reply)['errors'] as Json[];
/** The keys of the items of a page, sorted and without repeats. */
const itemKeysOf = (reply: ShopReply): string[] =>
  [...new Set((jsonOf(reply)['items'] as Json[]).flatMap((i) => Object.keys(i)))].sort();
/** The OpenAPI document an application serves. */
const documentOf = async (app: ShopApp, path: string): Promise<Json> => {
  const reply = await app.send(get(path));
  assert.equal(reply.status, 200);
  return jsonOf(reply);
};

const PAGINATION = { limit: 20, offset: 0, total: 3 };
const GOOD_ITEM = { id: 'bike-000101', name: 'Reiger', gears: 9, priceCents: 229_900 };
const BAD_ITEM = { id: 'bike-000102', name: 'Vos', gears: 'many', priceCents: 429_900 };
const LAST_ITEM = { id: 'bike-000103', name: 'Birk', gears: 7, priceCents: 79_900 };
const LISTING = {
  email: 'zofia.wojcik@mail.example',
  name: '  Old Rondine ',
  gears: 22,
  priceCents: 90_000,
};
/** The same listing with no space at the ends of its name. */
const TRIMMED_LISTING = { ...LISTING, name: 'Old Rondine' };

beforeAll(async () => {
  [leyyo, nest, typia, zod] = await Promise.all([
    apps.start('leyyo', 'main', { API_DOC_IS_SERVED: 'true' }),
    apps.start('nest'),
    apps.start('nest', 'ttsc/typia.main'),
    apps.start('nest', 'zod.main'),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop(), typia.stop(), zod.stop()]);
});

describe('a generic page as the body of a route', () => {
  test(
    '[nvl-t185] a page of good bikes is imported the same on every row',
    async () => {
      const page = { items: [GOOD_ITEM, LAST_ITEM], pagination: { ...PAGINATION, total: 2 } };
      const replies = await all(post('/bikes/import', page));
      const receipt = { imported: 2, names: ['Reiger', 'Birk'], extraKeys: [] };
      for (const reply of [replies.leyyo, replies.nest, replies.typia]) {
        assert.equal(reply.status, 201);
        assert.deepEqual(reply.body, receipt);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t186] one bad item among good ones is refused at its own path on every row',
    async () => {
      const page = { items: [GOOD_ITEM, BAD_ITEM, LAST_ITEM], pagination: PAGINATION };
      const replies = await all(post('/bikes/import', page));
      // Leyyo: the type argument of the use is walked item by item.
      assert.equal(replies.leyyo.status, 422);
      assert.equal(jsonOf(replies.leyyo)['name'], 'leyyo.core.ValidationError');
      assert.deepEqual(jsonOf(replies.leyyo)['params'], {
        type: 'leyyo.http.HttpList<velo.shop.Bike>',
      });
      assert.deepEqual(problemsOf(replies.leyyo), [
        'Expected leyyo.core.Integer at $.items[1].gears, got string',
      ]);
      // NestJS, the mixin factory with @ValidateNested({ each: true }) and @Type(() => ItemDto).
      assert.equal(replies.nest.status, 400);
      assert.deepEqual(messagesOf(replies.nest), [
        'items.1.gears must not be greater than 30',
        'items.1.gears must not be less than 1',
        'items.1.gears must be an integer number',
      ]);
      // typia and nestia: the check is compiled from Page<Bike>.
      assert.equal(replies.typia.status, 400);
      assert.deepEqual(errorsOf(replies.typia), [
        {
          path: '$input.items[1].gears',
          expected: '(number & Type<"uint32"> & Minimum<1> & Maximum<30>)',
          value: 'many',
        },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t187] NestJS with the page as one generic class: the bad item passes and every item reaches the handler empty',
    async () => {
      const page = { items: [GOOD_ITEM, BAD_ITEM, LAST_ITEM], pagination: PAGINATION };
      const reply = await nest.send(post('/bikes/import-generic', page));
      // @ValidateNested({ each: true }) with no @Type: the items stay plain objects, no rule of
      // BikeDto runs, and `whitelist` strips every key of them since none is decorated.
      assert.equal(reply.status, 201);
      assert.deepEqual(reply.body, { imported: 3, names: [null, null, null], extraKeys: [] });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t188] a key no item declares: dropped by Leyyo and by the ValidationPipe, handed to the handler by nestia',
    async () => {
      const page = {
        items: [{ ...GOOD_ITEM, costCents: 1 }],
        pagination: { ...PAGINATION, total: 1 },
      };
      const replies = await all(post('/bikes/import', page));
      assert.deepEqual(at(replies.leyyo.body, 'extraKeys'), []);
      assert.deepEqual(at(replies.nest.body, 'extraKeys'), []);
      assert.deepEqual(at(replies.typia.body, 'extraKeys'), ['costCents']);
      const log = await leyyo.outputMatching(/undeclared input fields were dropped/);
      assert.match(log, /"undeclared input fields were dropped".*"type":"velo\.shop\.Bike"/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('a generic page as the answer of a route', () => {
  test(
    '[nvl-t189] a handler returns stock records: Leyyo and nestia answer the declared fields of each item, NestJS all of them',
    async () => {
      const bikes = await all(get('/bikes'));
      const customers = await all(get('/customers'));
      const bike = ['gears', 'id', 'name', 'priceCents'];
      const customer = ['email', 'id', 'name'];
      assert.deepEqual(itemKeysOf(bikes.leyyo), bike);
      assert.deepEqual(itemKeysOf(customers.leyyo), customer);
      assert.deepEqual(itemKeysOf(bikes.typia), bike);
      assert.deepEqual(itemKeysOf(customers.typia), customer);
      assert.deepEqual(bikes.typia.body, bikes.leyyo.body);
      // The documented default: what the handler returns is what the client gets.
      assert.deepEqual(itemKeysOf(bikes.nest), [...bike, 'costCents'].sort());
      assert.deepEqual(itemKeysOf(customers.nest), [...customer, 'passwordHash'].sort());
      assert.equal(at(customers.nest.body, 'items', 0, 'passwordHash'), 'sha256:5d2f0c');
      const log = await leyyo.outputMatching(/"keys":\["passwordHash"\]/);
      assert.match(log, /"undeclared output fields were dropped".*"keys":\["costCents"\]/);
      assert.match(log, /"undeclared output fields were dropped".*"keys":\["passwordHash"\]/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t190] NestJS with ClassSerializerInterceptor: the page class alone still answers costCents, excludeExtraneousValues with @Expose on every field does not',
    async () => {
      const typed = await nest.send(get('/bikes/serialized'));
      assert.equal(typed.status, 200);
      assert.equal(at(typed.body, 'items', 0, 'costCents'), 161_000);
      const exposed = await nest.send(get('/bikes/exposed'));
      assert.equal(exposed.status, 200);
      assert.deepEqual(itemKeysOf(exposed), ['gears', 'id', 'name', 'priceCents']);
      assert.deepEqual(exposed.body, (await leyyo.send(get('/bikes'))).body);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('a generic page in the OpenAPI document', () => {
  test(
    '[nvl-t191] Leyyo: one schema per use, named by its type arguments, the items typed',
    async () => {
      const document = await documentOf(leyyo, '/infra/openapi.json');
      const schemaOf = (path: string): unknown =>
        at(
          document,
          'paths',
          path,
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        );
      assert.deepEqual(schemaOf('/bikes'), {
        $ref: '#/components/schemas/leyyo.http.HttpList_velo.shop.Bike',
      });
      assert.deepEqual(schemaOf('/customers'), {
        $ref: '#/components/schemas/leyyo.http.HttpList_velo.shop.Customer',
      });
      const schemas = at(document, 'components', 'schemas') as Json;
      assert.deepEqual(at(schemas, 'leyyo.http.HttpList_velo.shop.Bike', 'properties'), {
        items: { type: 'array', items: { $ref: '#/components/schemas/velo.shop.Bike' } },
        pagination: { $ref: '#/components/schemas/leyyo.http.HttpPagination' },
        // HttpList's own optional field: the actions on the list itself.
        actions: { type: 'array', items: { type: 'string', minLength: 1 } },
      });
      assert.deepEqual(
        at(schemas, 'leyyo.http.HttpList_velo.shop.Customer', 'properties', 'items'),
        {
          type: 'array',
          items: { $ref: '#/components/schemas/velo.shop.Customer' },
        },
      );
      // The limits of the field come from its one declaration.
      assert.deepEqual(at(schemas, 'velo.shop.Bike', 'properties', 'gears'), {
        type: 'integer',
        minimum: 1,
        maximum: 30,
      });
      // The body of the import is the same page, written in place.
      assert.deepEqual(
        at(
          document,
          'paths',
          '/bikes/import',
          'post',
          'requestBody',
          'content',
          'application/json',
          'schema',
          'properties',
          'items',
        ),
        { type: 'array', items: { $ref: '#/components/schemas/velo.shop.Bike' } },
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t192] NestJS, a named class per item type from the factory: two schemas, the items typed',
    async () => {
      const document = await documentOf(nest, '/docs-json');
      const schemaOf = (path: string): unknown =>
        at(
          document,
          'paths',
          path,
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        );
      assert.deepEqual(schemaOf('/bikes'), { $ref: '#/components/schemas/BikePageDto' });
      assert.deepEqual(schemaOf('/customers'), { $ref: '#/components/schemas/CustomerPageDto' });
      const schemas = at(document, 'components', 'schemas') as Json;
      assert.deepEqual(at(schemas, 'BikePageDto', 'properties'), {
        items: { type: 'array', items: { $ref: '#/components/schemas/BikeDto' } },
        pagination: { $ref: '#/components/schemas/PaginationDto' },
      });
      assert.deepEqual(at(schemas, 'CustomerPageDto', 'properties', 'items'), {
        type: 'array',
        items: { $ref: '#/components/schemas/CustomerDto' },
      });
      // @IsInt() is not read by @nestjs/swagger: the type is the TypeScript one, the limits are
      // the ones written a second time in @ApiProperty.
      assert.deepEqual(at(schemas, 'BikeDto', 'properties', 'gears'), {
        type: 'number',
        minimum: 1,
        maximum: 30,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t193] NestJS, the factory used in place: both routes point to one schema, the bikes are documented as customers',
    async () => {
      const document = await documentOf(nest, '/docs-json');
      const schemaOf = (path: string): unknown =>
        at(
          document,
          'paths',
          path,
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        );
      const shared = { $ref: '#/components/schemas/PaginatedDtoClass' };
      assert.deepEqual(schemaOf('/bikes/inline'), shared);
      assert.deepEqual(schemaOf('/customers/inline'), shared);
      assert.deepEqual(
        at(document, 'components', 'schemas', 'PaginatedDtoClass', 'properties', 'items'),
        { type: 'array', items: { $ref: '#/components/schemas/CustomerDto' } },
      );
      const log = await nest.outputMatching(/Duplicate DTO detected/);
      assert.match(
        log,
        /WARN Duplicate DTO detected: "PaginatedDtoClass" is defined multiple times with different schemas\./,
      );
      assert.match(log, /Note: This will throw an error in the next major version\./);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t194] NestJS, the generic-answer recipe of the documentation: right per route, written by hand; the generic class itself has no items',
    async () => {
      const document = await documentOf(nest, '/docs-json');
      const schemaOf = (path: string): unknown =>
        at(
          document,
          'paths',
          path,
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        );
      const recipeOf = (item: string): unknown => ({
        allOf: [
          { $ref: '#/components/schemas/GenericPageDto' },
          {
            properties: {
              items: { type: 'array', items: { $ref: `#/components/schemas/${item}` } },
            },
          },
        ],
      });
      assert.deepEqual(schemaOf('/bikes/recipe'), recipeOf('BikeDto'));
      assert.deepEqual(schemaOf('/customers/recipe'), recipeOf('CustomerDto'));
      assert.deepEqual(at(document, 'components', 'schemas', 'GenericPageDto'), {
        type: 'object',
        properties: { pagination: { $ref: '#/components/schemas/PaginationDto' } },
        required: ['pagination'],
      });
      // A body typed GenericPageDto<BikeDto> is documented as that class: a page without items.
      assert.deepEqual(
        at(
          document,
          'paths',
          '/bikes/import-generic',
          'post',
          'requestBody',
          'content',
          'application/json',
          'schema',
        ),
        { $ref: '#/components/schemas/GenericPageDto' },
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t195] nestia: one schema per use from the TypeScript types, the items typed',
    async () => {
      const document = await documentOf(typia, '/docs-json');
      const schemaOf = (path: string): unknown =>
        at(
          document,
          'paths',
          path,
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        );
      assert.deepEqual(schemaOf('/bikes'), { $ref: '#/components/schemas/PageBike' });
      assert.deepEqual(schemaOf('/customers'), { $ref: '#/components/schemas/PageCustomer' });
      const schemas = at(document, 'components', 'schemas') as Json;
      assert.deepEqual(at(schemas, 'PageBike', 'properties', 'items'), {
        type: 'array',
        items: { $ref: '#/components/schemas/Bike' },
      });
      assert.deepEqual(at(schemas, 'PageCustomer', 'properties', 'items'), {
        type: 'array',
        items: { $ref: '#/components/schemas/Customer' },
      });
      assert.deepEqual(at(schemas, 'Bike', 'properties', 'gears'), {
        type: 'integer',
        minimum: 1,
        maximum: 30,
      });
      assert.deepEqual(
        at(
          document,
          'paths',
          '/bikes/import',
          'post',
          'requestBody',
          'content',
          'application/json',
          'schema',
        ),
        { $ref: '#/components/schemas/PageBike' },
      );
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the build of the community row', () => {
  test(
    '[nvl-t196] the typia and nestia sources built by the stock tsc of the repository do not start',
    async () => {
      const exit = await apps.exit('nest', 'typia.main');
      assert.equal(exit.code, 1);
      assert.match(
        exit.output,
        /Error: Error on nestia\.core\.TypedRoute\.Get\(\): no transform has been configured\. Build the project with "ttsc" \(not stock "tsc"\)/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});

describe('an interface as the DTO of a route', () => {
  test(
    '[nvl-t197] a good listing whose name has spaces at its ends: Leyyo answers the fields of the answer type with the name trimmed (a name of only spaces is a 422 whose message says "(empty)", a number for the name a 422), nestia answers the fields of the answer type, the NestJS class answers the body back',
    async () => {
      const body = { ...LISTING, isAdmin: true };
      const replies = await all(post('/listings', body));
      assert.equal(replies.nest.status, 201);
      assert.equal(replies.typia.status, 201);
      // Leyyo: the interface is the rule, the answer is BikeListing's fields, and `PlainText`
      // trims the name, also in a JSON body read strictly, since `@leyyo/core` 2.0.164.
      // `@leyyo/core` 2.0.161 to 2.0.163 with `@leyyo/server` 2.0.70 or later refused this name
      // with a 422 (`Expected leyyo.core.PlainText at $.name, got string`).
      assert.equal(replies.leyyo.status, 201);
      assert.deepEqual(Object.keys(jsonOf(replies.leyyo)).sort(), [
        'gears',
        'id',
        'isElectric',
        'name',
        'priceCents',
      ]);
      assert.equal(jsonOf(replies.leyyo)['name'], 'Old Rondine');
      assert.equal(jsonOf(replies.leyyo)['isElectric'], false);
      // The same listing with the name trimmed by the client is answered the same.
      const trimmed = await leyyo.send(post('/listings', { ...TRIMMED_LISTING, isAdmin: true }));
      assert.equal(trimmed.status, 201);
      assert.deepEqual(
        { ...jsonOf(trimmed), id: undefined },
        { ...jsonOf(replies.leyyo), id: undefined },
      );
      // What is still refused: a name that is empty once trimmed, and a number for the name. The
      // message carries the reason of the problem in brackets when it has one (the batch of
      // 2026-12-11, `@leyyo/core` 2.0.194); `params.reason` says the same as before.
      const blank = await leyyo.send(post('/listings', { ...LISTING, name: '   ' }));
      assert.equal(blank.status, 422);
      assert.deepEqual(jsonOf(blank)['items'], [
        {
          name: 'leyyo.core.TypeMismatchError',
          message: 'Expected leyyo.core.PlainText at $.name, got string (empty)',
          params: {
            path: '$.name',
            expected: 'leyyo.core.PlainText',
            actual: 'string',
            reason: 'empty',
          },
        },
      ]);
      const numeric = await leyyo.send(post('/listings', { ...LISTING, name: 5 }));
      assert.equal(numeric.status, 422);
      assert.deepEqual(jsonOf(numeric)['items'], [
        {
          name: 'leyyo.core.TypeMismatchError',
          message: 'Expected leyyo.core.PlainText at $.name, got number',
          params: { path: '$.name', expected: 'leyyo.core.PlainText', actual: 'number' },
        },
      ]);
      // nestia: the answer is stringified by BikeListing; the name is as it was sent.
      assert.deepEqual(Object.keys(jsonOf(replies.typia)).sort(), [
        'gears',
        'id',
        'isElectric',
        'name',
        'priceCents',
      ]);
      assert.equal(jsonOf(replies.typia)['name'], '  Old Rondine ');
      // NestJS, the class: `isAdmin` is stripped (whitelist), the seller's email is answered, and
      // the default of the handler is gone: the instance has `isElectric: undefined` of its own.
      assert.deepEqual(Object.keys(jsonOf(replies.nest)).sort(), [
        'email',
        'gears',
        'id',
        'name',
        'priceCents',
      ]);
      assert.equal(jsonOf(replies.nest)['email'], LISTING.email);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t198] five bad values: each row names the fields it refuses, and Leyyo\'s two type problems with a reason say it in the message: "(empty)", "(not an integer)"',
    async () => {
      const body = { email: 'nope', name: '', gears: 2.5, priceCents: -1, isElectric: 'maybe' };
      const replies = await all(post('/listings', body));
      assert.equal(replies.leyyo.status, 422);
      assert.deepEqual(jsonOf(replies.leyyo)['params'], { type: 'velo.shop.CreateBike' });
      assert.deepEqual(problemsOf(replies.leyyo), [
        'Expected boolean at $.isElectric, got string',
        'Expected leyyo.core.Integer at $.gears, got number (not an integer)',
        'Expected leyyo.core.PlainText at $.name, got string (empty)',
        'Must be an email address',
        'Must be an integer of at least 0',
      ]);
      // The reason is also a param of its own, for a client that does not read the message.
      assert.deepEqual(
        (jsonOf(replies.leyyo)['items'] as { params: { path: string; reason?: string } }[])
          .map((i) => `${i.params.path}: ${String(i.params.reason)}`)
          .sort(),
        [
          '$.email: undefined',
          '$.gears: not an integer',
          '$.isElectric: undefined',
          '$.name: empty',
          '$.priceCents: undefined',
        ],
      );
      assert.equal(replies.nest.status, 400);
      assert.deepEqual(messagesOf(replies.nest), [
        'email must be an email',
        'name should not be empty',
        'gears must be an integer number',
        'priceCents must not be less than 0',
        'isElectric must be a boolean value',
      ]);
      assert.equal(replies.typia.status, 400);
      assert.deepEqual(
        errorsOf(replies.typia).map((e) => `${String(e['path'])}: ${String(e['expected'])}`),
        [
          '$input.email: string & Format<"email">',
          '$input.name: string & MinLength<1>',
          '$input.gears: number & Type<"uint32">',
          '$input.priceCents: number & Type<"uint32">',
          '$input.isElectric: (boolean | undefined)',
        ],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t199] NestJS with the interface as the type of @Body(): nothing is validated and nothing is stripped',
    async () => {
      const body = {
        email: 'nope',
        name: '',
        gears: 2.5,
        priceCents: -1,
        isElectric: 'maybe',
        isAdmin: true,
      };
      const reply = await nest.send(post('/listings/interface', body));
      assert.equal(reply.status, 201);
      const { id, ...rest } = jsonOf(reply);
      assert.match(String(id), /^listing-\d+$/);
      assert.deepEqual(rest, body);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t200] values of another JSON type: "yes" and 1 for the boolean, "22" for an integer are refused on every row, on Leyyo with a 422 that names each field',
    async () => {
      // Leyyo reads a JSON body strictly since `@leyyo/core` 2.0.161 with `@leyyo/server` 2.0.70;
      // before, "yes" was cast to true and "22" to 22 (a 201).
      const yes = await all(post('/listings', { ...TRIMMED_LISTING, isElectric: 'yes' }));
      assert.equal(yes.leyyo.status, 422);
      assert.deepEqual(problemsOf(yes.leyyo), ['Expected boolean at $.isElectric, got string']);
      assert.equal(yes.nest.status, 400);
      assert.deepEqual(messagesOf(yes.nest), ['isElectric must be a boolean value']);
      assert.equal(yes.typia.status, 400);
      const one = await all(post('/listings', { ...TRIMMED_LISTING, isElectric: 1 }));
      assert.equal(one.leyyo.status, 422);
      assert.deepEqual(problemsOf(one.leyyo), ['Expected boolean at $.isElectric, got number']);
      assert.equal(one.nest.status, 400);
      assert.equal(one.typia.status, 400);
      const texts = await all(
        post('/listings', { ...TRIMMED_LISTING, gears: '22', priceCents: '1' }),
      );
      assert.equal(texts.leyyo.status, 422);
      assert.deepEqual(problemsOf(texts.leyyo), [
        'Expected leyyo.core.Integer at $.gears, got string',
        'Expected leyyo.core.Integer at $.priceCents, got string',
      ]);
      assert.equal(texts.nest.status, 400);
      assert.equal(texts.typia.status, 400);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t201] null for the optional boolean: Leyyo reads it as left out and answers the handler default false, the NestJS class answers null, typia refuses it',
    async () => {
      const replies = await all(post('/listings', { ...TRIMMED_LISTING, isElectric: null }));
      // Leyyo reads null as no value. Since `@leyyo/core` 2.0.160 the field is then absent from
      // the input, so the default of the handler's spread stays, as when the field is left out
      // (nvl-t197), also in a JSON body read strictly (2.0.164). Up to 2.0.159 the input had
      // `isElectric: undefined` as an own key, the spread overwrote the default, and the answer
      // failed the output check with a 500.
      assert.equal(replies.leyyo.status, 201);
      assert.equal(jsonOf(replies.leyyo)['isElectric'], false);
      assert.doesNotMatch(leyyo.output, /leyyo\.core\.handler\.invalid-output/);
      // @IsOptional() lets null through; the answer carries it, though its type says boolean.
      assert.equal(replies.nest.status, 201);
      assert.equal(jsonOf(replies.nest)['isElectric'], null);
      assert.equal(replies.typia.status, 400);
      assert.deepEqual(errorsOf(replies.typia), [
        { path: '$input.isElectric', expected: '(boolean | undefined)', value: null },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t202] Leyyo reads the interface from the record of leyyo extract, which is up to date with the sources',
    async () => {
      const folder = apps.folderOf('leyyo');
      const records = JSON.parse(
        await readFile(`${folder}/dist/assets/leyyo/types.json`, 'utf8'),
      ) as Json;
      assert.deepEqual(at(records, 'handlers', 'velo.shop.ListingsController.create'), {
        input: 'velo.shop.CreateBike',
        output: 'velo.shop.BikeListing',
      });
      assert.deepEqual(at(records, 'types', 'velo.shop.CreateBike', 'fields', 'gears'), {
        type: 'leyyo.core.Integer',
        options: { min: 1, max: 30 },
      });
      // `leyyo extract --check` writes nothing and fails while the record is out of date.
      await run('npm', ['exec', '--', 'leyyo', 'extract', '--check'], { cwd: folder });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t203] the body in the OpenAPI document: from the interface on Leyyo and nestia, from @ApiProperty on the NestJS class, none for the NestJS interface',
    async () => {
      const [fromLeyyo, fromNest, fromTypia] = await Promise.all([
        documentOf(leyyo, '/infra/openapi.json'),
        documentOf(nest, '/docs-json'),
        documentOf(typia, '/docs-json'),
      ]);
      const bodyOf = (document: Json, path: string): unknown =>
        at(document, 'paths', path, 'post', 'requestBody', 'content', 'application/json', 'schema');
      const gears = { type: 'integer', minimum: 1, maximum: 30 };
      // Since @leyyo/doc-openapi 2.0.36 a whole-type body is a $ref to its schema, as on NestJS.
      const leyyoRef = String(at(bodyOf(fromLeyyo, '/listings'), '$ref'));
      assert.match(leyyoRef, /^#\/components\/schemas\//);
      const leyyoBody = at(
        fromLeyyo,
        'components',
        'schemas',
        leyyoRef.replace('#/components/schemas/', ''),
      );
      assert.deepEqual(at(leyyoBody, 'properties', 'gears'), gears);
      assert.deepEqual(at(leyyoBody, 'properties', 'name'), {
        type: 'string',
        minLength: 1,
        maxLength: 80,
      });
      assert.deepEqual(at(leyyoBody, 'required'), ['email', 'name', 'gears', 'priceCents']);
      const ref = String(at(bodyOf(fromTypia, '/listings'), '$ref')).replace(
        '#/components/schemas/',
        '',
      );
      assert.deepEqual(at(fromTypia, 'components', 'schemas', ref, 'properties', 'gears'), gears);
      assert.deepEqual(bodyOf(fromNest, '/listings'), {
        $ref: '#/components/schemas/CreateBikeDto',
      });
      assert.deepEqual(
        at(fromNest, 'components', 'schemas', 'CreateBikeDto', 'properties', 'gears'),
        {
          type: 'number',
          minimum: 1,
          maximum: 30,
        },
      );
      assert.equal(at(fromNest, 'paths', '/listings/interface', 'post', 'requestBody'), undefined);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the listing with zod schemas through Standard Schema (NestJS 12)', () => {
  test(
    '[nvl-t1124] a good listing whose name has spaces at its ends: the zod row answers the fields of its answer schema with the name trimmed, as Leyyo',
    async () => {
      const reply = await zod.send(post('/listings', { ...LISTING, isAdmin: true }));
      assert.equal(reply.status, 201);
      assert.deepEqual(Object.keys(jsonOf(reply)).sort(), [
        'gears',
        'id',
        'isElectric',
        'name',
        'priceCents',
      ]);
      assert.equal(jsonOf(reply)['name'], 'Old Rondine');
      assert.equal(jsonOf(reply)['isElectric'], false);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1125] five bad values: the zod row answers 400 with five messages, each with its path',
    async () => {
      const reply = await zod.send(
        post('/listings', {
          email: 'nope',
          name: '',
          gears: 2.5,
          priceCents: -1,
          isElectric: 'maybe',
        }),
      );
      assert.equal(reply.status, 400);
      assert.deepEqual(messagesOf(reply), [
        'email: Invalid email address',
        'name: Too small: expected string to have >=1 characters',
        'gears: Invalid input: expected int, received number',
        'priceCents: Too small: expected number to be >=0',
        'isElectric: Invalid input: expected boolean, received string',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1126] "22" for the gears and null for isElectric: the zod row refuses both with 400, where Leyyo takes null as false',
    async () => {
      const reply = await zod.send(
        post('/listings', { ...TRIMMED_LISTING, gears: '22', isElectric: null }),
      );
      assert.equal(reply.status, 400);
      assert.deepEqual(messagesOf(reply), [
        'gears: Invalid input: expected number, received string',
        'isElectric: Invalid input: expected boolean, received null',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1127] the body in the OpenAPI document: @nestjs/swagger writes it from the zod schema, formats and limits, with nothing written by hand',
    async () => {
      const document = await documentOf(zod, '/docs-json');
      const body = at(
        document,
        'paths',
        '/listings',
        'post',
        'requestBody',
        'content',
        'application/json',
        'schema',
      );
      assert.equal(at(body, 'properties', 'email', 'format'), 'email');
      assert.deepEqual(at(body, 'properties', 'name'), {
        type: 'string',
        minLength: 1,
        maxLength: 80,
      });
      assert.deepEqual(at(body, 'properties', 'gears'), {
        type: 'integer',
        minimum: 1,
        maximum: 30,
      });
      assert.deepEqual(at(body, 'required'), ['email', 'name', 'gears', 'priceCents']);
    },
    TEST_TIMEOUT_MS,
  );
});
