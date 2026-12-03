// The window of a list (nvl-41): a page, a `limit` or `offset` outside the range, one that is not
// a number, a page beyond the end, and what is no parameter of the list.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  cutOf,
  errorOf,
  filter,
  idsOf,
  linkOf,
  list,
  recordsOf,
  startShop,
  stopShop,
  TEST_TIMEOUT_MS,
  type Shop,
} from './rows.ts';

const FIRST_TWENTY = '01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20';
const ALL = `${FIRST_TWENTY} 21 22 23 24 25`;

describe('the window of a list', () => {
  let shop: Shop;

  beforeAll(async () => {
    shop = await startShop();
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await stopShop(shop);
  });

  test(
    '[nvl-t382] the second page of two customers is the same two on every row; the hand-written rows say limit, offset and total, nestjs-paginate says pages, and no row sends a hidden field',
    async () => {
      const [leyyo, nest, naive, paginate] = await Promise.all([
        list(shop.leyyo, 'limit=2&offset=2'),
        list(shop.nest, 'limit=2&offset=2'),
        list(shop.naive, 'limit=2&offset=2'),
        list(shop.paginate, 'limit=2&page=2'),
      ]);
      const page = { limit: 2, offset: 2, total: 25 };
      const cem = {
        id: 'customer-03',
        givenName: 'Cem',
        email: 'customer3@mail.example',
        address: { city: 'Lyon', country: 'FR' },
        points: 140,
        isMember: false,
        joinedAt: '2026-03-15T09:00:00.000Z',
      };
      for (const reply of [leyyo, nest, naive]) {
        assert.equal(reply.status, 200);
        assert.deepEqual(Object.keys(reply.body as object), ['items', 'pagination']);
        assert.deepEqual((reply.body as { pagination: unknown }).pagination, page);
        assert.deepEqual(recordsOf(reply)[0], cem);
        assert.equal(idsOf(reply), '03 04');
      }
      assert.equal(paginate.status, 200);
      assert.deepEqual(Object.keys(paginate.body as object), ['data', 'meta', 'links']);
      assert.deepEqual((paginate.body as { meta: unknown }).meta, {
        itemsPerPage: 2,
        totalItems: 25,
        currentPage: 2,
        totalPages: 13,
        sortBy: [['id', 'ASC']],
      });
      assert.deepEqual(recordsOf(paginate)[0], cem);
      assert.equal(idsOf(paginate), '03 04');
      assert.deepEqual((paginate.body as { links: unknown }).links, {
        first: `${shop.paginate.url}/customers?page=1&limit=2&sortBy=id:ASC`,
        previous: `${shop.paginate.url}/customers?page=1&limit=2&sortBy=id:ASC`,
        current: `${shop.paginate.url}/customers?page=2&limit=2&sortBy=id:ASC`,
        next: `${shop.paginate.url}/customers?page=3&limit=2&sortBy=id:ASC`,
        last: `${shop.paginate.url}/customers?page=13&limit=2&sortBy=id:ASC`,
      });
      // Leyyo links the neighbours in a header; the hand-written NestJS rows have none.
      assert.equal(
        await linkOf(shop.leyyo, 'limit=2&offset=2'),
        '<?limit=2&offset=4>; rel="next", <?limit=2&offset=0>; rel="prev", </infra/openapi.json>; rel="service-desc"; type="application/json"',
      );
      assert.equal(await linkOf(shop.nest, 'limit=2&offset=2'), '');
      // The Leyyo handler returns the stored records; the answer type drops the hidden fields
      // and a line says so on every request.
      assert.match(
        await shop.leyyo.outputMatching(/undeclared output fields were dropped/),
        /"message":"undeclared output fields were dropped","fields":\{"key":"leyyo\.core\.dto\.output\.dropped","type":"velo\.shop\.CustomerDto","keys":\["passwordHash","internalNote"\],"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns\."\}/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t383] a limit or an offset outside the range: Leyyo corrects it and answers what it used, the NestJS DTO refuses it with a 400, the first-written NestJS slices with it, nestjs-paginate caps a large limit and answers -3 items per page for a negative one',
    async () => {
      const windows = ['limit=0', 'limit=1000', 'limit=-3', 'offset=-5', 'limit=101&offset=-1'];
      const read = async (row: 'leyyo' | 'nest' | 'naive'): Promise<string[]> => {
        const replies = await Promise.all(windows.map((w) => list(shop[row], w)));
        return replies.map((r) => (r.status === 200 ? `${cutOf(r)}: ${idsOf(r)}` : errorOf(r)));
      };
      assert.deepEqual(await read('leyyo'), [
        '200, 1 records, limit 1, offset 0, total 25: 01',
        `200, 25 records, limit 100, offset 0, total 25: ${ALL}`,
        '200, 1 records, limit 1, offset 0, total 25: 01',
        `200, 20 records, limit 20, offset 0, total 25: ${FIRST_TWENTY}`,
        `200, 25 records, limit 100, offset 0, total 25: ${ALL}`,
      ]);
      assert.deepEqual(await read('nest'), [
        '400 ["limit must not be less than 1"]',
        '400 ["limit must not be greater than 100"]',
        '400 ["limit must not be less than 1"]',
        '400 ["offset must not be less than 0"]',
        '400 ["limit must not be greater than 100","offset must not be less than 0"]',
      ]);
      // `slice(offset, offset + limit)` with what came: nothing, everything, all but the last
      // three, nothing, the last one.
      assert.deepEqual(await read('naive'), [
        '200, 0 records, limit 0, offset 0, total 25: ',
        `200, 25 records, limit 1000, offset 0, total 25: ${ALL}`,
        '200, 22 records, limit -3, offset 0, total 25: 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22',
        '200, 0 records, limit 20, offset -5, total 25: ',
        '200, 1 records, limit 101, offset -1, total 25: 25',
      ]);
      const paginate = await Promise.all(
        ['limit=0', 'limit=1000', 'limit=-3', 'page=0', 'page=-2'].map((w) =>
          list(shop.paginate, w),
        ),
      );
      assert.deepEqual(
        paginate.map((r) => `${cutOf(r)}: ${idsOf(r)}`),
        [
          '200, 0 records, itemsPerPage 25, totalItems 25, currentPage 1, totalPages 1: ',
          `200, 25 records, itemsPerPage 100, totalItems 25, currentPage 1, totalPages 1: ${ALL}`,
          `200, 25 records, itemsPerPage -3, totalItems 25, currentPage 1, totalPages -8: ${ALL}`,
          `200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2: ${FIRST_TWENTY}`,
          `200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2: ${FIRST_TWENTY}`,
        ],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t384] a limit that is no whole number: Leyyo answers 422 and the NestJS DTO 400, both naming the parameter; the first-written NestJS and nestjs-paginate take the default for a word without saying so',
    async () => {
      const windows = ['limit=abc', 'limit=1.5', 'limit=', 'limit=5&limit=7', 'offset=abc'];
      const read = async (row: 'leyyo' | 'nest' | 'naive' | 'paginate'): Promise<string[]> => {
        const replies = await Promise.all(windows.map((w) => list(shop[row], w)));
        return replies.map((r) => (r.status === 200 ? cutOf(r) : errorOf(r)));
      };
      const leyyo = await Promise.all(windows.map((w) => list(shop.leyyo, w)));
      assert.deepEqual(
        leyyo.map(
          (r) =>
            `${String(r.status)} ${String((r.body as { items: { message: string }[] }).items[0]?.message)}`,
        ),
        [
          '422 Expected leyyo.core.Integer at $.limit, got string',
          '422 Expected leyyo.core.Integer at $.limit, got string',
          '422 Expected leyyo.core.Integer at $.limit, got string',
          '422 Expected leyyo.core.Integer at $.limit, got array',
          '422 Expected leyyo.core.Integer at $.offset, got string',
        ],
      );
      assert.deepEqual(await read('nest'), [
        '400 ["limit must not be greater than 100","limit must not be less than 1","limit must be an integer number"]',
        '400 ["limit must be an integer number"]',
        '400 ["limit must not be less than 1"]',
        '400 ["limit must not be greater than 100","limit must not be less than 1","limit must be an integer number"]',
        '400 ["offset must not be less than 0","offset must be an integer number"]',
      ]);
      assert.deepEqual(await read('naive'), [
        '200, 20 records, limit 20, offset 0, total 25',
        '400 "Validation failed (numeric string is expected)"',
        '200, 0 records, limit 0, offset 0, total 25',
        '200, 20 records, limit 20, offset 0, total 25',
        '200, 20 records, limit 20, offset 0, total 25',
      ]);
      assert.deepEqual(await read('paginate'), [
        '200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2',
        '200, 1 records, itemsPerPage 1, totalItems 25, currentPage 1, totalPages 25',
        '200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2',
        '200, 5 records, itemsPerPage 5, totalItems 25, currentPage 1, totalPages 5',
        '200, 20 records, itemsPerPage 20, totalItems 25, currentPage 1, totalPages 2',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t385] a page beyond the end is an empty list with the total on every row; Leyyo cuts a huge offset to 2147483647 and says so, nestjs-paginate answers the last page number with no record',
    async () => {
      for (const row of ['leyyo', 'nest', 'naive'] as const) {
        assert.equal(
          cutOf(await list(shop[row], 'offset=30')),
          '200, 0 records, limit 20, offset 30, total 25',
        );
      }
      assert.equal(
        cutOf(await list(shop.leyyo, 'offset=99999999999999')),
        '200, 0 records, limit 20, offset 2147483647, total 25',
      );
      assert.equal(
        cutOf(await list(shop.nest, 'offset=99999999999999')),
        '200, 0 records, limit 20, offset 99999999999999, total 25',
      );
      assert.equal(
        cutOf(await list(shop.paginate, 'page=4&limit=10')),
        '200, 0 records, itemsPerPage 10, totalItems 25, currentPage 3, totalPages 3',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t386] what is no parameter of the list is dropped on every row and the whole list is answered: a filter in the query of the plain list, paging in the body of the filter; only Leyyo writes a line for the first',
    async () => {
      const query = 'limit=2&city=Berlin&passwordHash=x';
      for (const row of ['leyyo', 'nest', 'naive'] as const) {
        assert.equal(
          cutOf(await list(shop[row], query)),
          '200, 2 records, limit 2, offset 0, total 25',
        );
        assert.equal(
          cutOf(await filter(shop[row], { limit: 3, offset: 2 })),
          '200, 20 records, limit 20, offset 0, total 25',
        );
      }
      // `offset` is no parameter of nestjs-paginate: the first page.
      assert.equal(idsOf(await list(shop.paginate, 'limit=2&offset=6&city=Berlin')), '01 02');
      const log = await shop.leyyo.outputMatching(/undeclared input fields were dropped/);
      assert.match(
        log,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"leyyo\.http\.PageQuery","keys":\["city","passwordHash"\],"fix":"Declare the fields, or mark the DTO @AllowExtraProperties\(\) or @Strict\(\)\."\}/,
      );
      // The `limit` and `offset` of the body leave no line: they are fields of the input, read
      // from the query.
      assert.doesNotMatch(log, /"keys":\["limit"/);
      assert.doesNotMatch(shop.nest.output, /city|passwordHash/);
    },
    TEST_TIMEOUT_MS,
  );
});
