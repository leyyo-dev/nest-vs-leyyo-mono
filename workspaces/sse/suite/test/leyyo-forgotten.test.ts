// The Leyyo feed whose wait does not take the signal of the call: what a reader that leaves
// leaves behind. A file of its own, since it waits for the keep-alive of the stream.
import { strict as assert } from 'node:assert';
import { runName, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { feedPath, memoryOf, Reader, runOf, startApp, stopped, timesIn } from './readers.ts';

const LEFT_WARNING = /a stream source did not stop in time; the stream ended without it/;
const TIMEOUT_MS = 60_000;

describe('server-sent events on Leyyo, the signal forgotten', () => {
  let app: ShopApp;

  beforeAll(async () => {
    app = await startApp('leyyo');
  }, TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test(
    '[nvl-t940] a reader that leaves a feed that waits without the signal: the producer is left in its wait, and warned of',
    async () => {
      const run = runName();
      const long = runName();
      // One feed waits 8 seconds before each event, the other 60. The heads of both come at once
      // (an `: open` comment since `@leyyo/server` 2.0.162, nvl-1060).
      const path = feedPath('ticks-forgotten', { run, count: 5, bytes: 16, everyMs: 8_000 });
      const longPath = feedPath('ticks-forgotten', {
        run: long,
        count: 5,
        bytes: 16,
        everyMs: 60_000,
      });
      const opening = Reader.open(app, longPath, { isReading: true });
      const reader = await Reader.open(app, path, { isReading: true });
      assert.equal(await reader.received(1, 12_000), 1);
      reader.leave();
      const output = await app.outputMatching(LEFT_WARNING, 10_000);
      assert.match(
        output,
        /"level":"warn","logger":"FeedController","message":"a stream source did not stop in time; the stream ended without it","fields":\{"graceMs":1000\}/,
      );
      // The generator is still in its wait of 8 seconds: its `finally` did not run yet.
      assert.deepEqual(await runOf(app, run), { produced: 1, isStopped: false });
      assert.equal((await memoryOf(app)).producers, 2);
      // It stops when its wait ends: the producer made one more event for nobody.
      assert.deepEqual(await stopped(app, run, 12_000), { produced: 2, isStopped: true });
      assert.equal(timesIn(app, LEFT_WARNING), 1);

      // Finding: a source that is still in its wait when the keep-alive of the stream comes (15
      // seconds) is warned of a second time, for the same call.
      const longReader = await opening;
      longReader.leave();
      await app.outputMatching(/(?:did not stop in time[\s\S]*){3}/, 30_000);
      assert.equal(timesIn(app, LEFT_WARNING), 3);
      assert.deepEqual(await runOf(app, long), { produced: 0, isStopped: false });
    },
    TIMEOUT_MS,
  );
});
