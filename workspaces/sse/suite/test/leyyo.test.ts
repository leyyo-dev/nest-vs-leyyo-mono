// Server-sent events on Leyyo (`@EventStream`, a handler that returns an async iterable): what
// the server does for a reader that keeps up, stops reading, leaves, and for many readers, with
// the limits `@leyyo/server` has when nothing sets them. A feed of a reader's own is pulled (the
// default): its producer waits for the reader. The shared ticker says `source: 'push'`: the
// server reads it ahead into a queue of 1 MiB. `leyyo-queue-off.test.ts` has the ticker with
// that queue turned off.
import { strict as assert } from 'node:assert';
import { runName, until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  BEHIND_WARNING,
  behindLine,
  burst,
  EVENT_BYTES,
  feedPath,
  LEYYO_DEFAULT_STALL_MS,
  LEYYO_QUEUE_EVENTS,
  LEYYO_QUEUE_LIMIT,
  LEYYO_STALL_MS,
  memoryOf,
  MIB,
  pushStallLine,
  Reader,
  runOf,
  settled,
  sleep,
  STALL_WARNING,
  stallLine,
  startApp,
  stopped,
  timesIn,
} from './readers.ts';

/** The last line an application writes when it starts. */
const STARTED = /"message":"application started"[^\n]*\n/;
/** A warning of Node.js itself (stderr), e.g. `(node:1234) MaxListenersExceededWarning: ...`. */
const NODE_WARNING = /\(node:\d+\)|MaxListenersExceededWarning/;

/** Waits until a pattern is in the output `times` times; how often it is when the time is up. */
const seen = (target: ShopApp, pattern: RegExp, times: number): Promise<number> =>
  until(
    () => Promise.resolve(timesIn(target, pattern)),
    (n) => n >= times,
    2_000,
  );

/** Whether the events are consecutive ticks of the shared ticker, none left out. */
const isRun = (reader: Reader): boolean =>
  reader.events.every((e, index) => e.seq === (reader.events[0]?.seq ?? 0) + index);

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
    '[nvl-t936] a reader that stops reading a fast feed: the producer waits and the memory stays flat; nothing is read ahead for it and no line is written',
    async () => {
      const run = runName();
      const mark = app.output.length;
      const before = await memoryOf(app);
      // 3000 events of 16 KiB, 48 MiB in all, one every millisecond.
      const path = feedPath('ticks', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      const paused = await settled(app, run, 2_000);
      const during = await memoryOf(app);
      await sleep(500);
      const later = await runOf(app, run);
      reader.leave();
      assert.equal(paused.isStopped, false, 'the producer is not stopped, it waits');
      assert.ok(
        paused.produced > 0 && paused.produced < 750,
        `produced ${String(paused.produced)}`,
      );
      assert.deepEqual(later, paused, 'no event is made while the reader does not read');
      assert.equal(during.producers, before.producers + 1);
      assert.ok(
        during.held - before.held < 8 * MIB,
        `held ${String((during.held - before.held) / MIB)} MiB more`,
      );
      assert.equal((await stopped(app, run, 5_000)).isStopped, true);
      // The reader left before the stall limit: no warning, of the stall or of a queue.
      await sleep(500);
      assert.equal(app.output.slice(mark), '');
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t937] a reader that reads again after a pause of 0.7 seconds on a fast feed gets every event, none lost, and is not cut',
    async () => {
      const mark = app.output.length;
      const run = runName();
      // 1500 events of 16 KiB, 24 MiB in all, one every millisecond: 700 would be made in the
      // pause if the producer did not wait.
      const path = feedPath('ticks', { run, count: 1500, bytes: EVENT_BYTES, everyMs: 1 });
      const reader = await Reader.open(app, path, { isReading: false });
      await sleep(700);
      const paused = await runOf(app, run);
      reader.read();
      assert.equal(await reader.closed(40_000), true);
      assert.equal(paused.isStopped, false);
      assert.ok(paused.produced < 750, `produced ${String(paused.produced)} while paused`);
      assert.equal(reader.events.length, 1500);
      assert.equal(reader.isWhole, true);
      assert.deepEqual(await runOf(app, run), { produced: 1500, isStopped: true });
      await sleep(500);
      assert.equal(app.output.slice(mark), '');
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t938] a reader that reads nothing for eventStreamWriteStallMs (3 s set here, 5 s with nothing set) is cut, with one warning in the context of its call that names eventStreamWriteStallMs and, since @leyyo/server 2.0.92, its source (`eventSource` pull) with the hint of a pulled stream; its producer waited until then',
    async () => {
      // The same reader on the application of the suite (3 seconds) and on one started with no
      // limit set: `eventStreamWriteStallMs` 5 seconds, `streamWriteStallMs` 60 seconds.
      const plain = await startApp('leyyo', 'main', { hasDefaultStall: true });
      try {
        const cut = async (target: ShopApp, stallMs: number): Promise<number> => {
          await target.outputMatching(STARTED, 2_000);
          const mark = target.output.length;
          const run = runName();
          const stalls = timesIn(target, STALL_WARNING);
          const path = feedPath('ticks', { run, count: 3000, bytes: EVENT_BYTES, everyMs: 1 });
          const opened = Date.now();
          const reader = await Reader.open(target, path, { isReading: false });
          // Not before the limit: a second before it the producer still waits.
          await sleep(stallMs - 1_000);
          const waiting = await runOf(target, run);
          assert.equal(waiting.isStopped, false, 'the producer waits');
          const record = await stopped(target, run, stallMs + 15_000);
          const cutAfterMs = Date.now() - opened;
          assert.equal(record.isStopped, true, 'the producer is stopped');
          assert.ok(record.produced < 750, `produced ${String(record.produced)}`);
          // It made no event in its last second: nothing was read ahead for the reader.
          assert.equal(record.produced, waiting.produced);
          assert.ok(cutAfterMs >= stallMs, `cut after ${String(cutAfterMs)} ms`);
          assert.equal(await seen(target, STALL_WARNING, stalls + 1), stalls + 1);
          await sleep(500);
          assert.equal(timesIn(target, STALL_WARNING), stalls + 1);
          // Fixed in @leyyo/server 2.0.79: the line is in the context of its call (it was in the
          // `app` context) and carries the route. Fixed in 2.0.80: its field is named after the
          // limit that acted, `eventStreamWriteStallMs`, with the value that acted (it was
          // `streamWriteStallMs`, which stays at 60 seconds here). A pulled route has no queue:
          // the line has no `queuedBytes`. Since 2.0.92 it says `"eventSource":"pull"` and the
          // hint of a pulled stream (a handler that keeps events of its own belongs in
          // `source: 'push'`), whole and between the limit and `bufferedBytes`.
          assert.match(target.output.slice(mark), stallLine(stallMs, '/feed/ticks'));
          assert.doesNotMatch(
            target.output.slice(mark),
            /"streamWriteStallMs"|"queuedBytes"|"eventSource":"push"/,
          );
          assert.equal(timesIn(target, BEHIND_WARNING), 0, 'no reader is cut for being behind');
          assert.doesNotMatch(target.output, NODE_WARNING);
          // The connection was destroyed: a reader that reads again finds it closed, the rest
          // is gone.
          reader.read();
          assert.equal(await reader.closed(5_000), true);
          assert.equal(reader.isWhole, true);
          assert.ok(reader.events.length <= record.produced);
          return cutAfterMs;
        };
        const [here, byDefault] = await Promise.all([
          cut(app, LEYYO_STALL_MS),
          cut(plain, LEYYO_DEFAULT_STALL_MS),
        ]);
        // The limit set here cuts before the default, and the default far under the 60 seconds
        // of `streamWriteStallMs`.
        assert.ok(here < byDefault, `${String(here)} ms here, ${String(byDefault)} ms by default`);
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
      // The head of the answer comes at once, before the first event: since `@leyyo/server`
      // 2.0.162 an SSE answer starts with an `: open` comment (nvl-1060); before, the head came
      // with the first event, 4 seconds later.
      assert.ok(Date.now() - asked < 3_000, `the head came after ${String(Date.now() - asked)} ms`);
      assert.equal(await waiting.received(1, 8_000), 1);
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
    '[nvl-t941] many readers: 100 that keep up get everything; 40 that stop reading a fast feed keep 40 producers waiting, cost under 24 MiB and are cut at the stall limit with a warning each, all 40 with `eventSource` pull; the hint of a pulled stream is on the first stalled one of each route only (since @leyyo/server 2.0.98): on the first of `/feed/ticks` in the process, and again on the first of `/feed/ticks-forgotten`, not on its second',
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

      const mark = app.output.length;
      const stalls = timesIn(app, STALL_WARNING);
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
        stalled.every((r) => r.isWhole && r.events.length < 250),
        true,
        'the rest is gone',
      );
      const first = await stopped(app, `${group}s0`, 5_000);
      assert.equal(first.isStopped, true);
      assert.ok(first.produced < 250, `produced ${String(first.produced)} of 250`);
      // A warning each, of the stall limit; none is cut for being behind.
      assert.equal(await seen(app, STALL_WARNING, stalls + 40), stalls + 40);
      await sleep(500);
      assert.equal(timesIn(app, STALL_WARNING), stalls + 40);
      // Every one of the 40 is the whole line of a pulled route (2.0.92: its source). The hint is
      // said once per route (since 2.0.98; once per process on 2.0.93 to 2.0.97): by the first
      // stalled stream of `/feed/ticks` in this application, which is the first of these 40
      // unless an earlier test stalled one there; the others have the same fields without it.
      const isLine = (line: string, route: string, isHinted: boolean): boolean =>
        stallLine(LEYYO_STALL_MS, route, isHinted).test(line);
      const kindOf = (line: string, route: string): string =>
        isLine(line, route, true) ? 'hint' : isLine(line, route, false) ? 'plain' : line;
      const stallLinesOf = (text: string): string[] =>
        text.split('\n').filter((line) => STALL_WARNING.test(line));
      const ticksBefore = stallLinesOf(app.output.slice(0, mark)).filter(
        (l) => kindOf(l, '/feed/ticks') !== l,
      );
      const cuts = stallLinesOf(app.output.slice(mark));
      assert.equal(cuts.length, 40);
      assert.deepEqual(
        cuts.map((l) => kindOf(l, '/feed/ticks')),
        Array.from({ length: 40 }, (_, index) =>
          index === 0 && ticksBefore.length === 0 ? 'hint' : 'plain',
        ),
      );
      // Of all the stalled streams of the route in this process, the first one was told, alone.
      assert.deepEqual(
        [...ticksBefore, ...cuts].map((l) => kindOf(l, '/feed/ticks')).indexOf('hint'),
        0,
      );
      assert.equal(timesIn(app, BEHIND_WARNING), 0);

      // Another pulled route of the same process is told again: the first stalled stream of
      // `/feed/ticks-forgotten` carries the hint although 40 lines of `/feed/ticks` came before
      // it, and the second one of that route, opened half a second later, does not.
      const otherMark = app.output.length;
      const others: Reader[] = [];
      for (const name of ['o0', 'o1']) {
        others.push(
          await Reader.open(
            app,
            feedPath('ticks-forgotten', {
              run: `${group}${name}`,
              count: 250,
              bytes: EVENT_BYTES,
              everyMs: 1,
            }),
            { isReading: false },
          ),
        );
        await sleep(500);
      }
      assert.equal(
        await until(
          () => Promise.resolve(timesIn(app, STALL_WARNING)),
          (n) => n >= stalls + 42,
          LEYYO_STALL_MS + 15_000,
        ),
        stalls + 42,
      );
      await sleep(500);
      assert.equal(timesIn(app, STALL_WARNING), stalls + 42);
      assert.deepEqual(
        stallLinesOf(app.output.slice(otherMark)).map((l) => kindOf(l, '/feed/ticks-forgotten')),
        ['hint', 'plain'],
      );
      for (const reader of others) {
        reader.read();
      }
      assert.equal((await Promise.all(others.map((r) => r.closed(5_000)))).every(Boolean), true);
      assert.equal((await stopped(app, `${group}o1`, 5_000)).isStopped, true);
      assert.equal((await memoryOf(app)).producers, before.producers);
      assert.equal(timesIn(app, BEHIND_WARNING), 0);
    },
    TIMEOUT_MS,
  );

  test(
    "[nvl-t942] a source nobody can pause (one ticker, `on` of node:events) on a route that says `source: 'push'`: a stalled reader is cut at once when 1 MiB waits for it, with one warning in the context of its call that names eventStreamMaxQueuedBytes; under 8 MiB is held, what waited in the queue is not sent, and the reader that reads gets every event",
    async () => {
      const slow = runName();
      const good = runName();
      const mark = app.output.length;
      const behind = timesIn(app, BEHIND_WARNING);
      const stalls = timesIn(app, STALL_WARNING);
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
      let record = await runOf(app, slow);
      const deadline = Date.now() + 20_000;
      while (!record.isStopped && Date.now() < deadline) {
        peak = Math.max(peak, (await memoryOf(app)).held - before.held);
        await sleep(200);
        record = await runOf(app, slow);
      }
      // What the server took of the ticker for the stalled reader before it cut it: more events
      // than the queue takes (the socket took the others), and a small part of the burst.
      assert.equal(record.isStopped, true, 'the handler of the stalled reader is stopped');
      assert.ok(
        record.produced > LEYYO_QUEUE_EVENTS && record.produced < 250,
        `took ${String(record.produced)} events for the stalled reader`,
      );
      assert.ok(peak < 8 * MIB, `the peak was ${String(peak / MIB)} MiB more`);
      // One warning, of the queue: the limit by its name and value, and what waited, more than
      // the limit by less than one event. The stall limit (3 seconds here) did not act.
      assert.equal(await seen(app, BEHIND_WARNING, behind + 1), behind + 1);
      const line = behindLine('/feed/shared').exec(app.output.slice(mark));
      assert.ok(line !== null, 'no warning of a reader that fell behind on /feed/shared');
      const over = Number(line[1]) - LEYYO_QUEUE_LIMIT;
      assert.ok(over > 0 && over < EVENT_BYTES + 64, `${String(over)} bytes over the limit`);
      assert.equal(timesIn(app, STALL_WARNING), stalls, 'the stall limit did not act');
      assert.doesNotMatch(app.output.slice(mark), /[sS]treamWriteStallMs/);
      assert.doesNotMatch(app.output, NODE_WARNING);
      // The connection is destroyed on the server; the reader learns of it when it reads. It
      // gets what its socket had taken: the events that waited in the queue were dropped.
      stalled.read();
      assert.equal(await stalled.closed(5_000), true, 'the stalled reader is cut');
      assert.equal(isRun(stalled), true);
      assert.ok(
        stalled.events.length <= record.produced - LEYYO_QUEUE_EVENTS,
        `received ${String(stalled.events.length)} of ${String(record.produced)} taken`,
      );
      assert.equal(await reading.received(1501, 20_000), 1501);
      assert.equal(isRun(reading), true, 'the reader that reads gets every event of the ticker');
      reading.leave();
      assert.equal((await stopped(app, good, 5_000)).isStopped, true);
      const after = await until(
        () => memoryOf(app),
        (m) => m.producers === before.producers && m.held - before.held < 8 * MIB,
        5_000,
      );
      assert.ok(after.held - before.held < 8 * MIB, 'the queued events are released');
      assert.equal(after.producers, before.producers);
      await sleep(500);
      assert.equal(timesIn(app, BEHIND_WARNING), behind + 1);
      assert.equal(timesIn(app, STALL_WARNING), stalls);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t990] a push source that is slow (32 KiB every 125 ms): a reader that reads nothing stays under 1 MiB behind, so it is cut after eventStreamWriteStallMs, with one warning whose `queuedBytes` says what was read ahead for it meanwhile and, since @leyyo/server 2.0.92, `eventSource` push with no hint; those events are not sent, and the reader that reads gets every event',
    async () => {
      const BYTES = 2 * EVENT_BYTES;
      const COUNT = 80;
      const slow = runName();
      const good = runName();
      const mark = app.output.length;
      const behind = timesIn(app, BEHIND_WARNING);
      const stalls = timesIn(app, STALL_WARNING);
      const opening = Promise.all([
        Reader.open(app, `/feed/shared?run=${slow}`, { isReading: false }),
        Reader.open(app, `/feed/shared?run=${good}`, { isReading: true }),
      ]);
      // The head of an answer comes with its first event: one small event brings both.
      await sleep(500);
      await burst(app, { count: 1, bytes: 16, everyMs: 1 });
      const [stalled, reading] = await opening;
      // 80 events of 32 KiB in 10 seconds: the socket of the stalled reader is full after
      // about 3 seconds, and in the 3 seconds of the stall limit 24 more are made, 0.75 MiB.
      await burst(app, { count: COUNT, bytes: BYTES, everyMs: 125 });
      const record = await stopped(app, slow, 20_000);
      assert.equal(record.isStopped, true, 'the handler of the stalled reader is stopped');
      assert.ok(record.produced < COUNT, `cut after ${String(record.produced)} events`);
      assert.equal(await seen(app, STALL_WARNING, stalls + 1), stalls + 1);
      const line = pushStallLine(LEYYO_STALL_MS, '/feed/shared').exec(app.output.slice(mark));
      assert.ok(
        line !== null,
        'no warning of a stalled reader with queuedBytes and eventSource push on /feed/shared',
      );
      // A bounded push stream gets no hint: the server counted what waited.
      assert.doesNotMatch(app.output.slice(mark), /"hint"|"eventSource":"pull"/);
      // At least 4 events waited (24 at this pace), and less than the limit of the queue.
      const queuedBytes = Number(line[1]);
      assert.ok(
        queuedBytes > 4 * BYTES && queuedBytes < LEYYO_QUEUE_LIMIT,
        `${String(queuedBytes)} bytes were queued`,
      );
      assert.equal(timesIn(app, BEHIND_WARNING), behind, 'the queue limit did not act');
      // The reader gets what its socket had taken; the events of the queue were dropped. An
      // event is sent as its text and under 100 bytes more.
      const queuedEvents = Math.floor(queuedBytes / (BYTES + 100));
      stalled.read();
      assert.equal(await stalled.closed(5_000), true, 'the stalled reader is cut');
      assert.equal(isRun(stalled), true);
      assert.ok(
        stalled.events.length <= record.produced - queuedEvents,
        `received ${String(stalled.events.length)} of ${String(record.produced)} taken, ${String(queuedEvents)} queued`,
      );
      assert.equal(await reading.received(COUNT + 1, 20_000), COUNT + 1);
      assert.equal(isRun(reading), true, 'the reader that reads gets every event of the ticker');
      reading.leave();
      assert.equal((await stopped(app, good, 5_000)).isStopped, true);
      await sleep(500);
      assert.equal(timesIn(app, STALL_WARNING), stalls + 1);
      assert.doesNotMatch(app.output, NODE_WARNING);
    },
    TIMEOUT_MS,
  );
});
