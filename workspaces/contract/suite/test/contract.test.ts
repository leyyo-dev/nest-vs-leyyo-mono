// Part A (nvl-15): one HTTP API of three routes and its client, three ways. What each row
// writes, that the three stock services and the three desks answer the same, and what a moved
// route costs.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  bikeAt,
  reserveAt,
  ROWS,
  sizeOf,
  TEST_TIMEOUT_MS,
  typeCheck,
  withPair,
  type Row,
} from './rows.ts';

const each = async <T>(scenario: (row: Row) => Promise<T>): Promise<Record<Row, T>> => {
  const [leyyo, nest, nestia] = await Promise.all(ROWS.map(scenario));
  return { leyyo, nest, nestia } as Record<Row, T>;
};

describe('an HTTP API and its client', () => {
  test(
    '[nvl-t145] the three routes of the stock service answer the same on every row: a path param, a query, a body',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'v1', async ({ stock }) => [
          await stock.send({ method: 'GET', path: '/stock/gravel-one' }),
          await stock.send({ method: 'GET', path: '/stock?branch=north&limit=1' }),
          await stock.send({
            method: 'POST',
            path: '/stock/reservations',
            body: { bikeId: 'road-pro', quantity: 2 },
          }),
        ]),
      );
      const expected: ShopReply[] = [
        { status: 200, body: { bikeId: 'gravel-one', branch: 'north', quantity: 4 } },
        {
          status: 200,
          body: {
            items: [{ bikeId: 'gravel-one', branch: 'north', quantity: 4 }],
            pagination: { limit: 1, offset: 0, total: 2 },
          },
        },
        {
          status: 201,
          body: { reservationId: 'reservation-000001', bikeId: 'road-pro', quantity: 2 },
        },
      ];
      assert.deepEqual(replies.leyyo, expected);
      assert.deepEqual(replies.nest, expected);
      assert.deepEqual(replies.nestia, expected);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t146] a second service calls the three routes through its client and answers the same on every row',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'v1', async ({ desk }) => [
          await bikeAt(desk, 'gravel-one'),
          await reserveAt(desk, 'gravel-one'),
          await desk.send({ method: 'GET', path: '/desk/branches/north' }),
        ]),
      );
      const expected: ShopReply[] = [
        { status: 200, body: { bikeId: 'gravel-one', quantity: 4 } },
        { status: 201, body: { result: 'reserved', reservationId: 'reservation-000001' } },
        { status: 200, body: { total: 2, bikeIds: ['gravel-one', 'road-pro'] } },
      ];
      assert.deepEqual(replies.leyyo, expected);
      assert.deepEqual(replies.nest, expected);
      assert.deepEqual(replies.nestia, expected);
    },
    TEST_TIMEOUT_MS,
  );

  // The stock book (the data) and the desk (the caller's own routes) are the same work on every
  // row and are not counted; the numbers are those of the tables of the README.
  test('[nvl-t147] what each row writes for the three routes and their client: files and lines without blanks and comments', () => {
    // Leyyo: the contract both sides share, the controller that serves it, the remote that calls it.
    assert.deepEqual(sizeOf('leyyo', ['contract/v1']), { files: 9, lines: 94 });
    assert.deepEqual(sizeOf('leyyo', ['server/v1']), { files: 1, lines: 31 });
    assert.deepEqual(
      sizeOf('leyyo', [
        'client/stock.remote.ts',
        'client/stock-remote.config.ts',
        'client/http-client-setup.service.ts',
      ]),
      { files: 3, lines: 22 },
    );
    assert.deepEqual(sizeOf('leyyo', ['client/stock.remote.ts']), { files: 1, lines: 6 });
    // NestJS as documented: the controller with its DTOs and exceptions, then the client with
    // the same shapes written again.
    assert.deepEqual(
      sizeOf('nest', [
        'server/v1/stock.controller.ts',
        'server/v1/stock.interface.ts',
        'server/v1/reserve.dto.ts',
        'server/v1/list-stock.query.ts',
        'server/v1/bike-not-found.exception.ts',
        'server/v1/out-of-stock.exception.ts',
        'server/v1/app.module.ts',
      ]),
      { files: 7, lines: 92 },
    );
    assert.deepEqual(
      sizeOf('nest', ['client/stock.types.ts', 'client/stock.client.ts', 'client/app.module.ts']),
      { files: 3, lines: 66 },
    );
    // nestia: the controller with its types and exceptions, one config; the client is generated.
    assert.deepEqual(
      sizeOf('nestia', [
        'server/v1',
        'shared/bike-not-found.exception.ts',
        'shared/out-of-stock.exception.ts',
      ]),
      { files: 5, lines: 83 },
    );
    assert.deepEqual(sizeOf('nestia', ['nestia.config.ts']), { files: 1, lines: 22 });
    assert.deepEqual(sizeOf('nestia', ['sdk/v1']), { files: 9, lines: 128 });
  });

  // The server moves `POST /stock/reservations` to `POST /stock/holds`; the desks are not rebuilt.
  // Leyyo's server answers the old address with a 405 (its `GET /stock/:bikeId` still matches
  // the path), which is no error the desk knows, so it passes through. The NestJS server answers
  // a 404, and both NestJS desks tell "bike not found" by that status.
  test(
    '[nvl-t148] a route moved, the client not rebuilt: Leyyo passes a 405 through, both NestJS desks read the 404 as "unknown bike"',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'moved', ({ desk }) => reserveAt(desk, 'gravel-one')),
      );
      assert.equal(replies.leyyo.status, 405);
      assert.partialDeepStrictEqual(replies.leyyo.body, {
        name: 'leyyo.core.MethodNotAllowedError',
        params: { method: 'POST', path: '/stock/reservations' },
      });
      assert.deepEqual(replies.nest, { status: 201, body: { result: 'unknown-bike' } });
      assert.deepEqual(replies.nestia, { status: 201, body: { result: 'unknown-bike' } });
    },
    TEST_TIMEOUT_MS,
  );

  // The same desk sources against the new contract. Leyyo: the path is in the contract only, so
  // the desk compiles and, run on the new contract, reserves again. nestia names the function of
  // a route after its path, so the regenerated SDK has no `stock.reservations` any more.
  test(
    '[nvl-t149] a route moved, the client rebuilt on the new contract: zero edits on Leyyo, a compile error at every call on nestia',
    async () => {
      const [leyyo, nestia] = await Promise.all([
        typeCheck('leyyo', 'moved'),
        typeCheck('nestia', 'moved'),
      ]);
      assert.deepEqual(leyyo, { code: 0, output: '' });
      assert.equal(nestia.code, 2);
      assert.match(
        nestia.output,
        /client\/desk\.controller\.ts:\d+:\d+ - error TS2339: Property 'reservations' does not exist on type/,
      );
      const reply = await withPair(
        'leyyo',
        'moved',
        ({ desk }) => reserveAt(desk, 'gravel-one'),
        '--conditions=contract-moved',
      );
      assert.deepEqual(reply, {
        status: 201,
        body: { result: 'reserved', reservationId: 'reservation-000001' },
      });
    },
    TEST_TIMEOUT_MS,
  );
});
