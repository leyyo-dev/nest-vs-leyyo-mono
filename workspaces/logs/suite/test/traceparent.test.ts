import { beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { IncomingHttpHeaders } from 'node:http';
import { headersOf, RUNS_TIMEOUT_MS, type Row } from './runs.ts';

const ROWS: readonly Row[] = ['leyyo', 'nest-json', 'nest-pino'];
const ID = 'nvl-logs-headers-1';
const headers = {} as Record<Row, IncomingHttpHeaders>;

// The orders services connect to Kafka; no topic is made here: the checkout fails at the stock
// service, a server of the suite.
describe.skipIf(process.env['BROKER_KAFKA_BROKERS'] === undefined)(
  'what the orders service sends to the stock service',
  () => {
    beforeAll(async () => {
      for (const row of ROWS) {
        headers[row] = await headersOf(row, ID);
      }
    }, RUNS_TIMEOUT_MS);

    test('[nvl-t800] the correlation id goes on with every row; Leyyo sends two trace contexts in one traceparent header, NestJS one', () => {
      for (const row of ROWS) {
        assert.equal(headers[row]['correlation-id'], ID, row);
      }
      // NestJS: the HTTP instrumentation of OpenTelemetry writes the header, once.
      for (const row of ['nest-json', 'nest-pino'] as const) {
        assert.match(String(headers[row]['traceparent']), /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/, row);
      }
      // Leyyo: two values joined by a comma, the same trace and two spans. RFC: the header is one
      // value (W3C Trace Context 3.2), so the stock service cannot read it and starts a new trace
      // (nvl-t786).
      const sent = String(headers.leyyo['traceparent']);
      const match =
        /^00-([0-9a-f]{32})-([0-9a-f]{16})-01, 00-([0-9a-f]{32})-([0-9a-f]{16})-01$/.exec(sent);
      assert.ok(match, sent);
      assert.equal(match[1], match[3]);
      assert.notEqual(match[2], match[4]);
      // What only Leyyo adds: the time the caller still waits and who the call came through.
      assert.equal(headers.leyyo.via, '1.1 orders-service');
      assert.equal(headers.leyyo['request-timeout'], '3');
      assert.equal(headers['nest-pino'].via, undefined);
      // No row sends the customer's token to the stock service.
      for (const row of ROWS) {
        assert.equal(headers[row].authorization, undefined, row);
      }
    });
  },
);
