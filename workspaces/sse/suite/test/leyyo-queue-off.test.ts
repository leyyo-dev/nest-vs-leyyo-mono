// Server-sent events on Leyyo with the queue of the push routes turned off
// (`eventStreamMaxQueuedBytes: 0`, here `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`): nothing is read
// ahead for a reader of the shared ticker either, so what it did not take piles up inside the
// handler, where the server does not see it. What the queue of `leyyo.test.ts` is there for.
import { strict as assert } from 'node:assert';
import { runName, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  BEHIND_WARNING,
  burst,
  EVENT_BYTES,
  LEYYO_QUEUE_EVENTS,
  LEYYO_STALL_MS,
  memoryOf,
  MIB,
  Reader,
  runOf,
  sleep,
  STALL_WARNING,
  queueOffStallLine,
  startApp,
  stopped,
  tickerOf,
  timesIn,
} from './readers.ts';

const TIMEOUT_MS = 60_000;

describe('server-sent events on Leyyo, the queue of a push route turned off', () => {
  let app: ShopApp;

  beforeAll(async () => {
    app = await startApp('leyyo', 'main', { isQueueOff: true });
  }, TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test(
    '[nvl-t989] the push route with eventStreamMaxQueuedBytes 0: what a stalled reader did not take of a source nobody can pause piles up inside the handler (`on` of node:events), more than the 64 events of 1 MiB the queue lets wait, and the process holds it until the reader is cut after eventStreamWriteStallMs; the warning has no `queuedBytes` but, since @leyyo/server 2.0.92, `eventSource` push and a hint that says the events waited in the handler without a bound and names SERVER_EVENT_STREAM_MAX_QUEUED_BYTES; the reader that reads gets every event',
    async () => {
      const slow = runName();
      const good = runName();
      const mark = app.output.length;
      const before = await memoryOf(app);
      const opening = Promise.all([
        Reader.open(app, `/feed/shared?run=${slow}`, { isReading: false }),
        Reader.open(app, `/feed/shared?run=${good}`, { isReading: true }),
      ]);
      // The head of an answer comes with its first event: one small event brings both.
      await sleep(500);
      await burst(app, { count: 1, bytes: 16, everyMs: 1 });
      const [stalled, reading] = await opening;
      // 1500 events of 16 KiB, 24 MiB in all.
      const made = await tickerOf(app);
      const burstAt = Date.now();
      await burst(app, { count: 1500, bytes: EVENT_BYTES, everyMs: 1 });
      // While the reader is not cut: what the ticker made of the burst, what the handler took
      // of it for the stalled reader, and what the process holds. The ticker is read first and
      // the record last, so a sample is of a moment before the cut.
      let waiting = 0;
      let held = 0;
      let cutAfterMs = 0;
      const deadline = Date.now() + LEYYO_STALL_MS + 15_000;
      while (!stalled.isClosed && Date.now() < deadline) {
        const burstMade = (await tickerOf(app)) - made;
        const memory = await memoryOf(app);
        const record = await runOf(app, slow);
        if (record.isStopped) {
          cutAfterMs ||= Date.now() - burstAt;
          // The connection is destroyed on the server; the reader learns of it when it reads.
          stalled.read();
        } else if (burstMade - (record.produced - 1) > waiting) {
          waiting = burstMade - (record.produced - 1);
          held = memory.held - before.held;
        }
        await sleep(200);
      }
      // More waited than the 1 MiB the queue lets wait, and the process held it: at least half
      // of its bytes (the whole burst, 23.4 MiB, on a machine that keeps the pace).
      assert.ok(waiting > LEYYO_QUEUE_EVENTS, `${String(waiting)} events waited`);
      assert.ok(
        held > (waiting * EVENT_BYTES) / 2,
        `held ${String(held / MIB)} MiB more for ${String(waiting)} events that waited`,
      );
      assert.equal(stalled.isClosed, true, 'the stalled reader is cut');
      assert.ok(cutAfterMs >= LEYYO_STALL_MS, `cut after ${String(cutAfterMs)} ms`);
      // The handler waited for room in the socket: it took far fewer events than were made.
      const record = await runOf(app, slow);
      assert.ok(record.produced < 750, `took ${String(record.produced)} events`);
      // One warning, of the stall limit, with no `queuedBytes`: the server had no queue to
      // count, and `bufferedBytes` is the socket's. Since 2.0.92 the line says so: its source
      // is `push` and its hint, whole, tells that the events waited in the handler without a
      // bound and which variable bounds them. No reader is cut for being behind.
      assert.equal(timesIn(app, STALL_WARNING), 1);
      assert.match(app.output.slice(mark), queueOffStallLine(LEYYO_STALL_MS, '/feed/shared'));
      assert.doesNotMatch(app.output.slice(mark), /"queuedBytes"|"eventSource":"pull"/);
      assert.equal(timesIn(app, BEHIND_WARNING), 0);
      assert.equal(await reading.received(1501, 20_000), 1501);
      assert.equal(
        reading.events.every((e, index) => e.seq === (reading.events[0]?.seq ?? 0) + index),
        true,
        'the reader that reads gets every event of the ticker',
      );
      reading.leave();
      assert.equal((await stopped(app, good, 5_000)).isStopped, true);
      const after = await memoryOf(app);
      assert.ok(after.held - before.held < 8 * MIB, 'the held events are released');
      assert.equal(after.producers, before.producers);
      await sleep(500);
      assert.equal(timesIn(app, STALL_WARNING), 1);
    },
    TIMEOUT_MS,
  );
});
