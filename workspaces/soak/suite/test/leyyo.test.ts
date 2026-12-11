// Leyyo: the small shop API under 20,000 requests of the mix; what it answers, what it keeps and
// what it writes.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { mib, PRODUCTION, soak, type Soak } from './load.ts';

const START_TIMEOUT_MS = 120_000;
/** The last line of the start; the port answers a moment before it is written. */
const STARTED = /"message":"application started".*\n/;

describe('Leyyo: 20,000 requests of the mix', () => {
  let app: ShopApp;
  let seen: Soak;

  beforeAll(async () => {
    app = await apps.start('leyyo', 'main', PRODUCTION);
    // The server listens before the start is over, so the lines are counted once the start has
    // written its last: a line of the start is not taken for a line of a request.
    await app.outputMatching(STARTED, 10_000);
    seen = await soak(app);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test('[nvl-t951] Leyyo answers every request of the mix with its status: 200, 201, 404 and 422', () => {
    assert.deepEqual(seen.counts, {
      list: { 200: 10_000 },
      read: { 200: 5_000 },
      write: { 201: 2_000 },
      'unknown-bike': { 404: 1_000 },
      'no-route': { 404: 1_000 },
      'refused-write': { 422: 1_000 },
    });
  });

  test('[nvl-t952] Leyyo: after a collection the heap after 20,000 requests is under 2 times that after the first 2,000, the RSS under 3 times', () => {
    assert.ok(
      seen.late.heapUsed < seen.early.heapUsed * 2,
      `heapUsed ${mib(seen.early.heapUsed)} after 2,000, ${mib(seen.late.heapUsed)} after 20,000`,
    );
    assert.ok(
      seen.late.rss < seen.early.rss * 3,
      `rss ${mib(seen.early.rss)} after 2,000, ${mib(seen.late.rss)} after 20,000`,
    );
  });

  test('[nvl-t953] Leyyo: the shelf holds 500 bikes after 2,000 were added, so the data of the sample is bounded', () => {
    assert.equal(seen.bikes, 500);
  });

  test('[nvl-t954] Leyyo in production writes no line for a request, the 404 and the 422 included', () => {
    assert.equal(seen.linesAfter, seen.linesBefore, app.output);
    assert.ok(seen.linesBefore > 0);
    // The four lines of the start are all there is, the last of them the end of the start.
    const lines = app.output.split('\n').filter((line) => line !== '');
    assert.deepEqual(
      lines.map((line) => (JSON.parse(line) as { message: string }).message),
      ['config loaded', 'http server listening', 'providers', 'application started'],
      app.output,
    );
    assert.equal(
      lines.every(
        (line) => (JSON.parse(line) as { context: { kind: string } }).context.kind === 'app',
      ),
      true,
      app.output,
    );
  });
});
