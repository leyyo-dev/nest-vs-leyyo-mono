// Leyyo on its `node:http` server: slow clients against the time limits Leyyo sets, and against
// the ones a developer tightens in `.http(...)`.
import { strict as assert } from 'node:assert';
import { describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  alarmsOf,
  CATALOG_BYTES,
  get,
  heldWhen,
  sleep,
  SlowClient,
  stateOf,
  type SlowKind,
} from './slow-clients.ts';

const TEST_TIMEOUT_MS = 120_000;
const KINDS: SlowKind[] = [
  'silent',
  'slow-headers',
  'slow-body',
  'idle-keep-alive',
  'buffered-reader',
  'stream-reader',
];
const REQUEST_KINDS: SlowKind[] = ['silent', 'slow-headers', 'slow-body'];
/** How far past its limit a cut may come on a busy machine; Node's own check ran every 30 s. */
const SLACK_MS = 6_000;
const STALL_MS = 2_000;
const TOO_SLOW = 'a request did not arrive within its limit; answered 408 and closed';
const STREAM_STOPPED = 'a stream was stopped, its client read nothing';
const ANSWER_CUT = 'an answer was cut, its client read nothing';
const DROPPED = 'connections past maxConnections were closed';
const LOOP_WATCH = 'leyyo.http.LoopWatch';
const LOOP_HELD = 'the event loop was held';
/** The `Correlation-Id` one slow sender of a body names itself. */
const SENT_ID = '0a1b2c3d-1111-4222-8333-444455556666';
/** The call attributes of the line of a cut whole answer: method and path, no route template. */
const WHOLE_ANSWER_ATTRIBUTES = { 'http.request.method': 'GET', 'url.path': '/parts' };
const CORRELATION_HEADER = /\r\nCorrelation-Id: ([0-9a-f-]{36})\r\n/;

/** A line of Leyyo's log, as far as the scenarios read it. */
interface LogLine {
  readonly level: string;
  readonly logger: string;
  readonly message: string;
  readonly fields: Record<string, unknown>;
  readonly context: { readonly kind: string; readonly correlationId: string };
  readonly attributes?: Record<string, unknown>;
}

/**
 * The advice at the start for a list route that answers a plain array (since `@leyyo/server` of
 * 2026-12-24); the catalog answers one, as on NestJS, and the line says nothing of a client.
 */
const isListAdvice = (line: string): boolean =>
  line.includes('"code":"leyyo.server.route.output.list"');

/** The lines the application logged at `warn` or above, read as Leyyo's JSON; not the advice. */
const alarmsAfterStart = (app: ShopApp): string[] =>
  alarmsOf(app).filter((line) => !isListAdvice(line));

/** The lines the application logged at `warn` or above, read as Leyyo's JSON. */
const warningsOf = (app: ShopApp): LogLine[] =>
  alarmsAfterStart(app).map((line) => JSON.parse(line) as LogLine);

/**
 * The same lines without those of the event loop's watch. `GET /parts` checks and writes the
 * whole catalog in one synchronous piece, and the watch warns when that piece took its second or
 * longer, which a busy machine decides, not the scenario; `assertOnlyCatalogHolds` reads them.
 */
const othersOf = (app: ShopApp): LogLine[] =>
  warningsOf(app).filter((line) => line.logger !== LOOP_WATCH);

/**
 * Checks every line of the event loop's watch: it is the warning of a held loop and names the
 * whole catalog among its routes. A hold of any other route fails the scenario.
 */
const assertOnlyCatalogHolds = (app: ShopApp): void => {
  for (const line of warningsOf(app).filter((l) => l.logger === LOOP_WATCH)) {
    assert.equal(line.level, 'warn');
    assert.equal(line.message, LOOP_HELD);
    assert.ok((line.fields['routes'] as string[]).includes('GET /parts'), JSON.stringify(line));
  }
};

/** What Node.js itself printed for the process (`(node:1234) ...Warning: ...`), no log lines of Leyyo. */
const nodeWarningsOf = (app: ShopApp): string[] =>
  app.output.split('\n').filter((line) => /^\(node:\d+\) /.test(line));

/**
 * Checks that a slow sender got Leyyo's own 408 and nothing else: the status line with the
 * error's name, `Connection: close`, and the error shape with the limit that was passed.
 * Returns the correlation id of the answer.
 */
const assertTooSlow = (client: SlowClient, limitMs: number): string => {
  const [head = '', text = ''] = client.head.split('\r\n\r\n');
  assert.deepEqual(head.split('\r\n'), [
    'HTTP/1.1 408 leyyo.http.RequestTooSlowError',
    'Connection: close',
    `Content-Length: ${String(Buffer.byteLength(text))}`,
    'Content-Type: application/json; charset=utf-8',
  ]);
  const { time, correlation, ...rest } = JSON.parse(text) as Record<string, unknown>;
  assert.deepEqual(rest, {
    name: 'leyyo.http.RequestTooSlowError',
    message: `The request did not arrive within ${String(limitMs)} ms`,
    params: { limitMs },
    status: 408,
  });
  assert.equal(typeof time, 'number');
  assert.match(String(correlation), /^[0-9a-f-]{36}$/);
  return String(correlation);
};

/** What the log says of a cut sender: the limit, the part that was late, and whose line it is. */
interface Cut {
  readonly level: string;
  readonly logger: string;
  readonly message: string;
  readonly limitMs: unknown;
  readonly part: unknown;
  /** Whether the line has a `route` field: no line of a cut has one. */
  readonly hasRouteField: boolean;
  /** The attributes of the line's context: the method and the path of a request, or none. */
  readonly attributes: Record<string, unknown> | undefined;
  readonly kind: string;
  readonly correlationId: string;
}

const cutsOf = (app: ShopApp): Cut[] =>
  warningsOf(app)
    .map((line) => ({
      level: line.level,
      logger: line.logger,
      message: line.message,
      limitMs: line.fields['limitMs'],
      part: line.fields['part'],
      hasRouteField: 'route' in line.fields,
      attributes: line.attributes,
      kind: line.context.kind,
      correlationId: line.context.correlationId,
    }))
    .sort(
      (a, b) =>
        Number(a.limitMs) - Number(b.limitMs) || a.correlationId.localeCompare(b.correlationId),
    );

/** The line of slow or missing headers: there is no request yet, so it is the application's. */
const headersCut = (limitMs: number, appId: string): Cut => ({
  level: 'warn',
  logger: 'leyyo.http.NodeHttpServerProvider',
  message: TOO_SLOW,
  limitMs,
  part: 'headers',
  hasRouteField: false,
  attributes: undefined,
  kind: 'app',
  correlationId: appId,
});

/**
 * The line of a slow body: in a context of its request, with its method, its path (never the
 * query) and its correlation id; the route template is known only inside a call, so there is no
 * `http.route`, and no `route` field.
 */
const bodyCut = (limitMs: number, correlationId: string): Cut => ({
  level: 'warn',
  logger: 'leyyo.http.NodeHttpServerProvider',
  message: TOO_SLOW,
  limitMs,
  part: 'body',
  hasRouteField: false,
  attributes: { 'http.request.method': 'POST', 'url.path': '/orders' },
  kind: 'http',
  correlationId,
});

/** The correlation id of the application's own context, read from a line it logged at its start. */
const appIdOf = (app: ShopApp): string => {
  const line = app.output.split('\n').find((l) => l.includes('"message":"application started"'));
  assert.ok(line !== undefined, app.output);
  const { context } = JSON.parse(line) as LogLine;
  assert.equal(context.kind, 'app');
  return context.correlationId;
};

/** Runs a scenario against an application of its own and stops it afterwards. */
const withApp = async (
  entry: string,
  env: Record<string, string>,
  scenario: (app: ShopApp) => Promise<void>,
): Promise<void> => {
  const app = await apps.start('leyyo', entry, env);
  try {
    await scenario(app);
  } finally {
    await app.stop();
  }
};

/** Names the step a request failed in: a socket error carries no line of the test. */
const step = async <T>(name: string, work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (e) {
    throw new Error(`${name}: ${String(e)}`, { cause: e });
  }
};

describe.concurrent('Leyyo: slow clients', () => {
  test(
    '[nvl-t987] GET /parts/labeled answers the 100 000 parts with every sku in lower case, a `response` pipe on the field of its DTO, and GET /parts answers them as stored; with LOG_LEVEL=debug neither handler logs leyyo.core.handler.output-pipeline: the compiled plan of the DTO wrote both answers',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('main', { LOG_LEVEL: 'debug' }, async (app) => {
        const labeled = await get(app, '/parts/labeled');
        assert.equal(labeled.status, 200);
        const labels = labeled.body as { sku: string; name: string; priceCents: number }[];
        assert.equal(labels.length, 100_000);
        assert.deepEqual(labels[0], {
          sku: 'velo-000000',
          name: 'Spare part number 0 of the Velo catalog, sold by the piece',
          priceCents: 500,
        });
        assert.equal(labels[99_999]?.sku, 'velo-099999');
        const plain = await get(app, '/parts');
        assert.equal(plain.status, 200);
        const parts = plain.body as { sku: string }[];
        assert.equal(parts.length, 100_000);
        assert.equal(parts[0]?.sku, 'VELO-000000');
        // The level is debug: the application says so itself, and a handler whose answer took
        // the full output pipeline instead of the plan would have logged it once.
        assert.match(app.output, /"level":"debug"/);
        assert.deepEqual(
          app.output.split('\n').filter((l) => l.includes('leyyo.core.handler.output-pipeline')),
          [],
        );
      }),
  );

  test(
    '[nvl-t919] with the defaults of Leyyo (60 s, 300 s, 72 s, looked at every 15 s) every slow client and an idle one is still held after 8 s, a normal request is answered, and nothing is logged at warn or above but what the watch of the event loop says of GET /parts',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('main', {}, async (app) => {
        assert.deepEqual((await stateOf(app)).limits, {
          headersTimeout: 60_000,
          requestTimeout: 300_000,
          keepAliveTimeout: 72_000,
          timeout: 0,
          connectionsCheckingInterval: 15_000,
          maxConnections: 0,
        });
        const clients = await Promise.all(KINDS.map((k) => SlowClient.open(app, k)));
        await sleep(8_000);
        assert.deepEqual(
          clients.map((c) => c.isOpen),
          KINDS.map(() => true),
        );
        assert.equal((await stateOf(app)).held, KINDS.length);
        const top = await get(app, '/parts/top');
        assert.equal(top.status, 200);
        assert.equal((top.body as unknown[]).length, 3);
        assert.deepEqual(othersOf(app), []);
        assertOnlyCatalogHolds(app);
        clients.forEach((c) => {
          c.leave();
        });
        assert.equal(await heldWhen(app, (held) => held === 0, 10_000), 0);
      }),
  );

  test(
    '[nvl-t920] 300 connections that send their headers slowly are all held when no limit is named, and a normal request is answered meanwhile; with maxConnections 100 in .http(...) the server holds 100 and closes every further one as it comes, a normal request too, and logs one warning for the first of them',
    { timeout: TEST_TIMEOUT_MS },
    async () => {
      await withApp('main', {}, async (app) => {
        const clients = await SlowClient.openMany(app, 'slow-headers', 300);
        await sleep(4_000);
        assert.equal(clients.filter((c) => c.isOpen).length, 300);
        assert.equal((await step('state with 300 held', stateOf(app))).held, 300);
        assert.equal(
          (await step('normal request with 300 held', get(app, '/parts/top'))).status,
          200,
        );
        assert.deepEqual(alarmsAfterStart(app), []);
        clients.forEach((c) => {
          c.leave();
        });
        assert.equal(await heldWhen(app, (held) => held === 0, 15_000), 0);
      });
      await withApp('main', { SHOP_MAX_CONNECTIONS: 'on' }, async (app) => {
        assert.equal((await step('limits', stateOf(app))).limits.maxConnections, 100);
        // The connection of that question has to be gone on the server's side before the count
        // starts; on a busy machine it can still be open for a moment.
        await sleep(500);
        // The request that asks the server is a connection too: 99 slow ones and it make 100.
        const clients = await SlowClient.openMany(app, 'slow-headers', 99);
        assert.equal((await step('state with 99 held', stateOf(app))).held, 99);
        const last = await SlowClient.open(app, 'slow-headers');
        await sleep(500);
        const refused = await Promise.all(
          Array.from({ length: 20 }, () => SlowClient.open(app, 'slow-headers')),
        );
        for (const client of refused) {
          assert.equal(await client.closed(5_000), true);
          assert.equal(client.head, '');
        }
        await assert.rejects(get(app, '/parts/top'));
        await sleep(2_000);
        assert.equal([...clients, last].filter((c) => c.isOpen).length, 100);
        // 21 connections were closed: one line for the first of them, none for the 20 that
        // followed within its minute.
        assert.deepEqual(
          warningsOf(app).map((line) => ({
            level: line.level,
            logger: line.logger,
            message: line.message,
            fields: line.fields,
            kind: line.context.kind,
          })),
          [
            {
              level: 'warn',
              logger: 'leyyo.http.NodeHttpServerProvider',
              message: DROPPED,
              fields: { provider: 'node', maxConnections: 100, dropped: 1 },
              kind: 'app',
            },
          ],
        );
        last.leave();
        // Until the server has seen that one leave, the question itself is one connection too
        // many and is closed: such an answer counts as "still full", and the question is asked
        // again.
        let held = -1;
        const deadline = Date.now() + 5_000;
        while (held !== 99 && Date.now() < deadline) {
          await sleep(250);
          held = await stateOf(app).then(
            (state) => state.held,
            () => -1,
          );
        }
        assert.equal(held, 99);
        // The connection of the last question has to be gone before the next request counts.
        await sleep(500);
        assert.equal(
          (await step('normal request with 99 held', get(app, '/parts/top'))).status,
          200,
        );
        clients.forEach((c) => {
          c.leave();
        });
        assert.equal(await heldWhen(app, (held) => held === 0, 15_000), 0);
      });
    },
  );

  test(
    '[nvl-t921] limits of 2 s and 4 s in .http(...) are kept, looked at every 500 ms: slow headers and a silent connection are cut after 2 s, a slow body after 4 s, each with the 408 of Leyyo in its error shape and one warning in the log; the slow body in a context of its request, with its method and path as call attributes (no route field, no http.route) and the Correlation-Id it sent or a new one, the headers in the application context; the idle connection goes after its 1 s',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('tight.main', {}, async (app) => {
        assert.deepEqual((await stateOf(app)).limits, {
          headersTimeout: 2_000,
          requestTimeout: 4_000,
          keepAliveTimeout: 1_000,
          timeout: 0,
          connectionsCheckingInterval: 500,
          maxConnections: 0,
        });
        const idle = await SlowClient.open(app, 'idle-keep-alive');
        // The three kinds, the slow body with a correlation id of its own, and a second slow
        // body that names none.
        const senders: [SlowKind, number][] = [
          ['silent', 2_000],
          ['slow-headers', 2_000],
          ['slow-body', 4_000],
          ['slow-body', 4_000],
        ];
        const clients = await Promise.all(
          senders.map(([k], index) => SlowClient.open(app, k, index === 2 ? SENT_ID : undefined)),
        );
        assert.equal(await idle.closed(15_000), true);
        assert.match(idle.head, /^HTTP\/1\.1 200 OK\r\n/);
        const correlations: string[] = [];
        for (const [index, client] of clients.entries()) {
          const limitMs = senders[index]?.[1] ?? 0;
          assert.equal(await client.closed(60_000), true);
          const closedAfterMs = client.closedAfterMs ?? 0;
          assert.ok(closedAfterMs >= limitMs - 100, String(closedAfterMs));
          assert.ok(closedAfterMs < limitMs + SLACK_MS, String(closedAfterMs));
          correlations.push(assertTooSlow(client, limitMs));
        }
        await app.outputMatching(/"part":"body".*\n.*"part":"body"/);
        const appId = appIdOf(app);
        const [silentId = '', headersId = '', sentId = '', madeId = ''] = correlations;
        // No headers, no request: both answers carry the id of the application's context.
        assert.deepEqual([silentId, headersId], [appId, appId]);
        // The slow body is a request: the id it sent comes back, and without one it gets its own.
        assert.equal(sentId, SENT_ID);
        assert.equal(new Set([appId, SENT_ID, madeId]).size, 3);
        assert.deepEqual(
          cutsOf(app),
          [headersCut(2_000, appId), headersCut(2_000, appId)].concat(
            [bodyCut(4_000, SENT_ID), bodyCut(4_000, madeId)].sort((a, b) =>
              a.correlationId.localeCompare(b.correlationId),
            ),
          ),
        );
        assert.deepEqual(nodeWarningsOf(app), []);
        assert.equal((await get(app, '/parts/top')).status, 200);
      }),
  );

  test(
    '[nvl-t922] streamWriteStallMs cuts the client that does not read a stream and the one that does not read a whole answer, one warning each, the stream in the context of its call and the whole answer in a context of its request, with its method and path as call attributes (no route field, no http.route) and the Correlation-Id of the head its client got, sent by the client or not; Node.js prints no warning',
    { timeout: TEST_TIMEOUT_MS },
    async () => {
      await withApp('tight.main', {}, async (app) => {
        const streamAt = Date.now();
        const stream = await SlowClient.open(app, 'stream-reader');
        assert.equal(await heldWhen(app, (held) => held === 0, 20_000), 0);
        assert.ok(Date.now() - streamAt < STALL_MS + SLACK_MS, String(Date.now() - streamAt));
        assert.ok(Date.now() - streamAt >= STALL_MS, String(Date.now() - streamAt));
        await app.outputMatching(/a stream was stopped/);
        const [stopped, ...others] = othersOf(app);
        assert.deepEqual(others, []);
        assert.equal(stopped?.logger, 'leyyo.http.ReplyStream');
        assert.equal(stopped.message, STREAM_STOPPED);
        assert.equal(stopped.fields['streamWriteStallMs'], STALL_MS);
        assert.equal(stopped.context.kind, 'http');
        assert.equal(stopped.attributes?.['http.route'], '/parts/feed');
        assert.ok((await stream.takeRest()) < CATALOG_BYTES);
        assert.equal(CORRELATION_HEADER.exec(stream.head)?.[1], stopped.context.correlationId);

        const bufferedAt = Date.now();
        const buffered = await SlowClient.open(app, 'buffered-reader');
        assert.equal(await heldWhen(app, (held) => held === 1, 5_000), 1);
        assert.equal(await heldWhen(app, (held) => held === 0, 20_000), 0);
        assert.ok(Date.now() - bufferedAt < STALL_MS + SLACK_MS, String(Date.now() - bufferedAt));
        assert.ok(Date.now() - bufferedAt >= STALL_MS, String(Date.now() - bufferedAt));
        await app.outputMatching(/an answer was cut/);
        const [, answerCut, ...more] = othersOf(app);
        assert.deepEqual(more, []);
        assert.equal(answerCut?.logger, 'leyyo.http.NodeHttpServerProvider');
        assert.equal(answerCut.message, ANSWER_CUT);
        assert.equal(answerCut.fields['streamWriteStallMs'], STALL_MS);
        assert.equal(answerCut.fields['status'], 200);
        assert.ok(Number(answerCut.fields['bufferedBytes']) >= CATALOG_BYTES);
        assert.ok((await buffered.takeRest()) < CATALOG_BYTES);
        // The line of the whole answer is in a context of its request, with its method and its
        // path as call attributes; it has no `route` field and no `http.route`, the template is
        // known only inside the call. This client sent no correlation id and got one in the head
        // of its answer: the line has that id, so the client is found by it.
        assert.equal(answerCut.context.kind, 'http');
        assert.equal('route' in answerCut.fields, false);
        assert.deepEqual(answerCut.attributes, WHOLE_ANSWER_ATTRIBUTES);
        const bufferedId = CORRELATION_HEADER.exec(buffered.head)?.[1];
        assert.match(String(bufferedId), /^[0-9a-f-]{36}$/);
        assert.equal(answerCut.context.correlationId, bufferedId);
        assert.equal(new Set([bufferedId, stopped.context.correlationId, appIdOf(app)]).size, 3);
        // Neither the streamed answer nor the whole one makes Node.js print a warning.
        assert.deepEqual(nodeWarningsOf(app), []);
        assertOnlyCatalogHolds(app);
        assert.equal((await get(app, '/parts/top')).status, 200);
      });
      // A socket timeout set by hand on `native` is no longer what cuts the whole answer: the
      // stall limit of 2 s acts before its 3 s, and says so in the log. This client sends a
      // correlation id: it gets it back, and the line of its cut has it.
      await withApp('tight.main', { SHOP_SOCKET_IDLE: 'on' }, async (app) => {
        assert.equal((await stateOf(app)).limits.timeout, 3_000);
        const buffered = await SlowClient.open(app, 'buffered-reader', SENT_ID);
        assert.equal(await heldWhen(app, (held) => held === 1, 5_000), 1);
        assert.equal(await heldWhen(app, (held) => held === 0, 40_000), 0);
        assert.ok((await buffered.takeRest()) < CATALOG_BYTES);
        assert.equal((await get(app, '/parts/top')).status, 200);
        assert.equal(CORRELATION_HEADER.exec(buffered.head)?.[1], SENT_ID);
        await app.outputMatching(/an answer was cut/);
        assert.deepEqual(
          othersOf(app).map((line) => [
            line.message,
            'route' in line.fields,
            line.attributes,
            line.context.kind,
            line.context.correlationId,
          ]),
          [[ANSWER_CUT, false, WHOLE_ANSWER_ATTRIBUTES, 'http', SENT_ID]],
        );
        assert.deepEqual(nodeWarningsOf(app), []);
        assertOnlyCatalogHolds(app);
      });
    },
  );

  test(
    '[nvl-t923] the interval of the check is an option of .http(...), timeoutCheckMs: with 1 s the server looks every second and the same limits still act within seconds, with the 408 of Leyyo',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('tight.main', { SHOP_FAST_CHECK: 'on' }, async (app) => {
        assert.equal((await stateOf(app)).limits.connectionsCheckingInterval, 1_000);
        const clients = await Promise.all(REQUEST_KINDS.map((k) => SlowClient.open(app, k)));
        for (const [index, client] of clients.entries()) {
          const limitMs = REQUEST_KINDS[index] === 'slow-body' ? 4_000 : 2_000;
          assert.equal(await client.closed(20_000), true);
          assert.ok((client.closedAfterMs ?? 0) < limitMs + SLACK_MS, String(client.closedAfterMs));
          assertTooSlow(client, limitMs);
        }
        assert.equal((await get(app, '/parts/top')).status, 200);
      }),
  );
});
