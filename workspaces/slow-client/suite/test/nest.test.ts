// NestJS on the Express adapter, its default: slow clients against the time limits of Node.js,
// which NestJS and Express leave as they are, and against the ones set by hand on the server.
import { strict as assert } from 'node:assert';
import { describe, test } from 'vitest';
import { apps } from './apps.ts';
import { describeNest } from './nest-scenarios.ts';
import { get } from './slow-clients.ts';

describeNest({
  name: 'Express',
  entry: 'main',
  tightEntry: 'tight.main',
  ids: [924, 925, 926, 927, 928],
  limits: {
    headersTimeout: 60_000,
    requestTimeout: 300_000,
    keepAliveTimeout: 5_000,
    timeout: 0,
    connectionsCheckingInterval: 30_000,
    maxConnections: 0,
  },
  isIdleCutEarly: true,
  tightBy: 'by hand on getHttpServer()',
  fastCheckBy: 'by hand as a property of the server: NestJS creates the server itself',
  timeoutAnswer: 'HTTP/1.1 408 Request Timeout\r\nConnection: close\r\n\r\n',
});

describe.concurrent('NestJS: the catalog serialized by class-transformer', () => {
  test(
    '[nvl-t988] GET /parts/labeled answers the 100 000 parts with every sku in lower case, `@Transform` on the field of its class under ClassSerializerInterceptor, and GET /parts answers them as stored, on the Express and on the Fastify adapter',
    { timeout: 120_000 },
    async () => {
      for (const entry of ['main', 'fastify.main']) {
        const app = await apps.start('nest', entry);
        try {
          const labeled = await get(app, '/parts/labeled');
          assert.equal(labeled.status, 200, entry);
          const labels = labeled.body as { sku: string; name: string; priceCents: number }[];
          assert.equal(labels.length, 100_000, entry);
          assert.deepEqual(
            labels[0],
            {
              sku: 'velo-000000',
              name: 'Spare part number 0 of the Velo catalog, sold by the piece',
              priceCents: 500,
            },
            entry,
          );
          assert.equal(labels[99_999]?.sku, 'velo-099999', entry);
          const plain = await get(app, '/parts');
          assert.equal(plain.status, 200, entry);
          const parts = plain.body as { sku: string }[];
          assert.equal(parts.length, 100_000, entry);
          assert.equal(parts[0]?.sku, 'VELO-000000', entry);
        } finally {
          await app.stop();
        }
      }
    },
  );
});
