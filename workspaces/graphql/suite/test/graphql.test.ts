// A27, GraphQL. Nest runs `@nestjs/graphql` code first with the Apollo driver as its documentation
// sets it up, in three entries: the default (`main`), the DataLoader recipe (`dataloader.main`: a
// loader per request from the context factory) and `fieldResolverEnhancers: ['guards']`
// (`guards.main`). Leyyo runs `@leyyo/graphql` with `@leyyo/graphql-http`, a batch field for the
// customer and `@CanView` for the note. Both serve the same 50 orders of two customers, and count
// the calls of the customer's resolver and every read of the store (`GET /stats`).
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;
const ORDER_COUNT = 50;

let leyyo: ShopApp;
let nest: ShopApp;
let nestLoader: ShopApp;
let nestGuards: ShopApp;

/** Sends a GraphQL query, with a bearer token when one is given. */
const query = (app: ShopApp, text: string, token?: string): Promise<ShopReply> =>
  app.send({
    method: 'POST',
    path: '/graphql',
    body: { query: text },
    ...(token === undefined ? {} : { headers: { authorization: `Bearer ${token}` } }),
  });

/** The counters of the store since the last reset. */
const statsOf = async (app: ShopApp): Promise<Json> =>
  (await app.send({ method: 'GET', path: '/stats' })).body as Json;

const dataOf = (reply: ShopReply): Json => (reply.body as { data: Json }).data;
const errorsOf = (reply: ShopReply): Json[] => (reply.body as { errors?: Json[] }).errors ?? [];
const notesOf = (reply: ShopReply, root = 'orders'): unknown[] =>
  ((dataOf(reply)[root] ?? []) as Json[]).map((o) => o['internalNote']);

beforeAll(async () => {
  [leyyo, nest, nestLoader, nestGuards] = await Promise.all([
    // Debug lines too, so the level of every line the errors write is seen.
    apps.start('leyyo', 'main', { LOG_LEVEL: 'debug' }),
    apps.start('nest'),
    apps.start('nest', 'dataloader.main'),
    apps.start('nest', 'guards.main'),
  ]);
}, SETUP_TIMEOUT_MS);

beforeEach(async () => {
  await Promise.all(
    [leyyo, nest, nestLoader, nestGuards].map((a) => a.send({ method: 'DELETE', path: '/stats' })),
  );
});

afterAll(async () => {
  await Promise.all([leyyo, nest, nestLoader, nestGuards].map((a) => a.stop()));
});

const CUSTOMERS = '{ orders { id customer { id givenName } } }';

describe('N+1', () => {
  // The complaint: a field resolver runs once per parent, so 50 orders with their customer are
  // 1 + 50 reads unless the team writes a DataLoader. Leyyo's batch field is called once for all
  // the parents (`@GraphqlField({ isBatch: true })`, `graphqlEngine.parentsOf`).
  test(
    '[nvl-t1] A27 50 orders with their customer: Nest calls the resolver 50 times and reads 1 + 50, Leyyo calls its batch field once and reads 1 + 1',
    async () => {
      const [fromLeyyo, fromNest] = await Promise.all([
        query(leyyo, CUSTOMERS),
        query(nest, CUSTOMERS),
      ]);
      assert.deepEqual(errorsOf(fromNest), []);
      assert.deepEqual(errorsOf(fromLeyyo), []);
      assert.deepEqual(dataOf(fromLeyyo), dataOf(fromNest));
      const orders = dataOf(fromNest)['orders'] as Json[];
      assert.equal(orders.length, ORDER_COUNT);
      assert.deepEqual(orders[1], {
        id: 'order-000002',
        customer: { id: 'jurgen-weissenborn', givenName: 'Jürgen' },
      });
      assert.deepEqual(await statsOf(nest), {
        orderReads: 1,
        customerReads: ORDER_COUNT,
        customerResolverCalls: ORDER_COUNT,
      });
      assert.deepEqual(await statsOf(leyyo), {
        orderReads: 1,
        customerReads: 1,
        customerResolverCalls: 1,
      });
    },
    TEST_TIMEOUT_MS,
  );

  // The fix the community gives for Nest: a DataLoader per request, created in the context
  // factory and asked in the field resolver. The reads drop to 1 + 1; the resolver still runs per
  // parent, and the loader is code of the application (two files and the context wiring).
  test(
    '[nvl-t2] A27 the same query on Nest with a DataLoader: still 50 resolver calls, but 1 + 1 reads',
    async () => {
      const reply = await query(nestLoader, CUSTOMERS);
      assert.deepEqual(errorsOf(reply), []);
      assert.equal((dataOf(reply)['orders'] as Json[]).length, ORDER_COUNT);
      assert.deepEqual(await statsOf(nestLoader), {
        orderReads: 1,
        customerReads: 1,
        customerResolverCalls: ORDER_COUNT,
      });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('field-level authorization', () => {
  // The complaint: a guard on a field resolver does not run. Nest's documentation says so too:
  // guards, interceptors and filters run for field resolvers only with `fieldResolverEnhancers`.
  // Leyyo: `@CanView({ role: ['staff'] })` on the field of the DTO; a caller who may not see it
  // reads `null`, with no error. An operation of public resolvers only needs no token, but when
  // the call sends one, `ReadCaller` of `@leyyo/security` reads the caller anyway (a token it
  // refuses is no caller, not a 401), so the staff reads the note under the public root too; an
  // authenticated root (`signedOrders`) still refuses a call without a token.
  test(
    '[nvl-t3] A27 a staff-only note under a public root: Nest by default hands it to anyone, Leyyo only to the staff, with no token needed and none refused',
    async () => {
      const notes = '{ orders { id internalNote } }';
      const allNotes = Array.from(
        { length: ORDER_COUNT },
        (_, i) => `margin note ${String(i + 1)}`,
      );
      for (const token of [undefined, 'customer-token', 'staff-token', 'forged-token']) {
        const fromNest = await query(nest, notes, token);
        assert.deepEqual(errorsOf(fromNest), [], String(token));
        assert.deepEqual(notesOf(fromNest), allNotes, String(token));
        const fromLeyyo = await query(leyyo, notes, token);
        assert.deepEqual(errorsOf(fromLeyyo), [], String(token));
        assert.deepEqual(
          notesOf(fromLeyyo),
          token === 'staff-token' ? allNotes : Array(ORDER_COUNT).fill(null),
          String(token),
        );
      }
      const signed = '{ signedOrders { id internalNote } }';
      const staff = await query(leyyo, signed, 'staff-token');
      assert.equal(notesOf(staff, 'signedOrders')[0], 'margin note 1');
      const customer = await query(leyyo, signed, 'customer-token');
      assert.deepEqual(notesOf(customer, 'signedOrders'), Array(ORDER_COUNT).fill(null));
      const anonymous = await query(leyyo, signed);
      assert.deepEqual(
        errorsOf(anonymous).map((e) => (e['extensions'] as Json)['name']),
        ['leyyo.core.UnauthorizedError'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // With `fieldResolverEnhancers: ['guards']` the guard runs once per order: a caller who is not
  // staff gets one FORBIDDEN error per order and null notes. Leyyo's field rule under the same
  // public root: the notes for the staff, null for a customer, no error for either.
  test(
    "[nvl-t4] A27 Nest with fieldResolverEnhancers: ['guards']: the field guard runs per order, 50 FORBIDDEN errors for a customer, the notes for the staff; Leyyo the same notes without an error",
    async () => {
      const notes = '{ orders { id internalNote } }';
      const customer = await query(nestGuards, notes, 'customer-token');
      const errors = errorsOf(customer);
      assert.equal(errors.length, ORDER_COUNT);
      assert.deepEqual(
        [...new Set(errors.map((e) => (e['extensions'] as Json)['code']))],
        ['FORBIDDEN'],
      );
      assert.deepEqual(notesOf(customer), Array(ORDER_COUNT).fill(null));
      const staff = await query(nestGuards, notes, 'staff-token');
      assert.deepEqual(errorsOf(staff), []);
      assert.equal(notesOf(staff)[49], 'margin note 50');
      const leyyoCustomer = await query(leyyo, notes, 'customer-token');
      assert.deepEqual(errorsOf(leyyoCustomer), []);
      assert.deepEqual(notesOf(leyyoCustomer), Array(ORDER_COUNT).fill(null));
      const leyyoStaff = await query(leyyo, notes, 'staff-token');
      assert.deepEqual(errorsOf(leyyoStaff), []);
      assert.equal(notesOf(leyyoStaff)[49], 'margin note 50');
    },
    TEST_TIMEOUT_MS,
  );
});

describe('errors in the log', () => {
  // The complaint (nestjs/graphql#2060): expected errors of resolvers, a 404, are logged as
  // errors. Also end-to-end test B7 of common-1392 on the Leyyo side: a 4xx of a resolver is a
  // debug line, a 5xx an error line. The suite runs the applications with Vitest's
  // NODE_ENV=test, so Apollo leaves out its stack traces; without NODE_ENV (`npm start`) every
  // error of Nest's answer carries `extensions.stacktrace`.
  test(
    '[nvl-t5] A27 a not-found and an outage in a resolver: Nest logs neither and answers both as INTERNAL_SERVER_ERROR, Leyyo logs the 404 at debug and the 503 at error and answers the 503 as leyyo.core.ServiceUnavailableError with its params hidden',
    async () => {
      const missing = '{ order(id: "order-999999") { id } }';
      const outage = '{ stockReport }';
      const nestBefore = nest.output.length;
      const nestMissing = await query(nest, missing);
      const nestOutage = await query(nest, outage);
      for (const [reply, message] of [
        [nestMissing, 'Order order-999999 not found'],
        [nestOutage, 'warehouse down'],
      ] as const) {
        const error = errorsOf(reply)[0] ?? {};
        assert.equal(error['message'], message);
        assert.equal((error['extensions'] as Json)['code'], 'INTERNAL_SERVER_ERROR');
      }
      // Give a late log line its time, then check that none came.
      await new Promise((resolve) => setTimeout(resolve, 500));
      assert.equal(nest.output.slice(nestBefore), '');

      const leyyoMissing = await query(leyyo, missing);
      assert.deepEqual(
        (errorsOf(leyyoMissing)[0]?.['extensions'] as Json)['name'],
        'leyyo.core.NotFoundError',
      );
      const leyyoOutage = await query(leyyo, outage);
      // Since `@leyyo/core` 2.0.165 the masked 503 has its own name and message (up to 2.0.164
      // `leyyo.core.InternalError`, "Internal error"); its params stay hidden (the log has
      // `"service":"warehouse"`).
      assert.equal(errorsOf(leyyoOutage)[0]?.['message'], 'Service unavailable');
      const { correlation, ...extensions } = errorsOf(leyyoOutage)[0]?.['extensions'] as Json;
      assert.equal(typeof correlation, 'string');
      assert.deepEqual(extensions, {
        name: 'leyyo.core.ServiceUnavailableError',
        status: 503,
        params: {},
      });
      const refused =
        /"level":"debug","logger":"OrderResolver","message":"handler refused the call","fields":\{"context":"graphql","target":"OrderResolver.order","status":404\}/;
      const failed =
        /"level":"error","logger":"OrderResolver","message":"handler failed","fields":\{"context":"graphql","target":"OrderResolver.stockReport","status":503\}/;
      assert.match(await leyyo.outputMatching(refused), refused);
      assert.match(await leyyo.outputMatching(failed), failed);
      // No line above debug for the 404.
      assert.ok(
        !leyyo.output
          .split('\n')
          .some((l) => l.includes('OrderResolver.order') && !l.includes('"level":"debug"')),
      );
    },
    TEST_TIMEOUT_MS,
  );

  // The outage of nvl-t5 is a `ServiceUnavailableException`, an `IntrinsicException` that the
  // external exception filter of NestJS does not log (core/exceptions/external-exception-filter.js).
  // The client of a service that is down throws an error of its own; that one is logged.
  test(
    '[nvl-t1108] A27 the outage as the client of the warehouse throws it, an error that is no HttpException: Nest logs it at error with its stack and answers INTERNAL_SERVER_ERROR (the 503 by name of Leyyo is nvl-t5)',
    async () => {
      const before = nest.output.length;
      const reply = await query(nest, '{ stockReportDown }');
      const error = errorsOf(reply)[0] ?? {};
      assert.equal(error['message'], 'warehouse down');
      assert.equal((error['extensions'] as Json)['code'], 'INTERNAL_SERVER_ERROR');
      const logged =
        /ERROR \[ExceptionsHandler\] WarehouseDownError: warehouse down\n {4}at OrdersResolver\.stockReportDown/;
      assert.match((await nest.outputMatching(logged)).slice(before), logged);
    },
    TEST_TIMEOUT_MS,
  );
});
