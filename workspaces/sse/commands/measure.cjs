'use strict';

// Measures what a server holds for the readers of an event stream: readers that keep up, a
// reader that stops reading, many readers that stop reading, a reader slower than the feed, and
// a shared source with one stalled reader. It starts the built applications ONE AT A TIME
// (Leyyo, NestJS on Express, NestJS on Fastify), samples the resident set size with `ps` and the
// heap after a collection from `/probe/memory` of the sample, writes
// `results/sse-<yyyy-mm-dd>.json` and prints the tables of the README.
//
//   node workspaces/sse/commands/measure.cjs            the real run (about 20 minutes)
//   node workspaces/sse/commands/measure.cjs --quick    seconds, to see that it works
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
      // stream is cut after `eventStreamWriteStallMs`, 5 seconds by default (since 2.0.79).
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

const SIDES = [
  { key: 'leyyo', label: 'Leyyo', folder: 'leyyo', entry: 'main' },
  { key: 'nest-express', label: 'NestJS, Express', folder: 'nest', entry: 'main' },
  { key: 'nest-fastify', label: 'NestJS, Fastify', folder: 'nest', entry: 'fastify.main' },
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
    this.peakRss = 0;
    this.sampler = undefined;
    this.exit = undefined;
    child.once('exit', (code, signal) => {
      this.exit = { code, signal };
    });
    const collect = (chunk) => {
      this.output += chunk.toString('utf8');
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

  /** How often a text is in what the process wrote. */
  times(text) {
    return this.output.split(text).length - 1;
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

  leave() {
    clearInterval(this.timer);
    this.request.destroy();
  }
}

const feedPath = (route, run, feed) =>
  `/feed/${route}?run=${run}&count=${feed.count}&bytes=${feed.bytes}&everyMs=${feed.everyMs}`;

let runSeq = 0;
const runName = () => `m${++runSeq}`;

const WARNINGS = {
  leyyo: 'a stream was stopped, its client read nothing',
  nest: 'The client is not reading its events',
};
const warningOf = (side) => (side.key === 'leyyo' ? WARNINGS.leyyo : WARNINGS.nest);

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

/** Row B: one reader that stops reading a feed of its own, watched until it is cut. */
const stopped = async (app, side) => {
  const feed = PARAMS.stopped;
  const before = await baseline(app);
  const warnings = app.times(warningOf(side));
  const run = runName();
  const started = Date.now();
  app.watchRss();
  const reader = await Reader.open(app, feedPath('ticks', run, feed), false);
  let heldPeak = 0;
  let cutAfterMs;
  let producedAtFirstSecond;
  while (Date.now() - started < feed.watchMs) {
    await sleep(250);
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    if (producedAtFirstSecond === undefined && Date.now() - started >= 1000) {
      producedAtFirstSecond = (await app.run(run)).produced;
    }
    if (app.times(warningOf(side)) > warnings) {
      cutAfterMs = Date.now() - started;
      break;
    }
  }
  const record = await app.run(run);
  const rssPeak = app.rssPeak();
  reader.leave();
  await sleep(500);
  const after = await app.memory();
  return {
    offered: feed.count,
    produced: record.produced,
    producedAtFirstSecond,
    isCut: cutAfterMs !== undefined,
    cutAfterMs,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
    heldAfterGrowth: after.held - before.held,
  };
};

/** Row C: many readers that stop reading a feed that stays under the limit of `@Sse()`. */
const manyStopped = async (app, side) => {
  const feed = PARAMS.manyStopped;
  const before = await baseline(app);
  const warnings = app.times(warningOf(side));
  const group = runName();
  app.watchRss();
  const readers = await Reader.openMany(
    app,
    feed.readers,
    (i) => feedPath('ticks', `${group}r${i}`, feed),
    false,
  );
  // Until no producer makes an event any more: it waits for its reader, or it is done.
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
  const rssPeak = app.rssPeak();
  const first = await app.run(`${group}r0`);
  const dropped = app.times(warningOf(side)) - warnings;
  for (const reader of readers) {
    reader.leave();
  }
  await sleep(1000);
  const after = await app.memory();
  return {
    readers: feed.readers,
    offeredPerReader: feed.count,
    producedForFirst: first.produced,
    producersWaiting: settled.producers,
    cut: dropped,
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
  const warnings = app.times(warningOf(side));
  const run = runName();
  const started = Date.now();
  app.watchRss();
  const reader = await Reader.open(app, feedPath('ticks', run, feed), false);
  reader.readSlowly(feed.readBytes, feed.readEveryMs);
  let heldPeak = 0;
  while (!reader.isClosed && Date.now() - started < feed.limitMs) {
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    await sleep(250);
  }
  const durationMs = Date.now() - started;
  // What the connection still holds on the reader's side.
  await sleep(feed.readEveryMs * 3);
  const record = await app.run(run);
  const rssPeak = app.rssPeak();
  reader.leave();
  return {
    offered: feed.count,
    produced: record.produced,
    received: reader.events,
    isCut: app.times(warningOf(side)) > warnings,
    durationMs,
    rssPeakGrowth: rssPeak - before.rss,
    heldPeakGrowth: heldPeak - before.held,
  };
};

/** Row E: one ticker for every reader; one reader stops reading, one reads. */
const shared = async (app, side) => {
  const feed = PARAMS.shared;
  const before = await baseline(app);
  const warnings = app.times(warningOf(side));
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
  let cutAfterMs;
  while (Date.now() - started < feed.watchMs) {
    await sleep(250);
    heldPeak = Math.max(heldPeak, (await app.memory()).held);
    if (app.times(warningOf(side)) > warnings) {
      cutAfterMs = Date.now() - started;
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
  stalled.leave();
  reading.leave();
  await sleep(1000);
  const after = await app.memory();
  return {
    offered: feed.count,
    takenForStalled: taken.produced,
    receivedByReading: reading.events - 1,
    isCut: cutAfterMs !== undefined,
    cutAfterMs,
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
  const of = (row) => SIDES.map((side) => ({ side, runs: results[side.key][row] }));
  const has = (row) => ONLY === undefined || ONLY.includes(row);
  const out = [];
  out.push(
    `Measured with \`node workspaces/sse/commands/measure.cjs${isQuick ? ' --quick' : ''}\`: ${p.runs} run(s) per row, the median and (the smallest to the largest). "Held" is the heap in use plus the memory outside it after a collection (\`/probe/memory\`), "RSS" the resident set size \`ps\` reports; both as growth over the value before the row.`,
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
      `### One reader that stops reading: ${p.stopped.count} events of ${p.stopped.bytes} bytes (${mib(p.stopped.count * p.stopped.bytes)}), one every ${p.stopped.everyMs} ms, watched for ${seconds(p.stopped.watchMs)}`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events made after 1 s', 'Events made in all', 'Cut by the server', 'Cut after', 'Held, peak', 'RSS, peak', 'Held after it left'],
        of('stopped').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'producedAtFirstSecond', count)} | ${spread(runs, 'produced', count)} of ${runs[0].offered} | ${all(runs, 'isCut')} | ${spread(runs, 'cutAfterMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('manyStopped')) {
    out.push(
      `### Many readers that stop reading: ${p.manyStopped.readers} readers, ${p.manyStopped.count} events of ${p.manyStopped.bytes} bytes each (${mib(p.manyStopped.count * p.manyStopped.bytes)} per reader, under the 4M characters of \`@Sse()\`), read ${seconds(p.manyStopped.holdMs)} after the last event was made`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events made for the first reader', 'Producers that wait', 'Readers cut', 'Held', 'Held per reader', 'RSS, peak', 'Held after they left'],
        of('manyStopped').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'producedForFirst', count)} of ${runs[0].offeredPerReader} | ${spread(runs, 'producersWaiting', count)} | ${spread(runs, 'cut', count)} | ${spread(runs, 'heldGrowth', mib)} | ${spread(runs, 'heldPerReader', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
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
        ['Side', 'Events made', 'Events received', 'Cut by the server', 'Time', 'Held, peak', 'RSS, peak'],
        of('slow').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'produced', count)} of ${runs[0].offered} | ${spread(runs, 'received', count)} | ${all(runs, 'isCut')} | ${spread(runs, 'durationMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} |`,
        ),
      ),
    );
    out.push('');
  }
  if (has('shared')) {
    out.push(
      `### One ticker for every reader, one reader stops reading: a burst of ${p.shared.count} events of ${p.shared.bytes} bytes (${mib(p.shared.count * p.shared.bytes)}), one every ${p.shared.everyMs} ms, watched for ${seconds(p.shared.watchMs)}`,
    );
    out.push('');
    out.push(
      table(
        ['Side', 'Events taken for the stalled reader', 'Events the other reader got', 'Stalled reader cut', 'Cut after', 'Held, peak', 'RSS, peak', 'Held after both left'],
        of('shared').map(
          ({ side, runs }) =>
            `| ${side.label} | ${spread(runs, 'takenForStalled', count)} | ${spread(runs, 'receivedByReading', count)} of ${runs[0].offered} | ${all(runs, 'isCut')} | ${spread(runs, 'cutAfterMs', seconds)} | ${spread(runs, 'heldPeakGrowth', mib)} | ${spread(runs, 'rssPeakGrowth', mib)} | ${spread(runs, 'heldAfterGrowth', mib)} |`,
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
    for (const row of ROWS.filter((r) => ONLY === undefined || ONLY.includes(r.key))) {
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
