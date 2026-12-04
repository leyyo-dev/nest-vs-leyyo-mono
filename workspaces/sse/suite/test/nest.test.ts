// Server-sent events on NestJS (`@Sse()`, a handler that returns an observable, as the
// documentation writes it): what the server does for a reader that keeps up, stops reading,
// leaves, and for many readers; on Express, and the same rows on the Fastify adapter.
import { strict as assert } from 'node:assert';
import { runName, until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  burst,
  EVENT_BYTES,
  feedPath,
  memoryOf,
  MIB,
  NEST_PENDING_LIMIT,
  Reader,
  runOf,
  settled,
  sleep,
  startApp,
  stopped,
  timesIn,
} from './readers.ts';

const DROP_WARNING =
  /WARN \[RouterResponseController\] The client is not reading its events: \d+ character\(s\) of events are queued for it, which exceeds the maximum allowed \d+/;
const TIMEOUT_MS = 60_000;

/** Waits for one more drop warning than `before`; how many there are when the time is up. */
const dropsAfter = (app: ShopApp, before: number, timeoutMs: number): Promise<number> =>
  until(
    () => Promise.resolve(timesIn(app, DROP_WARNING)),
    (n) => n > before,
    timeoutMs,
  );

describe('server-sent events on NestJS', () => {
  let app: ShopApp;

  beforeAll(async () => {
    app = await startApp('nest');
  }, TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test(
    '[nvl-t943] a reader that keeps up gets every event in order, with its id and name',
    async () => {
      const run = runName();
      const path = feedPath('ticks', { run, count: 200, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: true });
      assert.equal(reader.status, 200);
      assert.equal(reader.contentType, 'text/event-stream');
      assert.equal(await reader.closed(20_000), true, 'the server ends the answer after the feed');
      assert.equal(reader.events.length, 200);
      assert.equal(reader.isWhole, true);
      assert.equal(reader.events[0]?.noteLength, EVENT_BYTES);
      assert.deepEqual(await runOf(app, run), { produced: 200, isStopped: true });
      assert.doesNotMatch(app.output, /WARN|ERROR/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t944] a reader that stops reading, under the limit: the producer goes on, the events wait in memory with no time limit, and all come when it reads again',
    async () => {
      const run = runName();
      const drops = timesIn(app, DROP_WARNING);
      // 220 events of 16 KiB: 3.6M characters, under the limit of 4M.
      const path = feedPath('ticks', { run, count: 220, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      const record = await settled(app, run, 10_000);
      const during = await memoryOf(app);
      assert.deepEqual(record, { produced: 220, isStopped: true }, 'the producer ran to its end');
      // Longer than the stall limit of the Leyyo application in this suite.
      await sleep(4_000);
      const later = await memoryOf(app);
      assert.equal(timesIn(app, DROP_WARNING), drops, 'the reader is not dropped');
      reader.read();
      assert.equal(await reader.closed(20_000), true);
      assert.equal(reader.events.length, 220);
      assert.equal(reader.isWhole, true);
      // What the process held for the reader: the difference to what it holds once all is read.
      const after = await memoryOf(app);
      assert.ok(
        during.held - after.held > MIB,
        `held ${String((during.held - after.held) / MIB)} MiB for the reader`,
      );
      assert.ok(
        later.held - after.held > MIB,
        `still held ${String((later.held - after.held) / MIB)} MiB 4 seconds later`,
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t945] a reader that stops reading, over the limit: dropped with one warning once 4M characters wait, the rest of the feed is lost',
    async () => {
      const run = runName();
      const before = await memoryOf(app);
      const drops = timesIn(app, DROP_WARNING);
      // 3000 events of 16 KiB, 48 MiB in all, one every millisecond.
      const path = feedPath('ticks', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      assert.equal(await dropsAfter(app, drops, 30_000), drops + 1);
      assert.match(
        app.output,
        new RegExp(
          `are queued for it, which exceeds the maximum allowed ${String(NEST_PENDING_LIMIT)}\\n`,
        ),
      );
      const record = await stopped(app, run, 5_000);
      assert.equal(record.isStopped, true, 'the producer is unsubscribed');
      assert.ok(
        record.produced > NEST_PENDING_LIMIT / EVENT_BYTES && record.produced < 1500,
        `produced ${String(record.produced)}`,
      );
      const after = await until(
        () => memoryOf(app),
        (m) => m.held - before.held < 8 * MIB,
        5_000,
      );
      assert.ok(after.held - before.held < 8 * MIB, 'the waiting events are released');
      // The connection was destroyed: a reader that reads again finds it closed.
      reader.read();
      assert.equal(await reader.closed(5_000), true);
      assert.ok(reader.events.length < record.produced, 'events that waited are lost');
      await sleep(500);
      assert.equal(timesIn(app, DROP_WARNING), drops + 1);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t946] a reader that leaves stops its producer with nothing written; a hand-made observable without a teardown runs on',
    async () => {
      const mark = app.output.length;
      const quiet = runName();
      // The first event after 4 seconds.
      const quietPath = feedPath('ticks', { run: quiet, count: 5, bytes: 16, everyMs: 4_000 });
      const asked = Date.now();
      const waiting = await Reader.open(app, quietPath, { isReading: true });
      assert.ok(Date.now() - asked < 3_000, 'the head of the answer comes before the first event');
      waiting.leave();
      assert.deepEqual(await stopped(app, quiet, 2_000), { produced: 0, isStopped: true });

      const fast = runName();
      const fastPath = feedPath('ticks', {
        run: fast,
        count: 3000,
        bytes: EVENT_BYTES,
        everyMs: 1,
      });
      const reading = await Reader.open(app, fastPath, { isReading: true });
      await reading.received(20, 10_000);
      reading.leave();
      const record = await stopped(app, fast, 5_000);
      assert.equal(record.isStopped, true);
      assert.ok(record.produced < 3000, `produced ${String(record.produced)}`);
      await sleep(1_500);
      assert.equal(
        (await runOf(app, fast)).produced,
        record.produced,
        'nothing is made afterwards',
      );

      // `new Observable(...)` whose function returns no teardown: nothing stops its timer.
      const forgotten = runName();
      const forgottenPath = feedPath('ticks-forgotten', {
        run: forgotten,
        count: 1500,
        bytes: EVENT_BYTES,
        everyMs: 1,
      });
      const left = await Reader.open(app, forgottenPath, { isReading: true });
      await left.received(20, 10_000);
      left.leave();
      await sleep(300);
      assert.equal((await runOf(app, forgotten)).isStopped, false);
      const ran = await until(
        () => runOf(app, forgotten),
        (r) => r.produced === 1500,
        30_000,
      );
      assert.deepEqual(ran, { produced: 1500, isStopped: true }, 'it made every event for nobody');
      assert.doesNotMatch(app.output.slice(mark), /WARN|ERROR/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t947] many readers: 100 that keep up get everything; 40 that stop reading under the limit hold over 40 MiB until they leave',
    async () => {
      const group = runName();
      const readers = await Promise.all(
        Array.from({ length: 100 }, (_, index) =>
          Reader.open(
            app,
            feedPath('ticks', {
              run: `${group}k${String(index)}`,
              count: 50,
              bytes: 1024,
              everyMs: 5,
            }),
            { isReading: true },
          ),
        ),
      );
      await Promise.all(readers.map((r) => r.closed(30_000)));
      assert.equal(readers.filter((r) => r.events.length === 50 && r.isWhole).length, 100);

      const before = await memoryOf(app);
      const drops = timesIn(app, DROP_WARNING);
      const stalled = await Promise.all(
        Array.from({ length: 40 }, (_, index) =>
          Reader.open(
            app,
            feedPath('ticks', {
              run: `${group}s${String(index)}`,
              count: 220,
              bytes: EVENT_BYTES,
              everyMs: 1,
            }),
            { isReading: false },
          ),
        ),
      );
      const last = await settled(app, `${group}s39`, 20_000);
      assert.deepEqual(last, { produced: 220, isStopped: true }, 'every producer ran to its end');
      const during = await memoryOf(app);
      assert.ok(
        during.held - before.held > 40 * MIB,
        `held ${String((during.held - before.held) / MIB)} MiB more`,
      );
      await sleep(4_000);
      const later = await memoryOf(app);
      assert.ok(later.held - before.held > 40 * MIB, 'still held: nothing cuts a reader by time');
      assert.equal(timesIn(app, DROP_WARNING), drops);
      for (const reader of stalled) {
        reader.leave();
      }
      const after = await until(
        () => memoryOf(app),
        (m) => m.held - before.held < 16 * MIB,
        10_000,
      );
      assert.ok(after.held - before.held < 16 * MIB, 'released when the readers left');
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t948] a source nobody can pause (one ticker, a Subject): a stalled reader is dropped at the limit, the others get every event',
    async () => {
      const slow = runName();
      const good = runName();
      const before = await memoryOf(app);
      const drops = timesIn(app, DROP_WARNING);
      const [stalled, reading] = await Promise.all([
        Reader.open(app, `/feed/shared?run=${slow}`, { isReading: false }),
        Reader.open(app, `/feed/shared?run=${good}`, { isReading: true }),
      ]);
      await burst(app, { count: 1, bytes: 16, everyMs: 1 });
      // 1500 events of 16 KiB, 24 MiB in all.
      await burst(app, { count: 1500, bytes: EVENT_BYTES, everyMs: 1 });
      let peak = 0;
      const deadline = Date.now() + 20_000;
      while (timesIn(app, DROP_WARNING) === drops && Date.now() < deadline) {
        peak = Math.max(peak, (await memoryOf(app)).held - before.held);
        await sleep(200);
      }
      assert.equal(timesIn(app, DROP_WARNING), drops + 1, 'the stalled reader is dropped');
      assert.ok(peak < 16 * MIB, `the peak was ${String(peak / MIB)} MiB more`);
      assert.equal((await stopped(app, slow, 5_000)).isStopped, true);
      stalled.read();
      assert.equal(await stalled.closed(5_000), true);
      assert.equal(await reading.received(1501, 20_000), 1501);
      assert.equal(
        reading.events.every((e, index) => e.seq === (reading.events[0]?.seq ?? 0) + index),
        true,
        'the reader that reads gets every event of the ticker',
      );
      reading.leave();
      assert.equal((await stopped(app, good, 5_000)).isStopped, true);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t949] the Fastify adapter: the same for a reader that keeps up, stops reading over the limit, and leaves',
    async () => {
      const fastify = await startApp('nest', 'fastify.main');
      try {
        const whole = runName();
        const kept = await Reader.open(
          fastify,
          feedPath('ticks', { run: whole, count: 200, bytes: EVENT_BYTES, everyMs: 1 }),
          { isReading: true },
        );
        assert.equal(kept.contentType, 'text/event-stream');
        assert.equal(await kept.closed(20_000), true);
        assert.equal(kept.events.length, 200);
        assert.equal(kept.isWhole, true);

        const slow = runName();
        const stalled = await Reader.open(
          fastify,
          feedPath('ticks', { run: slow, count: 3000, bytes: EVENT_BYTES, everyMs: 1 }),
          { isReading: false },
        );
        assert.equal(await dropsAfter(fastify, 0, 30_000), 1);
        const record = await stopped(fastify, slow, 5_000);
        assert.equal(record.isStopped, true);
        assert.ok(record.produced < 1500, `produced ${String(record.produced)}`);
        stalled.read();
        assert.equal(await stalled.closed(5_000), true);

        const quiet = runName();
        const waiting = await Reader.open(
          fastify,
          feedPath('ticks', { run: quiet, count: 5, bytes: 16, everyMs: 4_000 }),
          { isReading: true },
        );
        waiting.leave();
        assert.deepEqual(await stopped(fastify, quiet, 2_000), { produced: 0, isStopped: true });
      } finally {
        await fastify.stop();
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t950] `maxPendingDataLength` of 256K on the route: a reader that stops reading is dropped that much earlier',
    async () => {
      const run = runName();
      const drops = timesIn(app, DROP_WARNING);
      const path = feedPath('ticks-tight', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      assert.equal(await dropsAfter(app, drops, 30_000), drops + 1);
      assert.match(app.output, /which exceeds the maximum allowed 262144\n/);
      const record = await stopped(app, run, 5_000);
      assert.equal(record.isStopped, true);
      assert.ok(record.produced < 250, `produced ${String(record.produced)}`);
      reader.read();
      assert.equal(await reader.closed(5_000), true);
    },
    TIMEOUT_MS,
  );
});
