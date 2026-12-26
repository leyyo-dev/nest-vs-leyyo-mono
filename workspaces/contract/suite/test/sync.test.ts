// Part B (nvl-18): the server changes and the client does not. Every state of the stock service
// is a built process of its own; the desk of each row is the one built against the first state.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import {
  bikeAt,
  reserveAt,
  ROWS,
  TEST_TIMEOUT_MS,
  typeCheck,
  withPair,
  type Row,
  type ServerState,
} from './rows.ts';

const each = async <T>(scenario: (row: Row) => Promise<T>): Promise<Record<Row, T>> => {
  const [leyyo, nest, nestia] = await Promise.all(ROWS.map(scenario));
  return { leyyo, nest, nestia } as Record<Row, T>;
};

/** The body of an answer as an object, to read single fields of it. */
const bodyOf = (reply: { readonly body: unknown }): Record<string, unknown> =>
  reply.body as Record<string, unknown>;

describe('errors across two services', () => {
  // Leyyo: `catch (e) { if (e instanceof BikeNotFoundError) ...; if (e instanceof OutOfStockError)
  // ... e.params['available'] }`. NestJS: `isAxiosError(e) && e.response?.status === 404` and
  // `=== 409`, the count from `e.response.data`. nestia: `e instanceof api.HttpError && e.status
  // === 404` and `=== 409`, the count from the body parsed by `e.toJSON()`.
  test(
    '[nvl-t150] "bike not found" and "out of stock" are told apart on every row: by class on Leyyo, by status on both NestJS rows',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'v1', async ({ desk }) => [
          await reserveAt(desk, 'ghost'),
          await reserveAt(desk, 'city-e'),
        ]),
      );
      for (const row of ROWS) {
        assert.deepEqual(replies[row], [
          { status: 201, body: { result: 'unknown-bike' } },
          { status: 201, body: { result: 'sold-out', available: 0 } },
        ]);
      }
    },
    TEST_TIMEOUT_MS,
  );

  // `GET /desk/bikes/:bikeId` catches nothing. Leyyo revives the error of the stock service and
  // answers it again: its name, message, params and status. Since `@leyyo/core` 2.0.165 the answer
  // has no `services`: the caller of the desk is a plain HTTP caller, and so is the desk for the
  // stock service, and nothing is trusted by default. With `SERVER_IS_BAGGAGE_TRUSTED=true` on
  // both processes the field is back, with both services in it.
  // An `AxiosError` is no `HttpException`, so NestJS answers a 500; nestia's `HttpError` has a
  // `status`, which Nest answers with, the body of the stock service as a string in `message`.
  test(
    '[nvl-t151] an error the caller does not catch: Leyyo answers the same 404 by name, without the services it went through unless the hops are marked trusted, NestJS a 500, nestia a 404 around the body as a string',
    async () => {
      const [replies, trusted] = await Promise.all([
        each((row) =>
          withPair(row, 'v1', async ({ desk }) => ({
            reply: await bikeAt(desk, 'ghost'),
            output: await desk.outputMatching(/AxiosError/, row === 'nest' ? 2_000 : 0),
          })),
        ),
        withPair('leyyo', 'v1', ({ desk }) => bikeAt(desk, 'ghost'), '', {
          SERVER_IS_BAGGAGE_TRUSTED: 'true',
        }),
      ]);
      const answered = {
        name: 'velo.shop.BikeNotFoundError',
        message: 'Bike ghost is not sold here',
        params: { bikeId: 'ghost' },
        status: 404,
      };
      assert.equal(replies.leyyo.reply.status, 404);
      assert.deepEqual(Object.keys(bodyOf(replies.leyyo.reply)).sort(), [
        'correlation',
        'message',
        'name',
        'params',
        'status',
        'time',
      ]);
      assert.partialDeepStrictEqual(replies.leyyo.reply.body, answered);
      assert.equal(trusted.status, 404);
      assert.partialDeepStrictEqual(trusted.body, {
        ...answered,
        services: ['nest-vs-leyyo-contract-leyyo', 'nest-vs-leyyo-contract-leyyo'],
      });
      // The params are the ones the stock service sent: the time the outgoing call took is not
      // added to them, and no `$durationMs` or `$durationKind` reaches the caller either.
      assert.deepEqual(bodyOf(replies.leyyo.reply)['params'], { bikeId: 'ghost' });
      assert.doesNotMatch(JSON.stringify(replies.leyyo.reply.body), /duration/i);
      assert.deepEqual(replies.nest.reply, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.match(
        replies.nest.output,
        /ERROR \[ExceptionsHandler\] AxiosError: Request failed with status code 404/,
      );
      assert.deepEqual(replies.nestia.reply, {
        status: 404,
        body: {
          path: '/stock/ghost',
          message: '{"message":"Bike ghost is not sold here","error":"Not Found","statusCode":404}',
        },
      });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the server renames a field of an answer', () => {
  test(
    '[nvl-t152] `quantity` renamed to `available`, at compile time: the Leyyo desk and the nestia desk stop on the new contract, the hand-written client has nothing to compile against',
    async () => {
      const [leyyo, nestia] = await Promise.all([
        typeCheck('leyyo', 'renamed'),
        typeCheck('nestia', 'renamed'),
      ]);
      assert.notEqual(leyyo.code, 0);
      assert.match(
        leyyo.output,
        /src\/client\/desk\.controller\.ts\(\d+,\d+\): error TS2339: Property 'quantity' does not exist on type 'StockDto'\./,
      );
      assert.notEqual(nestia.code, 0);
      assert.match(
        nestia.output,
        /client\/desk\.controller\.ts:\d+:\d+ - error TS2339: Property 'quantity' does not exist on type 'Stock'\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  // No row checks anything at start: every desk starts next to the changed server. At the first
  // call the Leyyo remote refuses the answer that is no `StockDto` (a 502, its details in the
  // log only); the hand-written client hands `undefined` on, and the field is gone from the
  // desk's answer; the SDK of nestia hands it on too, and the desk's own `TypedRoute` refuses
  // its own answer.
  test(
    '[nvl-t153] `quantity` renamed to `available`, the client not rebuilt: a 502 on Leyyo, a 200 without the quantity on NestJS, a 500 that names the field on nestia',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'renamed', async ({ desk }) => ({
          reply: await bikeAt(desk, 'gravel-one'),
          output: await desk.outputMatching(/HttpClientBodyError/, row === 'leyyo' ? 2_000 : 0),
        })),
      );
      assert.equal(replies.leyyo.reply.status, 502);
      assert.partialDeepStrictEqual(replies.leyyo.reply.body, {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
        params: {},
      });
      // Not in development, so no `chain` (nvl-t1135).
      assert.equal((replies.leyyo.reply.body as { chain?: unknown }).chain, undefined);
      assert.match(
        replies.leyyo.output,
        /"name":"leyyo\.http\.HttpClientBodyError","group":"connection","message":"GET http:\/\/127\.0\.0\.1:\d+\/stock\/gravel-one answered a body that cannot be read"/,
      );
      // The log names both sides of the rename: the field that came and the field that did not.
      assert.match(
        replies.leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.Stock","keys":\["available"\],"fix":"Declare the fields, or mark the DTO @AllowExtraProperties\(\) or @Strict\(\)\."\}/,
      );
      assert.match(
        replies.leyyo.output,
        /Suppressed: TypeMismatchError: Expected leyyo\.core\.Integer at \$\.quantity, got undefined/,
      );
      assert.deepEqual(replies.nest.reply, { status: 200, body: { bikeId: 'gravel-one' } });
      assert.doesNotMatch(replies.nest.output, /ERROR|WARN/);
      assert.deepEqual(replies.nestia.reply, {
        status: 500,
        body: {
          path: '$input.quantity',
          reason: 'Error on TypedRoute.Get(): invalid type on $input.quantity, expect to be number',
          expected: 'number',
          message: 'Response body data is not following the promised type.',
        },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1135] the same rename with the desk in development: the 502 names the field in `chain` (since @leyyo/core 2.0.305); in production it stays without detail',
    async () => {
      const reply = await withPair(
        'leyyo',
        'renamed',
        async ({ desk }) => bikeAt(desk, 'gravel-one'),
        '',
        { DEPLOY_ENV: 'development' },
      );
      assert.equal(reply.status, 502);
      assert.partialDeepStrictEqual(reply.body, {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
        chain: [
          { name: 'leyyo.http.HttpClientBodyError' },
          {
            message: 'Input is not valid',
            items: [{ message: 'Expected leyyo.core.Integer at $.quantity, got undefined' }],
          },
        ],
      });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the server makes a field of a request required', () => {
  test(
    '[nvl-t154] `branch` required, at compile time: the Leyyo desk and the nestia desk stop on the new contract, `branch` is missing (TS2345 on TypeScript 6, TS2741 under ttsc)',
    async () => {
      const [leyyo, nestia] = await Promise.all([
        typeCheck('leyyo', 'required'),
        typeCheck('nestia', 'required'),
      ]);
      assert.notEqual(leyyo.code, 0);
      assert.match(
        leyyo.output,
        /src\/client\/desk\.controller\.ts\(\d+,\d+\): error TS2345: [^\n]*\n\s+Property 'branch' is missing in type '\{ bikeId: string; quantity: number; \}' but required in type 'ReserveDto'\./,
      );
      assert.notEqual(nestia.code, 0);
      assert.match(
        nestia.output,
        /client\/desk\.controller\.ts:\d+:\d+ - error TS2741: Property 'branch' is missing in type '\{ bikeId: string; quantity: number; \}' but required in type 'ReserveBody'\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  // Every server refuses the request (422, 400, 400). Leyyo revives the `ValidationError` with
  // its items and answers it again; NestJS answers a 500 and logs the `AxiosError`; nestia
  // answers the 400 around the body as a string.
  test(
    '[nvl-t155] `branch` required, the client not rebuilt: the 422 with its item reaches the caller on Leyyo, a 500 on NestJS, a 400 around a string on nestia',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'required', async ({ desk }) => ({
          reply: await reserveAt(desk, 'gravel-one'),
          output: await desk.outputMatching(/AxiosError/, row === 'nest' ? 2_000 : 0),
        })),
      );
      assert.equal(replies.leyyo.reply.status, 422);
      assert.partialDeepStrictEqual(replies.leyyo.reply.body, {
        name: 'leyyo.core.ValidationError',
        params: { type: 'velo.shop.Reserve' },
        items: [
          {
            name: 'leyyo.core.TypeMismatchError',
            message: 'Expected leyyo.core.PlainText at $.branch, got undefined',
            params: { path: '$.branch', expected: 'leyyo.core.PlainText', actual: 'undefined' },
          },
        ],
      });
      // The params are the ones the stock service sent, without the time of the outgoing call.
      assert.deepEqual(bodyOf(replies.leyyo.reply)['params'], { type: 'velo.shop.Reserve' });
      assert.deepEqual(replies.nest.reply, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.match(
        replies.nest.output,
        /ERROR \[ExceptionsHandler\] AxiosError: Request failed with status code 400/,
      );
      assert.equal(replies.nestia.reply.status, 400);
      assert.equal(bodyOf(replies.nestia.reply)['path'], '/stock/reservations');
      assert.match(
        String(bodyOf(replies.nestia.reply)['message']),
        /^\{"errors":\[\{"path":"\$input\.branch","expected":"string",/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the server adds an error to a route', () => {
  test(
    '[nvl-t156] a new error, at compile time: no row notices, the unchanged desk compiles on the new contract',
    async () => {
      const [leyyo, nestia] = await Promise.all([
        typeCheck('leyyo', 'new-error'),
        typeCheck('nestia', 'new-error'),
      ]);
      assert.deepEqual(leyyo, { code: 0, output: '' });
      assert.equal(nestia.code, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // `GET /stock/:bikeId` now answers a 423 for a bike of the south branch; the desk route
  // catches nothing. The class is not in the contract the Leyyo desk was built with, and its
  // name, message and params still reach the caller.
  test(
    '[nvl-t157] a new error with a new status (423), the client not rebuilt: it passes through by name on Leyyo, a 500 on NestJS, a 423 around a string on nestia',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'new-error', ({ desk }) => bikeAt(desk, 'city-e')),
      );
      assert.equal(replies.leyyo.status, 423);
      assert.partialDeepStrictEqual(replies.leyyo.body, {
        name: 'velo.shop.StockFrozenError',
        message: 'The stock of branch south is being counted',
        params: { branch: 'south' },
      });
      assert.deepEqual(replies.nest, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.deepEqual(replies.nestia, {
        status: 423,
        body: {
          path: '/stock/city-e',
          message:
            '{"statusCode":423,"error":"Locked","message":"The stock of branch south is being counted","branch":"south"}',
        },
      });
    },
    TEST_TIMEOUT_MS,
  );

  // `POST /stock/reservations` now answers a second 409, "the bike is recalled", next to "out
  // of stock". A desk that tells errors apart by status takes it for the one it knows.
  test(
    '[nvl-t158] a new error with a known status (409), the client not rebuilt: it is no OutOfStockError on Leyyo and passes through, both NestJS desks answer "sold out" without a count',
    async () => {
      const replies = await each((row) =>
        withPair(row, 'new-error', async ({ desk }) => ({
          recalled: await reserveAt(desk, 'road-pro'),
          soldOut: await reserveAt(desk, 'city-e'),
        })),
      );
      const soldOut = { status: 201, body: { result: 'sold-out', available: 0 } };
      assert.equal(replies.leyyo.recalled.status, 409);
      assert.partialDeepStrictEqual(replies.leyyo.recalled.body, {
        name: 'velo.shop.BikeRecalledError',
        message: 'Bike road-pro is recalled by its maker',
        params: { bikeId: 'road-pro' },
      });
      assert.deepEqual(replies.leyyo.soldOut, soldOut);
      const misread = { recalled: { status: 201, body: { result: 'sold-out' } }, soldOut };
      assert.deepEqual(replies.nest, misread);
      assert.deepEqual(replies.nestia, misread);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the client at start', () => {
  // The address of the stock service is a port nobody listens on.
  test(
    '[nvl-t159] no row asks the server anything at start: every desk starts without a stock service, and its first call fails',
    async () => {
      const replies = await each(async (row) => {
        const desk = await apps.start(
          row === 'leyyo' ? 'leyyo' : 'nest',
          row === 'nestia' ? 'nestia/client.main' : 'client.main',
          { STOCK_REMOTE_BASE_URL: 'http://127.0.0.1:9' },
        );
        try {
          return await bikeAt(desk, 'gravel-one');
        } finally {
          await desk.stop();
        }
      });
      assert.equal(replies.leyyo.status, 502);
      assert.equal(bodyOf(replies.leyyo)['name'], 'leyyo.core.InternalError');
      assert.deepEqual(replies.nest, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.deepEqual(replies.nestia, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t160] every state of the stock service is a process that starts, on every row',
    async () => {
      const states: readonly ServerState[] = ['v1', 'moved', 'renamed', 'required', 'new-error'];
      for (const state of states) {
        const replies = await each((row) =>
          withPair(row, state, ({ stock }) =>
            stock.send({ method: 'GET', path: '/stock?limit=1&offset=2' }),
          ),
        );
        for (const row of ROWS) {
          assert.equal(replies[row].status, 200, `${row} ${state}`);
          assert.deepEqual(bodyOf(replies[row])['pagination'], { limit: 1, offset: 2, total: 3 });
        }
      }
    },
    TEST_TIMEOUT_MS,
  );
});
