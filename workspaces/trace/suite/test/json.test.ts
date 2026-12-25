// The built-in logger of NestJS with `json: true`, which the "Logger" page of its docs shows for
// production: the same requests, one JSON line per record.
import { beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { jsonLinesOf, linesOf, TEST_TIMEOUT_MS } from './runs.ts';
import { EMAIL, GIVEN_ID, NOTIFY, traceOf, type Trace } from './trace.ts';

let nest: Trace;

/** The nested errors of a serialized error, outermost first. */
const chainOf = (error: unknown): Record<string, unknown>[] => {
  const chain: Record<string, unknown>[] = [];
  let current = error as Record<string, unknown> | undefined;
  while (current !== undefined) {
    chain.push(current);
    current = current['cause'] as Record<string, unknown> | undefined;
  }
  return chain;
};

describe('a 500 in production, the JSON logger of NestJS', () => {
  beforeAll(async () => {
    nest = await traceOf('nest', 'main', { SHOP_LOG_JSON: 'true' });
  }, TEST_TIMEOUT_MS);

  test('[nvl-t493] `ConsoleLogger({ json: true })`: the 500 is one JSON line with the three errors nested, each with its stack, and the `code` of the root error; the params of the errors are not in it, so neither the order nor an email', () => {
    const step = nest.step('given');
    assert.equal(linesOf(step.log).length, 2);
    const [service, failure] = jsonLinesOf(step.log);
    assert.deepEqual(service?.['message'], {
      msg: 'reserving stock',
      orderId: 'o-1001',
      sku: 'bike-7',
    });
    assert.equal(failure?.['level'], 'error');
    assert.equal(failure['context'], 'ExceptionsHandler');
    assert.equal(failure['message'], 'Checkout failed');
    const chain = chainOf(failure['error']);
    assert.deepEqual(
      chain.map((e) => [e['name'], e['message']]),
      [
        ['CheckoutFailedError', 'Checkout failed'],
        ['StockUnavailableError', 'The stock store is unavailable'],
        ['Error', `connect ECONNREFUSED 127.0.0.1:${String(nest.run.stockPort)}`],
      ],
    );
    assert.match(String(chain[0]?.['stack']), /\n {4}at OrderService\.place \(/);
    assert.match(String(chain[1]?.['stack']), /\n {4}at StockStore\.reserve \(/);
    assert.equal(chain[2]?.['code'], 'ECONNREFUSED');
    assert.equal(chain[2]['syscall'], 'connect');
    assert.deepEqual(Object.keys(chain[0] ?? {}).sort(), ['cause', 'message', 'name', 'stack']);
    assert.deepEqual(Object.keys(chain[1] ?? {}).sort(), ['cause', 'message', 'name', 'stack']);
    assert.equal(JSON.stringify(failure).includes('o-1001'), false);
    assert.equal(nest.run.output.includes(EMAIL), false);
    assert.equal(nest.run.output.includes(NOTIFY), false);
  });

  test('[nvl-t494] the same logger has no id, method or route in the line, an HTTP exception of status 500 or 503 is still not logged, and a forgotten cause leaves the error of the service only', () => {
    const failure = jsonLinesOf(nest.step('given').log)[1] ?? {};
    assert.deepEqual(Object.keys(failure).sort(), [
      'context',
      'error',
      'level',
      'message',
      'pid',
      'timestamp',
    ]);
    assert.equal(nest.run.output.includes(GIVEN_ID), false);
    const line = JSON.stringify(failure);
    assert.equal(line.includes('POST'), false);
    assert.equal(line.includes('o-1001/checkout'), false);
    assert.equal(line.includes(':orderId'), false);
    assert.match(
      String((failure['error'] as Record<string, unknown>)['stack']),
      /at async file:\/\/\/.*@nestjs\/core\/router\/router-proxy\.js/,
    );
    // Since NestJS 12.7 the stack names no handler (an anonymous router frame).
    assert.equal(line.includes('OrdersController.checkout'), false);
    assert.equal(nest.step('given').reply.headers['correlation-id'], undefined);
    assert.equal(nest.step('broken').log, '');
    assert.equal(nest.step('paused').log, '');
    assert.equal(nest.step('broken').reply.status, 500);
    assert.deepEqual(nest.step('paused').reply.body, {
      message: 'Checkout is paused: the stock store is unreachable',
      error: 'Service Unavailable',
      statusCode: 503,
    });
    const bare = nest.step('bare').log;
    assert.equal(bare.includes('CheckoutFailedError'), true);
    assert.equal(bare.includes('StockUnavailable'), false);
    assert.equal(bare.includes('ECONNREFUSED'), false);
  });
});

describe('the JSON logger of NestJS, the params of the errors as their own fields', () => {
  let flat: Trace;

  beforeAll(async () => {
    flat = await traceOf('nest', 'main', { SHOP_LOG_JSON: 'true', SHOP_ERROR_FLAT: 'true' });
  }, TEST_TIMEOUT_MS);

  test('[nvl-t1130] errors that keep their params as own fields: the JSON line has the primitive ones at both levels (the order id, the sku, the quantity, and the notify email in clear), but not the customer object, which holds the other email', () => {
    const failure = jsonLinesOf(flat.step('given').log)[1] ?? {};
    const chain = chainOf(failure['error']);
    assert.equal(chain[0]?.['orderId'], 'o-1001');
    assert.equal(chain[0]['notify'], NOTIFY);
    assert.equal('customer' in chain[0], false);
    assert.equal('params' in chain[0], false);
    assert.equal(chain[1]?.['sku'], 'bike-7');
    assert.equal(chain[1]['quantity'], 1);
    assert.equal(flat.run.output.includes(EMAIL), false);
  });
});
