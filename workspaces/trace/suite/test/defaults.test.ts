// A 500 in production on the documented defaults: the text logger and the exception filter of
// NestJS next to Leyyo's JSON log. The stock server is down, so the store fails with the error of
// `node:net`, the store wraps it and the service wraps the store's error.
import { beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { jsonLinesOf, linesOf, TEST_TIMEOUT_MS } from './runs.ts';
import {
  EMAIL,
  GIVEN_ID,
  goodOf,
  internalsIn,
  NOTIFY,
  traceOf,
  UUID,
  type StepName,
  type Trace,
} from './trace.ts';

let nest: Trace;
let leyyo: Trace;

/** The lines Leyyo wrote for a request. */
const leyyoLines = (name: StepName): Record<string, unknown>[] => jsonLinesOf(leyyo.step(name).log);

/** The `handler failed` line of a request of the Leyyo run. */
const failed = (name: StepName): Record<string, unknown> => {
  const line = leyyoLines(name).find((l) => l['message'] === 'handler failed');
  assert.ok(line, `no "handler failed" line for ${name}`);
  return line;
};

/** A field of a parsed line that is an object. */
const part = (line: Record<string, unknown>, key: string): Record<string, unknown> =>
  line[key] as Record<string, unknown>;

/** The `connect ECONNREFUSED` message of the run's stock port. */
const refused = (trace: Trace): string =>
  `connect ECONNREFUSED 127.0.0.1:${String(trace.run.stockPort)}`;

/** The `errno` of the refused connection as NestJS prints it (it differs by platform). */
const errnoOf = (log: string): number => Number(/errno: (-\d+),\n/.exec(log)?.[1]);

describe('a 500 in production, the documented defaults', () => {
  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([traceOf('nest', 'main'), traceOf('leyyo', 'main')]);
  }, TEST_TIMEOUT_MS);

  test(
    "[nvl-t482] the stock server up: both answer 201 and log the service's own line; Leyyo's line carries the id of the caller and the route, NestJS's neither",
    async () => {
      const [n, l] = await Promise.all([goodOf('nest', 'main'), goodOf('leyyo', 'main')]);
      assert.equal(n?.reply.status, 201);
      assert.deepEqual(n.reply.body, { orderId: 'o-1001', status: 'placed' });
      assert.match(n.log, /LOG \[OrderService\] Object\(3\) \{\n {2}msg: 'reserving stock',/);
      assert.doesNotMatch(n.log, /ERROR/);
      assert.equal(n.log.includes(GIVEN_ID), false);
      assert.equal(n.log.includes('o-1001/checkout'), false);

      assert.equal(l?.reply.status, 201);
      assert.deepEqual(l.reply.body, { orderId: 'o-1001', status: 'placed' });
      const lines = jsonLinesOf(l.log);
      assert.deepEqual(
        lines.map((i) => [i['level'], i['logger'], i['message']]),
        [['info', 'OrderService', 'reserving stock']],
      );
      assert.equal(part(lines[0] ?? {}, 'context')['correlationId'], GIVEN_ID);
      assert.equal(part(lines[0] ?? {}, 'attributes')['http.route'], '/orders/:orderId/checkout');
      assert.equal(l.reply.headers['correlation-id'], GIVEN_ID);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t483] what the caller of the 500 gets: nothing of the failure on either side; NestJS answers two fields, Leyyo adds the id and the time, and the name of the service only for a caller the service is told to trust (`SERVER_IS_BAGGAGE_TRUSTED=true`)',
    async () => {
      const n = nest.step('given').reply;
      assert.equal(n.status, 500);
      assert.equal(n.statusText, 'Internal Server Error');
      assert.deepEqual(n.body, { statusCode: 500, message: 'Internal server error' });
      assert.deepEqual(internalsIn(n.text), []);
      assert.equal(n.headers['x-powered-by'], 'Express');

      const l = leyyo.step('given').reply;
      assert.equal(l.status, 500);
      assert.equal(l.statusText, 'leyyo.core.InternalError');
      const body = l.body as Record<string, unknown>;
      assert.deepEqual(Object.keys(body).sort(), [
        'correlation',
        'message',
        'name',
        'params',
        'status',
        'time',
      ]);
      assert.deepEqual(
        { ...body, time: 0 },
        {
          name: 'leyyo.core.InternalError',
          message: 'Internal error',
          params: {},
          status: 500,
          time: 0,
          correlation: GIVEN_ID,
        },
      );
      assert.deepEqual(internalsIn(l.text), []);
      assert.equal(l.headers['x-powered-by'], undefined);

      // The same request to a service that trusts its HTTP callers: the body names the service.
      const trusted = await traceOf('leyyo', 'main', { SERVER_IS_BAGGAGE_TRUSTED: 'true' });
      const t = trusted.step('given').reply;
      assert.equal(t.status, 500);
      assert.deepEqual(
        { ...(t.body as Record<string, unknown>), time: 0 },
        {
          name: 'leyyo.core.InternalError',
          message: 'Internal error',
          params: {},
          status: 500,
          time: 0,
          correlation: GIVEN_ID,
          services: ['nest-vs-leyyo-trace-leyyo'],
        },
      );
      assert.deepEqual(internalsIn(t.text), []);
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t484] one failing request in the log: NestJS writes one record of 34 text lines, Leyyo one JSON line; each also has the line of the service', () => {
    const n = linesOf(nest.step('given').log);
    assert.equal(n.filter((i) => i.startsWith('[Nest]')).length, 2);
    assert.equal(n.filter((i) => i.includes(' ERROR [ExceptionsHandler] ')).length, 1);
    const record = n.slice(n.findIndex((i) => i.includes('ERROR [ExceptionsHandler]')));
    assert.equal(record.length, 34);
    assert.equal(record.at(-1), '}');

    const l = leyyoLines('given');
    assert.deepEqual(
      l.map((i) => [i['level'], i['logger'], i['message']]),
      [
        ['info', 'OrderService', 'reserving stock'],
        ['error', 'OrdersController', 'handler failed'],
      ],
    );
    assert.equal(linesOf(leyyo.step('given').log).length, 2);
  });

  test('[nvl-t485] the cause chain in the log: both name the three errors with their messages, the frames of the store and the service and the frame of the root error, and both carry its `code`, `errno`, `syscall`, `address` and `port`: NestJS as inspected text, Leyyo as the `fields` of its entry in `causes`', () => {
    const n = nest.step('given').log;
    assert.match(n, /ERROR \[ExceptionsHandler\] CheckoutFailedError: Checkout failed\n/);
    assert.match(n, / {2}\[cause\]: StockUnavailableError: The stock store is unavailable\n/);
    assert.ok(n.includes(`    [cause]: Error: ${refused(nest)}\n`));
    assert.match(n, / {8}at TCPConnectWrap\.afterConnect /);
    assert.match(n, / {4}at OrderService\.place \(/);
    assert.match(n, / {6}at StockStore\.reserve \(/);
    assert.match(
      n,
      /errno: -\d+,\n {6}code: 'ECONNREFUSED',\n {6}syscall: 'connect',\n {6}address: '127\.0\.0\.1',\n {6}port: \d+\n/,
    );

    const error = part(failed('given'), 'error');
    assert.equal(error['name'], 'velo.shop.CheckoutFailedError');
    assert.equal(error['message'], 'Checkout failed');
    assert.deepEqual(error['causes'], [
      {
        name: 'velo.shop.StockUnavailableError',
        message: 'The stock store is unavailable',
        params: { sku: 'bike-7', quantity: 1 },
      },
      {
        name: 'Error',
        message: refused(leyyo),
        fields: {
          code: 'ECONNREFUSED',
          errno: errnoOf(nest.step('given').log),
          syscall: 'connect',
          address: '127.0.0.1',
          port: leyyo.run.stockPort,
        },
      },
    ]);
    const stack = String(error['stack']);
    assert.match(stack, /^CheckoutFailedError: Checkout failed\n {4}at OrderService\.place \(/);
    assert.match(
      stack,
      /\nCaused by: StockUnavailableError: The stock store is unavailable\n {4}at StockStore\.reserve \(/,
    );
    assert.match(
      stack.slice(stack.lastIndexOf('\nCaused by: ')),
      new RegExp(
        `^\\nCaused by: Error: ${refused(leyyo).replaceAll('.', '\\.')}\\n {4}at TCPConnectWrap\\.afterConnect [^\\n]*$`,
      ),
    );
  });

  test('[nvl-t486] the params of the errors in the log: both print them at each level; NestJS prints the two emails in clear, Leyyo masks both', () => {
    const n = nest.step('given').log;
    assert.match(
      n,
      / {2}params: \{\n {4}orderId: 'o-1001',\n {4}notify: 'grace@velo\.example',\n {4}customer: CheckoutDto \{\n {6}sku: 'bike-7',\n {6}quantity: 1,\n {6}email: 'ada@velo\.example'\n/,
    );
    assert.match(n, / {4}params: \{\n {6}sku: 'bike-7',\n {6}quantity: 1\n/);

    const error = part(failed('given'), 'error');
    assert.deepEqual(error['params'], {
      orderId: 'o-1001',
      customer: {
        orderId: 'o-1001',
        notify: 'g***@velo.example',
        sku: 'bike-7',
        quantity: 1,
        email: 'a***@velo.example',
      },
    });
    assert.equal(leyyo.run.output.includes(EMAIL), false);
    assert.equal(leyyo.run.output.includes(NOTIFY), false);
  });

  test("[nvl-t487] the handler and the route in the log: Leyyo's line names the handler, the method, the route as its template and the path without its query; NestJS's record names no handler since 12.7 (the router's frame is anonymous) and no method, path or route", () => {
    const n = nest.step('given').log;
    // NestJS 12.6 named the handler in the last frame (`at async OrdersController.checkout (…router-proxy.js)`);
    // the proxy of 12.7 is an anonymous function, so the frame names only the file of NestJS.
    assert.match(n, / {4}at async file:\/\/\/.*@nestjs\/core\/router\/router-proxy\.js/);
    assert.equal(n.includes('OrdersController.checkout'), false);
    assert.equal(n.includes('POST'), false);
    assert.equal(n.includes('o-1001/checkout'), false);
    assert.equal(n.includes(':orderId'), false);

    const line = failed('given');
    assert.equal(line['logger'], 'OrdersController');
    assert.deepEqual(line['fields'], {
      context: 'http',
      target: 'OrdersController.checkout',
      status: 500,
    });
    assert.deepEqual(line['attributes'], {
      'code.function.name': 'OrdersController.checkout',
      'error.type': 'velo.shop.CheckoutFailedError',
      'http.request.method': 'POST',
      'http.route': '/orders/:orderId/checkout',
      'url.path': '/orders/o-1001/checkout',
    });
  });

  test("[nvl-t488] the caller's `Correlation-Id`: Leyyo writes it into both lines of the request, the header and the body of the answer; on NestJS it is in no line and in no answer", () => {
    const l = leyyo.step('given');
    assert.deepEqual(
      leyyoLines('given').map((i) => part(i, 'context')['correlationId']),
      [GIVEN_ID, GIVEN_ID],
    );
    assert.equal(l.reply.headers['correlation-id'], GIVEN_ID);
    assert.equal((l.reply.body as Record<string, unknown>)['correlation'], GIVEN_ID);

    const n = nest.step('given');
    assert.equal(nest.run.output.includes(GIVEN_ID), false);
    assert.equal(n.reply.headers['correlation-id'], undefined);
    assert.equal(n.reply.text.includes(GIVEN_ID), false);
  });

  test('[nvl-t489] no `Correlation-Id` from the caller: Leyyo makes a UUID per request and writes it into the lines, the header and the body; NestJS has no id', () => {
    const ids = (['absent', 'absent-2'] as const).map((name) => {
      const step = leyyo.step(name);
      const id = String((step.reply.body as Record<string, unknown>)['correlation']);
      assert.match(id, UUID);
      assert.equal(step.reply.headers['correlation-id'], id);
      assert.deepEqual(
        leyyoLines(name).map((i) => part(i, 'context')['correlationId']),
        [id, id],
      );
      return id;
    });
    assert.notEqual(ids[0], ids[1]);

    const n = nest.step('absent');
    assert.deepEqual(n.reply.body, { statusCode: 500, message: 'Internal server error' });
    assert.equal(n.reply.headers['correlation-id'], undefined);
    assert.doesNotMatch(n.log, /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-/);
  });

  test('[nvl-t490] two failing requests told apart: the records of NestJS differ only in their time; the lines of Leyyo differ in their ids', () => {
    const strip = (log: string): string =>
      log.replace(/^\[Nest\] \d+ {2}- [^A-Z]*[AP]M/gm, '[Nest]');
    assert.equal(strip(nest.step('absent').log), strip(nest.step('absent-2').log));

    const id = (name: StepName): unknown => part(failed(name), 'context')['correlationId'];
    assert.notEqual(id('absent'), id('absent-2'));
  });

  test('[nvl-t491] the cause forgotten in the service (a new error, the caught one dropped): the log of both sides has the error of the service only, nothing of the store or of the connection; the answers are those of the full chain', () => {
    for (const trace of [nest, leyyo]) {
      const log = trace.step('bare').log;
      assert.equal(log.includes('CheckoutFailedError'), true);
      assert.equal(log.includes('StockUnavailable'), false);
      assert.equal(log.includes('ECONNREFUSED'), false);
      assert.equal(log.includes('StockStore.reserve'), false);
    }
    assert.equal(part(failed('bare'), 'error')['causes'], undefined);
    assert.deepEqual(nest.step('bare').reply.body, nest.step('given').reply.body);
    assert.equal(leyyo.step('bare').reply.status, 500);
  });

  test('[nvl-t492] the failure thrown as an HTTP error of status 500 or 503 with its cause: NestJS logs nothing and answers the message of the exception; Leyyo logs the chain, answers the 500 by its status (`leyyo.core.InternalError`, no message of the application) and the 503 marked `isShown` with its own name, message and params', () => {
    const nBroken = nest.step('broken');
    assert.equal(nBroken.log, '');
    assert.deepEqual(nBroken.reply.body, {
      message: 'Checkout failed: the stock store is unreachable',
      error: 'Internal Server Error',
      statusCode: 500,
    });
    const nPaused = nest.step('paused');
    assert.equal(nPaused.log, '');
    assert.deepEqual(nPaused.reply.body, {
      message: 'Checkout is paused: the stock store is unreachable',
      error: 'Service Unavailable',
      statusCode: 503,
    });

    for (const [name, status, error, hidden, message] of [
      [
        'broken',
        500,
        'velo.shop.CheckoutBrokenError',
        'leyyo.core.InternalError',
        'Internal error',
      ],
      [
        'paused',
        503,
        'velo.shop.CheckoutPausedError',
        // Meant for the caller (`isShown`, nvl-1037): its own name and message; up to then the
        // sample's error had no `isShown` and answered `leyyo.core.ServiceUnavailableError`.
        'velo.shop.CheckoutPausedError',
        'Checkout is paused: the stock store is unreachable',
      ],
    ] as const) {
      const line = failed(name);
      assert.equal(line['level'], 'error');
      assert.equal(part(line, 'fields')['status'], status);
      assert.equal(part(line, 'error')['name'], error);
      assert.deepEqual(
        (part(line, 'error')['causes'] as Record<string, unknown>[]).map((c) => c['name']),
        ['velo.shop.StockUnavailableError', 'Error'],
      );
      const reply = leyyo.step(name).reply;
      assert.equal(reply.status, status);
      assert.equal(reply.statusText, hidden);
      const { time, ...body } = reply.body as Record<string, unknown>;
      assert.equal(typeof time, 'number');
      const { params, ...rest } = body;
      assert.deepEqual(rest, { name: hidden, message, status, correlation: GIVEN_ID });
      // A shown error sends its params; the 500 sends none.
      assert.deepEqual(Object.keys(params as object), name === 'paused' ? ['orderId'] : []);
      // The shown 503 carries the words of its own message ("stock store") and nothing of its
      // cause: no ECONNREFUSED, no address, no stack.
      assert.deepEqual(internalsIn(reply.text), name === 'paused' ? ['stock store'] : []);
    }
  });
});
