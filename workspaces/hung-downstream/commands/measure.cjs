'use strict';
/*
 * A downstream service that hangs, NestJS next to Leyyo (nvl-58): what the callers of the shop
 * get, what piles up, the memory and the log, while the warehouse accepts every request and
 * holds it for 30 seconds.
 *
 *   node workspaces/hung-downstream/commands/measure.cjs [--quick] [--runs 3] [--no-build]
 *        [--only leyyo-breaker,nest-none] [--rate 20] [--load-s 40]
 *
 * One row is one route of one application (a client with one more protection than the row
 * before it). Every run of a row starts a fresh warehouse (`suite/test/warehouse.main.ts`) and a
 * fresh application from its build (`node dist/<entry>.js`, NODE_ENV=production, the log at the
 * level each framework has by default), ONE application at a time, the rows in turn:
 *
 *   1. warm-up   the warehouse answers; 30 calls to the row's route
 *   2. load      the warehouse hangs; calls arrive at a fixed rate (open loop: a new call does
 *                not wait for the one before it), for `--load-s` seconds
 *   3. drain     no new calls; until every call was answered
 *   4. recovery  the warehouse answers again; one call every 250 ms until the first 200
 *
 * Read every 200 ms: the calls waiting for the shop (counted here), the requests the warehouse
 * holds (its `/control/stats`), the resident memory of the shop's process (`ps -o rss=`). The
 * waits between the tries of one call are the gaps of its arrivals at the warehouse minus the
 * time limit.
 *
 * `--quick` (a 2 s hang, 3 s of load, one run) only proves that the command works; its numbers
 * mean nothing. The real run takes about 30 minutes and wants the machine to itself. Every run is
 * written to `workspaces/hung-downstream/results/hung-downstream-<date>.json`
 * (`-quick` added for a quick run); the README tables are printed as Markdown.
 */
const { execFile, execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const WAREHOUSE = path.join(TOPIC, 'suite', 'test', 'warehouse.main.ts');

const ROWS = [
  { id: 'leyyo-none', side: 'Leyyo', app: 'leyyo', entry: 'main', route: 'none', what: 'no time limit written' },
  { id: 'nest-none', side: 'Nest', app: 'nest', entry: 'main', route: 'none', what: 'no time limit written' },
  { id: 'leyyo-timeout', side: 'Leyyo', app: 'leyyo', entry: 'main', route: 'timeout', what: 'time limit' },
  { id: 'nest-timeout', side: 'Nest', app: 'nest', entry: 'main', route: 'timeout', what: 'time limit' },
  { id: 'leyyo-retry', side: 'Leyyo', app: 'leyyo', entry: 'main', route: 'retry', what: 'time limit, 2 retries' },
  { id: 'nest-retry', side: 'Nest, rxjs by hand', app: 'nest', entry: 'main', route: 'retry', what: 'time limit, 2 retries' },
  { id: 'community-retry', side: 'Nest, axios-retry', app: 'nest', entry: 'community.main', route: 'retry', what: 'time limit, 2 retries' },
  { id: 'leyyo-breaker', side: 'Leyyo', app: 'leyyo', entry: 'main', route: 'breaker', what: 'time limit, 2 retries, circuit breaker' },
  { id: 'community-breaker', side: 'Nest, axios-retry and opossum', app: 'nest', entry: 'community.main', route: 'breaker', what: 'time limit, 2 retries, circuit breaker' },
  { id: 'leyyo-axios-timeout', side: 'Leyyo on axios', app: 'leyyo', entry: 'axios.main', route: 'timeout', what: 'time limit' },
  { id: 'leyyo-axios-retry', side: 'Leyyo on axios', app: 'leyyo', entry: 'axios.main', route: 'retry', what: 'time limit, 2 retries' },
  { id: 'leyyo-axios-breaker', side: 'Leyyo on axios', app: 'leyyo', entry: 'axios.main', route: 'breaker', what: 'time limit, 2 retries, circuit breaker' },
];

const PACKAGES = [
  '@leyyo/core', '@leyyo/server', '@leyyo/server-node', '@leyyo/http', '@leyyo/http-fetch',
  '@leyyo/util-retry', '@leyyo/util-circuit', '@leyyo/common-http', '@leyyo/security',
  '@nestjs/core', '@nestjs/common', '@nestjs/platform-express', '@nestjs/axios', 'express',
  'axios', 'rxjs', 'axios-retry', 'opossum', 'typescript',
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const isQuick = flag('quick');
const params = isQuick
  ? { hangMs: 2000, timeoutMs: 300, retryDelayMs: 100, openMs: 1000, rate: 20, loadS: 3, runs: 1 }
  : { hangMs: 30000, timeoutMs: 2000, retryDelayMs: 200, openMs: 10000, rate: 20, loadS: 40, runs: 3 };
params.rate = Number(option('rate', params.rate));
params.loadS = Number(option('load-s', params.loadS));
params.runs = Number(option('runs', params.runs));
params.warmUpCalls = 30;
params.sampleMs = 200;
const only = option('only', '');
const rows = only === '' ? ROWS : ROWS.filter((r) => only.split(',').includes(r.id));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const agent = new http.Agent({ keepAlive: false, maxSockets: Infinity });

/** A request; resolves with the status (0 when the connection failed) and the time it took. */
const call = (url, method = 'GET') =>
  new Promise((resolve) => {
    const started = process.hrtime.bigint();
    const done = (status, body) =>
      resolve({ status, body, ms: Number(process.hrtime.bigint() - started) / 1e6 });
    const req = http.request(url, { method, agent }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => done(res.statusCode, Buffer.concat(chunks).toString('utf8')));
      res.on('error', () => done(0, ''));
    });
    req.on('error', () => done(0, ''));
    req.end();
  });

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const isListening = (port) =>
  new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

const rssOf = (pid) =>
  new Promise((resolve) => {
    execFile('ps', ['-o', 'rss=', '-p', String(pid)], (error, stdout) => {
      resolve(error ? 0 : Number(stdout.trim()) * 1024);
    });
  });

const stop = (child) =>
  new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill('SIGTERM');
  });

const startWarehouse = () =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [WAREHOUSE], {
      stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, HANG_MS: String(params.hangMs) },
    });
    child.once('error', reject);
    child.stdout.once('data', (chunk) => {
      const url = `http://127.0.0.1:${chunk.toString('utf8').trim()}`;
      const control = async (action, method = 'POST') =>
        JSON.parse((await call(`${url}/control/${action}`, method)).body);
      resolve({ child, url, control, stats: () => control('stats', 'GET') });
    });
  });

const startShop = async (row, warehouseUrl) => {
  const port = await freePort();
  const child = spawn(process.execPath, [`dist/${row.entry}.js`], {
    cwd: path.join(TOPIC, row.app),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NO_COLOR: '1',
      PRJ_PORT: String(port),
      PORT: String(port),
      WAREHOUSE_BASE_URL: warehouseUrl,
      WAREHOUSE_TIMEOUT_MS: String(params.timeoutMs),
      WAREHOUSE_RETRY_DELAY_MS: String(params.retryDelayMs),
      WAREHOUSE_OPEN_MS: String(params.openMs),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const shop = { child, url: `http://127.0.0.1:${port}`, logBytes: 0 };
  const count = (chunk) => {
    shop.logBytes += chunk.length;
  };
  child.stdout.on('data', count);
  child.stderr.on('data', count);
  const deadline = Date.now() + 30000;
  while (!(await isListening(port))) {
    if (child.exitCode !== null || Date.now() > deadline) {
      await stop(child);
      throw new Error(`${row.id} did not start`);
    }
    await sleep(50);
  }
  return shop;
};

const quantile = (sorted, q) =>
  sorted.length === 0 ? null : sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const round = (value, digits = 0) => (value === null ? null : Number(value.toFixed(digits)));
const mb = (bytes) => round(bytes / 1048576, 1);

/** The waits before the second and the third try: the gaps of a call's arrivals minus the time limit. */
const waitsOf = (arrivals) => {
  const second = [];
  const third = [];
  for (const times of Object.values(arrivals)) {
    if (times.length > 1) second.push(times[1] - times[0] - params.timeoutMs);
    if (times.length > 2) third.push(times[2] - times[1] - params.timeoutMs);
  }
  const cut = (list) => {
    const sorted = list.sort((a, b) => a - b);
    return sorted.length === 0
      ? null
      : { count: sorted.length, min: sorted[0], median: quantile(sorted, 0.5), max: sorted.at(-1) };
  };
  return { second: cut(second), third: cut(third) };
};

const runOnce = async (row) => {
  const warehouse = await startWarehouse();
  let shop;
  try {
    await warehouse.control('answer');
    shop = await startShop(row, warehouse.url);
    const target = (name) => `${shop.url}/quotes/${row.route}/${name}`;

    // 1. Warm-up.
    for (let n = 0; n < params.warmUpCalls; n++) await call(target('warm-up'));
    await sleep(500);
    const rssStart = await rssOf(shop.child.pid);
    const logAtStart = shop.logBytes;
    await warehouse.control('hang');
    await warehouse.control('reset');

    // 2. Load, with the samples beside it.
    const answers = [];
    let waiting = 0;
    let peakWaiting = 0;
    let peakHeld = 0;
    let peakRss = rssStart;
    let isSampling = true;
    const samples = [];
    const loadStart = Date.now();
    const sampler = (async () => {
      while (isSampling) {
        const [rss, stats] = await Promise.all([rssOf(shop.child.pid), warehouse.stats()]);
        peakWaiting = Math.max(peakWaiting, waiting);
        peakHeld = Math.max(peakHeld, stats.open);
        peakRss = Math.max(peakRss, rss);
        samples.push({ atMs: Date.now() - loadStart, waiting, held: stats.open, rssMb: mb(rss) });
        await sleep(params.sampleMs);
      }
    })();
    const calls = params.rate * params.loadS;
    const intervalMs = 1000 / params.rate;
    const pending = [];
    for (let n = 0; n < calls; n++) {
      const dueIn = loadStart + n * intervalMs - Date.now();
      if (dueIn > 0) await sleep(dueIn);
      waiting++;
      peakWaiting = Math.max(peakWaiting, waiting);
      const sentAt = Date.now() - loadStart;
      pending.push(
        call(target(`m-${n}`)).then((answer) => {
          waiting--;
          answers.push({ sentAt, status: answer.status, ms: answer.ms });
        }),
      );
    }
    const loadEnd = Date.now();

    // 3. Drain.
    await Promise.all(pending);
    const drainMs = Date.now() - loadEnd;
    const rssAfterLoad = await rssOf(shop.child.pid);
    const logBytes = shop.logBytes - logAtStart;
    // The requests a caller gave up on may still be held at the warehouse.
    const heldAfterDrain = (await warehouse.stats()).open;
    const settleBy = Date.now() + params.hangMs + 5000;
    let stats = await warehouse.stats();
    while (stats.open > 0 && Date.now() < settleBy) {
      await sleep(200);
      stats = await warehouse.stats();
    }
    isSampling = false;
    await sampler;

    // 4. Recovery.
    await warehouse.control('answer');
    const backAt = Date.now();
    const recoverBy = backAt + params.openMs * 2 + 5000;
    let recoveryMs = null;
    let recoveryCalls = 0;
    while (Date.now() < recoverBy) {
      recoveryCalls++;
      const answer = await call(target('back'));
      if (answer.status === 200) {
        recoveryMs = Date.now() - backAt;
        break;
      }
      await sleep(250);
    }
    await sleep(1000);
    const rssEnd = await rssOf(shop.child.pid);

    const statuses = {};
    for (const a of answers) statuses[a.status] = (statuses[a.status] ?? 0) + 1;
    const times = answers.map((a) => a.ms).sort((a, b) => a - b);
    // The first answer that came faster than half the time limit: a call that was not sent on.
    const fast = answers
      .filter((a) => a.status !== 200 && a.ms < params.timeoutMs / 2)
      .sort((a, b) => a.sentAt - b.sentAt)[0];
    return {
      calls,
      statuses,
      latencyMs: {
        median: round(quantile(times, 0.5)),
        p95: round(quantile(times, 0.95)),
        max: round(times.at(-1) ?? null),
      },
      peakWaiting,
      peakHeld,
      heldAfterDrain,
      warehouseRequests: stats.gets + stats.posts,
      requestsPerCall: round((stats.gets + stats.posts) / calls, 2),
      canceled: stats.canceled,
      answeredLate: stats.answered,
      drainMs,
      firstFastFailureAtMs: fast === undefined ? null : fast.sentAt,
      recoveryMs,
      recoveryCalls,
      rssStartMb: mb(rssStart),
      rssPeakMb: mb(peakRss),
      rssAfterLoadMb: mb(rssAfterLoad),
      rssEndMb: mb(rssEnd),
      logBytes,
      logBytesPerCall: round(logBytes / calls),
      waitsMs: waitsOf(stats.arrivals),
      samples,
    };
  } finally {
    if (shop !== undefined) await stop(shop.child);
    await stop(warehouse.child);
  }
};

const versionOf = (name) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
      .version;
  } catch {
    return null;
  }
};

/** The median of a value over the runs, with its lowest and highest when they differ. */
const spread = (runs, read, none = 'none') => {
  const values = runs.map(read).filter((v) => v !== null && v !== undefined);
  if (values.length === 0) return none;
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted[Math.floor((sorted.length - 1) / 2)];
  const range = sorted[0] === sorted.at(-1) ? '' : ` (${sorted[0]} to ${sorted.at(-1)})`;
  return `${median}${range}`;
};

const statusesOf = (runs) => {
  const codes = [...new Set(runs.flatMap((r) => Object.keys(r.statuses)))].sort();
  return codes.map((code) => `${code}: ${spread(runs, (r) => r.statuses[code] ?? 0)}`).join(', ');
};

const waitCell = (runs, which) => {
  const cut = runs.map((r) => r.waitsMs[which]).filter((w) => w !== null);
  if (cut.length === 0) return 'no such try';
  const min = Math.min(...cut.map((w) => w.min));
  const max = Math.max(...cut.map((w) => w.max));
  const medians = cut.map((w) => w.median).sort((a, b) => a - b);
  return `${min} to ${max}, median ${medians[Math.floor((medians.length - 1) / 2)]}`;
};

const table = (head, lines) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`]
    .concat(lines.map((cells) => `| ${cells.join(' | ')} |`))
    .join('\n');

const print = (results) => {
  const name = (r) => [r.what, r.side];
  const out = [];
  out.push(
    `Parameters: the warehouse holds a request ${params.hangMs / 1000} s; ${params.rate} calls a second for ${params.loadS} s (${params.rate * params.loadS} calls a run); time limit ${params.timeoutMs} ms a try; retry delay ${params.retryDelayMs} ms; circuit open ${params.openMs / 1000} s; ${params.runs} run(s) a row. A cell is the median of the runs, with the lowest and highest in brackets when they differ.`,
  );
  out.push('\n### What the callers of the shop get\n');
  out.push(
    table(
      ['Protection', 'Row', 'Answers by status', 'Median wait (ms)', '95th percentile (ms)', 'Longest (ms)'],
      results.map((r) => [
        ...name(r),
        statusesOf(r.runs),
        spread(r.runs, (x) => x.latencyMs.median),
        spread(r.runs, (x) => x.latencyMs.p95),
        spread(r.runs, (x) => x.latencyMs.max),
      ]),
    ),
  );
  out.push('\n### What piles up\n');
  out.push(
    table(
      ['Protection', 'Row', 'Most calls waiting in the shop', 'Most requests held at the warehouse', 'Requests at the warehouse per call', 'Canceled by the shop', 'Answered by the warehouse after the hang', 'Still held when the last caller had its answer'],
      results.map((r) => [
        ...name(r),
        spread(r.runs, (x) => x.peakWaiting),
        spread(r.runs, (x) => x.peakHeld),
        spread(r.runs, (x) => x.requestsPerCall),
        spread(r.runs, (x) => x.canceled),
        spread(r.runs, (x) => x.answeredLate),
        spread(r.runs, (x) => x.heldAfterDrain),
      ]),
    ),
  );
  out.push('\n### Memory and log of the shop\n');
  out.push(
    table(
      ['Protection', 'Row', 'RSS before the load (MiB)', 'Highest RSS (MiB)', 'RSS after the recovery (MiB)', 'Log written per call (bytes)'],
      results.map((r) => [
        ...name(r),
        spread(r.runs, (x) => x.rssStartMb),
        spread(r.runs, (x) => x.rssPeakMb),
        spread(r.runs, (x) => x.rssEndMb),
        spread(r.runs, (x) => x.logBytesPerCall),
      ]),
    ),
  );
  out.push('\n### Failing fast and coming back\n');
  out.push(
    table(
      ['Protection', 'Row', 'First call refused without being sent (ms after the load began)', 'First 200 after the warehouse answers again (ms)', 'Time until the last caller had its answer after the load ended (ms)'],
      results.map((r) => [
        ...name(r),
        spread(r.runs, (x) => x.firstFastFailureAtMs),
        spread(r.runs, (x) => x.recoveryMs, 'no 200'),
        spread(r.runs, (x) => x.drainMs),
      ]),
    ),
  );
  out.push('\n### The waits between the tries (jitter)\n');
  out.push(
    table(
      ['Protection', 'Row', 'Wait before the second try (ms)', 'Wait before the third try (ms)'],
      results
        .filter((r) => r.runs.some((x) => x.waitsMs.second !== null))
        .map((r) => [...name(r), waitCell(r.runs, 'second'), waitCell(r.runs, 'third')]),
    ),
  );
  process.stdout.write(`${out.join('\n')}\n`);
};

const main = async () => {
  if (!flag('no-build')) {
    for (const folder of [path.join(REPO, 'workspaces', 'shared'), path.join(TOPIC, 'leyyo'), path.join(TOPIC, 'nest')]) {
      execFileSync('npm', ['run', 'build'], { cwd: folder, stdio: ['ignore', 'ignore', 'inherit'] });
    }
  }
  const results = rows.map((row) => ({ ...row, runs: [] }));
  for (let run = 1; run <= params.runs; run++) {
    for (const result of results) {
      process.stderr.write(`run ${run}/${params.runs} ${result.id}\n`);
      result.runs.push(await runOnce(result));
    }
  }
  const date = new Date().toISOString().slice(0, 10);
  const file = path.join(TOPIC, 'results', `hung-downstream-${date}${isQuick ? '-quick' : ''}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `${JSON.stringify(
      {
        topic: 'hung-downstream',
        date,
        isQuick,
        node: process.version,
        platform: `${os.platform()} ${os.release()} ${os.arch()}`,
        cpu: os.cpus()[0]?.model ?? 'unknown',
        cpus: os.cpus().length,
        memoryGb: Math.round(os.totalmem() / 2 ** 30),
        versions: Object.fromEntries(PACKAGES.map((p) => [p, versionOf(p)])),
        parameters: params,
        rows: results,
      },
      null,
      1,
    )}\n`,
  );
  print(results);
  process.stderr.write(`written: workspaces/hung-downstream/results/${path.basename(file)}\n`);
};

main().catch((error) => {
  process.stderr.write(`${error.stack ?? String(error)}\n`);
  process.exitCode = 1;
});
