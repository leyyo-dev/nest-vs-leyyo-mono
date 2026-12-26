// The OpenAPI document of the list (nvl-41): what it says of the paging parameters, the filter
// and the answer, next to what the route really takes; and the code each row wrote.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  at,
  cutOf,
  documentOf,
  errorOf,
  filter,
  idsOf,
  list,
  objectOf,
  sizeOf,
  startShop,
  stopShop,
  TEST_TIMEOUT_MS,
  type Json,
  type Shop,
} from './rows.ts';

const FIELDS = ['givenName', 'address.city', 'address.country', 'points', 'isMember', 'joinedAt'];

/** The parameters of an operation by name. */
const parametersOf = (document: unknown, path: string, method: string): Record<string, Json> => {
  const parameters = at(document, 'paths', path, method, 'parameters');
  return Object.fromEntries(
    (Array.isArray(parameters) ? parameters : []).map((p) => [
      String(objectOf(p)['name']),
      objectOf(p),
    ]),
  );
};

describe('the OpenAPI document of a list', () => {
  let shop: Shop;
  let leyyo: unknown;
  let nest: unknown;
  let paginate: unknown;

  beforeAll(async () => {
    shop = await startShop();
    [leyyo, nest, paginate] = await Promise.all([
      documentOf(shop.leyyo, 'leyyo'),
      documentOf(shop.nest, 'nest'),
      documentOf(shop.paginate, 'paginate'),
    ]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await stopShop(shop);
  });

  test(
    '[nvl-t398] the paging parameters in the documents: Leyyo and the NestJS DTO have limit and offset optional with their ranges and defaults (Leyyo since @leyyo/common-http 2.0.89; it marked both required with no default before); nestjs-paginate has page and limit as numbers, the rest in prose',
    () => {
      for (const [path, method] of [
        ['/customers', 'get'],
        ['/customers/filter', 'post'],
      ] as const) {
        const ofLeyyo = parametersOf(leyyo, path, method);
        assert.deepEqual(Object.keys(ofLeyyo), ['limit', 'offset']);
        assert.equal(objectOf(ofLeyyo['limit'])['in'], 'query');
        // Since `@leyyo/common-http` 2.0.89 (nvl-1031) the range pipes give the document the
        // default a missing value takes, so both are optional; up to 2.0.88 both were marked
        // required with no default, and the pipes were named in `x-leyyo`.
        assert.equal(objectOf(ofLeyyo['limit'])['required'], false);
        assert.equal(objectOf(ofLeyyo['offset'])['required'], false);
        assert.deepEqual(objectOf(ofLeyyo['limit'])['schema'], {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
        });
        assert.deepEqual(objectOf(ofLeyyo['offset'])['schema'], {
          type: 'integer',
          minimum: 0,
          maximum: 2147483647,
          default: 0,
        });
        const ofNest = parametersOf(nest, path, method);
        assert.deepEqual(ofNest, {
          limit: {
            name: 'limit',
            required: false,
            in: 'query',
            schema: { minimum: 1, maximum: 100, default: 20, type: 'integer' },
          },
          offset: {
            name: 'offset',
            required: false,
            in: 'query',
            schema: { minimum: 0, default: 0, type: 'integer' },
          },
        });
      }
      const ofPaginate = parametersOf(paginate, '/customers', 'get');
      assert.deepEqual(Object.keys(ofPaginate), [
        'page',
        'limit',
        ...FIELDS.map((name) => `filter.${name}`),
        'sortBy',
        'search',
        'searchBy',
      ]);
      assert.deepEqual(objectOf(ofPaginate['limit'])['schema'], { type: 'number' });
      assert.equal(objectOf(ofPaginate['limit'])['required'], false);
      assert.match(
        String(objectOf(ofPaginate['limit'])['description']),
        /\*\*Default Value:\*\* 20[\s\S]*\*\*Max Value:\*\* 100[\s\S]*If provided value is greater than max value, max value will be applied/,
      );
      assert.match(
        String(objectOf(ofPaginate['page'])['description']),
        /If you provide invalid value the default page number will applied/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t399] the documents next to the routes: Leyyo answers a list without the parameters with the defaults its document names (since @leyyo/common-http 2.0.89; the document required them before) and takes a limit above its documented maximum; the NestJS route refuses what its document excludes; the body the NestJS document requires is not required',
    async () => {
      // Leyyo: the default and "maximum: 100" in the document, the default and a correction in the route.
      assert.equal(cutOf(await list(shop.leyyo)), '200, 20 records, limit 20, offset 0, total 25');
      assert.equal(
        cutOf(await list(shop.leyyo, 'limit=101')),
        '200, 25 records, limit 100, offset 0, total 25',
      );
      assert.equal(
        at(leyyo, 'paths', '/customers/filter', 'post', 'requestBody', 'required'),
        false,
      );
      assert.equal(
        cutOf(await shop.leyyo.send({ method: 'POST', path: '/customers/filter' })),
        '200, 20 records, limit 20, offset 0, total 25',
      );
      // NestJS: the default and the bounds of the document are those of the route.
      assert.equal(cutOf(await list(shop.nest)), '200, 20 records, limit 20, offset 0, total 25');
      assert.equal(
        cutOf(await list(shop.nest, 'limit=100')),
        '200, 25 records, limit 100, offset 0, total 25',
      );
      assert.equal(
        errorOf(await list(shop.nest, 'limit=101')),
        '400 ["limit must not be greater than 100"]',
      );
      assert.equal(at(nest, 'paths', '/customers/filter', 'post', 'requestBody', 'required'), true);
      assert.equal(
        cutOf(await shop.nest.send({ method: 'POST', path: '/customers/filter' })),
        '200, 20 records, limit 20, offset 0, total 25',
      );
      // nestjs-paginate: what its prose says of a large limit and a bad page is what it does.
      assert.equal(
        cutOf(await list(shop.paginate, 'limit=101')),
        '200, 25 records, itemsPerPage 100, totalItems 25, currentPage 1, totalPages 1',
      );
      assert.equal(
        cutOf(await list(shop.paginate, 'page=abc')),
        '200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t400] the filter and the answer in the documents: Leyyo types the envelope and its error answer (422; a 400 too up to @leyyo/common-http 2.0.87) but leaves the field, the operator and the direction as any text, and its where takes a condition or a group of conditions joined with OR (since @leyyo/common-http 2.0.68), which the route runs and the NestJS rows refuse; its envelope has an optional actions (any texts; on @leyyo/common-http 2.0.71, not on 2.0.69) that this route never sends, asked with actions=true or not; the NestJS document lists them as enums, as written by hand; nestjs-paginate has one parameter per allowed column; the example of the Leyyo body is one its route takes (since @leyyo/doc-openapi 2.0.47)',
    async () => {
      const schemas = objectOf(at(leyyo, 'components', 'schemas'));
      assert.deepEqual(
        at(
          leyyo,
          'paths',
          '/customers/filter',
          'post',
          'requestBody',
          'content',
          'application/json',
          'schema',
        ),
        {
          type: 'object',
          properties: {
            query: { type: 'string', minLength: 1 },
            // A condition or, since `@leyyo/common-http` 2.0.68, a group of conditions joined with OR.
            where: {
              type: 'array',
              items: {
                oneOf: [
                  { $ref: '#/components/schemas/velo.shop.CustomerFilterCondition' },
                  { $ref: '#/components/schemas/velo.shop.CustomerFilterGroup' },
                ],
              },
              // At most 100 conditions and 10 orders since `@leyyo/common-http` 2.0.90 (nvl-t397).
              maxItems: 100,
            },
            orderBy: {
              type: 'array',
              items: { $ref: '#/components/schemas/velo.shop.CustomerFilterOrder' },
              maxItems: 10,
            },
          },
        },
      );
      assert.deepEqual(schemas['velo.shop.CustomerFilterCondition'], {
        type: 'object',
        properties: {
          // The list's own names and the operators of their types, as enums, since
          // `httpListFilter.requestOf` of `@leyyo/common-http` 2.0.94 (nvl-1031); before, any text.
          name: { type: 'string', minLength: 1, enum: FIELDS },
          op: {
            type: 'string',
            minLength: 1,
            enum: [
              'eq',
              'not-eq',
              'null',
              'not-null',
              'undefined',
              'not-undefined',
              'gt',
              'gte',
              'lt',
              'lte',
              'between',
              'not-between',
              'in',
              'not-in',
              'starts',
              'not-starts',
              'ends',
              'not-ends',
              'contains',
              'not-contains',
              'true',
              'false',
            ],
          },
          // At most 1000 values per condition since `@leyyo/common-http` 2.0.90.
          values: { type: 'array', items: {}, maxItems: 1000 },
        },
        required: ['name', 'op'],
      });
      assert.deepEqual(schemas['velo.shop.CustomerFilterGroup'], {
        type: 'object',
        properties: {
          or: {
            type: 'array',
            items: { $ref: '#/components/schemas/velo.shop.CustomerFilterCondition' },
            minItems: 2,
            maxItems: 100,
          },
        },
        required: ['or'],
      });
      // The group of the document is a filter the route takes: one of its conditions holds, next
      // to the other conditions. That a group needs two conditions is in the document (`minItems`)
      // since `@leyyo/common-http` 2.0.69, and a group of one is a 422 like a group in a group;
      // up to 2.0.68 it was a 400 the document did not tell.
      const members = { name: 'isMember', op: 'true' };
      const inBerlin = { name: 'address.city', op: 'eq', values: ['Berlin'] };
      const rich = { name: 'points', op: 'gte', values: [200] };
      const grouped = await Promise.all(
        [
          { where: [{ or: [inBerlin, rich] }] },
          { where: [members, { or: [inBerlin, rich] }] },
          { where: [{ or: [rich] }] },
          { where: [{ or: [inBerlin, { name: 'points', op: 'starts', values: ['2'] }] }] },
          { where: [{ or: [inBerlin, { or: [rich, members] }] }] },
        ].map(async (body) => {
          const reply = await filter(shop.leyyo, body);
          return reply.status === 200 ? `200 ${idsOf(reply)}` : errorOf(reply);
        }),
      );
      assert.deepEqual(grouped, [
        '200 01 04 06 08 11 15 16 21 22',
        '200 01 04 16 22',
        '422 leyyo.core.ValidationError {"type":"velo.shop.CustomerFilter"} [leyyo.core.RuleViolationError $.where[0].or]',
        '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].or[1].op]',
        '422 leyyo.core.ValidationError {"type":"velo.shop.CustomerFilter"} [leyyo.core.TypeMismatchError $.where[0].or[1].name, leyyo.core.TypeMismatchError $.where[0].or[1].op]',
      ]);
      // The first answer is the customers of the one condition and of the other, each asked alone.
      const alone = await Promise.all(
        [inBerlin, rich].map(async (c) =>
          idsOf(await filter(shop.leyyo, { where: [c] })).split(' '),
        ),
      );
      assert.equal([...new Set(alone.flat())].sort().join(' '), '01 04 06 08 11 15 16 21 22');
      assert.ok(alone.every((ids) => ids.length > 0 && ids.length < 9));
      // The NestJS rows were written for conditions only; a group is answered as a wrong condition.
      const group = { where: [{ or: [inBerlin, rich] }] };
      assert.match(
        errorOf(await filter(shop.nest, group)),
        /^400 \["where\.0\.name must be one of the following values: [^"]+","where\.0\.op must be one of the following values: [^"]+"\]$/,
      );
      assert.equal(
        errorOf(await filter(shop.naive, group)),
        '400 ["where.0.name must be a string","where.0.op must be a string"]',
      );
      assert.deepEqual(at(schemas['velo.shop.CustomerFilterOrder'], 'properties', 'name'), {
        type: 'string',
        minLength: 1,
        enum: FIELDS,
      });
      assert.deepEqual(at(schemas['velo.shop.CustomerFilterOrder'], 'properties', 'direction'), {
        type: 'string',
        minLength: 1,
        enum: ['asc', 'desc'],
      });
      // The example of the body is one the route takes since @leyyo/common-http 2.0.98 and
      // @leyyo/doc-openapi 2.0.47 (nvl-1031): a condition on the first field with an operator of its
      // type; before, the enums alone paired `between` with `false` and the route answered 422.
      const body = at(leyyo, 'paths', '/customers/filter', 'post', 'requestBody');
      const example = at(body, 'content', 'application/json', 'example') as Record<string, unknown>;
      assert.deepEqual(
        [example['where'], example['orderBy']],
        [
          [{ name: 'givenName', op: 'starts', values: ['a'] }],
          [{ name: 'givenName', direction: 'asc' }],
        ],
      );
      assert.equal((await filter(shop.leyyo, example)).status, 200);
      // Nothing else of the operation names a field of the list: the JSDoc of the contract is not
      // in it.
      assert.doesNotMatch(
        JSON.stringify(at(leyyo, 'paths', '/customers/filter')).replace(
          JSON.stringify(example),
          '',
        ),
        /givenName"?[,\]]|address\.city/,
      );
      const answers = objectOf(at(leyyo, 'paths', '/customers/filter', 'post', 'responses'));
      // The filter's refusals are 422s since `@leyyo/common-http` 2.0.88, so the contract no longer
      // declares `@Throws(BadRequestError)` and the document has no 400 (it had one up to 2.0.87).
      assert.deepEqual(Object.keys(answers), ['200', '422']);
      assert.deepEqual(at(answers, '200', 'content', 'application/json', 'schema'), {
        $ref: '#/components/schemas/leyyo.http.HttpList_velo.shop.CustomerDto',
      });
      assert.deepEqual(schemas['leyyo.http.HttpList_velo.shop.CustomerDto'], {
        type: 'object',
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/velo.shop.CustomerDto' } },
          pagination: { $ref: '#/components/schemas/leyyo.http.HttpPagination' },
          // What the caller may do with the list itself (`['create']`): an optional field of
          // `HttpList` on `@leyyo/common-http` 2.0.71 (2.0.69 had none), any texts in the document.
          actions: { type: 'array', items: { type: 'string', minLength: 1 } },
        },
        required: ['items', 'pagination'],
      });
      // A route fills it with the third argument of `HttpList.of`; the route of the sample does
      // not, so the answer has no `actions`, also when the call asks for it, and `actions` is no
      // parameter of the document (nvl-t398 lists them: `limit`, `offset`).
      for (const query of ['limit=1', 'limit=1&actions=true']) {
        const reply = await list(shop.leyyo, query);
        assert.equal(reply.status, 200);
        assert.deepEqual(Object.keys(objectOf(reply.body)), ['items', 'pagination']);
      }
      assert.deepEqual(
        Object.keys(objectOf(at(schemas, 'leyyo.http.HttpPagination', 'properties'))),
        ['limit', 'offset', 'total', 'more', 'nextPageToken'],
      );
      assert.deepEqual(at(answers, '422', 'content', 'application/json', 'schema'), {
        $ref: '#/components/schemas/leyyo.core.ValidationError',
      });
      assert.deepEqual(Object.keys(objectOf(at(schemas, 'velo.shop.CustomerDto', 'properties'))), [
        'id',
        'givenName',
        'email',
        'address',
        'points',
        'isMember',
        'joinedAt',
      ]);
      // The document's own example names only the list's fields and operators since
      // `@leyyo/common-http` 2.0.94 (random texts before), but the sample pairs them at random (an
      // operator a field's type does not take, values of another type), so the route still
      // refuses it.
      const example = at(
        leyyo,
        'paths',
        '/customers/filter',
        'post',
        'requestBody',
        'content',
        'application/json',
        'example',
      );
      const conditions = (objectOf(example)['where'] as unknown[]).flatMap((c) =>
        'or' in objectOf(c) ? (objectOf(c)['or'] as unknown[]) : [c],
      );
      assert.ok(conditions.every((c) => FIELDS.includes(String(objectOf(c)['name']))));
      assert.equal((await filter(shop.leyyo, example)).status, 422);

      const ofNest = objectOf(at(nest, 'components', 'schemas'));
      assert.deepEqual(at(ofNest, 'FilterConditionDto', 'properties', 'name'), {
        type: 'string',
        enum: FIELDS,
      });
      assert.equal(
        (at(ofNest, 'FilterConditionDto', 'properties', 'op', 'enum') as unknown[]).length,
        20,
      );
      assert.deepEqual(at(ofNest, 'FilterOrderDto', 'properties', 'direction'), {
        type: 'string',
        enum: ['asc', 'desc'],
      });
      const ofFilter = objectOf(at(nest, 'paths', '/customers/filter', 'post', 'responses'));
      assert.deepEqual(ofFilter, {
        '200': {
          description: '',
          content: {
            'application/json': {
              schema: {
                allOf: [
                  { $ref: '#/components/schemas/PageDto' },
                  {
                    properties: {
                      items: { type: 'array', items: { $ref: '#/components/schemas/CustomerDto' } },
                    },
                    required: ['items'],
                  },
                ],
              },
            },
          },
        },
        '400': { description: '' },
      });
      assert.deepEqual(ofNest['PaginationDto'], {
        type: 'object',
        properties: {
          limit: { type: 'integer' },
          offset: { type: 'integer' },
          total: { type: 'integer' },
        },
        required: ['limit', 'offset', 'total'],
      });
      // Which operator goes with which field is in neither document.
      assert.doesNotMatch(JSON.stringify(nest), /takes no/);

      const ofPaginate = parametersOf(paginate, '/customers', 'get');
      assert.match(
        String(objectOf(ofPaginate['filter.points'])['description']),
        /\*\*Available Operations\*\*\n- \$eq\n\n- \$gt\n\n- \$gte\n\n- \$lt\n\n- \$lte\n\n- \$btw\n\n- \$in\n\n- \$not/,
      );
      assert.match(
        String(objectOf(ofPaginate['sortBy'])['description']),
        /\*\*Available Fields\*\*\n- id\n\n- givenName\n\n- address\.city/,
      );
      assert.deepEqual(
        Object.keys(
          objectOf(at(paginate, 'components', 'schemas', 'PaginatedDocumented', 'properties')),
        ),
        ['data', 'meta', 'links'],
      );
      assert.deepEqual(
        at(
          paginate,
          'paths',
          '/customers',
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
          'allOf',
          1,
          'properties',
          'data',
        ),
        { type: 'array', items: { $ref: '#/components/schemas/CustomerEntity' } },
      );
      assert.deepEqual(
        Object.keys(
          objectOf(at(paginate, 'components', 'schemas', 'CustomerEntity', 'properties')),
        ),
        ['id', 'givenName', 'email', 'address', 'points', 'isMember', 'joinedAt'],
      );
      // No 400 in its document, though throwOnInvalidFilter answers one.
      assert.deepEqual(
        Object.keys(objectOf(at(paginate, 'paths', '/customers', 'get', 'responses'))),
        ['200'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t401] the code of each row, counted: files and code lines of the list, without the store and the start of the application', () => {
    assert.deepEqual(
      {
        dtos: sizeOf('leyyo', ['customers/address.dto.ts', 'customers/customer.dto.ts']),
        contract: sizeOf('leyyo', ['customers/customer.api.ts']),
        controller: sizeOf('leyyo', ['customers/customer.controller.ts']),
        all: sizeOf('leyyo', ['customers']),
        document: sizeOf('leyyo', ['shop/api-doc-setup.service.ts']),
      },
      {
        dtos: '2 files, 31 lines',
        // 32 and 98 up to `@leyyo/common-http` 2.0.87: the contract declared `@Throws(BadRequestError)`.
        // 30, 35 and 96 up to 2.0.93: the contract now declares its filter with the types of its
        // fields (`httpListFilter.requestOf`, nvl-1031), which the controller repeats with readers.
        contract: '1 files, 39 lines',
        controller: '1 files, 34 lines',
        all: '4 files, 104 lines',
        document: '1 files, 9 lines',
      },
    );
    assert.deepEqual(
      {
        answer: sizeOf('nest', [
          'customers/address.dto.ts',
          'customers/customer.dto.ts',
          'customers/pagination.dto.ts',
          'customers/page.dto.ts',
        ]),
        input: sizeOf('nest', [
          'customers/page-query.dto.ts',
          'customers/filter-condition.dto.ts',
          'customers/filter-order.dto.ts',
          'customers/filter.dto.ts',
        ]),
        fields: sizeOf('nest', ['customers/filter-fields.ts']),
        engine: sizeOf('nest', ['customers/list-filter.service.ts']),
        check: sizeOf('nest', ['customers/filter-check.service.ts']),
        controller: sizeOf('nest', [
          'customers/customers.controller.ts',
          'customers/customers.service.ts',
          'app.module.ts',
        ]),
        envelope: sizeOf('nest', ['customers/api-page-response.decorator.ts']),
        all: sizeOf('nest', ['customers', 'app.module.ts']),
        document: sizeOf('nest', ['shop/docs.ts']),
      },
      {
        answer: '4 files, 41 lines',
        input: '4 files, 67 lines',
        fields: '1 files, 19 lines',
        engine: '1 files, 85 lines',
        check: '1 files, 33 lines',
        controller: '3 files, 74 lines',
        envelope: '1 files, 18 lines',
        all: '15 files, 337 lines',
        document: '1 files, 6 lines',
      },
    );
    assert.deepEqual(
      {
        naive: sizeOf('nest', ['naive']),
        paginate: sizeOf('nest', [
          'paginate/address.embed.ts',
          'paginate/customer.entity.ts',
          'paginate/customer-pagination.ts',
          'paginate/customers.controller.ts',
          'paginate/app.module.ts',
        ]),
      },
      { naive: '5 files, 99 lines', paginate: '5 files, 117 lines' },
    );
  });
});
