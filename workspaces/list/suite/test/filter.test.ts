// The filter and the sort of a list (nvl-41): which fields, operators and values each row
// takes, what it answers for the others, and what a total says and costs.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  cutOf,
  errorOf,
  filter,
  idsOf,
  list,
  objectOf,
  recordsOf,
  startShop,
  stopShop,
  TEST_TIMEOUT_MS,
  type Row,
  type Shop,
} from './rows.ts';

const FIRST_TWENTY = '01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20';
const NEST_NAMES =
  'must be one of the following values: givenName, address.city, address.country, points, isMember, joinedAt';
const NEST_OPS =
  'must be one of the following values: eq, not-eq, null, not-null, gt, gte, lt, lte, between, not-between, in, not-in, starts, not-starts, ends, not-ends, contains, not-contains, true, false';

/** One condition as the body of a filter. */
const where = (name: string, op: string, ...values: unknown[]): unknown => ({
  where: [{ name, op, values }],
});

describe('the filter and the sort of a list', () => {
  let shop: Shop;

  /** What the three hand-written rows answer for a filter body: the customers, or the error. */
  const answers = async (
    body: unknown,
    query = '',
  ): Promise<Record<'leyyo' | 'nest' | 'naive', string>> => {
    const [leyyo, nest, naive] = await Promise.all(
      (['leyyo', 'nest', 'naive'] as const).map(async (row) => {
        const reply = await filter(shop[row], body, query);
        return reply.status === 200
          ? `200 ${idsOf(reply)} (${String((reply.body as { pagination: { total: number } }).pagination.total)})`
          : errorOf(reply);
      }),
    );
    return { leyyo: leyyo ?? '', nest: nest ?? '', naive: naive ?? '' };
  };

  /** What a `nestjs-paginate` row answers for a query: the customers, or the error. */
  const paged = async (row: 'paginate' | 'strict', query: string): Promise<string> => {
    const reply = await list(shop[row], query);
    return reply.status === 200
      ? `200 ${idsOf(reply)} (${String((reply.body as { meta: { totalItems: number } }).meta.totalItems)})`
      : errorOf(reply);
  };

  beforeAll(async () => {
    shop = await startShop();
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await stopShop(shop);
  });

  test(
    '[nvl-t387] the same filters find the same customers on the three hand-written rows, and their counterparts on nestjs-paginate',
    async () => {
      const cases: readonly (readonly [unknown, string, string])[] = [
        [where('points', 'gte', 200), '', '200 04 08 11 15 22 (5)'],
        [where('points', 'between', 100, 120), '', '200 06 17 24 (3)'],
        [where('points', 'in', 0, 10, 240), '', '200 01 08 19 (3)'],
        [where('givenName', 'starts', 'Ad'), '', '200 01 11 21 (3)'],
        [where('givenName', 'not-contains', 'e'), 'limit=3', '200 01 02 06 (10)'],
        [where('isMember', 'true'), 'limit=4', '200 01 04 07 10 (9)'],
        [where('joinedAt', 'gte', '2026-12-01'), '', '200 12 24 (2)'],
        [
          {
            where: [
              { name: 'address.country', op: 'eq', values: ['TR'] },
              { name: 'isMember', op: 'false' },
              { name: 'points', op: 'lt', values: [100] },
            ],
            orderBy: [{ name: 'points', direction: 'desc' }],
          },
          'limit=2&offset=1',
          '200 09 12 (3)',
        ],
      ];
      for (const [body, query, expected] of cases) {
        assert.deepEqual(await answers(body, query), {
          leyyo: expected,
          nest: expected,
          naive: expected,
        });
      }
      assert.equal(await paged('paginate', 'filter.points=$gte:200'), '200 04 08 11 15 22 (5)');
      assert.equal(await paged('paginate', 'filter.points=$btw:100,120'), '200 06 17 24 (3)');
      assert.equal(await paged('paginate', 'filter.points=$in:0,10,240'), '200 01 08 19 (3)');
      assert.equal(await paged('paginate', 'filter.givenName=$sw:Ad'), '200 01 11 21 (3)');
      assert.equal(await paged('paginate', 'filter.joinedAt=$gte:2026-12-01'), '200 12 24 (2)');
      assert.equal(
        await paged(
          'paginate',
          'filter.address.country=TR&filter.isMember=0&filter.points=$lt:100&sortBy=points:DESC&limit=2&page=1',
        ),
        '200 02 09 (3)',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t388] a field the customers do not have: Leyyo answers 422 and the NestJS DTO 400, both naming the allowed fields, and Leyyo names every refusal of a body in one answer; the first-written NestJS answers an empty list, nestjs-paginate answers every customer unless throwOnInvalidFilter is set',
    async () => {
      assert.deepEqual(await answers(where('nickname', 'eq', 'x')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
        nest: `400 ["where.0.name ${NEST_NAMES}"]`,
        naive: '200  (0)',
      });
      // Since `@leyyo/common-http` 2.0.88 (nvl-1031) a refusal of `httpListFilter.apply` is a 422
      // `ValidationError` with an item per refusal at its path of the body, as a body of a wrong
      // shape is, and a refused name or operator names the allowed ones (the first ten). Up to
      // 2.0.87 it was a 400 `BadRequestError` of the first refusal, with the field and the value
      // but not the allowed ones.
      const refused = await filter(shop.leyyo, {
        where: [{ name: 'nickname', op: 'eq', values: ['x'] }],
        orderBy: [{ name: 'points', direction: 'down' }],
      });
      assert.equal(refused.status, 422);
      assert.deepEqual(
        (objectOf(refused.body)['items'] as unknown[]).map((i) => objectOf(i)['message']),
        [
          'Expected one of givenName, address.city, address.country, points, isMember, joinedAt at $.where[0].name (field of the list)',
          'Expected one of asc, desc at $.orderBy[0].direction (direction)',
        ],
      );
      assert.equal(await paged('paginate', 'filter.nickname=x'), `200 ${FIRST_TWENTY} (25)`);
      assert.equal(
        await paged('strict', 'filter.nickname=x'),
        '400 "Column \'nickname\' is not filterable"',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t389] a field that is stored but not allowed (passwordHash, internalNote, email): Leyyo and the NestJS DTO answer as for an unknown field; the first-written NestJS finds the customer whose hash starts with a letter',
    async () => {
      assert.deepEqual(await answers(where('passwordHash', 'starts', 'c')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
        nest: `400 ["where.0.name ${NEST_NAMES}"]`,
        naive: '200 03 (1)',
      });
      assert.deepEqual(await answers(where('internalNote', 'eq', 'pays late')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
        nest: `400 ["where.0.name ${NEST_NAMES}"]`,
        naive: '200 01 06 11 16 21 (5)',
      });
      assert.deepEqual(await answers(where('email', 'eq', 'customer7@mail.example')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
        nest: `400 ["where.0.name ${NEST_NAMES}"]`,
        naive: '200 07 (1)',
      });
      // The hidden values themselves leave on no row, also where the filter found them.
      const found = await filter(shop.naive, where('passwordHash', 'starts', 'c'));
      assert.deepEqual(Object.keys(recordsOf(found)[0] ?? {}), [
        'id',
        'givenName',
        'email',
        'address',
        'points',
        'isMember',
        'joinedAt',
      ]);
      assert.equal(
        await paged('paginate', 'filter.passwordHash=$sw:c'),
        `200 ${FIRST_TWENTY} (25)`,
      );
      assert.equal(
        await paged('strict', 'filter.passwordHash=$sw:c'),
        '400 "Column \'passwordHash\' is not filterable"',
      );
      assert.equal(
        await paged('strict', 'filter.email=customer7@mail.example'),
        '400 "Column \'email\' is not filterable"',
      );
      assert.equal(
        recordsOf(await list(shop.paginate, 'limit=1&select=id,passwordHash'))[0]?.['passwordHash'],
        undefined,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t390] an operator the type of the field does not take: 422 on Leyyo, 400 on the NestJS row with its hand-written check; the first-written NestJS runs it; nestjs-paginate ignores it unless throwOnInvalidFilter is set',
    async () => {
      assert.deepEqual(await answers(where('points', 'starts', '1')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].op]',
        nest: '400 "where.0: points takes no starts"',
        naive: '200 03 06 07 10 14 17 18 19 21 24 25 (11)',
      });
      assert.deepEqual(await answers(where('isMember', 'gt', true)), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].op]',
        nest: '400 "where.0: isMember takes no gt"',
        naive: '200  (0)',
      });
      // An operator neither list has; `matches` is left out of both on purpose.
      assert.deepEqual(await answers(where('givenName', 'matches', 'A*')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].op]',
        nest: `400 ["where.0.op ${NEST_OPS}"]`,
        naive: '200  (0)',
      });
      assert.equal(await paged('paginate', 'filter.points=$sw:1'), `200 ${FIRST_TWENTY} (25)`);
      assert.equal(
        await paged('strict', 'filter.points=$sw:1'),
        "400 \"Filter operator '$sw' is not allowed for column 'points'\"",
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t391] values of the wrong type or number: 422 on Leyyo, 400 on the checked NestJS row; the first-written NestJS compares a number with a text and answers; nestjs-paginate answers an empty list',
    async () => {
      assert.deepEqual(await answers(where('points', 'eq', 'ten')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.TypeMismatchError $.where[0].values]',
        nest: '400 "where.0: eq of points takes 1 values of type number"',
        naive: '200  (0)',
      });
      assert.deepEqual(await answers(where('points', 'gt', '5')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.TypeMismatchError $.where[0].values]',
        nest: '400 "where.0: gt of points takes 1 values of type number"',
        naive: '200 02 09 13 16 20 (5)',
      });
      assert.deepEqual(await answers(where('points', 'between', 10)), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.TypeMismatchError $.where[0].values]',
        nest: '400 "where.0: between of points takes 2 values of type number"',
        naive: `200 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 (24)`,
      });
      assert.deepEqual(await answers(where('points', 'in')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.TypeMismatchError $.where[0].values]',
        nest: '400 "where.0: in of points takes one or more values of type number"',
        naive: '200  (0)',
      });
      // A body of the wrong shape is the input check of each side, before any filter code.
      assert.deepEqual(await answers({ where: 'points' }), {
        leyyo:
          '422 leyyo.core.ValidationError {"type":"leyyo.http.HttpFilterRequest"} [leyyo.core.TypeMismatchError $.where]',
        nest: '400 ["where must be an array","each value in nested property where must be either object or array"]',
        naive:
          '400 ["where must be an array","each value in nested property where must be either object or array"]',
      });
      assert.equal(await paged('paginate', 'filter.points=ten'), '200  (0)');
      assert.equal(await paged('strict', 'filter.points=ten'), '200  (0)');
      assert.equal(await paged('strict', 'filter.points=$btw:10'), '200  (0)');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t392] injection-shaped names and values: a name of Object.prototype is no field on Leyyo and the NestJS DTO, an object or a quote in a value finds nobody; nestjs-paginate binds the value and answers 500 for filter.__proto__',
    async () => {
      for (const name of ['__proto__', 'constructor', 'toString', 'constructor.name']) {
        assert.deepEqual(await answers(where(name, 'eq', 'Object')), {
          leyyo:
            '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
          nest: `400 ["where.0.name ${NEST_NAMES}"]`,
          naive: '200  (0)',
        });
      }
      assert.deepEqual(await answers(where('givenName', 'constructor', 'x')), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].op]',
        nest: `400 ["where.0.op ${NEST_OPS}"]`,
        naive: '200  (0)',
      });
      assert.deepEqual(await answers(where('points', 'eq', { $gt: 0 })), {
        leyyo: '422 leyyo.core.ValidationError {} [leyyo.core.TypeMismatchError $.where[0].values]',
        nest: '400 "where.0: eq of points takes 1 values of type number"',
        naive: '200  (0)',
      });
      assert.deepEqual(await answers(where('givenName', 'eq', "Ada' OR 1=1 --")), {
        leyyo: '200  (0)',
        nest: '200  (0)',
        naive: '200  (0)',
      });
      for (const row of ['paginate', 'strict'] as const) {
        assert.equal(await paged(row, "filter.givenName=Ada'%20OR%201=1%20--"), '200  (0)');
        assert.equal(
          await paged(row, "filter.givenName=$in:Ada,Bora')%20OR%20('1'='1"),
          '200 01 (1)',
        );
        assert.equal(
          await paged(row, 'sortBy=points;DROP%20TABLE%20customers:ASC&limit=2'),
          '200 01 02 (25)',
        );
        assert.equal(await paged(row, 'filter.__proto__=x'), '500 "Internal server error"');
      }
      assert.match(
        await shop.paginate.outputMatching(/is not iterable/),
        /ERROR \[ExceptionsHandler\] TypeError: \(filter\[column\] \|\| \[\]\) is not iterable\n\s+at parseFilter/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t393] a sort by a field that is not allowed or in a direction that does not exist: 422 on Leyyo, 400 on the NestJS DTO; the first-written NestJS sorts by the password hash; nestjs-paginate falls back to its default sort, also with throwOnInvalidFilter',
    async () => {
      const sort = (name: string, direction: string): unknown => ({
        orderBy: [{ name, direction }],
      });
      assert.deepEqual(await answers(sort('passwordHash', 'desc'), 'limit=3'), {
        leyyo:
          '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.orderBy[0].name]',
        nest: `400 ["orderBy.0.name ${NEST_NAMES}"]`,
        naive: '200 25 24 23 (25)',
      });
      assert.deepEqual(await answers(sort('points', 'down'), 'limit=3'), {
        leyyo:
          '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.orderBy[0].direction]',
        nest: '400 ["orderBy.0.direction must be one of the following values: asc, desc"]',
        naive: '200 01 19 12 (25)',
      });
      const two = {
        orderBy: [
          { name: 'address.city', direction: 'asc' },
          { name: 'points', direction: 'desc' },
        ],
      };
      assert.deepEqual(await answers(two, 'limit=4'), {
        leyyo: '200 04 14 24 09 (25)',
        nest: '200 04 14 24 09 (25)',
        naive: '200 04 14 24 09 (25)',
      });
      for (const row of ['paginate', 'strict'] as const) {
        assert.equal(
          await paged(row, 'sortBy=address.city:ASC&sortBy=points:DESC&limit=4'),
          '200 04 14 24 09 (25)',
        );
        assert.equal(await paged(row, 'sortBy=passwordHash:DESC&limit=3'), '200 01 02 03 (25)');
        assert.equal(await paged(row, 'sortBy=points:DOWN&limit=3'), '200 01 02 03 (25)');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t394] a filter on a nested field takes the listed path on every row; a path that is not listed, the object itself or a deeper path is refused where the fields are listed',
    async () => {
      assert.deepEqual(await answers(where('address.city', 'in', 'Lyon', 'Bremen'), 'limit=3'), {
        leyyo: '200 03 05 08 (10)',
        nest: '200 03 05 08 (10)',
        naive: '200 03 05 08 (10)',
      });
      for (const name of ['address', 'address.zip', 'address.city.length']) {
        assert.deepEqual(await answers(where(name, 'eq', 'Lyon')), {
          leyyo:
            '422 leyyo.core.ValidationError {} [leyyo.core.ChoiceMismatchError $.where[0].name]',
          nest: `400 ["where.0.name ${NEST_NAMES}"]`,
          naive: '200  (0)',
        });
      }
      assert.equal(
        await paged('paginate', 'filter.address.city=$in:Lyon,Bremen&limit=3'),
        '200 03 05 08 (10)',
      );
      assert.equal(
        await paged('strict', 'filter.address.zip=x'),
        '400 "Column \'address.zip\' is not filterable"',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t395] the total is the number of customers the filter found, also beyond the last page; nestjs-paginate runs a COUNT statement next to the SELECT of every list',
    async () => {
      const members = where('isMember', 'true');
      for (const row of ['leyyo', 'nest', 'naive'] as const) {
        assert.equal(
          cutOf(await filter(shop[row], members, 'limit=2')),
          '200, 2 records, limit 2, offset 0, total 9',
        );
        assert.equal(
          cutOf(await filter(shop[row], members, 'limit=2&offset=50')),
          '200, 0 records, limit 2, offset 50, total 9',
        );
      }
      const before = shop.paginate.output.split('\n').filter((l) => l.startsWith('query:')).length;
      assert.equal(
        cutOf(await list(shop.paginate, 'filter.isMember=1&limit=2')),
        '200, 2 records, itemsPerPage 2, totalItems 9, currentPage 1, totalPages 5',
      );
      const statements = shop.paginate.output
        .split('\n')
        .filter((l) => l.startsWith('query:'))
        .slice(before);
      assert.equal(statements.length, 2);
      assert.match(statements.join('\n'), /SELECT COUNT\(1\) AS "cnt" FROM "customers"/);
      assert.match(statements.join('\n'), /LIMIT 2/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t396] the free-text search looks only in the fields each row lists: a city is found, a password hash and an email are not, on every row',
    async () => {
      assert.deepEqual(await answers({ query: 'berl' }, 'limit=2'), {
        leyyo: '200 01 06 (5)',
        nest: '200 01 06 (5)',
        naive: '200 01 06 (5)',
      });
      for (const query of ['hash-of', 'mail.example', 'pays late']) {
        assert.deepEqual(await answers({ query }), {
          leyyo: '200  (0)',
          nest: '200  (0)',
          naive: '200  (0)',
        });
      }
      assert.equal(await paged('paginate', 'search=berl&limit=2'), '200 01 06 (5)');
      assert.equal(await paged('paginate', 'search=hash-of'), '200  (0)');
      // A column to search in that is not listed is dropped, and with it the search.
      assert.equal(
        await paged('paginate', 'searchBy=passwordHash&search=a-hash&limit=2'),
        '200 01 02 (25)',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t397] a filter of 100 conditions is run on both sides; Leyyo refuses one of 101 with a 422 (at most 100), NestJS runs 1500 and refuses 20000 by the body limit of Express with a 413',
    async () => {
      const many = (count: number): unknown => ({
        where: Array.from({ length: count }, () => ({ name: 'points', op: 'gte', values: [0] })),
      });
      const row = async (name: Row, count: number): Promise<string> => {
        const reply = await filter(shop[name], many(count), 'limit=1');
        return reply.status === 200
          ? cutOf(reply)
          : `${String(reply.status)} ${JSON.stringify(reply.body)}`;
      };
      assert.equal(await row('leyyo', 100), '200, 1 records, limit 1, offset 0, total 25');
      assert.equal(await row('nest', 100), '200, 1 records, limit 1, offset 0, total 25');
      // Since @leyyo/common-http 2.0.90 a filter body has at most 100 conditions and 10 orders;
      // up to 2.0.89 only the input limit of 10000 items refused it.
      assert.match(
        await row('leyyo', 101),
        /^422 .*"message":"Must have at most 100 items","params":\{"max":100,"path":"\$\.where","rule":"leyyo\.http\.MaxItems"\}/,
      );
      assert.equal(await row('nest', 1500), '200, 1 records, limit 1, offset 0, total 25');
      assert.equal(
        await row('nest', 20_000),
        '413 {"statusCode":413,"message":"request entity too large"}',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1129] an OR of two conditions: Leyyo runs it as a group (nvl-t400); the $or of nestjs-paginate 16.0.2, which its document lists, is not parsed and matches no customer, with no error, also with throwOnInvalidFilter',
    async () => {
      // Each condition alone finds customers.
      assert.equal(
        await paged('paginate', 'filter.address.city=$eq:Berlin'),
        '200 01 06 11 16 21 (5)',
      );
      assert.equal(await paged('paginate', 'filter.points=$gte:200'), '200 04 08 11 15 22 (5)');
      // `parseFilterToken` knows quantifiers, suffixes and operators but not `$or`: it stops
      // there, and `$or:$gte:200` is the value of an `$eq`, which no customer has.
      for (const query of [
        'filter.address.city=$eq:Berlin&filter.points=$or:$gte:200',
        'filter.points=$gte:200&filter.points=$or:$lt:10',
        'filter.points=$or:$gte:200',
      ]) {
        assert.equal(await paged('paginate', query), '200  (0)', query);
        assert.equal(await paged('strict', query), '200  (0)', query);
      }
      // Leyyo, the same OR as a group: the customers of either condition.
      const reply = await filter(shop.leyyo, {
        where: [
          {
            or: [
              { name: 'address.city', op: 'eq', values: ['Berlin'] },
              { name: 'points', op: 'gte', values: [200] },
            ],
          },
        ],
      });
      assert.equal(reply.status, 200);
      assert.equal(idsOf(reply), '01 04 06 08 11 15 16 21 22');
    },
    TEST_TIMEOUT_MS,
  );
});
