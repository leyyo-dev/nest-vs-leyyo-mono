// Server-sent events on Leyyo (`@EventStream`, a handler that returns an async iterable): what
// the server does for a reader that keeps up, stops reading, leaves, and for many readers.
import { strict as assert } from 'node:assert';
import { runName, until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  burst,
  EVENT_BYTES,
  feedPath,
  LEYYO_DEFAULT_STALL_MS,
  LEYYO_STALL_MS,
  memoryOf,
  MIB,
  Reader,
  runOf,
  settled,
  sleep,
  startApp,
  stopped,
  timesIn,
} from './readers.ts';

const STALL_WARNING = /a stream was stopped, its client read nothing/;
/** The last line an application writes when it starts. */
const STARTED = /"message":"application started"[^\n]*\n/;
/** A warning of Node.js itself (stderr), e.g. `(node:1234) MaxListenersExceededWarning: ...`. */
const NODE_WARNING = /\(node:\d+\)|MaxListenersExceededWarning/;

/**
 * The warning of a reader cut after `stallMs`, in the context of its call, with its route. Its
 * only limit field is `eventStreamWriteStallMs`, the option that acted.
 */
const stallLine = (stallMs: number): RegExp =>
  new RegExp(
    `"level":"warn","logger":"leyyo\\.http\\.ReplyStream","message":"a stream was stopped, its client read nothing","fields":\\{"eventStreamWriteStallMs":${String(stallMs)},"bufferedBytes":\\d+\\},"context":\\{"kind":"http","contextId":\\d+,"correlationId":"[^"]+"\\}[^\\n]*"http\\.route":"/feed/ticks"`,
  );
const TIMEOUT_MS = 60_000;

describe('server-sent events on Leyyo', () => {
  let app: ShopApp;

  beforeAll(async () => {
    app = await startApp('leyyo');
  }, TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test(
    '[nvl-t935] a reader that keeps up gets every event in order, with its id and name; the process writes no line for a finished feed, on stdout or stderr',
    async () => {
      await app.outputMatching(STARTED, 2_000);
      const mark = app.output.length;
      const run = runName();
      const path = feedPath('ticks', { run, count: 200, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: true });
      assert.equal(reader.status, 200);
      assert.equal(reader.contentType, 'text/event-stream; charset=utf-8');
      assert.equal(await reader.closed(20_000), true, 'the server ends the answer after the feed');
      assert.equal(reader.events.length, 200);
      assert.equal(reader.isWhole, true);
      assert.equal(reader.events[0]?.noteLength, EVENT_BYTES);
      assert.deepEqual(await runOf(app, run), { produced: 200, isStopped: true });
      // Fixed in @leyyo/server 2.0.79: a stream written to its end is no longer warned of as one
      // that was not. Fixed in 2.0.80: Node.js no longer prints a MaxListenersExceededWarning
      // for every stream answer. The process writes nothing for the feed, on stdout or stderr.
      await sleep(500);
      assert.equal(app.output.slice(mark), '');
      // Nor for the next stream answers, whatever their length: 3 feeds of one event.
      for (let index = 0; index < 3; index++) {
        const short = feedPath('ticks', { run: runName(), count: 1, bytes: 16, everyMs: 1 });
        const one = await Reader.open(app, short, { isReading: true });
        assert.equal(await one.closed(5_000), true);
        assert.equal(one.events.length, 1);
      }
      assert.equal((await runOf(app, run)).isStopped, true);
      await sleep(500);
      assert.equal(app.output.slice(mark), '');
      // The whole output of the process so far is its start lines: `info`, in the `app` context.
      assert.doesNotMatch(app.output, NODE_WARNING);
      assert.equal(
        app.output
          .split('\n')
          .filter((line) => line !== '')
          .every((line) =>
            /^\{"time":"[^"]+","level":"info",.*"context":\{"kind":"app",/.test(line),
          ),
        true,
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t936] a reader that stops reading: the producer waits and the memory stays flat',
    async () => {
      const run = runName();
      const before = await memoryOf(app);
      // 3000 events of 16 KiB, 48 MiB in all, one every millisecond.
      const path = feedPath('ticks', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      const paused = await settled(app, run, 2_000);
      const during = await memoryOf(app);
      reader.leave();
      assert.equal(paused.isStopped, false, 'the producer is not stopped, it waits');
      assert.ok(
        paused.produced > 0 && paused.produced < 750,
        `produced ${String(paused.produced)}`,
      );
      assert.equal(during.producers, before.producers + 1);
      assert.ok(
        during.held - before.held < 8 * MIB,
        `held ${String((during.held - before.held) / MIB)} MiB more`,
      );
      assert.equal((await stopped(app, run, 5_000)).isStopped, true);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t937] a reader that reads again after a pause gets every event, none lost',
    async () => {
      const run = runName();
      const path = feedPath('ticks', { run, count: 1500, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      await sleep(700);
      const paused = await runOf(app, run);
      reader.read();
      assert.equal(await reader.closed(40_000), true);
      assert.ok(paused.produced < 750, `produced ${String(paused.produced)} while paused`);
      assert.equal(reader.events.length, 1500);
      assert.equal(reader.isWhole, true);
      assert.deepEqual(await runOf(app, run), { produced: 1500, isStopped: true });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t938] a reader that reads nothing for eventStreamWriteStallMs (3 s set here, 5 s with nothing set) is cut, with one warning in the context of its call that names eventStreamWriteStallMs',
    async () => {
      // The same reader on the application of the suite (3 seconds) and on one started with no
      // limit set: `eventStreamWriteStallMs` 5 seconds, `streamWriteStallMs` 60 seconds.
      const plain = await startApp('leyyo', 'main', true);
      try {
        const cut = async (target: ShopApp, stallMs: number): Promise<number> => {
          await target.outputMatching(STARTED, 2_000);
          const mark = target.output.length;
          const run = runName();
          const warnings = timesIn(target, STALL_WARNING);
          const path = feedPath('ticks', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
          const opened = Date.now();
          const reader = await Reader.open(target, path, { isReading: false });
          // Not before the limit: a second before it the producer still waits.
          await sleep(stallMs - 1_000);
          assert.equal((await runOf(target, run)).isStopped, false, 'the producer waits');
          const record = await stopped(target, run, stallMs + 15_000);
          const cutAfterMs = Date.now() - opened;
          assert.equal(record.isStopped, true, 'the producer is stopped');
          assert.ok(record.produced < 750, `produced ${String(record.produced)}`);
          assert.ok(cutAfterMs >= stallMs, `cut after ${String(cutAfterMs)} ms`);
          await target.outputMatching(
            new RegExp(`(?:its client read nothing[\\s\\S]*){${String(warnings + 2)}}`),
            500,
          );
          assert.equal(timesIn(target, STALL_WARNING), warnings + 1);
          // Fixed in @leyyo/server 2.0.79: the line is in the context of its call (it was in the
          // `app` context) and carries the route. Fixed in 2.0.80: its field is named after the
          // limit that acted, `eventStreamWriteStallMs`, with the value that acted (it was
          // `streamWriteStallMs`, which stays at 60 seconds here).
          assert.match(target.output, stallLine(stallMs));
          assert.doesNotMatch(target.output.slice(mark), /"streamWriteStallMs"/);
          assert.doesNotMatch(target.output, NODE_WARNING);
          // The connection was destroyed: a reader that reads again finds it closed, the rest
          // is gone.
          reader.read();
          assert.equal(await reader.closed(5_000), true);
          assert.ok(reader.events.length < 750);
          return cutAfterMs;
        };
        const [here, byDefault] = await Promise.all([
          cut(app, LEYYO_STALL_MS),
          cut(plain, LEYYO_DEFAULT_STALL_MS),
        ]);
        // The limit set is under the default, and the default far under the 60 seconds of
        // `streamWriteStallMs`.
        assert.ok(here < LEYYO_DEFAULT_STALL_MS, `cut after ${String(here)} ms`);
        assert.ok(byDefault < 20_000, `cut after ${String(byDefault)} ms`);
      } finally {
        await plain.stop();
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t939] a reader that leaves stops its producer, between events and in a fast feed, with no line in the process output',
    async () => {
      const mark = app.output.length;
      const quiet = runName();
      // The first event after 4 seconds, the next 4 seconds later.
      const quietPath = feedPath('ticks', { run: quiet, count: 5, bytes: 16, everyMs: 4_000 });
      const asked = Date.now();
      const waiting = await Reader.open(app, quietPath, { isReading: true });
      // Finding: the head of the answer is written with the first event, not when the feed starts.
      assert.ok(
        Date.now() - asked >= 3_500,
        `the head came after ${String(Date.now() - asked)} ms`,
      );
      await waiting.received(1, 5_000);
      waiting.leave();
      assert.deepEqual(await stopped(app, quiet, 2_000), { produced: 1, isStopped: true });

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
      // Nothing on stdout and nothing on stderr for the two readers that left.
      assert.equal(app.output.slice(mark), '');
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t941] many readers: 100 that keep up get everything; 40 that stop reading cost under 24 MiB and are cut',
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
      const stalled = await Promise.all(
        Array.from({ length: 40 }, (_, index) =>
          Reader.open(
            app,
            feedPath('ticks', {
              run: `${group}s${String(index)}`,
              count: 250,
              bytes: EVENT_BYTES,
              everyMs: 1,
            }),
            { isReading: false },
          ),
        ),
      );
      const last = await settled(app, `${group}s39`, 2_000);
      const during = await memoryOf(app);
      assert.ok(last.produced < 250, `produced ${String(last.produced)} of 250`);
      assert.equal(during.producers, before.producers + 40, 'every producer waits');
      assert.ok(
        during.held - before.held < 24 * MIB,
        `held ${String((during.held - before.held) / MIB)} MiB more`,
      );
      // No reader reads: each producer is stopped after the stall limit and its connection
      // destroyed, which a reader learns when it reads again.
      const ended = await until(
        () => memoryOf(app),
        (m) => m.producers === before.producers,
        LEYYO_STALL_MS + 15_000,
      );
      assert.equal(ended.producers, before.producers);
      for (const reader of stalled) {
        reader.read();
      }
      assert.equal((await Promise.all(stalled.map((r) => r.closed(5_000)))).every(Boolean), true);
      assert.equal(
        stalled.every((r) => r.events.length < 250),
        true,
        'the rest is gone',
      );
      assert.equal((await stopped(app, `${group}s0`, 5_000)).isStopped, true);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t942] a source nobody can pause (one ticker, `on` of node:events): what a stalled reader did not take is held until it is cut',
    async () => {
      const slow = runName();
      const good = runName();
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
      await burst(app, { count: 1500, bytes: EVENT_BYTES, everyMs: 1 });
      let peak = 0;
      const deadline = Date.now() + LEYYO_STALL_MS + 15_000;
      while (!stalled.isClosed && Date.now() < deadline) {
        peak = Math.max(peak, (await memoryOf(app)).held - before.held);
        // The connection is destroyed on the server; the reader learns of it when it reads.
        if ((await runOf(app, slow)).isStopped) {
          stalled.read();
        }
        await sleep(200);
      }
      assert.ok(peak > 8 * MIB, `the peak was ${String(peak / MIB)} MiB more`);
      assert.equal(stalled.isClosed, true, 'the stalled reader is cut');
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
    },
    TIMEOUT_MS,
  );
});
