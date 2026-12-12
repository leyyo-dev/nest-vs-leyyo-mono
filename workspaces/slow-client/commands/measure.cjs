'use strict';
/*
 * Slow clients (slowloris) against the Leyyo and the NestJS application of the topic: how long
 * each kind of slow connection is kept, with the defaults and with tightened limits, how many
 * connections a process holds, what they cost in memory and whether a normal request is still
 * answered meanwhile.
 *
 *   node workspaces/slow-client/commands/measure.cjs            the real run, about 35 minutes
 *   node workspaces/slow-client/commands/measure.cjs --quick    seconds per step, to see it work
 *
 * Options: --connections <n> (slow connections of the count rows, 5000), --readers <n> (clients
 * that do not read the 11 MB answer or the stream, 20), --runs <n> (runs of a count row, 3),
 * --hold <seconds> (how long the default limits are watched, 400), --target <key> (only `leyyo`,
 * `nest-express` or `nest-fastify`), --no-build.
 *
 * The applications are started one at a time from dist/ with NODE_ENV=production, each on a free
 * port of 127.0.0.1; every connection of this command goes to that port and nowhere else. The
 * result is written to workspaces/slow-client/results/slow-client-<date>.json and the tables of
 * the README are printed as Markdown. The method is in workspaces/slow-client/README.md.
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const HOST = '127.0.0.1';
const CATALOG_BYTES = 11183291;

const TARGETS = [
  { key: 'leyyo', label: 'Leyyo', side: 'leyyo', entry: 'main', tight: 'tight.main' },
  { key: 'nest-express', label: 'NestJS, Express', side: 'nest', entry: 'main', tight: 'tight.main' },
  {
    key: 'nest-fastify',
    label: 'NestJS, Fastify',
    side: 'nest',
    entry: 'fastify.main',
    tight: 'tight-fastify.main',
  },
];
const REQUEST_KINDS = ['silent', 'slow-headers', 'slow-body', 'idle-keep-alive'];
const KIND_LABELS = {
  silent: 'connects and sends nothing',
  'slow-headers': 'headers, one line a second, never the end',
  'slow-body': 'a body of 4000 bytes, one byte a second',
  'idle-keep-alive': 'one request answered, then idle',
  'stream-reader': 'reads nothing of the streamed catalog',
  'buffered-reader': 'reads nothing of the 11 MB answer',
};
const PACKAGES = [
  '@leyyo/core',
  '@leyyo/server',
  '@leyyo/server-node',
  '@leyyo/common-http',
  '@leyyo/security',
  '@nestjs/core',
  '@nestjs/common',
  '@nestjs/platform-express',
  '@nestjs/platform-fastify',
  'express',
  'fastify',
  'typescript',
];

function flag(name) {
  return process.argv.includes(name);
}

function text(name) {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : undefined;
}

function option(name, fallback) {
  const value = text(name);
  return value ? Number(value) : fallback;
}

const QUICK = flag('--quick');
const PARAMS = {
  quick: QUICK,
  connections: option('--connections', QUICK ? 200 : 5000),
  readers: option('--readers', QUICK ? 3 : 20),
  runs: option('--runs', QUICK ? 1 : 3),
  perKind: QUICK ? 1 : 3,
  holdSeconds: option('--hold', QUICK ? 8 : 400),
  readerSeconds: QUICK ? 4 : 150,
  tightSeconds: QUICK ? 5 : 45,
  fastCheckSeconds: QUICK ? 8 : 20,
  socketIdleSeconds: QUICK ? 15 : 45,
  dripMs: QUICK ? 500 : 1000,
  latencyRequests: QUICK ? 20 : 100,
  catalogBytes: CATALOG_BYTES,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const round = (value, digits = 1) => Number(value.toFixed(digits));

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, HOST, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** A normal request on a connection of its own; resolves with the status, the body and the time. */
function get(port, route, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const call = http.request(
      { host: HOST, port, path: route, agent: false, headers: { Connection: 'close' } },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            text: Buffer.concat(chunks).toString('utf8'),
            ms: performance.now() - started,
          }),
        );
      },
    );
    call.setTimeout(timeoutMs, () => call.destroy(new Error('no answer in time')));
    call.on('error', reject);
    call.end();
  });
}

/** The state of the server (`GET /probe/server`); `held` leaves out the connection that asked. */
async function probe(port) {
  const { text } = await get(port, '/probe/server');
  const state = JSON.parse(text);
  return { ...state, held: state.connections - 1 };
}

/** The resident memory of a process in MB, read from outside it. */
function rssMb(pid) {
  const out = execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' });
  return round(Number(out.trim()) / 1024);
}

/** The preload that runs two full collections on the message `gc` (both sides alike). */
const GC_ON_MESSAGE = path.join(__dirname, 'gc-on-message.cjs');

/**
 * What a process keeps: two full collections, then the RSS from outside and the heap from its
 * probe. Unlike a plain RSS read it does not depend on when V8 collected last.
 */
async function retained(app) {
  await new Promise((resolve) => {
    app.child.once('message', resolve);
    app.child.send('gc');
  });
  await sleep(1000);
  const state = await probe(app.port);
  return { rssMb: rssMb(app.pid), heapUsedMb: round(state.heapUsedBytes / 1048576) };
}

/** Starts an application of the topic on a free port and waits until its probe answers. */
async function startApp(target, entry, env = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, ['--expose-gc', '--require', GC_ON_MESSAGE, `dist/${entry}.js`], {
    cwd: path.join(TOPIC, target.side),
    env: {
      ...process.env,
      ...env,
      NODE_ENV: 'production',
      PRJ_PORT: String(port),
      PORT: String(port),
      NO_COLOR: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const app = { child, port, pid: child.pid, output: '' };
  child.stdout.on('data', (chunk) => (app.output += chunk));
  child.stderr.on('data', (chunk) => (app.output += chunk));
  running.add(child);
  const deadline = Date.now() + 20000;
  for (;;) {
    try {
      await probe(port);
      return app;
    } catch {
      if (child.exitCode !== null || Date.now() > deadline) {
        await stopApp(app);
        throw new Error(`${target.key} ${entry} did not start:\n${app.output}`);
      }
      await sleep(100);
    }
  }
}

function stopApp(app) {
  running.delete(app.child);
  if (app.child.exitCode !== null || app.child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => app.child.kill('SIGKILL'), 5000);
    app.child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    app.child.kill('SIGTERM');
  });
}

/** The processes this command started, stopped by pid when it ends early. */
const running = new Set();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const child of running) child.kill('SIGKILL');
    process.exit(1);
  });
}

/** The log lines of an application at warn or above. */
function alarms(app) {
  return app.output
    .split('\n')
    .filter((line) => /"level":"(warn|error|fatal)"|\b(WARN|ERROR|FATAL)\b/.test(line));
}

/** One slow connection; `closedAfterS` is set when the client sees it closed. */
function openSlow(port, kind) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ port, host: HOST });
    const client = { kind, socket, head: '', bytes: 0, closedAfterS: null, openedAt: 0 };
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.off('error', reject);
      socket.on('error', () => {});
      client.openedAt = performance.now();
      socket.on('data', (chunk) => {
        client.bytes += chunk.length;
        if (client.head.length < 400) client.head += chunk.toString('latin1').slice(0, 400);
      });
      socket.on('close', () => {
        client.closedAfterS = round((performance.now() - client.openedAt) / 1000);
      });
      const host = 'Host: velo.test\r\n';
      if (kind === 'slow-headers') socket.write(`GET /parts/top HTTP/1.1\r\n${host}`);
      if (kind === 'slow-body') {
        socket.write(
          `POST /orders HTTP/1.1\r\n${host}Content-Type: application/json\r\nContent-Length: 4000\r\n\r\n{"sku":"VELO-000001","quantity":2,"note":"`,
        );
      }
      if (kind === 'idle-keep-alive') socket.write(`GET /parts/top HTTP/1.1\r\n${host}\r\n`);
      if (kind === 'buffered-reader' || kind === 'stream-reader') {
        socket.pause();
        socket.write(`GET /parts${kind === 'stream-reader' ? '/feed' : ''} HTTP/1.1\r\n${host}\r\n`);
      }
      resolve(client);
    });
  });
}

/**
 * Opens many connections of one kind in waves of 50, which fit the listen queue. A client sees
 * its connection made as soon as the kernel queued it, before the application accepted it, and a
 * queue that is full (128 on macOS) resets it: a reset of the kernel, not a refusal of the
 * server. So the next wave starts only once the server counts every connection opened so far.
 */
async function openMany(port, kind, count) {
  const clients = [];
  const heldBefore = (await probe(port)).held;
  while (clients.length < count) {
    const wave = Math.min(50, count - clients.length);
    const opened = await Promise.allSettled(
      Array.from({ length: wave }, () => openSlow(port, kind)),
    );
    const ok = opened.filter((o) => o.status === 'fulfilled').map((o) => o.value);
    clients.push(...ok);
    if (ok.length < wave) break; // the server or this process takes no more
    if (clients.length < count) {
      const deadline = Date.now() + 10000;
      while ((await probe(port)).held < heldBefore + clients.length && Date.now() < deadline) {
        await sleep(25);
      }
    }
  }
  return clients;
}

/** Keeps the slow senders slow: one more header line or body byte on every open connection. */
function drip(clients, everyMs) {
  let sent = 0;
  return setInterval(() => {
    sent += 1;
    for (const client of clients) {
      if (client.closedAfterS !== null) continue;
      if (client.kind === 'slow-headers') client.socket.write(`X-Slow-${sent}: 1\r\n`);
      if (client.kind === 'slow-body') client.socket.write('a');
    }
  }, everyMs);
}

function leave(clients) {
  for (const client of clients) client.socket.destroy();
}

/** What the server answered before it closed: the status line and whether a body came with it. */
function answerOf(client) {
  if (client.head === '') return null;
  const [headers, body = ''] = client.head.split('\r\n\r\n');
  const lines = headers.split('\r\n');
  return {
    statusLine: lines[0],
    connection: (lines.find((l) => /^connection:/i.test(l)) || '').replace(/^connection:\s*/i, ''),
    body: client.kind === 'idle-keep-alive' ? '' : body.slice(0, 120),
  };
}

function summarize(clients, watchedS) {
  return clients.map((client) => ({
    closedAfterS: client.closedAfterS,
    watchedS: client.closedAfterS === null ? round(watchedS) : undefined,
    answer: answerOf(client),
  }));
}

/**
 * Clients that read nothing do not see their connection closed, so the server is asked: `others`
 * is the number of connections of this command that are open beside the readers. Returns after
 * how many seconds each reader was cut (`null`: still held when the watch ended), then lets the
 * readers read after all and counts what they still get.
 */
async function watchReaders(app, kind, count, seconds, others) {
  const readers = await openMany(app.port, kind, count);
  const started = performance.now();
  const cutAfterS = [];
  let held = readers.length;
  let lower = 0;
  while (performance.now() - started < seconds * 1000 && held > 0) {
    await sleep(500);
    const now = (await probe(app.port)).held - others();
    // A lower number counts when two polls in a row see it: a close seen by one side only is brief.
    lower = now < held ? lower + 1 : 0;
    if (lower >= 2) {
      const at = round((performance.now() - started) / 1000 - 0.5);
      for (let i = now; i < held; i++) cutAfterS.push(at);
      held = Math.max(now, 0);
      lower = 0;
    }
  }
  const watchedS = round((performance.now() - started) / 1000);
  const rssWithMb = rssMb(app.pid);
  for (const reader of readers) reader.socket.resume();
  await sleep(QUICK ? 1500 : 3000);
  const result = {
    kind,
    readers: readers.length,
    cutAfterS,
    stillHeld: held,
    watchedS,
    rssWithMb,
    bytesAfterwards: readers.map((r) => r.bytes),
  };
  leave(readers);
  return result;
}

/** The default limits: every kind of slow connection, watched until it is cut or the time is up. */
async function measureDefaults(target) {
  const app = await startApp(target, target.entry);
  try {
    const state = await probe(app.port);
    const limits = {
      headersTimeout: state.headersTimeout,
      requestTimeout: state.requestTimeout,
      keepAliveTimeout: state.keepAliveTimeout,
      timeout: state.timeout,
      connectionsCheckingInterval: state.connectionsCheckingInterval,
      maxConnections: state.maxConnections,
    };
    const clients = [];
    for (const kind of REQUEST_KINDS) {
      clients.push(...(await openMany(app.port, kind, PARAMS.perKind)));
    }
    const started = performance.now();
    const timer = drip(clients, PARAMS.dripMs);
    const others = () => clients.filter((c) => c.closedAfterS === null).length;
    const readers = [];
    for (const kind of ['stream-reader', 'buffered-reader']) {
      readers.push(await watchReaders(app, kind, PARAMS.perKind, PARAMS.readerSeconds, others));
    }
    while (others() > 0 && performance.now() - started < PARAMS.holdSeconds * 1000) {
      await sleep(250);
    }
    clearInterval(timer);
    const watchedS = (performance.now() - started) / 1000;
    const hold = {};
    for (const kind of REQUEST_KINDS) {
      hold[kind] = summarize(
        clients.filter((c) => c.kind === kind),
        watchedS,
      );
    }
    leave(clients);
    return { limits, hold, readers, alarms: alarms(app) };
  } finally {
    await stopApp(app);
  }
}

/** The tightened limits: as set, with the check of Node.js every second, with a socket timeout. */
async function measureTight(target) {
  const result = {};
  for (const [name, env, seconds] of [
    ['limits', {}, PARAMS.tightSeconds],
    ['fastCheck', { SHOP_FAST_CHECK: 'on' }, PARAMS.fastCheckSeconds],
  ]) {
    const app = await startApp(target, target.tight, env);
    try {
      const clients = [];
      for (const kind of REQUEST_KINDS) clients.push(...(await openMany(app.port, kind, 1)));
      const started = performance.now();
      const timer = drip(clients, 500);
      while (
        clients.some((c) => c.closedAfterS === null) &&
        performance.now() - started < seconds * 1000
      ) {
        await sleep(100);
      }
      clearInterval(timer);
      const watchedS = (performance.now() - started) / 1000;
      result[name] = {};
      for (const kind of REQUEST_KINDS) {
        result[name][kind] = summarize(
          clients.filter((c) => c.kind === kind),
          watchedS,
        )[0];
      }
      leave(clients);
    } finally {
      await stopApp(app);
    }
  }
  for (const [name, env] of [
    ['readers', {}],
    ['readersSocketIdle', { SHOP_SOCKET_IDLE: 'on' }],
  ]) {
    const app = await startApp(target, target.tight, env);
    try {
      result[name] = [];
      for (const kind of ['stream-reader', 'buffered-reader']) {
        const seconds = name === 'readers' ? PARAMS.fastCheckSeconds : PARAMS.socketIdleSeconds;
        result[name].push(await watchReaders(app, kind, 1, seconds, () => 0));
      }
      result[`${name}Alarms`] = alarms(app);
    } finally {
      await stopApp(app);
    }
  }
  return result;
}

/** Normal requests one after another, each on a new connection: their times and how many failed. */
async function latency(port, count) {
  const times = [];
  let failed = 0;
  for (let i = 0; i < count; i++) {
    try {
      const { status, ms } = await get(port, '/parts/top');
      if (status === 200) times.push(ms);
      else failed += 1;
    } catch {
      failed += 1;
    }
  }
  return {
    medianMs: times.length ? round(median(times), 2) : null,
    maxMs: times.length ? round(Math.max(...times), 2) : null,
    failed,
  };
}

/** One run of a count row: a fresh process, `count` slow connections of one kind held at once. */
async function countRun(target, kind, count) {
  const app = await startApp(target, target.entry);
  let clients = [];
  let timer;
  try {
    // Right after the start, before the catalog exists: what the process is without any request.
    const rssAtStartMb = rssMb(app.pid);
    // The catalog is made at its first read: both forms are read once, so it is in the baseline.
    await get(app.port, '/parts');
    await get(app.port, '/parts/feed');
    await latency(app.port, 20);
    await sleep(1000);
    const rssBeforeMb = rssMb(app.pid);
    const before = await latency(app.port, PARAMS.latencyRequests);
    clients = await openMany(app.port, kind, count);
    timer = drip(clients, 5000);
    await sleep(kind.endsWith('reader') ? 5000 : 3000);
    const state = await probe(app.port);
    const rssWithMb = rssMb(app.pid);
    const during = await latency(app.port, PARAMS.latencyRequests);
    const openForClient = clients.filter((c) => c.closedAfterS === null).length;
    leave(clients);
    clearInterval(timer);
    const deadline = Date.now() + 15000;
    while ((await probe(app.port)).held > 0 && Date.now() < deadline) await sleep(250);
    await sleep(1000);
    const rssAfterMb = rssMb(app.pid);
    const kept = await retained(app);
    return {
      wanted: count,
      opened: clients.length,
      openForClient,
      heldByServer: state.held,
      rssAtStartMb,
      rssBeforeMb,
      rssWithMb,
      rssAfterMb,
      retainedRssMb: kept.rssMb,
      retainedHeapMb: kept.heapUsedMb,
      heapUsedWithMb: round(state.heapUsedBytes / 1048576),
      arrayBuffersWithMb: round(state.arrayBuffersBytes / 1048576),
      before,
      during,
      alarms: alarms(app).length,
      alarmLines: alarms(app).map((line) => line.slice(0, 400)),
    };
  } finally {
    clearInterval(timer);
    leave(clients);
    await stopApp(app);
  }
}

async function measureCounts(target) {
  const rows = [];
  for (const kind of ['slow-headers', 'silent', 'stream-reader', 'buffered-reader']) {
    const count = kind.endsWith('reader') ? PARAMS.readers : PARAMS.connections;
    const runs = [];
    for (let run = 0; run < PARAMS.runs; run++) {
      runs.push(await countRun(target, kind, count));
      process.stderr.write(`  ${target.key} ${kind} run ${run + 1}/${PARAMS.runs}\n`);
    }
    rows.push({ kind, runs });
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------
// The tables

const seconds = (ms) => (ms === 0 ? 'none' : `${ms / 1000} s`);

function spread(values, unit = '') {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const mid = round(median(values), 2);
  return low === high ? `${mid}${unit}` : `${mid}${unit} (${low} to ${high})`;
}

function answerText(answer) {
  if (answer === null) return 'closed without an answer';
  const status = answer.statusLine.replace('HTTP/1.1 ', '');
  if (!status.startsWith('408')) return `after its ${status}`;
  return `${status}${answer.body ? ` with a JSON body` : ', no body'}`;
}

function holdCell(connections) {
  const closed = connections.filter((c) => c.closedAfterS !== null);
  const open = connections.length - closed.length;
  const parts = [];
  if (closed.length > 0) {
    const times = closed.map((c) => c.closedAfterS);
    parts.push(`cut after ${spread(times, ' s')}, ${answerText(closed[0].answer)}`);
  }
  if (open > 0) {
    const watched = connections.find((c) => c.closedAfterS === null).watchedS;
    parts.push(`${closed.length > 0 ? `${open} of ${connections.length} ` : ''}still open after ${watched} s`);
  }
  return parts.join('; ');
}

function readerCell(reader) {
  const parts = [];
  if (reader.cutAfterS.length > 0) parts.push(`cut after ${spread(reader.cutAfterS, ' s')}`);
  if (reader.stillHeld > 0) {
    parts.push(
      `${reader.cutAfterS.length > 0 ? `${reader.stillHeld} of ${reader.readers} ` : ''}still held after ${reader.watchedS} s`,
    );
  }
  const whole = reader.bytesAfterwards.filter((b) => b >= CATALOG_BYTES).length;
  parts.push(
    whole === reader.readers
      ? 'the whole answer is there when it reads after all'
      : `${whole} of ${reader.readers} get the whole answer when they read after all`,
  );
  return parts.join('; ');
}

function table(header, rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n');
}

function printTables(result) {
  const targets = result.targets;
  const labels = targets.map((t) => t.label);
  const out = [];

  out.push('### What the server is set to when the developer names nothing\n');
  out.push(
    table(
      ['Limit of `node:http`', ...labels],
      [
        ['`headersTimeout`', ...targets.map((t) => seconds(t.defaults.limits.headersTimeout))],
        ['`requestTimeout`', ...targets.map((t) => seconds(t.defaults.limits.requestTimeout))],
        ['`keepAliveTimeout`', ...targets.map((t) => seconds(t.defaults.limits.keepAliveTimeout))],
        ['`timeout` (the socket)', ...targets.map((t) => seconds(t.defaults.limits.timeout))],
        [
          'the check of the first two, every',
          ...targets.map((t) => seconds(t.defaults.limits.connectionsCheckingInterval)),
        ],
        [
          '`maxConnections`',
          ...targets.map((t) => (t.defaults.limits.maxConnections === 0 ? 'none' : String(t.defaults.limits.maxConnections))),
        ],
      ],
    ),
  );

  out.push('\n### How long a slow connection is kept, with the defaults\n');
  out.push(
    table(
      ['The client', ...labels],
      [
        ...REQUEST_KINDS.map((kind) => [
          KIND_LABELS[kind],
          ...targets.map((t) => holdCell(t.defaults.hold[kind])),
        ]),
        ...['stream-reader', 'buffered-reader'].map((kind) => [
          KIND_LABELS[kind],
          ...targets.map((t) => readerCell(t.defaults.readers.find((r) => r.kind === kind))),
        ]),
      ],
    ),
  );
  out.push(
    `\n${result.parameters.perKind} connection(s) of each kind at once on one process; watched for ${result.parameters.holdSeconds} s, the clients that do not read for ${result.parameters.readerSeconds} s each.`,
  );

  out.push('\n### With the limits tightened to 2 s (headers), 4 s (request), 1 s (idle)\n');
  const tightRows = [];
  for (const [name, label] of [
    ['limits', 'the limits alone'],
    ['fastCheck', 'and the check every second'],
  ]) {
    for (const kind of REQUEST_KINDS) {
      tightRows.push([
        `${KIND_LABELS[kind]}, ${label}`,
        ...targets.map((t) => holdCell([t.tight[name][kind]])),
      ]);
    }
  }
  for (const [name, label] of [
    ['readers', 'the limits alone'],
    ['readersSocketIdle', 'and a socket timeout of 3 s'],
  ]) {
    for (const kind of ['stream-reader', 'buffered-reader']) {
      tightRows.push([
        `${KIND_LABELS[kind]}, ${label}`,
        ...targets.map((t) => readerCell(t.tight[name].find((r) => r.kind === kind))),
      ]);
    }
  }
  out.push(table(['The client', ...labels], tightRows));

  out.push('\n### How many connections a process holds, and what they cost\n');
  const countRows = [];
  for (const kind of ['slow-headers', 'silent', 'stream-reader', 'buffered-reader']) {
    for (const target of targets) {
      const { runs } = target.counts.find((c) => c.kind === kind);
      const isReader = kind.endsWith('reader');
      const perConnection = runs.map((r) =>
        round(
          ((r.rssWithMb - r.rssBeforeMb) * (isReader ? 1 : 1024)) / Math.max(r.heldByServer, 1),
          1,
        ),
      );
      countRows.push([
        KIND_LABELS[kind],
        target.label,
        `${spread(runs.map((r) => r.heldByServer))} of ${runs[0].wanted}`,
        spread(runs.map((r) => r.rssAtStartMb), ' MB'),
        spread(runs.map((r) => r.rssBeforeMb), ' MB'),
        spread(runs.map((r) => r.rssWithMb), ' MB'),
        spread(perConnection, isReader ? ' MB' : ' kB'),
        spread(runs.map((r) => r.arrayBuffersWithMb), ' MB'),
        spread(runs.map((r) => r.before.medianMs), ' ms'),
        spread(runs.map((r) => r.during.medianMs ?? -1), ' ms'),
        spread(runs.map((r) => r.during.maxMs ?? -1), ' ms'),
        String(runs.reduce((sum, r) => sum + r.during.failed, 0)),
      ]);
    }
  }
  out.push(
    table(
      [
        'The client',
        'Server',
        'Held at once',
        'RSS at the start',
        'RSS before',
        'RSS with them',
        'RSS per connection',
        'in buffers (`arrayBuffers`)',
        '`GET /parts/top` before, median',
        'meanwhile, median',
        'meanwhile, slowest',
        'failed',
      ],
      countRows,
    ),
  );
  out.push(
    `\nMedian of ${result.parameters.runs} run(s), lowest to highest in brackets; each run a fresh process; ${result.parameters.latencyRequests} normal requests one after another, each on a new connection; RSS read with \`ps\`, the buffers from \`process.memoryUsage()\` of the application.`,
  );

  out.push('\n### What the process keeps, after two forced collections\n');
  const keptRows = [];
  for (const kind of ['slow-headers', 'silent', 'stream-reader', 'buffered-reader']) {
    for (const target of targets) {
      const runs = target.counts.find((c) => c.kind === kind).runs.filter((r) => r.retainedRssMb !== undefined);
      if (runs.length === 0) continue;
      keptRows.push([
        KIND_LABELS[kind],
        target.label,
        spread(runs.map((r) => r.rssAfterMb), ' MB'),
        spread(runs.map((r) => r.retainedRssMb), ' MB'),
        spread(runs.map((r) => r.retainedHeapMb), ' MB'),
      ]);
    }
  }
  out.push(table(['The client', 'Server', 'RSS after the clients left', 'RSS after two collections', '`heapUsed` after two collections'], keptRows));
  out.push(
    '\nRead once the clients have left and the catalog was answered: the message `gc` runs `global.gc()` twice in the application (`commands/gc-on-message.cjs`, preloaded with `--expose-gc` on both sides), then the RSS is read with `ps` and the heap from its probe after 1 s.',
  );
  console.log(out.join('\n'));
}

// ---------------------------------------------------------------------------------------------

function versionOf(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
      .version;
  } catch {
    return null;
  }
}

async function main() {
  if (!flag('--no-build')) {
    for (const folder of [path.join(REPO, 'workspaces', 'shared'), 'leyyo', 'nest']) {
      execFileSync('npm', ['run', 'build'], { cwd: path.resolve(TOPIC, folder), stdio: 'ignore' });
    }
  }
  const started = Date.now();
  const date = new Date().toISOString().slice(0, 10);
  const result = {
    topic: 'slow-client',
    date,
    node: process.version,
    platform: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: os.cpus()[0] ? os.cpus()[0].model : 'unknown',
    cpus: os.cpus().length,
    memoryGb: round(os.totalmem() / 1073741824, 0),
    versions: Object.fromEntries(PACKAGES.map((name) => [name, versionOf(name)])),
    parameters: PARAMS,
    targets: [],
  };
  const only = text('--target');
  for (const target of TARGETS.filter((t) => only === undefined || t.key === only)) {
    process.stderr.write(`${target.key}: the defaults\n`);
    const defaults = await measureDefaults(target);
    process.stderr.write(`${target.key}: the tightened limits\n`);
    const tight = await measureTight(target);
    process.stderr.write(`${target.key}: the counts\n`);
    const counts = await measureCounts(target);
    result.targets.push({ key: target.key, label: target.label, defaults, tight, counts });
  }
  result.durationSeconds = Math.round((Date.now() - started) / 1000);
  const folder = path.join(TOPIC, 'results');
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `slow-client-${date}${QUICK ? '-quick' : ''}.json`);
  fs.writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  printTables(result);
  process.stderr.write(
    `\nwritten: ${path.relative(REPO, file)} (${result.durationSeconds} s)\n`,
  );
}

main().catch((error) => {
  for (const child of running) child.kill('SIGKILL');
  console.error(error);
  process.exit(1);
});
