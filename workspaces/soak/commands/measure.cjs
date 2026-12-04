'use strict';
/*
 * A soak test, NestJS next to Leyyo: the same small shop API under a steady request mix at a
 * fixed rate, one application at a time, its RSS (`ps`) and its heap (`GET /probe/memory`, no
 * forced collection) sampled from outside every few seconds.
 *
 *   node workspaces/soak/commands/measure.cjs [--minutes 60] [--quick] [--rows plain|equipped|all|a,b]
 *        [--rate 250] [--sample-seconds 5] [--callers 20000] [--runs 1] [--no-build] [--suffix x]
 *
 * `--quick` runs about 20 s per row, to see that the command works. The default is 60 minutes per
 * row for the three plain rows (Leyyo, NestJS on Express, NestJS on Fastify): about 3 h 5 min.
 * `--rows all` adds the two equipped rows (rate limit and metrics): about 5 h 8 min.
 * `--rows nest-raw-label` is the mistake row, on its own. Nothing else should run beside it.
 *
 * It writes `results/soak-<date>[-suffix].json` (every sample of every run) and prints the tables
 * of the README as Markdown.
 */
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const TOPIC = path.join(__dirname, '..');
const ROOT = path.join(TOPIC, '..', '..');
const TOKEN = 'Foobar123!!';
const MIB = 1024 * 1024;

/** The rows; each is one built entry point, started alone. */
const ROWS = [
  {
    name: 'leyyo',
    group: 'plain',
    label: 'Leyyo',
    folder: 'leyyo',
    entry: 'dist/main.js',
    env: {},
  },
  {
    name: 'nest',
    group: 'plain',
    label: 'NestJS, as documented (Express)',
    folder: 'nest',
    entry: 'dist/main.js',
    env: {},
  },
  {
    name: 'nest-fastify',
    group: 'plain',
    label: 'NestJS on Fastify',
    folder: 'nest',
    entry: 'dist/fastify.main.js',
    env: {},
  },
  {
    name: 'leyyo-equipped',
    group: 'equipped',
    label: 'Leyyo, with the rate limit and the metrics',
    folder: 'leyyo',
    entry: 'dist/equipped.main.js',
    env: { INFRA_METRICS_TOKEN: TOKEN, CALLER_IP_TRUSTED_PROXIES: '127.0.0.1' },
    metrics: { path: '/infra/metrics', headers: { Authorization: `Bearer ${TOKEN}` } },
  },
  {
    name: 'nest-equipped',
    group: 'equipped',
    label: 'NestJS (Express), with the throttler and the written metrics',
    folder: 'nest',
    entry: 'dist/equipped.main.js',
    env: { TRUST_PROXY: 'loopback' },
    metrics: { path: '/metrics', headers: {} },
  },
  {
    name: 'nest-raw-label',
    group: 'mistake',
    label: 'NestJS (Express), the address as the metrics label (a mistake)',
    folder: 'nest',
    entry: 'dist/raw-label.main.js',
    env: {},
    metrics: { path: '/metrics', headers: {} },
  },
];

/** The packages whose versions go into the results file, looked up from each application. */
const PACKAGES = {
  leyyo: [
    '@leyyo/core',
    '@leyyo/server',
    '@leyyo/server-node',
    '@leyyo/common-http',
    '@leyyo/security',
    '@leyyo/app-infra',
    '@leyyo/caller-ip',
    '@leyyo/caller-limit',
    'rate-limiter-flexible',
    'geoip-lite',
    '@prometheus-io/client',
  ],
  nest: [
    '@nestjs/core',
    '@nestjs/common',
    '@nestjs/platform-express',
    'express',
    '@nestjs/platform-fastify',
    'fastify',
    '@nestjs/throttler',
    '@willsoto/nestjs-prometheus',
    '@prometheus-io/client',
    'class-validator',
    'class-transformer',
  ],
};

/**
 * The request mix, 20 requests that repeat: 10 lists, 5 reads, 2 writes, a bike the shop does not
 * have, a path no route takes, a write that breaks the rules. `n` is the number of the request,
 * so every unknown bike, made-up path and written bike is a different one.
 */
const KINDS = [
  ...Array(10).fill('list'),
  ...Array(5).fill('read'),
  'write',
  'write',
  'unknown-bike',
  'no-route',
  'refused-write',
];
const EXPECTED = {
  list: [200],
  read: [200],
  write: [201],
  'unknown-bike': [404],
  'no-route': [404],
  'refused-write': [400, 422],
};
const requestOf = (kind, n) => {
  switch (kind) {
    case 'list':
      return { method: 'GET', path: `/bikes?limit=20&offset=${(n % 10) * 20}` };
    case 'read':
      return { method: 'GET', path: `/bikes/${(n % 200) + 1}` };
    case 'write':
      return {
        method: 'POST',
        path: '/bikes',
        body: JSON.stringify({ name: `Rondine ${n}`, category: 'road', priceCents: 100_000 + (n % 1000) }),
      };
    case 'unknown-bike':
      return { method: 'GET', path: `/bikes/${1_000_000_000 + n}` };
    case 'no-route':
      return { method: 'GET', path: `/nope/${n}` };
    default:
      return {
        method: 'POST',
        path: '/bikes',
        body: JSON.stringify({ name: '', category: 'road', priceCents: `abc-${n}` }),
      };
  }
};
/** The caller of request `n`: one of `callers` addresses, written by the proxy the load stands for. */
const callerOf = (n, callers) => {
  const c = n % callers;
  return `10.${(c >> 16) & 255}.${(c >> 8) & 255}.${c & 255}`;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const round = (value, digits = 1) => Number(value.toFixed(digits));
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const isQuick = flag('quick');
const params = {
  isQuick,
  minutes: Number(option('minutes', isQuick ? 1 / 3 : 60)),
  ratePerSecond: Number(option('rate', 250)),
  sampleSeconds: Number(option('sample-seconds', isQuick ? 1 : 5)),
  warmupSeconds: isQuick ? 3 : 30,
  settleSeconds: isQuick ? 4 : 60,
  scrapeSeconds: isQuick ? 5 : 15,
  callers: Number(option('callers', 20_000)),
  runs: Number(option('runs', 1)),
  rows: option('rows', 'plain'),
};
const rows = ROWS.filter(
  (r) =>
    (params.rows === 'all' && r.group !== 'mistake') ||
    params.rows === r.group ||
    params.rows.split(',').includes(r.name),
);
if (rows.length === 0 || !(params.minutes > 0) || !(params.ratePerSecond > 0)) {
  console.error(`Nothing to run: --rows ${params.rows}, --minutes ${params.minutes}`);
  process.exit(2);
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/** One request over an agent; resolves with the status and the body, rejects on a socket error. */
const call = (agent, port, request, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      {
        agent,
        host: '127.0.0.1',
        port,
        method: request.method,
        path: request.path,
        headers: {
          ...headers,
          ...(request.body === undefined
            ? {}
            : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(request.body) }),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
        res.on('error', reject);
      },
    );
    req.setTimeout(30_000, () => req.destroy(new Error('no answer in 30 s')));
    req.on('error', reject);
    req.end(request.body);
  });

/** The running application of a row. */
let current;
const stopApp = async (app) => {
  if (app.child.exitCode !== null || app.child.signalCode !== null) {
    return;
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => app.child.kill('SIGKILL'), 30_000);
    app.child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    app.child.kill('SIGTERM');
  });
};
const startApp = async (row) => {
  const port = await freePort();
  const child = spawn(process.execPath, [row.entry], {
    cwd: path.join(TOPIC, row.folder),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NO_COLOR: '1',
      PRJ_PORT: String(port),
      PORT: String(port),
      ...row.env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const app = { child, port, pid: child.pid, logBytes: 0, logLines: 0, tail: '' };
  const collect = (chunk) => {
    app.logBytes += chunk.length;
    const text = chunk.toString('utf8');
    app.logLines += text.split('\n').length - 1;
    app.tail = (app.tail + text).slice(-2000);
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  current = app;
  const probe = new http.Agent({ keepAlive: true });
  const deadline = Date.now() + 30_000;
  for (;;) {
    try {
      await call(probe, port, { method: 'GET', path: '/probe/memory' });
      break;
    } catch {
      if (child.exitCode !== null || Date.now() > deadline) {
        await stopApp(app);
        throw new Error(`${row.name} did not start:\n${app.tail}`);
      }
      await sleep(100);
    }
  }
  app.probe = probe;
  return app;
};

/** The RSS of a process as `ps` reports it, in KiB. */
const rssOf = async (pid) => {
  const { stdout } = await run('ps', ['-o', 'rss=', '-p', String(pid)]);
  return Number(stdout.trim());
};

/** Latency histogram: 0.1 ms buckets up to 2 s, the rest in the last one. */
const BUCKETS = 20_000;
const percentile = (histogram, share) => {
  let total = 0;
  for (const count of histogram) {
    total += count;
  }
  if (total === 0) {
    return null;
  }
  let seen = 0;
  for (let index = 0; index < BUCKETS; index += 1) {
    seen += histogram[index];
    if (seen >= total * share) {
      return round((index + 1) / 10, 1);
    }
  }
  return null;
};

/**
 * Sends the mix at the rate for `seconds`; open loop: what is due is sent whether the earlier
 * answers came or not, up to 5,000 requests in flight (the rest is counted as not sent).
 */
const load = (app, row, seconds, firstNumber, onTick) =>
  new Promise((resolve) => {
    const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });
    const stats = {
      sent: 0,
      answered: 0,
      failed: 0,
      notSent: 0,
      byKind: {},
      unexpected: [],
      errors: [],
      tenths: Array.from({ length: 10 }, () => new Uint32Array(BUCKETS)),
    };
    let inFlight = 0;
    let due = 0;
    const startedAt = performance.now();
    const send = (n) => {
      const kind = KINDS[n % KINDS.length];
      const request = requestOf(kind, n);
      const sentAt = performance.now();
      inFlight += 1;
      stats.sent += 1;
      call(agent, app.port, request, {
        'Correlation-Id': `soak-${row.name}-${n}`,
        'X-Forwarded-For': callerOf(n, params.callers),
      })
        .then(({ status, body }) => {
          stats.answered += 1;
          const ms = performance.now() - sentAt;
          const tenth = Math.min(9, Math.floor(((sentAt - startedAt) / (seconds * 1000)) * 10));
          stats.tenths[tenth][Math.min(BUCKETS - 1, Math.floor(ms * 10))] += 1;
          const counts = (stats.byKind[kind] ??= {});
          counts[status] = (counts[status] ?? 0) + 1;
          if (!EXPECTED[kind].includes(status) && stats.unexpected.length < 5) {
            stats.unexpected.push({ kind, status, body: body.toString('utf8').slice(0, 300) });
          }
        })
        .catch((error) => {
          stats.failed += 1;
          if (stats.errors.length < 5) {
            stats.errors.push(String(error.message));
          }
        })
        .finally(() => {
          inFlight -= 1;
        });
    };
    const timer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const target = Math.floor((Math.min(elapsed, seconds * 1000) / 1000) * params.ratePerSecond);
      while (due < target) {
        if (inFlight < 5_000) {
          send(firstNumber + due);
        } else {
          stats.notSent += 1;
        }
        due += 1;
      }
      onTick?.(elapsed / 1000, stats, inFlight);
      if (elapsed >= seconds * 1000) {
        clearInterval(timer);
        const finish = async () => {
          const deadline = Date.now() + 35_000;
          while (inFlight > 0 && Date.now() < deadline) {
            await sleep(20);
          }
          agent.destroy();
          resolve({ ...stats, nextNumber: firstNumber + due });
        };
        void finish();
      }
    }, 10);
  });

/** Least squares slope of `y` over `t`. */
const slopeOf = (points) => {
  if (points.length < 2) {
    return null;
  }
  const meanT = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const meanY = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  let over = 0;
  let under = 0;
  for (const [t, y] of points) {
    over += (t - meanT) * (y - meanY);
    under += (t - meanT) ** 2;
  }
  return under === 0 ? null : over / under;
};

/** What the tables read of one run: the values at the start, half and end, and the slopes. */
const summarize = (samples, seconds) => {
  const loaded = samples.filter((s) => s.phase === 'load');
  const settled = samples.filter((s) => s.phase === 'settle');
  const half = seconds / 2;
  const mib = (bytes) => round(bytes / MIB, 1);
  const perHour = (list, of) => {
    const slope = slopeOf(list.map((s) => [s.t / 3600, of(s) / MIB]));
    return slope === null ? null : round(slope, 2);
  };
  const first = loaded[0];
  const last = loaded.at(-1);
  const middle = loaded.reduce((best, s) => (Math.abs(s.t - half) < Math.abs(best.t - half) ? s : best), first);
  const firstHalf = loaded.filter((s) => s.t <= half);
  const secondHalf = loaded.filter((s) => s.t > half);
  // The floor of the heap: the lowest `heapUsed` of each of 30 windows, what stays after the
  // collections the process ran by itself.
  const windowSeconds = seconds / 30;
  const floors = [];
  for (let index = 0; index < 30; index += 1) {
    const inWindow = loaded.filter((s) => s.t >= index * windowSeconds && s.t < (index + 1) * windowSeconds);
    if (inWindow.length > 0) {
      const lowest = inWindow.reduce((best, s) => (s.heapUsed < best.heapUsed ? s : best));
      floors.push({ t: lowest.t, heapUsed: lowest.heapUsed });
    }
  }
  const rss = (s) => s.rssKb * 1024;
  const end = settled.at(-1) ?? last;
  return {
    rssMib: {
      start: mib(rss(first)),
      half: mib(rss(middle)),
      end: mib(rss(last)),
      max: mib(Math.max(...loaded.map(rss))),
      afterSettle: mib(rss(end)),
      slopeFirstHalfPerHour: perHour(firstHalf, rss),
      slopeSecondHalfPerHour: perHour(secondHalf, rss),
    },
    heapUsedMib: {
      start: mib(first.heapUsed),
      end: mib(last.heapUsed),
      afterSettle: mib(end.heapUsed),
      floorFirst: mib(floors[0].heapUsed),
      floorLast: mib(floors.at(-1).heapUsed),
      floorSlopeFirstHalfPerHour: perHour(
        floors.filter((f) => f.t <= half),
        (f) => f.heapUsed,
      ),
      floorSlopeSecondHalfPerHour: perHour(
        floors.filter((f) => f.t > half),
        (f) => f.heapUsed,
      ),
    },
    heapTotalMib: {
      start: mib(first.heapTotal),
      end: mib(last.heapTotal),
      max: mib(Math.max(...loaded.map((s) => s.heapTotal))),
    },
    // `external` of Node.js holds the array buffers too.
    externalMib: { start: mib(first.external), end: mib(last.external) },
    // What neither the heap nor the buffers explain: the binary, the stacks, native allocations
    // and pages the allocators have not given back.
    restOfRssMib: {
      start: mib(rss(first) - first.heapTotal - first.external),
      end: mib(rss(last) - last.heapTotal - last.external),
    },
  };
};

/** One run of one row: start, warm up, load and sample, settle, stop. */
const runRow = async (row) => {
  const app = await startApp(row);
  try {
    const seconds = params.minutes * 60;
    const samples = [];
    const scrapes = [];
    const sample = async (t, phase, stats, inFlight) => {
      const [rssKb, memory] = await Promise.all([
        rssOf(app.pid),
        call(app.probe, app.port, { method: 'GET', path: '/probe/memory' }),
      ]);
      const { heapUsed, heapTotal, external, arrayBuffers } = JSON.parse(memory.body.toString('utf8'));
      samples.push({
        t: round(t, 1),
        phase,
        rssKb,
        heapUsed,
        heapTotal,
        external,
        arrayBuffers,
        ...(stats === undefined ? {} : { sent: stats.sent, answered: stats.answered, inFlight }),
      });
    };
    const scrape = async (t) => {
      const { status, body } = await call(app.probe, app.port, { method: 'GET', path: row.metrics.path }, row.metrics.headers);
      const lines = body.toString('utf8').split('\n');
      const series = lines.filter((line) => line !== '' && !line.startsWith('#'));
      scrapes.push({
        t: round(t, 1),
        status,
        bytes: body.length,
        series: series.length,
        httpSeries: series.filter((line) => line.startsWith('http_server_')).length,
      });
    };
    const warm = await load(app, row, params.warmupSeconds, 0);
    let nextSample = 0;
    let nextScrape = 0;
    let isBusy = false;
    const stats = await load(app, row, seconds, warm.nextNumber, (t, now, inFlight) => {
      if (isBusy || t < nextSample) {
        return;
      }
      isBusy = true;
      nextSample += params.sampleSeconds;
      const jobs = [sample(Math.min(t, seconds), 'load', now, inFlight)];
      if (row.metrics !== undefined && t >= nextScrape) {
        nextScrape += params.scrapeSeconds;
        jobs.push(scrape(t));
      }
      Promise.all(jobs)
        .catch((error) => {
          console.error(`sample failed: ${error.message}`);
        })
        .finally(() => {
          isBusy = false;
        });
    });
    const logAfterLoad = { bytes: app.logBytes, lines: app.logLines };
    for (let waited = 0; waited < params.settleSeconds; waited += params.sampleSeconds) {
      await sleep(params.sampleSeconds * 1000);
      await sample(seconds + waited + params.sampleSeconds, 'settle');
    }
    if (row.metrics !== undefined) {
      await scrape(seconds + params.settleSeconds);
    }
    const tenth = (index) => ({ p50: percentile(stats.tenths[index], 0.5), p99: percentile(stats.tenths[index], 0.99) });
    return {
      requests: {
        warmup: warm.answered,
        sent: stats.sent,
        answered: stats.answered,
        failed: stats.failed,
        notSent: stats.notSent,
        byKind: stats.byKind,
      },
      unexpected: [...warm.unexpected, ...stats.unexpected].slice(0, 5),
      errors: [...warm.errors, ...stats.errors].slice(0, 5),
      latencyMs: { firstTenth: tenth(0), lastTenth: tenth(9) },
      log: logAfterLoad,
      scrapes,
      samples,
      summary: summarize(samples, seconds),
    };
  } finally {
    app.probe.destroy();
    await stopApp(app);
    current = undefined;
  }
};

const versionOf = (folder, name) => {
  for (const base of [path.join(TOPIC, folder), ROOT]) {
    try {
      const file = path.join(base, 'node_modules', ...name.split('/'), 'package.json');
      return JSON.parse(fs.readFileSync(file, 'utf8')).version;
    } catch {
      // Not in this folder; the next one.
    }
  }
  return null;
};

/** A cell of several runs: the median, with the lowest and highest when there is more than one. */
const cell = (runs, of, unit = '') => {
  const values = runs.map(of).filter((v) => v !== null && v !== undefined);
  if (values.length === 0) {
    return '–';
  }
  const mid = round(median(values), 2);
  return values.length === 1
    ? `${mid}${unit}`
    : `${mid}${unit} (${round(Math.min(...values), 2)} to ${round(Math.max(...values), 2)})`;
};
const table = (head, lines) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...lines.map((l) => `| ${l.join(' | ')} |`)].join('\n');
const plus = (value) => `${value > 0 ? '+' : ''}${round(value, 2)}`;
const signed = (runs, of) => {
  const values = runs.map(of).filter((v) => v !== null && v !== undefined);
  if (values.length === 0) {
    return '–';
  }
  const mid = plus(median(values));
  return values.length === 1 ? mid : `${mid} (${plus(Math.min(...values))} to ${plus(Math.max(...values))})`;
};
const statuses = (run, kind) =>
  Object.entries(run.requests.byKind[kind] ?? {})
    .map(([status, count]) => `${status} × ${count.toLocaleString('en-US')}`)
    .join(', ') || '–';

const print = (results) => {
  const minutes = round(params.minutes, 2);
  const out = [];
  out.push(
    `Measured ${results.date} on ${results.platform} ${results.arch}, ${results.cpu} (${results.cpus} cores), Node.js ${results.node}: ` +
      `${minutes} minutes per row at ${params.ratePerSecond} requests a second after ${params.warmupSeconds} s of warm-up, ` +
      `a sample every ${params.sampleSeconds} s, ${params.settleSeconds} s without load at the end, ${params.runs} run${params.runs === 1 ? '' : 's'} per row` +
      `${params.runs === 1 ? '' : ' (the median, with the lowest and the highest)'}${isQuick ? '; a `--quick` run, not a result' : ''}.`,
  );
  out.push('', '### Does the RSS grow?', '');
  out.push(
    table(
      ['Row', 'RSS at the start', 'at half time', 'at the end', 'highest', 'Slope, first half', 'Slope, second half', 'After the idle time'],
      results.rows.map((r) => [
        r.label,
        cell(r.runs, (x) => x.summary.rssMib.start, ' MiB'),
        cell(r.runs, (x) => x.summary.rssMib.half, ' MiB'),
        cell(r.runs, (x) => x.summary.rssMib.end, ' MiB'),
        cell(r.runs, (x) => x.summary.rssMib.max, ' MiB'),
        `${signed(r.runs, (x) => x.summary.rssMib.slopeFirstHalfPerHour)} MiB/h`,
        `${signed(r.runs, (x) => x.summary.rssMib.slopeSecondHalfPerHour)} MiB/h`,
        cell(r.runs, (x) => x.summary.rssMib.afterSettle, ' MiB'),
      ]),
    ),
  );
  out.push('', '### The heap', '');
  out.push(
    table(
      [
        'Row',
        '`heapUsed` at the start',
        'at the end',
        'Floor, first window',
        'Floor, last window',
        'Floor slope, first half',
        'Floor slope, second half',
        '`heapTotal` start, highest, end',
        '`external` start to end',
        'RSS less `heapTotal` and `external`, start to end',
      ],
      results.rows.map((r) => [
        r.label,
        cell(r.runs, (x) => x.summary.heapUsedMib.start, ' MiB'),
        cell(r.runs, (x) => x.summary.heapUsedMib.end, ' MiB'),
        cell(r.runs, (x) => x.summary.heapUsedMib.floorFirst, ' MiB'),
        cell(r.runs, (x) => x.summary.heapUsedMib.floorLast, ' MiB'),
        `${signed(r.runs, (x) => x.summary.heapUsedMib.floorSlopeFirstHalfPerHour)} MiB/h`,
        `${signed(r.runs, (x) => x.summary.heapUsedMib.floorSlopeSecondHalfPerHour)} MiB/h`,
        `${cell(r.runs, (x) => x.summary.heapTotalMib.start)}, ${cell(r.runs, (x) => x.summary.heapTotalMib.max)}, ${cell(r.runs, (x) => x.summary.heapTotalMib.end, ' MiB')}`,
        `${cell(r.runs, (x) => x.summary.externalMib.start)} to ${cell(r.runs, (x) => x.summary.externalMib.end, ' MiB')}`,
        `${cell(r.runs, (x) => x.summary.restOfRssMib.start)} to ${cell(r.runs, (x) => x.summary.restOfRssMib.end, ' MiB')}`,
      ]),
    ),
  );
  out.push('', '### The load each row took', '');
  out.push(
    table(
      ['Row', 'Sent', 'Answered', 'Failed', 'Not sent', 'Unexpected status', 'p50 / p99, first tenth', 'p50 / p99, last tenth', 'Lines logged, start to end of load'],
      results.rows.map((r) => [
        r.label,
        cell(r.runs, (x) => x.requests.sent),
        cell(r.runs, (x) => x.requests.answered),
        cell(r.runs, (x) => x.requests.failed),
        cell(r.runs, (x) => x.requests.notSent),
        r.runs.every((x) => x.unexpected.length === 0) ? 'none' : 'yes: see `unexpected` in the results file',
        `${cell(r.runs, (x) => x.latencyMs.firstTenth.p50)} / ${cell(r.runs, (x) => x.latencyMs.firstTenth.p99, ' ms')}`,
        `${cell(r.runs, (x) => x.latencyMs.lastTenth.p50)} / ${cell(r.runs, (x) => x.latencyMs.lastTenth.p99, ' ms')}`,
        cell(r.runs, (x) => x.log.lines),
      ]),
    ),
  );
  out.push('', 'The statuses of the first run, per kind of request:', '');
  out.push(
    table(
      ['Row', 'list', 'read', 'write', 'unknown bike', 'no route', 'refused write'],
      results.rows.map((r) => [r.label, ...['list', 'read', 'write', 'unknown-bike', 'no-route', 'refused-write'].map((k) => statuses(r.runs[0], k))]),
    ),
  );
  const equipped = results.rows.filter((r) => r.runs[0].scrapes.length > 0);
  if (equipped.length > 0) {
    out.push('', '### What a scrape holds, first to last', '');
    out.push(
      table(
        ['Row', 'Scrapes', 'Series, first scrape', 'Series, last scrape', '`http_server_*` series, first', 'last', 'Bytes of a scrape, first', 'last'],
        equipped.map((r) => [
          r.label,
          cell(r.runs, (x) => x.scrapes.length),
          cell(r.runs, (x) => x.scrapes[0].series),
          cell(r.runs, (x) => x.scrapes.at(-1).series),
          cell(r.runs, (x) => x.scrapes[0].httpSeries),
          cell(r.runs, (x) => x.scrapes.at(-1).httpSeries),
          cell(r.runs, (x) => x.scrapes[0].bytes),
          cell(r.runs, (x) => x.scrapes.at(-1).bytes),
        ]),
      ),
    );
  }
  console.log(out.join('\n'));
};

const main = async () => {
  if (!flag('no-build')) {
    await run('npm', ['run', 'build'], { cwd: path.join(ROOT, 'workspaces', 'shared') });
    await run('npm', ['run', 'build'], { cwd: path.join(TOPIC, 'leyyo') });
    await run('npm', ['run', 'build'], { cwd: path.join(TOPIC, 'nest') });
  }
  const date = new Date().toISOString().slice(0, 10);
  const results = {
    topic: 'soak',
    date,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.cpus().length,
    memoryGib: round(os.totalmem() / 1024 ** 3, 0),
    versions: Object.fromEntries(
      Object.entries(PACKAGES).map(([folder, names]) => [folder, Object.fromEntries(names.map((n) => [n, versionOf(folder, n)]))]),
    ),
    params,
    mix: KINDS,
    rows: rows.map((r) => ({ name: r.name, label: r.label, entry: `${r.folder}/${r.entry}`, env: Object.keys(r.env), runs: [] })),
  };
  const perRow = params.warmupSeconds + params.minutes * 60 + params.settleSeconds;
  console.error(
    `${rows.length} row(s) × ${params.runs} run(s), about ${round((perRow * rows.length * params.runs) / 60, 1)} minutes in all`,
  );
  for (let index = 0; index < params.runs; index += 1) {
    for (const row of rows) {
      console.error(`${new Date().toISOString().slice(11, 19)} ${row.name}, run ${index + 1}`);
      results.rows.find((r) => r.name === row.name).runs.push(await runRow(row));
    }
  }
  const suffix = option('suffix', isQuick ? 'quick' : undefined);
  const file = path.join(TOPIC, 'results', `soak-${date}${suffix === undefined ? '' : `-${suffix}`}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(results, null, 1)}\n`);
  print(results);
  console.error(`written: ${path.relative(ROOT, file)}`);
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    current?.child.kill('SIGKILL');
    process.exit(130);
  });
}
main().catch((error) => {
  current?.child.kill('SIGKILL');
  console.error(error);
  process.exit(1);
});
