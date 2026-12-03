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

    test('[nvl-t800] the correlation id goes on with every row, and every row sends one trace context in the traceparent header', () => {
      for (const row of ROWS) {
        assert.equal(headers[row]['correlation-id'], ID, row);
      }
      // NestJS: the HTTP instrumentation of OpenTelemetry writes the header, once. Leyyo: `@Remote`
      // writes it and, since `@leyyo/app-otel` 2.0.18, the instrumentation leaves a request that
      // already has one alone (2.0.17 sent two values joined by a comma). One value, as W3C Trace
      // Context 3.2 has it, so the stock service continues the trace (nvl-t786).
      for (const row of ROWS) {
        assert.match(String(headers[row]['traceparent']), /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/, row);
      }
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
