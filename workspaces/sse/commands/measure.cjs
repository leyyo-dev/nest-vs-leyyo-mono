'use strict';

// Measures what a server holds for the readers of an event stream: readers that keep up, a
// reader that stops reading, many readers that stop reading, a reader slower than the feed, and
// a shared source with one stalled reader. It starts the built applications ONE AT A TIME, never
// together: Leyyo, NestJS on Express, NestJS on Fastify, each with its defaults; and for the
// shared source only, the same Leyyo build with the queue of its push routes turned off
// (`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`).
//
// Leyyo pulls an event stream (`@leyyo/server` 2.0.90): the producer of a feed of the reader's
// own waits for its reader (backpressure), and only the stall limit cuts a reader, one that took
// nothing for `eventStreamWriteStallMs`. The shared ticker of the sample says `source: 'push'`:
// the server reads it ahead into a queue and cuts a reader more than `eventStreamMaxQueuedBytes`
// behind (1 MiB by default) at once; with that queue off its events pile up inside the handler
// until the stall limit. The queue changes no other row, so the side without it runs only the
// shared source. NestJS cuts by the characters queued for a reader (`maxPendingDataLength` of
// `@Sse()`). Every row tells which limit cut, from the warning the application logged, and when
// that warning arrived.
//
// It samples the resident set size with `ps` and the heap after a collection from
// `/probe/memory` of the sample, writes `results/sse-<yyyy-mm-dd>.json` and prints the tables of
// the README.
//
//   node workspaces/sse/commands/measure.cjs            the real run (about 10 minutes)
//   node workspaces/sse/commands/measure.cjs --quick    about a minute, to see that it works
//   node workspaces/sse/commands/measure.cjs --runs 3   runs per row (5 by default, 1 with --quick)
//   node workspaces/sse/commands/measure.cjs --rows slow,shared   only these rows (keepUp, stopped,
//                                                        manyStopped, slow, shared); no file written
//
// Build first: `npm run build -w @leyyo/nest-vs-leyyo-sse-leyyo -w @leyyo/nest-vs-leyyo-sse-nest`.

const { execFile, spawn } = require('node:child_process');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const ROOT = path.resolve(TOPIC, '..', '..');
const MIB = 1048576;
const EVENT_BYTES = 16384;

const args = process.argv.slice(2);
const isQuick = args.includes('--quick');
const runsArg = args.indexOf('--runs');
const rowsArg = args.indexOf('--rows');
const ONLY = rowsArg >= 0 ? String(args[rowsArg + 1]).split(',') : undefined;
const RUNS = runsArg >= 0 ? Number(args[runsArg + 1]) : isQuick ? 1 : 5;

/** The parameters of every row; `--quick` shrinks them so the whole command takes seconds. */
const PARAMS = isQuick
  ? {
      runs: RUNS,
      // Under `eventStreamWriteStallMs`, so this limit acts as the stall limit of the quick run.
      leyyoStallMs: 2000,
      keepUp: { readers: 20, count: 50, bytes: 1024, everyMs: 20 },
      stopped: { count: 600, bytes: EVENT_BYTES, everyMs: 1, watchMs: 6000 },
      manyStopped: { readers: 10, count: 220, bytes: EVENT_BYTES, everyMs: 1, holdMs: 1000 },
      slow: { count: 400, bytes: EVENT_BYTES, everyMs: 1, readBytes: 262144, readEveryMs: 50, limitMs: 20000 },
      shared: { count: 600, bytes: EVENT_BYTES, everyMs: 1, watchMs: 6000 },
    }
  : {
      runs: RUNS,
      // `streamWriteStallMs` by default; the applications run with their defaults, so an event
      // stream is cut after `eventStreamWriteStallMs`, 5 seconds by default (since 2.0.79); a
      // push route also when more than `eventStreamMaxQueuedBytes` wait for its reader.
      leyyoStallMs: 60000,
      keepUp: { readers: 200, count: 300, bytes: 1024, everyMs: 20 },
      stopped: { count: 3000, bytes: EVENT_BYTES, everyMs: 1, watchMs: 75000 },
      manyStopped: { readers: 200, count: 220, bytes: EVENT_BYTES, everyMs: 1, holdMs: 5000 },
      slow: { count: 1000, bytes: EVENT_BYTES, everyMs: 1, readBytes: 65536, readEveryMs: 100, limitMs: 90000 },
      shared: { count: 3000, bytes: EVENT_BYTES, everyMs: 1, watchMs: 75000 },
    };

/** The longest a row may take before the run fails instead of waiting on dead sockets. */
const ROW_TIMEOUT_MS = isQuick ? 60000 : 300000;

/** How many readers connect at once; under the listen queue of macOS (128). */
const OPEN_BATCH = 50;

/** How often the held memory is sampled while a row waits (each sample collects first). */
const HELD_SAMPLE_MS = 250;

/** How long a reader that was cut may take to read what its connection still holds. */
const DRAIN_MS = 5000;

/**
 * The warnings an application logs when it cuts a reader, by the limit that acted. Leyyo:
 * `queue` is `eventStreamMaxQueuedBytes` (the reader of a push route fell behind), `stall` the
 * smaller of `eventStreamWriteStallMs` and `streamWriteStallMs` (the reader took nothing for
 * that long). NestJS: `pending` is `maxPendingDataLength` of `@Sse()`.
 */
const LEYYO_CUTS = [
  { limit: 'queue', text: 'a stream was stopped, its client fell behind' },
  { limit: 'stall', text: 'a stream was stopped, its client read nothing' },
];
const NEST_CUTS = [{ limit: 'pending', text: 'The client is not reading its events' }];

const LIMIT_LABELS = {
  queue: 'the queue limit',
  stall: 'the stall limit',
  pending: 'the pending limit',
  mixed: 'several limits',
};

/**
 * `env` is what a side is started with besides the defaults of its application; `rows` the rows
 * it runs, every row without it. The queue of Leyyo's push routes acts only on the shared
 * ticker, so the side without it runs that row alone: its other rows would repeat Leyyo's.
 */
const SIDES = [
  { key: 'leyyo', label: 'Leyyo', folder: 'leyyo', entry: 'main', env: {}, cuts: LEYYO_CUTS },
  {
    key: 'leyyo-queue-off',
    label: 'Leyyo, queue off',
    folder: 'leyyo',
    entry: 'main',
    env: { SERVER_EVENT_STREAM_MAX_QUEUED_BYTES: '0' },
    cuts: LEYYO_CUTS,
    rows: ['shared'],
  },
  {
    key: 'nest-express',
    label: 'NestJS, Express',
    folder: 'nest',
    entry: 'main',
    env: {},
    cuts: NEST_CUTS,
  },
  {
    key: 'nest-fastify',
    label: 'NestJS, Fastify',
    folder: 'nest',
    entry: 'fastify.main',
    env: {},
    cuts: NEST_CUTS,
  },
];

const sleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => {
        resolve(port);
      });
    });
  });

/** One application of the topic in a process of its own, as in production. */
class App {
  /**
   * Starts the application; tried again when the shared workspace is being rebuilt by another
   * suite at that moment (its `dist/` is missing for a second).
   */
  static async start(side) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await App.startOnce(side);
      } catch (error) {
        if (attempt === 5 || !String(error.message).includes('ERR_MODULE_NOT_FOUND')) {
          throw error;
        }
        await sleep(3000);
      }
    }
  }

  static async startOnce(side) {
    const port = await freePort();
    const env = {
      ...process.env,
      NODE_ENV: 'production',
      NO_COLOR: '1',
      PORT: String(port),
      PRJ_PORT: String(port),
      ...side.env,
    };
    if (PARAMS.leyyoStallMs !== 60000) {
      env.SERVER_STREAM_WRITE_STALL_MS = String(PARAMS.leyyoStallMs);
    }
    const child = spawn(process.execPath, ['--expose-gc', `dist/${side.entry}.js`], {
      cwd: path.join(TOPIC, side.folder),
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const app = new App(child, port);
    const deadline = Date.now() + 30000;
    for (;;) {
      try {
        await app.memory();
        return app;
      } catch {
        if (child.exitCode !== null || Date.now() > deadline) {
          await app.stop();
          throw new Error(`${side.label} did not start:\n${app.output}`);
        }
        await sleep(100);
      }
    }
  }

  constructor(child, port) {
    this.child = child;
    this.port = port;
    this.output = '';
    this.chunks = [];
    this.peakRss = 0;
    this.sampler = undefined;
    this.peakHeld = 0;
    this.isWatchingHeld = false;
    this.heldWatch = undefined;
    this.exit = undefined;
    child.once('exit', (code, signal) => {
      this.exit = { code, signal };
    });
    const collect = (chunk) => {
      this.output += chunk.toString('utf8');
      // When each piece of the output arrived, so a warning in it has a time.
      this.chunks.push({ end: this.output.length, at: Date.now() });
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
  }

  async json(pathname, init) {
    const response = await fetch(`http://127.0.0.1:${this.port}${pathname}`, init);
    return response.json();
  }

  /** The heap and the memory outside it after a collection, and the running producers. */
  memory() {
    return this.json('/probe/memory');
  }

  run(name) {
    return this.json(`/runs/${name}`);
  }

  burst(body) {
    return this.json('/ticker/bursts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  /** The resident set size of the process as `ps` tells it, in bytes. */
  rss() {
    return new Promise((resolve) => {
      execFile('ps', ['-o', 'rss=', '-p', String(this.child.pid)], (error, stdout) => {
        resolve(error ? 0 : Number(stdout.trim()) * 1024);
      });
    });
  }

  /** Samples the resident set size every 100 ms until `rssPeak()`. */
  watchRss() {
    this.peakRss = 0;
    this.sampler = setInterval(() => {
      void this.rss().then((rss) => {
        this.peakRss = Math.max(this.peakRss, rss);
      });
    }, 100);
  }

  /** What the process wrote last, and how it ended if it did; for the error of a failed row. */
  describe() {
    const ended =
      this.exit === undefined
        ? 'still running'
        : `exited with code ${this.exit.code}, signal ${this.exit.signal}`;
    return `the application ${ended}; its last output:\n${this.output.slice(-4000)}`;
  }

  rssPeak() {
    clearInterval(this.sampler);
    return this.peakRss;
  }

  /**
   * Samples the held memory every `HELD_SAMPLE_MS` beside the row until `heldPeak()`, so a row
   * that opens many readers or waits sees the peak and not only the value at its end.
   */
  watchHeld() {
    this.peakHeld = 0;
    this.isWatchingHeld = true;
    this.heldWatch = (async () => {
      while (this.isWatchingHeld) {
        try {
          this.peakHeld = Math.max(this.peakHeld, (await this.memory()).held);
        } catch {
          // An application that died fails the row through the row's own calls.
        }
        await sleep(HELD_SAMPLE_MS);
      }
    })();
  }

  async heldPeak() {
    this.isWatchingHeld = false;
    await this.heldWatch;
    return this.peakHeld;
  }

  /** When the piece of the output that holds the character at `position` arrived. */
  arrivedAt(position) {
    return (this.chunks.find((c) => c.end > position) ?? this.chunks[this.chunks.length - 1])?.at;
  }

  /** When each `text` written since `from` (a length of the output) had arrived whole. */
  momentsOf(text, from) {
    const moments = [];
    let index = this.output.indexOf(text, from);
    while (index >= 0) {
      moments.push(this.arrivedAt(index + text.length - 1));
      index = this.output.indexOf(text, index + text.length);
    }
    return moments;
  }

  stop() {
    if (this.child.exitCode !== null || this.child.signalCode !== null) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.child.kill('SIGKILL');
      }, 5000);
      this.child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
      this.child.kill('SIGTERM');
    });
  }
}

/** A client of an event stream that counts its events; it can stop reading, or read at a pace. */
class Reader {
  static open(app, pathname, isReading) {
    return new Promise((resolve, reject) => {
      const request = http.get(
        `http://127.0.0.1:${app.port}${pathname}`,
        { agent: false, headers: { Accept: 'text/event-stream' } },
        (response) => {
          resolve(new Reader(request, response, isReading));
        },
      );
      request.once('error', reject);
    });
  }

  /**
   * Opens `count` readers, `OPEN_BATCH` at a time: 200 connects at once overflow the listen queue
   * of macOS (`kern.ipc.somaxconn`, 128) and the kernel resets some of them, NestJS and Leyyo
   * alike, while the application is fine. The readers stay open; only their connects are paced.
   */
  static async openMany(app, count, pathOf, isReading) {
    const readers = [];
    for (let start = 0; start < count; start += OPEN_BATCH) {
      const end = Math.min(count, start + OPEN_BATCH);
      readers.push(
        ...(await Promise.all(
          Array.from({ length: end - start }, (_, k) =>
            Reader.open(app, pathOf(start + k), isReading),
          ),
        )),
      );
    }
    return readers;
  }

  constructor(request, response, isReading) {
    this.request = request;
    this.response = response;
    this.events = 0;
    this.bytes = 0;
    this.isClosed = false;
    this.rest = '';
    this.timer = undefined;
    response.setEncoding('utf8');
    response.once('close', () => {
      this.isClosed = true;
    });
    response.on('error', () => undefined);
    request.on('error', () => undefined);
    if (isReading) {
      response.on('data', (chunk) => {
        this.take(chunk);
      });
    } else {
      response.pause();
    }
  }

  take(chunk) {
    this.bytes += chunk.length;
    const blocks = (this.rest + chunk).split('\n\n');
    this.rest = blocks.pop();
    for (const block of blocks) {
      if (block.includes('data:')) {
        this.events++;
      }
    }
  }

  /** Reads at most `bytes` every `everyMs`: a reader slower than its feed. */
  readSlowly(bytes, everyMs) {
    this.timer = setInterval(() => {
      const chunk = this.response.read(bytes) ?? this.response.read();
      if (chunk !== null) {
        this.take(chunk);
      }
    }, everyMs);
  }

  /**
   * Reads what the connection still holds after the server cut it, for at most `timeoutMs`: a
   * reader that reads nothing learns of the cut only when it reads again.
   */
  async drain(timeoutMs) {
    this.response.on('data', (chunk) => {
      this.take(chunk);
    });
    this.response.resume();
    const deadline = Date.now() + timeoutMs;
    while (!this.isClosed && Date.now() < deadline) {
      await sleep(50);
    }
  }

  leave() {
    clearInterval(this.timer);
    this.request.destroy();
  }
}

const feedPath = (route, run, feed) =>
  `/feed/${route}?run=${run}&count=${feed.count}&bytes=${feed.bytes}&everyMs=${feed.everyMs}`;

let runSeq = 0;
const runName = () => `m${++runSeq}`;

/**
 * The readers an application cut since `mark` (a length of its output), the first one first:
 * the limit that acted and when its warning arrived.
 */
const cutsSince = (app, side, mark) =>
  side.cuts
    .flatMap(({ limit, text }) => app.momentsOf(text, mark).map((at) => ({ limit, at })))
    .sort((a, b) => a.at - b.at);

/** The limit that made every cut, `mixed` when they differ, nothing without a cut. */
const limitOf = (cuts) => {
  const limits = [...new Set(cuts.map((c) => c.limit))];
  return limits.length > 1 ? 'mixed' : limits[0];
};

/** How many of the cuts each limit of a side made. */
const countByLimit = (side, cuts) =>
  Object.fromEntries(
    side.cuts.map(({ limit }) => [limit, cuts.filter((c) => c.limit === limit).length]),
  );

/** The memory before a row: after a collection, and what `ps` says. */
const baseline = async (app) => {
  const memory = await app.memory();
  await sleep(200);
  return { held: memory.held, rss: await app.rss() };
};

/** Row A: readers that keep up with a feed of their own. */
const keepUp = async (app) => {
  const feed = PARAMS.keepUp;
  const before = await baseline(app);
  const group = runName();
  const started = Date.now();
  app.watchRss();
  const readers = await Reader.openMany(
    app,
    feed.readers,
    (i) => feedPath('ticks', `${group}r${i}`, feed),
    true,
  );
  let heldPeak = 0;
  const deadline = Date.now() + feed.count * feed.everyMs * 4 + 30000;
  while (readers.some((r) => !r.isClosed) && Date.now() < deadline) {
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    await sleep(500);
  }
  const durationMs = Date.now() - started;
  const rssPeak = app.rssPeak();
  const after = await app.memory();
  return {
    readers: feed.readers,
    expected: feed.readers * feed.count,
    received: readers.reduce((sum, r) => sum + r.events, 0),
    durationMs,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
    heldAfterGrowth: after.held - before.held,
    producersAfter: after.producers,
  };
};

/**
 * Row B: one reader that stops reading a feed of its own, watched until it is cut; then it reads
 * what its connection still holds.
 */
const stopped = async (app, side) => {
  const feed = PARAMS.stopped;
  const before = await baseline(app);
  const mark = app.output.length;
  const run = runName();
  const started = Date.now();
  app.watchRss();
  const reader = await Reader.open(app, feedPath('ticks', run, feed), false);
  let heldPeak = 0;
  let cut;
  let producedAtFirstSecond;
  while (Date.now() - started < feed.watchMs) {
    await sleep(HELD_SAMPLE_MS);
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    // Only a producer that is still watched after a second has this value: one that waits for
    // its reader (Leyyo), or one whose limit is not reached yet.
    if (producedAtFirstSecond === undefined && Date.now() - started >= 1000) {
      producedAtFirstSecond = (await app.run(run)).produced;
    }
    [cut] = cutsSince(app, side, mark);
    if (cut !== undefined) {
      break;
    }
  }
  const record = await app.run(run);
  const rssPeak = app.rssPeak();
  if (cut !== undefined) {
    await reader.drain(DRAIN_MS);
  }
  reader.leave();
  await sleep(500);
  const after = await app.memory();
  return {
    offered: feed.count,
    produced: record.produced,
    producedAtFirstSecond,
    isProducerStopped: record.isStopped === true,
    isCut: cut !== undefined,
    cutBy: cut?.limit,
    cutAfterMs: cut === undefined ? undefined : cut.at - started,
    receivedAfterCut: cut === undefined ? undefined : reader.events,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
    heldAfterGrowth: after.held - before.held,
  };
};

/**
 * Row C: many readers that stop reading a feed that stays under the limit of `@Sse()`. The held
 * memory is sampled from the first connect on, so the peak is seen whether a side cuts its
 * readers at once, after its stall limit or never.
 */
const manyStopped = async (app, side) => {
  const feed = PARAMS.manyStopped;
  const before = await baseline(app);
  const mark = app.output.length;
  const group = runName();
  const started = Date.now();
  app.watchRss();
  app.watchHeld();
  const readers = await Reader.openMany(
    app,
    feed.readers,
    (i) => feedPath('ticks', `${group}r${i}`, feed),
    false,
  );
  const openMs = Date.now() - started;
  // Until no producer makes an event any more: it waits for its reader, it was cut, or it is done.
  let produced = -1;
  for (;;) {
    await sleep(500);
    let now = 0;
    for (let i = 0; i < feed.readers; i += Math.max(1, Math.floor(feed.readers / 10))) {
      now += (await app.run(`${group}r${i}`)).produced;
    }
    if (now === produced) {
      break;
    }
    produced = now;
  }
  const settled = await app.memory();
  await sleep(feed.holdMs);
  const held = await app.memory();
  const heldPeak = Math.max(await app.heldPeak(), settled.held, held.held);
  const rssPeak = app.rssPeak();
  const first = await app.run(`${group}r0`);
  const cuts = cutsSince(app, side, mark);
  for (const reader of readers) {
    reader.leave();
  }
  await sleep(1000);
  const after = await app.memory();
  return {
    readers: feed.readers,
    offeredPerReader: feed.count,
    openMs,
    producedForFirst: first.produced,
    producersWaiting: settled.producers,
    cut: cuts.length,
    cutBy: limitOf(cuts),
    cutByLimit: countByLimit(side, cuts),
    firstCutAfterMs: cuts.length === 0 ? undefined : cuts[0].at - started,
    lastCutAfterMs: cuts.length === 0 ? undefined : cuts[cuts.length - 1].at - started,
    heldPeakGrowth: heldPeak - before.held,
    heldPeakPerReader: (heldPeak - before.held) / feed.readers,
    heldGrowth: held.held - before.held,
    heldPerReader: (held.held - before.held) / feed.readers,
    rssPeakGrowth: rssPeak - before.rss,
    heldAfterGrowth: after.held - before.held,
  };
};

/** Row D: a reader that reads slower than its feed makes events. */
const slow = async (app, side) => {
  const feed = PARAMS.slow;
  const before = await baseline(app);
  const mark = app.output.length;
  const run = runName();
  const started = Date.now();
  app.watchRss();
  const reader = await Reader.open(app, feedPath('ticks', run, feed), false);
  reader.readSlowly(feed.readBytes, feed.readEveryMs);
  let heldPeak = 0;
  while (!reader.isClosed && Date.now() - started < feed.limitMs) {
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    await sleep(HELD_SAMPLE_MS);
  }
  const durationMs = Date.now() - started;
  // What the connection still holds on the reader's side.
  await sleep(feed.readEveryMs * 3);
  const record = await app.run(run);
  const rssPeak = app.rssPeak();
  const [cut] = cutsSince(app, side, mark);
  reader.leave();
  return {
    offered: feed.count,
    produced: record.produced,
    received: reader.events,
    isWhole: reader.events === feed.count,
    isCut: cut !== undefined,
    cutBy: cut?.limit,
    cutAfterMs: cut === undefined ? undefined : cut.at - started,
    durationMs,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
  };
};

/**
 * Row E: one ticker for every reader; one reader stops reading, one reads. After the cut the
 * stalled reader reads what its connection still holds.
 */
const shared = async (app, side) => {
  const feed = PARAMS.shared;
  const before = await baseline(app);
  const mark = app.output.length;
  const slowRun = runName();
  const goodRun = runName();
  const opening = Promise.all([
    Reader.open(app, `/feed/shared?run=${slowRun}`, false),
    Reader.open(app, `/feed/shared?run=${goodRun}`, true),
  ]);
  // Leyyo writes the head of an answer with its first event: one small event brings both.
  await sleep(500);
  await app.burst({ count: 1, bytes: 16, everyMs: 1 });
  const [stalled, reading] = await opening;
  const started = Date.now();
  app.watchRss();
  await app.burst({ count: feed.count, bytes: feed.bytes, everyMs: feed.everyMs });
  let heldPeak = 0;
  let cut;
  while (Date.now() - started < feed.watchMs) {
    await sleep(HELD_SAMPLE_MS);
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    [cut] = cutsSince(app, side, mark);
    if (cut !== undefined) {
      break;
    }
  }
  const taken = await app.run(slowRun);
  const rssPeak = app.rssPeak();
  // The reader that reads gets the rest of the burst.
  const deadline = Date.now() + 30000;
  while (reading.events < feed.count + 1 && Date.now() < deadline) {
    await sleep(100);
  }
  if (cut !== undefined) {
    await stalled.drain(DRAIN_MS);
  }
  stalled.leave();
  reading.leave();
  await sleep(1000);
  const after = await app.memory();
  return {
    offered: feed.count,
    // With the first small event that brought the head of the answer.
    takenForStalled: taken.produced,
    receivedByStalledAfterCut: cut === undefined ? undefined : stalled.events,
    receivedByReading: reading.events - 1,
    isCut: cut !== undefined,
    cutBy: cut?.limit,
    cutAfterMs: cut === undefined ? undefined : cut.at - started,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
    heldAfterGrowth: after.held - before.held,
  };
};

const ROWS = [
  { key: 'keepUp', run: keepUp },
  { key: 'stopped', run: stopped },
  { key: 'manyStopped', run: manyStopped },
  { key: 'slow', run: slow },
  { key: 'shared', run: shared },
];

/**
 * Fails a row that takes longer than `ROW_TIMEOUT_MS`, and tells for every failure how the
 * application stands, so a dead application never leaves the run waiting.
 */
const withTimeout = async (promise, app, what) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`timed out after ${ROW_TIMEOUT_MS / 1000} s`));
    }, ROW_TIMEOUT_MS);
  });
  try {
    return await Promise.race([promise, timeout]);
  } catch (error) {
    clearInterval(app.sampler);
    app.isWatchingHeld = false;
    // Give a dying process a moment to write its last words and exit.
    await sleep(500);
    throw new Error(`${what} failed: ${error.code ?? ''} ${error.message}\n${app.describe()}`, {
      cause: error,
    });
  } finally {
    clearTimeout(timer);
  }
};

const median = (values) => {
  const sorted = values.filter((v) => typeof v === 'number').sort((a, b) => a - b);
  if (sorted.length === 0) {
    return undefined;
  }
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** `median (min to max)` of a field over the runs, through `format`. */
const spread = (runs, field, format) => {
  const values = runs.map((r) => r[field]).filter((v) => typeof v === 'number');
  if (values.length === 0) {
    return '–';
  }
  const text = format(median(values));
  return values.length === 1
    ? text
    : `${text} (${format(Math.min(...values))} to ${format(Math.max(...values))})`;
};

const mib = (bytes) => `${(bytes / MIB).toFixed(1)} MiB`;
const count = (value) => String(Math.round(value));
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const all = (runs, field) => {
  const yes = runs.filter((r) => r[field] === true).length;
  return yes === runs.length ? 'yes' : yes === 0 ? 'no' : `${yes} of ${runs.length} runs`;
};

/** The limit that cut, over the runs: one name, or each with its number of runs. */
const which = (runs, field) => {
  const limits = runs.map((r) => r[field]).filter((v) => typeof v === 'string');
  const names = [...new Set(limits)];
  if (names.length === 0) {
    return '–';
  }
  return names.length === 1 && limits.length === runs.length
    ? LIMIT_LABELS[names[0]]
    : names
        .map((n) => `${LIMIT_LABELS[n]} (${limits.filter((l) => l === n).length} of ${runs.length} runs)`)
        .join(', ');
};

const versionOf = (name) => {
  try {
    return JSON.parse(readFileSync(path.join(ROOT, 'node_modules', name, 'package.json'), 'utf8'))
      .version;
  } catch {
    return undefined;
  }
};

const table = (head, lines) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...lines].join('\n');

const print = (results) => {
  const p = PARAMS;
  const of = (row) =>
    SIDES.filter((side) => results[side.key][row] !== undefined).map((side) => ({
      side,
      runs: results[side.key][row],
    }));
  const has = (row) => ONLY === undefined || ONLY.includes(row);
  const out = [];
  out.push(
    `Measured with \`node workspaces/sse/commands/measure.cjs${isQuick ? ' --quick' : ''}\`: ${p.runs} run(s) per row, the median and (the smallest to the largest). "Held" is the heap in use plus the memory outside it after a collection (\`/probe/memory\`), "RSS" the resident set size \`ps\` reports; both as growth over the value before the row.`,
  );
  out.push('');
  out.push(
    `The applications run one at a time, a process of its own per row, with their defaults. Leyyo pulls an event stream: the producer of a feed of the reader's own waits for its reader, and a reader that takes nothing for ${seconds(Math.min(5000, p.leyyoStallMs))} is cut by the stall limit (${p.leyyoStallMs < 5000 ? `\`SERVER_STREAM_WRITE_STALL_MS=${p.leyyoStallMs}\` here` : '\`eventStreamWriteStallMs\`'}). The shared ticker of the Leyyo sample is a route with \`source: 'push'\`: the server reads it ahead into a queue and cuts a reader more than \`eventStreamMaxQueuedBytes\` (1 MiB) behind at once (the queue limit). "Leyyo, queue off" is the same build started with \`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0\`, where only the stall limit cuts a reader of the ticker; it runs the shared ticker alone, since the queue acts on no other row. NestJS cuts a reader when more characters are queued for it than \`maxPendingDataLength\` of \`@Sse()\` (4M by default; the pending limit).`,
  );
  out.push('');
  out.push(
    `"Cut by" is the limit whose warning the application logged, "Cut after" the time from the request to the arrival of that warning in the application's output. The held memory is sampled every ${HELD_SAMPLE_MS} ms, each sample after a collection, and the resident set size every 100 ms: a cut that comes sooner is over before the first sample, so its peak is what was still held then.`,
  );
  out.push('');
  if (has('keepUp')) {
    out.push(
      `### Readers that keep up: ${p.keepUp.readers} readers, ${p.keepUp.count} events of ${p.keepUp.bytes} bytes each, one every ${p.keepUp.everyMs} ms`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events received', 'Time', 'Held, peak', 'RSS, peak', 'Held afterwards', 'Producers afterwards'],
        of('keepUp').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'received', count)} of ${runs[0].expected} | ${spread(runs, 'durationMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} | ${spread(runs, 'producersAfter', count)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('stopped')) {
    out.push(
      `### One reader that stops reading: ${p.stopped.count} events of ${p.stopped.bytes} bytes (${mib(p.stopped.count * p.stopped.bytes)}), one every ${p.stopped.everyMs} ms, watched until it is cut (at most ${seconds(p.stopped.watchMs)}); then the reader reads what its connection still holds`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events made until the cut or the end of the watch', 'Producer stopped', 'Cut by the server', 'Cut by', 'Cut after', 'Events the reader could still read', 'Held, peak', 'RSS, peak', 'Held after it left'],
        of('stopped').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'produced', count)} of ${runs[0].offered} | ${all(runs, 'isProducerStopped')} | ${all(runs, 'isCut')} | ${which(runs, 'cutBy')} | ${spread(runs, 'cutAfterMs', seconds)} | ${spread(runs, 'receivedAfterCut', count)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('manyStopped')) {
    out.push(
      `### Many readers that stop reading: ${p.manyStopped.readers} readers, ${p.manyStopped.count} events of ${p.manyStopped.bytes} bytes each (${mib(p.manyStopped.count * p.manyStopped.bytes)} per reader, under the 4M characters of \`@Sse()\`); the held memory is sampled from the first connect until ${seconds(p.manyStopped.holdMs)} after the last event was made (the peak) and read once more at that moment (after the wait)`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events made for the first reader', 'Producers that wait', 'Readers cut', 'Cut by', 'First cut after', 'Last cut after', 'Held, peak', 'Held per reader, peak', 'Held after the wait', 'RSS, peak', 'Held after they left'],
        of('manyStopped').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'producedForFirst', count)} of ${runs[0].offeredPerReader} | ${spread(runs, 'producersWaiting', count)} | ${spread(runs, 'cut', count)} of ${runs[0].readers} | ${which(runs, 'cutBy')} | ${spread(runs, 'firstCutAfterMs', seconds)} | ${spread(runs, 'lastCutAfterMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'heldPeakPerReader', mib)} | ${spread(runs, 'heldGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('slow')) {
    out.push(
      `### A reader slower than its feed: ${p.slow.count} events of ${p.slow.bytes} bytes, one every ${p.slow.everyMs} ms; the reader takes at most ${p.slow.readBytes} bytes every ${p.slow.readEveryMs} ms`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events made', 'Events received', 'Cut by the server', 'Cut by', 'Cut after', 'Time', 'Held, peak', 'RSS, peak'],
        of('slow').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'produced', count)} of ${runs[0].offered} | ${spread(runs, 'received', count)} of ${runs[0].offered} | ${all(runs, 'isCut')} | ${which(runs, 'cutBy')} | ${spread(runs, 'cutAfterMs', seconds)} | ${spread(runs, 'durationMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('shared')) {
    out.push(
      `### One ticker for every reader, one reader stops reading: a burst of ${p.shared.count} events of ${p.shared.bytes} bytes (${mib(p.shared.count * p.shared.bytes)}), one every ${p.shared.everyMs} ms, watched until the stalled reader is cut (at most ${seconds(p.shared.watchMs)}); then the stalled reader reads what its connection still holds`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events taken for the stalled reader', 'Events the other reader got', 'Stalled reader cut', 'Cut by', 'Cut after', 'Events the stalled reader could still read', 'Held, peak', 'RSS, peak', 'Held after both left'],
        of('shared').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'takenForStalled', count)} | ${spread(runs, 'receivedByReading', count)} of ${runs[0].offered} | ${all(runs, 'isCut')} | ${which(runs, 'cutBy')} | ${spread(runs, 'cutAfterMs', seconds)} | ${spread(runs, 'receivedByStalledAfterCut', count)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  console.log(out.join('\n'));
};

const main = async () => {
  const results = {};
  for (const side of SIDES) {
    results[side.key] = {};
    const rows = ROWS.filter(
      (r) =>
        (ONLY === undefined || ONLY.includes(r.key)) &&
        (side.rows === undefined || side.rows.includes(r.key)),
    );
    for (const row of rows) {
      // A process of its own per row, so one row's leftovers are not the next row's baseline.
      const app = await App.start(side);
      try {
        // Warm-up: one short feed read to its end, so the route and its classes are loaded.
        const warm = await Reader.open(
          app,
          feedPath('ticks', runName(), { count: 50, bytes: 1024, everyMs: 1 }),
          true,
        );
        while (!warm.isClosed) {
          await sleep(50);
        }
        const runs = [];
        for (let i = 0; i < PARAMS.runs; i++) {
          process.stderr.write(`${side.label}: ${row.key}, run ${i + 1} of ${PARAMS.runs}\n`);
          runs.push(await withTimeout(row.run(app, side), app, `${side.label}: ${row.key}, run ${i + 1}`));
          await sleep(500);
        }
        results[side.key][row.key] = runs;
      } finally {
        await app.stop();
      }
    }
  }
  const day = new Date().toISOString().slice(0, 10);
  const report = {
    date: day,
    command: `node workspaces/sse/commands/measure.cjs${isQuick ? ' --quick' : ''}`,
    node: process.version,
    platform: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: os.cpus()[0]?.model,
    cpus: os.cpus().length,
    memoryBytes: os.totalmem(),
    packages: Object.fromEntries(
      [
        '@leyyo/core',
        '@leyyo/server',
        '@leyyo/server-node',
        '@leyyo/common-http',
        '@nestjs/core',
        '@nestjs/common',
        '@nestjs/platform-express',
        '@nestjs/platform-fastify',
        'express',
        'fastify',
        'rxjs',
      ].map((name) => [name, versionOf(name)]),
    ),
    params: PARAMS,
    // What each side is started with besides its defaults, the rows it runs, and the limits
    // its cuts are told by.
    sides: SIDES.map((side) => ({
      key: side.key,
      label: side.label,
      env: side.env,
      rows: side.rows ?? ROWS.map((r) => r.key),
      limits: side.cuts.map((c) => c.limit),
    })),
    results,
  };
  print(results);
  if (ONLY !== undefined) {
    return;
  }
  mkdirSync(path.join(TOPIC, 'results'), { recursive: true });
  const file = path.join(TOPIC, 'results', `sse-${day}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  process.stderr.write(`\nwritten: workspaces/sse/results/sse-${day}.json\n`);
};

main().catch((error) => {
  console.error(error);
  // Readers of a failed row may still hold sockets; never wait on them.
  process.exit(1);
});
