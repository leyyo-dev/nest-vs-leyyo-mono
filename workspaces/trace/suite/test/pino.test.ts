// The community row: nestjs-pino as its README sets it up, then with the request id read from the
// caller's header (the `genReqId` of pino-http's README) and pino's `redact`.
import { beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { jsonLinesOf, TEST_TIMEOUT_MS } from './runs.ts';
import {
  EMAIL,
  GIVEN_ID,
  internalsIn,
  LONG_ID,
  NOTIFY,
  ODD_ID,
  pathsHolding,
  traceOf,
  UUID,
  type StepName,
  type Trace,
} from './trace.ts';

let plain: Trace;
let tuned: Trace;

const PERSONAL = [EMAIL, NOTIFY, encodeURIComponent(NOTIFY)];

/** The lines of a request as `[level, context, msg]`. */
const heads = (trace: Trace, name: StepName): unknown[][] =>
  jsonLinesOf(trace.step(name).log).map((l) => [l['level'], l['context'], l['msg']]);

/** A field of a parsed line that is an object. */
const part = (line: Record<string, unknown> | undefined, key: string): Record<string, unknown> =>
  line?.[key] as Record<string, unknown>;

describe('a 500 in production, nestjs-pino', () => {
  beforeAll(async () => {
    [plain, tuned] = await Promise.all([
      traceOf('nest', 'pino.main'),
      traceOf('nest', 'pino.main', { SHOP_PINO: 'tuned' }),
    ]);
  }, TEST_TIMEOUT_MS);

  test("[nvl-t495] nestjs-pino as its README sets it up: the failing request is three JSON lines (the service's, the error at level 50, `request errored` at level 30), each with the method, the URL and a request id that is a counter; the caller's id is only among the logged headers and in no answer", () => {
    assert.deepEqual(heads(plain, 'given'), [
      [30, 'OrderService', 'reserving stock'],
      [50, 'ExceptionsHandler', 'Checkout failed'],
      [30, undefined, 'request errored'],
    ]);
    const lines = jsonLinesOf(plain.step('given').log);
    assert.deepEqual(
      lines.map((l) => part(l, 'req')['id']),
      [1, 1, 1],
    );
    assert.deepEqual(
      jsonLinesOf(plain.step('absent').log).map((l) => part(l, 'req')['id']),
      [2, 2, 2],
    );
    const req = part(lines[1], 'req');
    assert.equal(req['method'], 'POST');
    assert.equal(req['url'], '/orders/o-1001/checkout?notify=grace%40velo.example');
    assert.equal((req['headers'] as Record<string, unknown>)['correlation-id'], GIVEN_ID);
    assert.deepEqual(pathsHolding(lines[1], [GIVEN_ID]), ['req.headers.correlation-id']);
    const reply = plain.step('given').reply;
    assert.deepEqual(reply.body, { statusCode: 500, message: 'Internal server error' });
    assert.equal(reply.headers['correlation-id'], undefined);
    assert.equal(JSON.stringify(lines).includes('OrdersController'), false);
    assert.equal(JSON.stringify(lines).includes(':orderId'), false);
  });

  test('[nvl-t496] the chain on nestjs-pino: the messages of the three errors are joined into `err.message` and their stacks into `err.stack`; the params of the outer error are logged, those of its cause and the `code` of the root error are not', () => {
    const err = part(jsonLinesOf(plain.step('given').log)[1], 'err');
    assert.deepEqual(Object.keys(err).sort(), ['message', 'name', 'params', 'stack', 'type']);
    assert.equal(
      err['message'],
      `Checkout failed: The stock store is unavailable: connect ECONNREFUSED 127.0.0.1:${String(plain.run.stockPort)}`,
    );
    const stack = String(err['stack']);
    assert.match(stack, /^CheckoutFailedError: Checkout failed\n {4}at OrderService\.place \(/);
    assert.match(
      stack,
      /\ncaused by: StockUnavailableError: The stock store is unavailable\n {4}at StockStore\.reserve \(/,
    );
    assert.match(stack, /\ncaused by: Error: connect ECONNREFUSED 127\.0\.0\.1:\d+\n/);
    assert.deepEqual(err['params'], {
      orderId: 'o-1001',
      notify: NOTIFY,
      customer: { sku: 'bike-7', quantity: 1, email: EMAIL },
    });
    const line = JSON.stringify(err);
    assert.equal(line.includes('syscall'), false);
    assert.equal(line.includes('errno'), false);
  });

  test('[nvl-t497] personal data on nestjs-pino without `redact`: both emails are in every line of the request, in the URL, the query and the params of the error', () => {
    const lines = jsonLinesOf(plain.step('given').log);
    assert.deepEqual(pathsHolding(lines[0], PERSONAL), ['req.query.notify', 'req.url']);
    assert.deepEqual(pathsHolding(lines[1], PERSONAL), [
      'err.params.customer.email',
      'err.params.notify',
      'req.query.notify',
      'req.url',
    ]);
    assert.deepEqual(pathsHolding(lines[2], PERSONAL), [
      'err.params.customer.email',
      'err.params.notify',
      'req.query.notify',
      'req.url',
    ]);
  });

  test('[nvl-t498] an HTTP exception of status 500 or 503 on nestjs-pino: logged, with its chain, as one line at level 30 (`info`); no line of the request is at level 50; the caller gets the message of the exception, and a forgotten cause leaves the error of the service only', () => {
    for (const [name, status, type] of [
      ['broken', 500, 'InternalServerErrorException'],
      ['paused', 503, 'ServiceUnavailableException'],
    ] as const) {
      assert.deepEqual(heads(plain, name), [[30, undefined, 'request errored']]);
      const line = jsonLinesOf(plain.step(name).log)[0];
      assert.equal(part(line, 'res')['statusCode'], status);
      assert.equal(part(line, 'err')['type'], type);
      assert.match(
        String(part(line, 'err')['message']),
        /: The stock store is unavailable: connect ECONNREFUSED /,
      );
      assert.equal(plain.step(name).reply.status, status);
    }
    for (const trace of [plain, tuned]) {
      assert.deepEqual(trace.step('broken').reply.body, {
        message: 'Checkout failed: the stock store is unreachable',
        error: 'Internal Server Error',
        statusCode: 500,
      });
      assert.deepEqual(trace.step('paused').reply.body, {
        message: 'Checkout is paused: the stock store is unreachable',
        error: 'Service Unavailable',
        statusCode: 503,
      });
      const bare = trace.step('bare').log;
      assert.equal(bare.includes('CheckoutFailedError'), true);
      assert.equal(bare.includes('StockUnavailable'), false);
      assert.equal(bare.includes('ECONNREFUSED'), false);
    }
  });

  test('[nvl-t499] nestjs-pino with `genReqId` and `redact`: the id of the caller, or a new UUID, is the `req.id` of every line and a header of the answer, not a field of its body; the listed paths are masked and the URL with them', () => {
    const lines = jsonLinesOf(tuned.step('given').log);
    assert.deepEqual(
      lines.map((l) => part(l, 'req')['id']),
      [GIVEN_ID, GIVEN_ID, GIVEN_ID],
    );
    const given = tuned.step('given').reply;
    assert.equal(given.headers['correlation-id'], GIVEN_ID);
    assert.deepEqual(given.body, { statusCode: 500, message: 'Internal server error' });
    assert.deepEqual(internalsIn(given.text), []);

    const absent = tuned.step('absent');
    const id = String(absent.reply.headers['correlation-id']);
    assert.match(id, UUID);
    assert.deepEqual(
      jsonLinesOf(absent.log).map((l) => part(l, 'req')['id']),
      [id, id, id],
    );
    assert.notEqual(tuned.step('absent-2').reply.headers['correlation-id'], id);

    assert.deepEqual(pathsHolding(lines, PERSONAL), []);
    assert.equal(part(lines[1], 'req')['url'], '[Redacted]');
    assert.deepEqual(part(lines[1], 'req')['params'], { splat: ['orders', 'o-1001', 'checkout'] });
    assert.deepEqual(part(lines[1], 'err')['params'], {
      orderId: 'o-1001',
      notify: '[Redacted]',
      customer: { sku: 'bike-7', quantity: 1, email: '[Redacted]' },
    });
    assert.equal(tuned.run.output.includes(EMAIL), false);
  });

  test('[nvl-t500] an id of 2,000 characters and an id with quotes and angle brackets: nestjs-pino with `genReqId` as written takes both as they are, into the log and the answer', () => {
    for (const [name, id] of [
      ['long', LONG_ID],
      ['odd', ODD_ID],
    ] as const) {
      const step = tuned.step(name);
      assert.equal(step.reply.headers['correlation-id'], id);
      assert.deepEqual(
        jsonLinesOf(step.log).map((l) => part(l, 'req')['id']),
        [id, id, id],
      );
    }
  });
});
