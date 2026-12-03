// What it takes on the built-in logger: nestjs-cls for the id of the call, an interceptor for the
// name of the handler and an exception filter that logs and answers them (`nest/src/cls/`).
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
  traceOf,
  UUID,
  type StepName,
  type Trace,
} from './trace.ts';

let nest: Trace;
let leyyo: Trace;

/** The `handler failed` line the filter wrote for a request: its `message` object. */
const failed = (name: StepName): Record<string, unknown> => {
  const line = jsonLinesOf(nest.step(name).log).find((l) => l['context'] === 'TraceFilter');
  assert.ok(line, `no line of the filter for ${name}`);
  return line['message'] as Record<string, unknown>;
};

describe('a 500 in production, nestjs-cls with a filter of the application', () => {
  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([traceOf('nest', 'cls.main'), traceOf('leyyo', 'main')]);
  }, TEST_TIMEOUT_MS);

  test("[nvl-t501] the id, the handler, the method and the route are in the line of the 500, the id in the header and the body of the answer, and an HTTP exception of status 500 is logged; the service's own line has no id, the error is one inspected text with both emails in clear, and an id of 2,000 characters is taken as it is where Leyyo replaces it", () => {
    const line = failed('given');
    assert.deepEqual(
      { ...line, err: '' },
      {
        msg: 'handler failed',
        correlation: GIVEN_ID,
        handler: 'OrdersController.checkout',
        method: 'POST',
        route: '/orders/:orderId/checkout',
        err: '',
      },
    );
    const err = String(line['err']);
    assert.match(err, /^\{ CheckoutFailedError: Checkout failed\n/);
    assert.match(err, /\[cause\]: \{ StockUnavailableError: The stock store is unavailable\n/);
    assert.match(err, /code: 'ECONNREFUSED'/);
    assert.match(err, / at StockStore\.reserve \(/);
    assert.ok(err.includes("params: { sku: 'bike-7', quantity: 1 }"));
    assert.ok(err.includes(`notify: '${NOTIFY}'`));
    assert.ok(err.includes(`email: '${EMAIL}'`));

    const given = nest.step('given').reply;
    assert.deepEqual(given.body, {
      statusCode: 500,
      message: 'Internal server error',
      correlation: GIVEN_ID,
    });
    assert.equal(given.headers['correlation-id'], GIVEN_ID);
    assert.deepEqual(internalsIn(given.text), []);

    const absent = nest.step('absent');
    const id = String(absent.reply.headers['correlation-id']);
    assert.match(id, UUID);
    assert.equal(failed('absent')['correlation'], id);
    assert.equal((absent.reply.body as Record<string, unknown>)['correlation'], id);

    const service = jsonLinesOf(nest.step('given').log).find(
      (l) => l['context'] === 'OrderService',
    );
    assert.deepEqual(service?.['message'], {
      msg: 'reserving stock',
      orderId: 'o-1001',
      sku: 'bike-7',
    });
    assert.equal(JSON.stringify(service).includes(GIVEN_ID), false);

    assert.equal(failed('broken')['handler'], 'OrdersController.checkoutBroken');
    assert.deepEqual(nest.step('broken').reply.body, {
      statusCode: 500,
      message: 'Internal server error',
      correlation: GIVEN_ID,
    });

    assert.equal(nest.step('paused').reply.status, 503);
    assert.deepEqual(nest.step('paused').reply.body, {
      statusCode: 503,
      message: 'Internal server error',
      correlation: GIVEN_ID,
    });
    assert.equal(String(failed('bare')['err']).includes('StockUnavailable'), false);

    for (const [name, sent] of [
      ['long', LONG_ID],
      ['odd', ODD_ID],
    ] as const) {
      assert.equal(failed(name)['correlation'], sent);
      assert.equal(nest.step(name).reply.headers['correlation-id'], sent);
      const replaced = String(leyyo.step(name).reply.headers['correlation-id']);
      assert.match(replaced, UUID);
      assert.equal(leyyo.step(name).log.includes(sent), false);
    }
  });
});
