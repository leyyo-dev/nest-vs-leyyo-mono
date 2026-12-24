import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { runName } from '@leyyo/nest-vs-leyyo-shared/testing';
import { Kafka, logLevel, type Admin } from 'kafkajs';
import { apps } from './apps.ts';
import {
  at,
  ELASTIC,
  elastic,
  fieldsOf,
  KIBANA,
  kibana,
  phraseOf,
  search,
  ship,
  termOf,
  type FieldCap,
  type Shipped,
} from './elastic.ts';
import {
  domainOf,
  EMAIL,
  runOf,
  RUNS_TIMEOUT_MS,
  USER,
  type Line,
  type Row,
  type Run,
} from './runs.ts';

const BROKERS = process.env['BROKER_KAFKA_BROKERS'];
/** `LOGS_KEEP=true` leaves the indices and the data views of the run for a look in Kibana. */
const IS_KEPT = process.env['LOGS_KEEP'] === 'true';
const ROWS: readonly Row[] = ['leyyo', 'nest-json', 'nest-pino'];
/** The rows run here: the three of the tables and the JSON logger called as its docs call it. */
const RUN_ROWS: readonly Row[] = [...ROWS, 'nest-json-documented'];
/** The index and the index template of a row in this file. */
const nameOf = (row: Row): string => `nvl-logs-${row}-fields`;
/** The data view of a row in Kibana, on the index of this file. */
const viewOf = (row: Row): string => `nvl-logs-${row}`;
/** The component template of the Leyyo fields; `buildTemplate()` gives it no name. */
const LEYYO_COMPONENT = `${nameOf('leyyo')}@leyyo`;
/** The time field of a row's data view; the JSON logger of NestJS writes none Kibana can use. */
const TIME_FIELD: Readonly<Record<Row, string | undefined>> = {
  leyyo: '@timestamp',
  'nest-json': undefined,
  'nest-json-documented': undefined,
  'nest-pino': '@timestamp',
};

const run = runName();
const runs = {} as Record<Row, Run>;
const shipped = {} as Record<Row, Shipped>;
const fields = {} as Record<Row, Readonly<Record<string, FieldCap>>>;
let template: { template: { mappings: { properties: Record<string, unknown> } } };
let admin: Admin;

/** Every JSON line a row wrote, the orders service first. */
const written = (row: Row): readonly Line[] => [
  ...runs[row].orders.lines,
  ...runs[row].stock.lines,
];
/** The lines as `service: message`, sorted, to compare what a filter found. */
const told = (lines: readonly Line[], service: string, message = 'message'): string[] =>
  lines.map((l) => `${String(at(l, service))}: ${String(at(l, message))}`).sort();
const text = (value: unknown): string => JSON.stringify(value);
/** The type of a field in the index of a row; `undefined` when no line brought it. */
const typeOf = (row: Row, field: string): string | undefined => fields[row][field]?.type;
/** The fields of a row whose names match. */
const named = (row: Row, pattern: RegExp): string[] =>
  Object.keys(fields[row])
    .filter((name) => pattern.test(name))
    .sort();

describe.skipIf(ELASTIC === undefined || BROKERS === undefined || KIBANA === undefined)(
  'log fields in Elasticsearch',
  () => {
    beforeAll(async () => {
      admin = new Kafka({
        brokers: (BROKERS ?? '').split(';'),
        logLevel: logLevel.NOTHING,
      }).admin();
      await admin.connect();
      // NestJS does not create a topic it listens on; Leyyo creates its own.
      await admin.createTopics({
        topics: [
          { topic: `${domainOf('nest-json', run)}.order-placed` },
          { topic: `${domainOf('nest-json-documented', run)}.order-placed` },
          { topic: `${domainOf('nest-pino', run)}.order-placed` },
        ],
      });
      const built = await promisify(execFile)(process.execPath, ['dist/template.main.js'], {
        cwd: apps.folderOf('leyyo'),
      });
      template = JSON.parse(built.stdout) as typeof template;
      await elastic('PUT', `/_component_template/${LEYYO_COMPONENT}`, template);
      for (const row of RUN_ROWS) {
        await elastic('DELETE', `/${nameOf(row)}`);
        await kibana('DELETE', `/api/data_views/data_view/${viewOf(row)}`);
        // What a `logs-*-*` data stream gets from Elasticsearch itself, `ecs@mappings`, and for
        // Leyyo the template of `@leyyo/log-ecs` on top of it.
        await elastic('PUT', `/_index_template/${nameOf(row)}`, {
          index_patterns: [nameOf(row)],
          priority: 500,
          composed_of: row === 'leyyo' ? ['ecs@mappings', LEYYO_COMPONENT] : ['ecs@mappings'],
        });
      }
      for (const row of RUN_ROWS) {
        runs[row] = await runOf(row, run);
        shipped[row] = await ship(nameOf(row), written(row));
        fields[row] = await fieldsOf(nameOf(row));
        await kibana('POST', '/api/data_views/data_view', {
          data_view: {
            id: viewOf(row),
            name: viewOf(row),
            title: nameOf(row),
            ...(TIME_FIELD[row] === undefined ? {} : { timeFieldName: TIME_FIELD[row] }),
          },
        });
      }
    }, RUNS_TIMEOUT_MS);

    afterAll(async () => {
      const topics = (await admin.listTopics()).filter((t) => t.startsWith(`nvl-logs-${run}-`));
      await admin.deleteTopics({ topics });
      // The consumer groups of the run: NestJS names its group `{groupId}-server`, Leyyo's is
      // `{service}.{purpose}`. A group that is already gone is no failure.
      const groups = (await admin.listGroups()).groups
        .map((g) => g.groupId)
        .filter((g) => g.startsWith(`nvl-logs-${run}-`));
      await admin.deleteGroups([...groups, 'stock-service.shelf']).catch(() => undefined);
      await admin.disconnect();
      for (const row of RUN_ROWS) {
        await elastic('DELETE', `/_index_template/${nameOf(row)}`);
        if (!IS_KEPT) {
          await elastic('DELETE', `/${nameOf(row)}`);
          await kibana('DELETE', `/api/data_views/data_view/${viewOf(row)}`);
        }
      }
      await elastic('DELETE', `/_component_template/${LEYYO_COMPONENT}`);
    });

    test('[nvl-t782] the three checkouts answer 201, 422 and 500 on every row; Leyyo and the pino row send the id back; the 422 of Leyyo does not name the services it went through', () => {
      for (const row of ROWS) {
        const { ok, outOfStock, broken } = runs[row].replies;
        assert.deepEqual([ok.status, outOfStock.status, broken.status], [201, 422, 500], row);
        assert.deepEqual(ok.body, { orderId: 'o-1001', reservationId: 'r-bike-7' }, row);
      }
      assert.equal(runs.leyyo.replies.ok.correlationId, runs.leyyo.ids.ok);
      assert.equal(runs['nest-pino'].replies.ok.correlationId, runs['nest-pino'].ids.ok);
      assert.equal(runs['nest-json'].replies.ok.correlationId, undefined);
      // The 422 of the stock service reaches the caller of the orders service on every row.
      const leyyo = runs.leyyo.replies.outOfStock.body as Line;
      assert.equal(leyyo['name'], 'velo.shop.OutOfStockError');
      assert.equal(leyyo['message'], 'Only 5 of bike-7 left');
      // Up to `@leyyo/core` 2.0.164 the body also named the two services the error went through
      // (`services`); a plain HTTP caller is outside the platform, and so is the hop between the
      // two services by default, so the field is gone.
      assert.deepEqual(Object.keys(leyyo).sort(), [
        'correlation',
        'message',
        'name',
        'params',
        'status',
        'time',
      ]);
      assert.deepEqual(runs['nest-pino'].replies.outOfStock.body, {
        statusCode: 422,
        error: 'OutOfStock',
        message: 'Only 5 of bike-7 left',
        sku: 'bike-7',
        available: 5,
      });
      // The 500 tells the caller nothing of the failure.
      assert.equal((runs.leyyo.replies.broken.body as Line)['name'], 'leyyo.core.InternalError');
      assert.deepEqual(runs['nest-json'].replies.broken.body, {
        statusCode: 500,
        message: 'Internal server error',
      });
    });

    test('[nvl-t783] Elasticsearch takes every line of Leyyo and of the pino row; it refuses every line the JSON logger of NestJS wrote with fields', () => {
      // Leyyo: every line of both processes is JSON, and every one is indexed.
      assert.deepEqual(runs.leyyo.orders.otherLines, []);
      assert.deepEqual(runs.leyyo.stock.otherLines, []);
      assert.equal(shipped.leyyo.rejected.length, 0);
      assert.equal(shipped.leyyo.indexed, written('leyyo').length);
      // nestjs-pino: every JSON line is indexed; the first lines of NestJS are text, written
      // before `app.useLogger` (the shipper leaves text lines out).
      assert.equal(shipped['nest-pino'].rejected.length, 0);
      assert.equal(shipped['nest-pino'].indexed, written('nest-pino').length);
      for (const row of ['nest-json', 'nest-pino'] as const) {
        assert.ok(runs[row].orders.otherLines.some((l) => l.includes('Starting Nest application')));
      }
      // The JSON logger: `logger.log({ message, ...fields })` writes the object as `message`, a
      // text in every other line. The index takes the type of the first line, so the lines with
      // an object are refused: every line the application wrote with a field.
      const withFields = written('nest-json').filter((l) => typeof l['message'] === 'object');
      assert.ok(withFields.length >= 9, String(withFields.length));
      assert.equal(shipped['nest-json'].rejected.length, withFields.length);
      for (const { reason } of shipped['nest-json'].rejected) {
        assert.match(reason, /failed to parse field \[message\] of type \[match_only_text\]/);
        assert.match(reason, /found START_OBJECT/);
      }
      assert.deepEqual(
        [
          ...new Set(shipped['nest-json'].rejected.map((r) => at(r.line, 'message.message'))),
        ].sort(),
        ['holding bikes back', 'reserving stock', 'stock counted', 'taking bikes off the shelf'],
      );
    });

    test('[nvl-t784] the names and types of the fields: ECS names typed by the template on Leyyo, ECS and own names on the pino row, five own names and the error on the JSON row', () => {
      // Leyyo: every concept but the status and a clear user is a keyword under an ECS or `ctx` name.
      for (const field of [
        'ctx.correlationId',
        'ctx.kind',
        'http.route',
        'http.request.method',
        'url.path',
        'error.type',
        'log.logger',
        'log.level',
        'service.name',
        'trace.id',
        'span.id',
        'user.id',
        'code.function.name',
        'messaging.destination.name',
      ]) {
        assert.equal(typeOf('leyyo', field), 'keyword', field);
        assert.equal(fields.leyyo[field]?.isAggregatable, true, field);
      }
      assert.equal(typeOf('leyyo', '@timestamp'), 'date');
      assert.deepEqual(named('leyyo', /status/), []);
      // What has no field of its own is a JSON text, searchable by its words and never a column.
      for (const field of ['ctx.fields', 'ctx.params', 'ctx.causes']) {
        assert.equal(typeOf('leyyo', field), 'text', field);
        assert.equal(fields.leyyo[field]?.isAggregatable, false, field);
      }
      // nestjs-pino with ecs-pino-format: ECS names for the level, the service, the error and the
      // status; pino-http's own `req.*` for the request, since `convertReqRes` does not reach the
      // `req` nestjs-pino binds to the logger; `context` for the logger name; the names of
      // OpenTelemetry's pino instrumentation for the trace, not ECS's.
      for (const field of [
        'log.level',
        'service.name',
        'error.type',
        'user.id',
        'req.id',
        'req.url',
        'req.method',
        'context',
        'correlationId',
        'trace_id',
        'span_id',
      ]) {
        assert.equal(typeOf('nest-pino', field), 'keyword', field);
      }
      assert.equal(typeOf('nest-pino', 'http.response.status_code'), 'long');
      assert.equal(typeOf('nest-pino', '@timestamp'), 'date');
      assert.deepEqual(
        named('nest-pino', /route|^log\.logger|^trace\.|^span\.|^http\.request/),
        [],
      );
      // The fields of the application's own objects become fields of the index, one per key.
      assert.deepEqual(named('nest-pino', /^(order|reserve)\./), [
        'order.email',
        'order.orderId',
        'order.quantity',
        'order.sku',
        'reserve.email',
        'reserve.quantity',
        'reserve.sku',
      ]);
      // The JSON logger: the level, the logger name (`context`), the pid, the error; nothing of
      // the request, no service, no id. `timestamp` is a number, so the index has no date.
      assert.deepEqual(named('nest-json', /^(?!error\.)/), [
        'context',
        'level',
        'message',
        'pid',
        'timestamp',
      ]);
      assert.equal(typeOf('nest-json', 'timestamp'), 'long');
      assert.equal(typeOf('nest-json', 'context'), 'keyword');
      assert.equal(typeOf('nest-json', 'error.name'), 'keyword');
      assert.equal(typeOf('nest-json', 'error.cause.code'), 'keyword');
      assert.deepEqual(named('nest-json', /correl|route|user|service|trace|span|url|req/), []);
    });

    test('[nvl-t785] one request across two services: one filter on Leyyo, two fields on the pino row, none on the JSON row', async () => {
      // Leyyo: `ctx.correlationId` is on every line of the request, over HTTP and Kafka.
      const leyyo = await termOf(nameOf('leyyo'), 'ctx.correlationId', runs.leyyo.ids.ok);
      assert.deepEqual(told(leyyo, 'service.name'), [
        'orders-service: connection opened on its first use',
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
        'stock-service: taking bikes off the shelf',
      ]);
      assert.deepEqual([...new Set(leyyo.map((l) => at(l, 'ctx.kind')))].sort(), ['event', 'http']);
      assert.equal(
        leyyo.length,
        written('leyyo').filter((l) => text(l).includes(runs.leyyo.ids.ok)).length,
      );
      // nestjs-pino: `req.id` is on the lines written inside an HTTP request, in both services,
      // and not on the line of the Kafka handler.
      const id = runs['nest-pino'].ids.ok;
      const byRequest = await termOf(nameOf('nest-pino'), 'req.id', id);
      assert.deepEqual(told(byRequest, 'service.name'), [
        'orders-service: request completed',
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
        'stock-service: request completed',
      ]);
      // The field the application writes by hand is on its own three lines only.
      const byHand = await termOf(nameOf('nest-pino'), 'correlationId', id);
      assert.deepEqual(told(byHand, 'service.name'), [
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
        'stock-service: taking bikes off the shelf',
      ]);
      const both = await search(nameOf('nest-pino'), {
        bool: { should: [{ term: { 'req.id': id } }, { term: { correlationId: id } }] },
      });
      assert.equal(both.length, 5);
      assert.equal(both.length, written('nest-pino').filter((l) => text(l).includes(id)).length);
      // The JSON logger: the id is in three lines the application wrote, and none is in the index.
      const json = runs['nest-json'].ids.ok;
      assert.equal(written('nest-json').filter((l) => text(l).includes(json)).length, 3);
      assert.deepEqual(await phraseOf(nameOf('nest-json'), json), []);
    });

    test('[nvl-t786] the trace id: one filter finds both services over HTTP and Kafka on the pino row and on Leyyo', async () => {
      const first = (row: Row, message: string, id: string): Line => {
        const line = written(row).find((l) => l['message'] === message && text(l).includes(id));
        assert.ok(line, `${row}: ${message}`);
        return line;
      };
      // nestjs-pino with OpenTelemetry's instrumentations: `trace_id` and `span_id` on every line
      // of the request, the Kafka handler included.
      const pino = first('nest-pino', 'reserving stock', runs['nest-pino'].ids.ok);
      assert.match(String(pino['trace_id']), /^[0-9a-f]{32}$/);
      assert.match(String(pino['span_id']), /^[0-9a-f]{16}$/);
      const pinoTrace = await termOf(nameOf('nest-pino'), 'trace_id', pino['trace_id']);
      assert.deepEqual(told(pinoTrace, 'service.name'), [
        'orders-service: request completed',
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
        'stock-service: request completed',
        'stock-service: taking bikes off the shelf',
      ]);
      // Leyyo: `trace.id` and `span.id`, the ECS names. The stock service's HTTP handler and its
      // Kafka listener continue the trace of the request (nvl-t800 shows the header that was
      // sent; before `@leyyo/app-otel` 2.0.18 the HTTP hop started a new trace).
      const orders = first('leyyo', 'reserving stock', runs.leyyo.ids.ok);
      const stock = first('leyyo', 'holding bikes back', runs.leyyo.ids.ok);
      assert.match(String(at(orders, 'trace.id')), /^[0-9a-f]{32}$/);
      assert.match(String(at(orders, 'span.id')), /^[0-9a-f]{16}$/);
      assert.match(String(at(stock, 'trace.id')), /^[0-9a-f]{32}$/);
      assert.equal(at(stock, 'trace.id'), at(orders, 'trace.id'));
      assert.notEqual(at(stock, 'span.id'), at(orders, 'span.id'));
      const leyyoTrace = await termOf(nameOf('leyyo'), 'trace.id', at(orders, 'trace.id'));
      assert.deepEqual(told(leyyoTrace, 'service.name'), [
        'orders-service: connection opened on its first use',
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
        'stock-service: taking bikes off the shelf',
      ]);
      // The JSON logger of NestJS runs with the same instrumentations and writes no id.
      assert.ok(written('nest-json').every((l) => !/trace_?id|span_?id/i.test(text(l))));
    });

    test('[nvl-t787] the route: its template is a keyword on Leyyo; the pino row has the path as it was called; the JSON row has neither', async () => {
      const leyyo = await termOf(nameOf('leyyo'), 'http.route', '/orders/:orderId/checkout');
      assert.deepEqual(told(leyyo, 'service.name', 'log.level'), [
        'orders-service: error',
        'orders-service: info',
        'orders-service: info',
        'orders-service: info',
        'orders-service: info',
      ]);
      assert.ok(leyyo.every((l) => at(l, 'url.path') === '/orders/o-1001/checkout'));
      assert.ok(leyyo.every((l) => at(l, 'http.request.method') === 'POST'));
      assert.equal((await termOf(nameOf('leyyo'), 'http.route', '/stock/reservations')).length, 4);
      // pino-http: the URL of the request, with the id of the order in it; no template.
      const pino = await termOf(nameOf('nest-pino'), 'req.url', '/orders/o-1001/checkout');
      assert.equal(pino.length, 7);
      assert.ok(pino.every((l) => !text(l).includes(':orderId')));
      assert.ok(written('nest-json').every((l) => !text(l).includes('/orders/o-1001')));
    });

    test('[nvl-t788] the status: a number on the line of every request on the pino row; on Leyyo only inside a text of the line of a failure', async () => {
      // pino-http writes `request completed` or `request errored` for every request, with the
      // status, in both services.
      for (const status of [201, 422, 500]) {
        const lines = await termOf(nameOf('nest-pino'), 'http.response.status_code', status);
        assert.deepEqual(told(lines, 'service.name', 'http.response.status_code'), [
          `orders-service: ${String(status)}`,
          `stock-service: ${String(status)}`,
        ]);
      }
      // Leyyo: no line for a request that succeeded or was refused (its access line is off by
      // default), and the status of a failure is in `ctx.fields`, a JSON text.
      const leyyo = written('leyyo');
      assert.ok(leyyo.every((l) => at(l, 'http.response.status_code') === undefined));
      const failed = leyyo.filter((l) => l['message'] === 'handler failed');
      assert.equal(failed.length, 2);
      for (const line of failed) {
        assert.match(String(at(line, 'ctx.fields')), /"status":500/);
      }
      const byWords = await search(nameOf('leyyo'), {
        match_phrase: { 'ctx.fields': 'status 500' },
      });
      assert.deepEqual(told(byWords, 'service.name'), [
        'orders-service: handler failed',
        'stock-service: handler failed',
      ]);
      assert.ok(leyyo.every((l) => !/"status":(201|422)/.test(text(l))));
      assert.ok(written('nest-json').every((l) => !/status_?code/i.test(text(l))));
    });

    test('[nvl-t789] the error class is a keyword on every row: `error.type` with the FQN on Leyyo, `error.type` on the pino row, `error.name` on the JSON row', async () => {
      const leyyo = await termOf(nameOf('leyyo'), 'error.type', 'velo.shop.CheckoutFailedError');
      assert.deepEqual(told(leyyo, 'service.name'), ['orders-service: handler failed']);
      const shelf = await termOf(nameOf('leyyo'), 'error.type', 'velo.shop.ShelfUnavailableError');
      assert.deepEqual(told(shelf, 'service.name'), ['stock-service: handler failed']);
      const pino = await termOf(nameOf('nest-pino'), 'error.type', 'CheckoutFailedError');
      assert.deepEqual(told(pino, 'service.name'), [
        'orders-service: Checkout failed',
        'orders-service: request errored',
      ]);
      const json = await termOf(nameOf('nest-json'), 'error.name', 'CheckoutFailedError');
      assert.deepEqual(told(json, 'context'), ['ExceptionsHandler: Checkout failed']);
    });

    test('[nvl-t790] the 500: one line per service with its cause on Leyyo and on the JSON row; two lines per service and no cause on the pino row', () => {
      const failures = (lines: readonly Line[], level: string): Line[] =>
        lines.filter((l) => at(l, level) === 'error' && !/kafka/i.test(text(l)));
      const jsonStock = failures(runs['nest-json'].stock.lines, 'level');
      // Leyyo: one line in each service, each with the chain of its own process.
      const [orders, ...moreOrders] = failures(runs.leyyo.orders.lines, 'log.level');
      const [stock, ...moreStock] = failures(runs.leyyo.stock.lines, 'log.level');
      assert.ok(orders !== undefined && stock !== undefined);
      assert.deepEqual([moreOrders, moreStock], [[], []]);
      assert.equal(at(orders, 'ctx.correlationId'), runs.leyyo.ids.broken);
      assert.equal(at(stock, 'ctx.correlationId'), runs.leyyo.ids.broken);
      const stockCauses = JSON.parse(String(at(stock, 'ctx.causes'))) as Line[];
      assert.equal(stockCauses.length, 1);
      assert.equal(stockCauses[0]?.['name'], 'Error');
      assert.match(String(stockCauses[0]['message']), /^connect ECONNREFUSED 127\.0\.0\.1:\d+$/);
      // Since `@leyyo/core` 2.0.194 the entry keeps the fields of the `node:net` error that say
      // what failed and where; they are inside the text of `ctx.causes`, not fields of the index.
      const port = Number(/:(\d+)$/.exec(String(stockCauses[0]['message']))?.[1]);
      assert.deepEqual(stockCauses[0]['fields'], {
        code: 'ECONNREFUSED',
        errno: at(jsonStock[0] ?? {}, 'error.cause.errno'),
        syscall: 'connect',
        address: '127.0.0.1',
        port,
      });
      assert.equal(typeof at(stock, 'ctx.causes'), 'string');
      assert.match(
        String(at(stock, 'error.stack_trace')),
        /\nCaused by: Error: connect ECONNREFUSED/,
      );
      // The orders service knows the call that failed, not why the stock service failed.
      const ordersCauses = JSON.parse(String(at(orders, 'ctx.causes'))) as Line[];
      assert.equal(ordersCauses[0]?.['name'], 'leyyo.core.InternalServerError');
      assert.equal(at(ordersCauses[0], 'params.status'), 500);
      assert.match(String(at(ordersCauses[0], 'params.url')), /\/stock\/reservations$/);
      assert.match(String(at(orders, 'error.stack_trace')), /\nCaused by: InternalServerError/);
      assert.ok(!text(orders).includes('ECONNREFUSED'));
      // The JSON logger: one line in each service, the chain as nested `cause` objects; the line
      // has nothing of the request.
      assert.equal(jsonStock.length, 1);
      assert.equal(at(jsonStock[0] ?? {}, 'error.name'), 'ShelfUnavailableError');
      assert.equal(at(jsonStock[0] ?? {}, 'error.cause.code'), 'ECONNREFUSED');
      const jsonOrders = failures(runs['nest-json'].orders.lines, 'level');
      assert.equal(jsonOrders.length, 1);
      assert.equal(at(jsonOrders[0] ?? {}, 'error.cause.name'), 'AxiosError');
      assert.equal(at(jsonOrders[0] ?? {}, 'error.cause.status'), 500);
      assert.ok(!text(jsonOrders[0]).includes(runs['nest-json'].ids.broken));
      // nestjs-pino with ecs-pino-format: the exception filter's line at `error` and
      // `request errored` at `info`, both with `error.type`; the cause is in neither.
      for (const service of ['orders', 'stock'] as const) {
        const lines = runs['nest-pino'][service].lines.filter(
          (l) =>
            at(l, 'error.type') !== undefined && text(l).includes(runs['nest-pino'].ids.broken),
        );
        assert.deepEqual(
          lines.map((l) => l['log.level']),
          ['error', 'info'],
          service,
        );
        assert.ok(
          lines.every((l) => !/caused by|ECONNREFUSED|AxiosError/i.test(text(l))),
          service,
        );
      }
    });

    test('[nvl-t791] the 422: the pino row has a line with the status and the class in both services; Leyyo and the JSON logger write nothing of it', () => {
      const of = (row: Row): Line[] =>
        written(row).filter((l) => text(l).includes(runs[row].ids.outOfStock));
      assert.deepEqual(told(of('leyyo'), 'service.name'), [
        'orders-service: reserving stock',
        'stock-service: holding bikes back',
      ]);
      assert.ok(written('leyyo').every((l) => !text(l).includes('OutOfStock')));
      assert.deepEqual(
        of('nest-pino')
          .filter((l) => l['message'] === 'request errored')
          .map((l) => [l['service.name'], l['log.level'], at(l, 'error.type')]),
        [
          ['orders-service', 'info', 'UnprocessableEntityException'],
          ['stock-service', 'info', 'UnprocessableEntityException'],
        ],
      );
      assert.ok(written('nest-json').every((l) => !/OutOfStock|Unprocessable/.test(text(l))));
    });

    test('[nvl-t792] the logger name: `log.logger` on Leyyo, `context` on both NestJS rows', async () => {
      const leyyo = await termOf(nameOf('leyyo'), 'log.logger', 'OrderService');
      assert.deepEqual(
        told(leyyo, 'service.name'),
        Array(3).fill('orders-service: reserving stock'),
      );
      // The loggers of the platform carry their FQN.
      assert.ok((await termOf(nameOf('leyyo'), 'log.logger', 'leyyo.core.Lifecycle')).length >= 4);
      const pino = await termOf(nameOf('nest-pino'), 'context', 'OrderService');
      assert.deepEqual(
        told(pino, 'service.name'),
        Array(3).fill('orders-service: reserving stock'),
      );
      // pino-http's own lines have no logger name.
      const completed = written('nest-pino').filter((l) =>
        String(l['message']).startsWith('request '),
      );
      assert.ok(completed.length >= 6 && completed.every((l) => l['context'] === undefined));
      // The JSON row: the name is there, the lines of `OrderService` are not (nvl-t783).
      assert.equal((await termOf(nameOf('nest-json'), 'context', 'ExceptionsHandler')).length, 2);
      assert.deepEqual(await termOf(nameOf('nest-json'), 'context', 'OrderService'), []);
    });

    test('[nvl-t793] the user: clear on the line pino-http writes at the end of a request; clear on every line of the request on Leyyo, where the mapping asks for it, and nowhere else on a line; on no row in the second service', async () => {
      // Leyyo: the user of the call is personal data and would be masked; the mapping asks for
      // it clear in `user.id` (`isClear`), and nowhere else on a line is it written.
      assert.deepEqual(await termOf(nameOf('leyyo'), 'user.id', '[Redacted]'), []);
      const clear = await termOf(nameOf('leyyo'), 'user.id', USER);
      assert.equal(clear.length, 5);
      assert.ok(clear.every((l) => at(l, 'service.name') === 'orders-service'));
      assert.ok(
        written('leyyo').every(
          (l) => text(l).split(USER).length - 1 === (at(l, 'user.id') === USER ? 1 : 0),
        ),
      );
      // nestjs-pino: `customProps` is read when the logger of the request is made, before the
      // guard, and again for the last line: the application's own line has no user.
      const pino = await termOf(nameOf('nest-pino'), 'user.id', USER);
      assert.deepEqual(told(pino, 'service.name'), [
        'orders-service: request completed',
        'orders-service: request errored',
        'orders-service: request errored',
      ]);
      assert.ok(written('nest-json').every((l) => !text(l).includes(USER)));
    });

    test('[nvl-t794] the service: `service.name` on every line of Leyyo and of the pino row; the JSON row has the pid', async () => {
      for (const row of ['leyyo', 'nest-pino'] as const) {
        for (const service of ['orders', 'stock'] as const) {
          const lines = await termOf(nameOf(row), 'service.name', `${service}-service`);
          assert.equal(lines.length, runs[row][service].lines.length, `${row} ${service}`);
        }
      }
      // Leyyo adds the version of the package and the environment.
      const leyyo = written('leyyo');
      const { version } = JSON.parse(
        readFileSync(new URL('../../leyyo/package.json', import.meta.url), 'utf8'),
      ) as { version: string };
      assert.ok(leyyo.every((l) => at(l, 'service.version') === version));
      assert.ok(leyyo.every((l) => at(l, 'service.environment') === 'production'));
      assert.ok(written('nest-json').every((l) => typeof l['pid'] === 'number'));
      assert.ok(written('nest-json').every((l) => !text(l).includes('-service')));
    });

    test('[nvl-t795] the address of the customer: masked on Leyyo, `[Redacted]` at the paths the pino row names, clear in the lines of the JSON logger', async () => {
      const clear = (row: Row): number =>
        written(row).filter((l) => text(l).includes(EMAIL)).length;
      assert.equal(clear('leyyo'), 0);
      assert.equal(written('leyyo').filter((l) => text(l).includes('a***@velo.example')).length, 8);
      assert.deepEqual(await phraseOf(nameOf('leyyo'), EMAIL), []);
      assert.equal(clear('nest-pino'), 0);
      assert.equal((await termOf(nameOf('nest-pino'), 'order.email', '[Redacted]')).length, 4);
      assert.equal((await termOf(nameOf('nest-pino'), 'reserve.email', '[Redacted]')).length, 3);
      // The token of the caller is in the request pino-http binds to every line; the third path.
      assert.ok(written('nest-pino').every((l) => !text(l).includes('Bearer ey')));
      assert.equal(
        (await termOf(nameOf('nest-pino'), 'req.headers.authorization', '[Redacted]')).length,
        7,
      );
      assert.ok(written('leyyo').every((l) => !/Bearer|authorization/i.test(text(l))));
      // The JSON logger: clear in the seven lines the application wrote for the checkouts.
      assert.equal(clear('nest-json'), 7);
      assert.deepEqual(await phraseOf(nameOf('nest-json'), EMAIL), []);
    });

    test('[nvl-t796] the line of the Kafka listener: the topic, the group and the handler are fields on Leyyo; on NestJS what the handler wrote', async () => {
      const topic = `${domainOf('leyyo', run)}.order-placed`;
      const [line, ...more] = await termOf(nameOf('leyyo'), 'messaging.destination.name', topic);
      assert.ok(line !== undefined);
      assert.deepEqual(more, []);
      assert.equal(line['message'], 'taking bikes off the shelf');
      assert.equal(at(line, 'ctx.kind'), 'event');
      assert.equal(at(line, 'messaging.system'), 'kafka');
      assert.equal(at(line, 'messaging.consumer.group.name'), 'stock-service.shelf');
      assert.equal(at(line, 'code.function.name'), 'OrderPlacedListener.placed');
      assert.equal(at(line, 'ctx.correlationId'), runs.leyyo.ids.ok);
      const pino = written('nest-pino').find((l) => l['message'] === 'taking bikes off the shelf');
      assert.ok(pino !== undefined);
      assert.deepEqual(
        Object.keys(pino)
          .filter((k) => !/^(@timestamp|ecs\.|host\.|process\.|event\.)/.test(k))
          .sort(),
        [
          'context',
          'correlationId',
          'log.level',
          'message',
          'order',
          'service.name',
          'span_id',
          'trace_flags',
          'trace_id',
        ],
      );
      assert.deepEqual(named('nest-pino', /messaging|topic|kafka/), []);
    });

    test('[nvl-t797] a cron run: its own id, trace and handler on Leyyo, and a line of the scheduler with its outcome; on NestJS the line of the job', async () => {
      const leyyo = await termOf(nameOf('leyyo'), 'ctx.kind', 'cron');
      assert.ok(leyyo.length >= 2);
      assert.ok(leyyo.every((l) => l['message'] === 'stock counted'));
      assert.ok(leyyo.every((l) => at(l, 'code.function.name') === 'StockCountScheduler.run'));
      assert.equal(new Set(leyyo.map((l) => at(l, 'ctx.correlationId'))).size, leyyo.length);
      assert.equal(new Set(leyyo.map((l) => at(l, 'trace.id'))).size, leyyo.length);
      // The scheduler writes `run finished` with the id of the run, the status and the duration,
      // in the JSON text of `ctx.fields`.
      const finished = written('leyyo').filter((l) => l['message'] === 'run finished');
      assert.ok(finished.length >= 2);
      const outcome = JSON.parse(String(at(finished[0] ?? {}, 'ctx.fields'))) as Line;
      assert.equal(outcome['job'], 'StockCountScheduler');
      assert.equal(outcome['status'], 'success');
      assert.ok(leyyo.some((l) => at(l, 'ctx.correlationId') === outcome['runId']));
      // nestjs-pino: the line of the job with its logger name; no id, no trace, no handler.
      const pino = await termOf(nameOf('nest-pino'), 'context', 'StockCountService');
      assert.ok(pino.length >= 2);
      assert.ok(pino.every((l) => l['trace_id'] === undefined && l['correlationId'] === undefined));
      // The JSON row: the lines were written with a field (`bikes`), so none is in the index.
      assert.deepEqual(await termOf(nameOf('nest-json'), 'context', 'StockCountService'), []);
    });

    test('[nvl-t1094] the JSON logger of NestJS called as its "Logger" page calls it, the message first and the fields after it: Elasticsearch takes every JSON line', () => {
      const row = 'nest-json-documented';
      assert.equal(shipped[row].rejected.length, 0);
      assert.equal(shipped[row].indexed, written(row).length);
      // The message is a text on every line; the fields of a call are an object of their own.
      assert.ok(written(row).every((l) => typeof l['message'] === 'string'));
      const withFields = written(row).filter((l) => typeof l['params'] === 'object');
      assert.ok(withFields.length >= 9, String(withFields.length));
      assert.deepEqual([...new Set(withFields.map((l) => String(l['message'])))].sort(), [
        'holding bikes back',
        'reserving stock',
        'stock counted',
        'taking bikes off the shelf',
      ]);
      // What the documented call does not change: no date for Kibana, no ids of the trace.
      assert.equal(typeOf(row, 'timestamp'), 'long');
      assert.deepEqual(named(row, /trace|span|route|service|^user/), []);
    });

    test('[nvl-t1095] the JSON logger of NestJS called as documented: the correlation id the application writes is a keyword of the index, on the three lines it wrote, over HTTP and Kafka; the lines of NestJS itself have none', async () => {
      const row = 'nest-json-documented';
      assert.equal(typeOf(row, 'params.correlationId'), 'keyword');
      const id = runs[row].ids.ok;
      const found = await termOf(nameOf(row), 'params.correlationId', id);
      assert.deepEqual(told(found, 'context'), [
        'OrderPlacedHandler: taking bikes off the shelf',
        'OrderService: reserving stock',
        'StockController: holding bikes back',
      ]);
      assert.equal(found.length, written(row).filter((l) => text(l).includes(id)).length);
    });

    test('[nvl-t798] Kibana: a data view per row; the rows with `@timestamp` get a time field, the JSON row has none to give', async () => {
      for (const row of ROWS) {
        const answer = await kibana('GET', `/api/data_views/data_view/${viewOf(row)}`);
        assert.equal(answer.status, 200, row);
        const view = answer.body['data_view'] as Line;
        assert.equal(view['title'], nameOf(row));
        assert.equal(view['name'], viewOf(row));
        assert.equal(view['timeFieldName'], TIME_FIELD[row], row);
      }
      // `timestamp` of the JSON logger is epoch milliseconds as a number: mapped as `long`.
      assert.equal(typeOf('nest-json', 'timestamp'), 'long');
      assert.deepEqual(
        Object.entries(fields['nest-json']).filter(([, cap]) => cap.type === 'date'),
        [],
      );
    });

    test('[nvl-t799] the template of `@leyyo/log-ecs` has no name and types the fields of the packages loaded, the two fields of the Kafka line too (not before `@leyyo/log-ecs` of 2026-12-24)', () => {
      assert.deepEqual(Object.keys(template).sort(), ['_meta', 'template']);
      const properties = template.template.mappings.properties;
      assert.equal(at(properties, 'ctx.dynamic'), false);
      assert.equal(at(properties, 'ctx.properties.correlationId.type'), 'keyword');
      assert.equal(at(properties, 'http.properties.route.type'), 'keyword');
      assert.equal(
        at(properties, 'messaging.properties.destination.properties.name.type'),
        'keyword',
      );
      // The listener's line carries the partition and the offset; the template types them since
      // `@leyyo/log-ecs` of 2026-12-24 (the index mapped them on its own before).
      assert.equal(
        at(properties, 'messaging.properties.destination.properties.partition.properties.id.type'),
        'long',
      );
      assert.equal(at(properties, 'messaging.properties.kafka.properties.offset.type'), 'keyword');
      assert.equal(typeOf('leyyo', 'messaging.destination.partition.id'), 'long');
      assert.equal(typeOf('leyyo', 'messaging.kafka.offset'), 'keyword');
      // `ctx` takes no field the template does not name.
      assert.deepEqual(named('leyyo', /^ctx\./), [
        'ctx.alreadyLogged',
        'ctx.causes',
        'ctx.contextId',
        'ctx.contextPath',
        'ctx.correlationId',
        'ctx.custom',
        'ctx.errorGroup',
        'ctx.errorItems',
        'ctx.errorWhere',
        'ctx.fields',
        'ctx.kind',
        'ctx.params',
        'ctx.problems',
        'ctx.truncated',
      ]);
    });
  },
);
