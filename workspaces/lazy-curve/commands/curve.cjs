'use strict';
/*
 * Where lazy loading pays, NestJS next to Leyyo: twenty feature areas and four scheduled jobs,
 * called slowly, as a process meets them over its life.
 *
 *   node workspaces/lazy-curve/commands/curve.cjs [--runs 20] [--no-build]
 *        [--only steps,week,jobs,isolated] [--timing-only] [--suffix quiet] [--rss]
 *
 * `--timing-only` leaves out pass 2 of the steps and the jobs (modules and heap are
 * deterministic); the isolated part runs whole, its times come from its one pass. `--suffix quiet`
 * writes `curve-<date>-quiet.json`, beside the file of a full run of the same day. `--rss` runs
 * only the heavy calls (both areas, or `--areas admin`) and reads the memory after every call and
 * at the seconds of `--settle` after the fifth (`1,10` by default), with the cgroup's
 * `memory.current` and anonymous memory beside the RSS where the process runs in a cgroup v2 (a
 * container). Its part is `rss-<memory.max>`, or `rss-<memory.max>-<last>s` when the last second
 * is not 10, so two limits share one file (`--suffix linux-glibc`). The README's "RSS on Linux"
 * says how it runs in Docker.
 *
 * Every row is started from its build (`node dist/....js`, ES modules as `nest new` 12 makes
 * them) on the Node.js of `.nvmrc`, in a fresh process every time, the rows alternating. The
 * modules and the heap are read by the preload of nvl-9, `../../lazy/commands/measure.cjs`
 * (`module.registerHooks`, `heapUsed` after `gc()`).
 *
 * Three parts:
 *   steps  the step curve: after the start, the areas 1, 2, ... 20 are called in turn, once each.
 *          Pass 1, nothing preloaded: the latency of each step's request (a new connection).
 *          Pass 2, measure.cjs preloaded: the modules and the heap after each step.
 *   week   a simulated week of the areas, each with a call frequency (per minute, hourly, daily,
 *          weekly, never), measure.cjs preloaded; the modules and the heap at every simulated
 *          hour, and the latency of the weekly call.
 *   jobs   a simulated week of four scheduled jobs (every 10 minutes, hourly, daily, weekly).
 *          Pass 1, nothing preloaded: the start and the first run of each job. Pass 2,
 *          measure.cjs preloaded: the modules and the heap at every simulated hour.
 *   isolated  the rare heavy calls (admin with exceljs, reports with pdfkit) on the rows that run
 *          them on the main thread and on those that run them in a worker per call: the time of
 *          five calls each, and the modules, heap and RSS of the main process before the first,
 *          at its peak during it, right after it and one second later.
 *
 * The modules and the heap are those of the main thread; the RSS is the whole process's, the memory
 * of its workers included.
 *
 * The clock is compressed: a simulated minute is the requests and the job runs due in it, sent
 * one after the other with no wait between them; the week starts on Wednesday 2026-11-25 00:00
 * UTC, so the weekly call (Monday 03:00) falls on hour 123. The method and the last results are in
 * workspaces/lazy-curve/README.md. Every run is written to
 * `workspaces/lazy-curve/results/curve-<date>.json`; the tables of eager against eager, lazy
 * against lazy and isolated against a worker give (Nest − Leyyo) / Nest (`../../lazy/commands/stats.cjs`).
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spread, compareRow } = require('../../lazy/commands/stats.cjs');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const MEASURE = path.join(REPO, 'workspaces', 'lazy', 'commands', 'measure.cjs');
const START_TIMEOUT_MS = 30000;
const WEEK_START = Date.UTC(2026, 10, 25); // Wednesday 2026-11-25 00:00 UTC
const WEEK_MINUTES = 7 * 24 * 60;

/** The areas in the order of the step curve, with the package each imports and its frequency. */
const AREAS = [
  ['rentals', 'luxon', 'minute'],
  ['coupons', 'nanoid', 'minute'],
  ['profiles', 'class-transformer', 'daily'],
  ['contacts', 'libphonenumber-js', 'hourly'],
  ['billing', 'stripe', 'minute'],
  ['signup', 'validator', 'hourly'],
  ['reviews', 'html-entities', 'hourly'],
  ['settings', 'smol-toml', 'hourly'],
  ['reports', 'pdfkit', 'daily'],
  ['config', 'yaml', 'daily'],
  ['webhooks', 'ajv', 'never'],
  ['maintenance', 'croner', 'never'],
  ['notifications', 'nodemailer', 'daily'],
  ['backups', 'fflate', 'never'],
  ['catalog', 'graphql', 'never'],
  ['events', 'kafkajs', 'never'],
  ['admin', 'exceljs', 'weekly'],
  ['ledger', 'pg', 'never'],
  ['live', 'ws', 'never'],
  ['inventory', 'dataloader', 'never'],
].map(([name, pkg, freq]) => ({ name, pkg, freq }));
const AREA_PACKAGES = AREAS.map((a) => a.pkg);

/** The jobs, with their package; `isDue(date)` follows their cron pattern. */
const JOBS = [
  { name: 'reminders', pkg: 'nodemailer', isDue: (d) => d.getUTCMinutes() % 10 === 0 },
  { name: 'payouts', pkg: 'stripe', isDue: (d) => d.getUTCMinutes() === 0 },
  {
    name: 'daily-report',
    pkg: 'pdfkit',
    isDue: (d) => d.getUTCHours() === 2 && d.getUTCMinutes() === 0,
  },
  {
    name: 'weekly-export',
    pkg: 'exceljs',
    isDue: (d) => d.getUTCDay() === 1 && d.getUTCHours() === 3 && d.getUTCMinutes() === 0,
  },
];
const JOB_PACKAGES = JOBS.map((j) => j.pkg);

/** When an area of a frequency is called in the simulated week. */
const AREA_DUE = {
  minute: () => true,
  hourly: (d) => d.getUTCMinutes() === 30,
  daily: (d) => d.getUTCHours() === 9 && d.getUTCMinutes() === 0,
  weekly: (d) => d.getUTCDay() === 1 && d.getUTCHours() === 3 && d.getUTCMinutes() === 0,
  never: () => false,
};

const app = (folder, entry, name, label, routes = {}) => ({
  name,
  label,
  cwd: path.join(TOPIC, folder),
  entry,
  routeOf: (area) => routes[area] ?? `${routes['*'] ?? ''}/${area}`,
});
const ISOLATED_ROUTES = { reports: '/isolated/reports', admin: '/isolated/admin' };
const AREA_ROWS = [
  app('leyyo', 'dist/eager-main.js', 'leyyo-eager', 'Leyyo, eager controllers', { '*': '/eager' }),
  app('leyyo', 'dist/main.js', 'leyyo', 'Leyyo, `@Lazy()` controllers'),
  app('leyyo', 'dist/units-main.js', 'leyyo-units', 'Leyyo, units (`lazyEntry`)', {
    '*': '/units',
  }),
  app(
    'leyyo',
    'dist/main.js',
    'leyyo-isolated',
    'Leyyo, `@Lazy()`, reports and admin `@Isolated()`',
    ISOLATED_ROUTES,
  ),
  app('nest', 'dist/eager-main.js', 'nest-eager', 'NestJS, eager modules'),
  app('nest', 'dist/lazy-main.js', 'nest-lazy', 'NestJS, `LazyModuleLoader`'),
  app(
    'nest',
    'dist/worker-main.js',
    'nest-worker',
    'NestJS, `LazyModuleLoader`, reports and admin in `worker_threads`',
  ),
  app(
    'nest',
    'dist/piscina-main.js',
    'nest-piscina',
    'NestJS, `LazyModuleLoader`, reports and admin in Piscina',
  ),
];
const JOB_ROWS = [
  app('leyyo', 'dist/jobs-plain-main.js', 'leyyo-plain', 'Leyyo, job imports its service'),
  app('leyyo', 'dist/jobs-main.js', 'leyyo-units', 'Leyyo, job takes a unit through `lazyEntry`'),
  app('leyyo', 'dist/jobs-lazy-main.js', 'leyyo-lazy', 'Leyyo, `scheduler.lazy`'),
  app('leyyo', 'dist/jobs-records-main.js', 'leyyo-records', 'Leyyo, `@Lazy()` jobs'),
  app(
    'leyyo',
    'dist/jobs-isolated-main.js',
    'leyyo-isolated',
    'Leyyo, `@Lazy()`, weekly export `@Isolated()`',
  ),
  app('nest', 'dist/jobs-eager-main.js', 'nest-eager', 'NestJS, `@Cron` with the service imported'),
  app('nest', 'dist/jobs-lazy-main.js', 'nest-lazy', 'NestJS, `@Cron` with `LazyModuleLoader`'),
  app(
    'nest',
    'dist/jobs-worker-main.js',
    'nest-worker',
    'NestJS, `@Cron`, weekly export in `worker_threads`',
  ),
  app(
    'nest',
    'dist/jobs-piscina-main.js',
    'nest-piscina',
    'NestJS, `@Cron`, weekly export in Piscina',
  ),
];
/** The rows of the isolated pass: the heavy calls on the main thread and in a worker. */
const ISOLATED_ROWS = AREA_ROWS.filter((r) =>
  ['leyyo', 'leyyo-isolated', 'nest-lazy', 'nest-worker', 'nest-piscina'].includes(r.name),
);
/** [Leyyo row, NestJS row, title] per part: eager against eager, lazy against lazy, worker against worker. */
const AREA_PAIRS = [
  ['leyyo-eager', 'nest-eager', 'Eager against eager'],
  ['leyyo', 'nest-lazy', 'Lazy against lazy: `@Lazy()` controllers and `LazyModuleLoader`'],
  ['leyyo-units', 'nest-lazy', 'Lazy against lazy: units and `LazyModuleLoader`'],
  ['leyyo-isolated', 'nest-worker', 'A worker per heavy call: `@Isolated()` and `worker_threads`'],
  ['leyyo-isolated', 'nest-piscina', 'A worker per heavy call: `@Isolated()` and Piscina'],
];
const JOB_PAIRS = [
  ['leyyo-plain', 'nest-eager', 'Eager against eager'],
  ['leyyo-records', 'nest-lazy', 'Lazy against lazy: `@Lazy()` jobs and `LazyModuleLoader`'],
  ['leyyo-lazy', 'nest-lazy', 'Lazy against lazy: `scheduler.lazy` and `LazyModuleLoader`'],
  ['leyyo-units', 'nest-lazy', 'Lazy against lazy: `lazyEntry` and `LazyModuleLoader`'],
  [
    'leyyo-isolated',
    'nest-worker',
    'A worker per weekly export: `@Isolated()` and `worker_threads`',
  ],
  ['leyyo-isolated', 'nest-piscina', 'A worker per weekly export: `@Isolated()` and Piscina'],
];
const ISOLATED_PAIRS = [
  ['leyyo', 'nest-lazy', 'On the main thread: `@Lazy()` and `LazyModuleLoader`'],
  ['leyyo-isolated', 'nest-worker', 'In a worker: `@Isolated()` and `worker_threads`'],
  ['leyyo-isolated', 'nest-piscina', 'In a worker: `@Isolated()` and Piscina'],
];

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const log = (line) => process.stderr.write(`${line}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ms = (from) => Number(process.hrtime.bigint() - from) / 1e6;
const minuteAt = (minute) => new Date(WEEK_START + minute * 60000);

function version(name) {
  return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
    .version;
}

/** One GET; resolves with the status, rejects when the connection fails. */
function get(port, route, agent = false) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: route, agent }, (res) => {
      res.resume();
      res.once('end', () => resolve(res.statusCode));
    });
    req.once('error', reject);
  });
}

async function getOk(port, route, agent) {
  const status = await get(port, route, agent);
  if (status !== 200) throw new Error(`answered ${status} on ${route}`);
}

/**
 * Polls `/ping` every 2 ms until it answers 200; refused connections and the 503 of a Leyyo row
 * still warming up (its startup probe, nvl-1053) are retried.
 */
async function firstOk(child, port) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`exited with ${child.exitCode}`);
    try {
      await getOk(port, '/ping');
      return;
    } catch (e) {
      if (
        e instanceof Error &&
        e.message.startsWith('answered') &&
        !e.message.startsWith('answered 503')
      ) {
        throw e;
      }
      if (Date.now() > deadline) throw new Error(`no answer in ${START_TIMEOUT_MS} ms`);
      await sleep(2);
    }
  }
}

/** The servers started and not stopped yet; killed on every way out of this command. */
const alive = new Set();
const killAlive = () => {
  for (const child of alive) child.kill('SIGKILL');
};
process.on('exit', killAlive);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    killAlive();
    process.exit(130);
  });
}

/** Starts a row; with `preload` measure.cjs. IPC is always open (the clock). */
function start(row, port, preload) {
  const args = preload ? ['--require', MEASURE, row.entry] : [row.entry];
  const child = spawn(process.execPath, args, {
    cwd: row.cwd,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      DEPLOY_ENV: 'production',
      NO_COLOR: '1',
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  alive.add(child);
  child.once('exit', () => alive.delete(child));
  return child;
}

function stop(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('exit', () => resolve());
    child.kill('SIGKILL');
  });
}

/** Sends `message` and resolves with the first answer `isAnswer` accepts. */
function call(child, message, isAnswer) {
  return new Promise((resolve, reject) => {
    const onMessage = (m) => {
      if (!isAnswer(m)) return;
      child.off('message', onMessage);
      child.off('exit', onExit);
      resolve(m);
    };
    const onExit = (code) => reject(new Error(`exited with ${code}`));
    child.on('message', onMessage);
    child.once('exit', onExit);
    child.send(message);
  });
}

/** The package of a node_modules path: `pdfkit`, `@nestjs/core`. */
function packageOf(url) {
  const parts = url.split('/node_modules/').pop().split('/');
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

/** Modules, packages and heap now, after a full collection. */
async function measure(child, watched) {
  const sample = await call(child, 'measure', (m) => m && Array.isArray(m.urls));
  const files = sample.urls.filter((u) => u.startsWith('file:'));
  const deps = files.filter((u) => u.includes('/node_modules/'));
  const packages = new Set(deps.map(packageOf));
  return {
    modules: files.length,
    appModules: files.length - deps.length,
    packages: packages.size,
    watched: watched.filter((p) => packages.has(p)).length,
    heapMb: sample.heapUsed / 1024 / 1024,
    rssMb: sample.rss / 1024 / 1024,
    cgroup: cgroupMemory(),
  };
}

/** Runs a job of a jobs row as its scheduled run of `at`; resolves with the run's time inside. */
async function runJob(child, name, at) {
  const answer = await call(child, { due: name, at: at.toISOString() }, (m) => m && m.due === name);
  if (answer.status === 'failed') throw new Error(`${name} failed: ${answer.error}`);
  return answer.ms;
}

/**
 * One run of a row; a run whose process fails (a port taken by another program, a crash) is
 * logged and run once more on the next port, so one stray failure does not lose the pass.
 */
async function once(row, fn, label) {
  try {
    return await fn(row, nextPort++);
  } catch (e) {
    log(`${label}, ${row.name}: ${e instanceof Error ? e.message : String(e)}; run again`);
    return fn(row, nextPort++);
  }
}

/** Runs `fn` once per run and row, the rows alternating; one start per row first, not counted. */
async function alternate(rows, runs, label, fn) {
  const results = new Map(rows.map((row) => [row, []]));
  log(`${label}: ${runs} runs per row, alternating`);
  for (let i = 0; i < runs; i++) {
    const order = rows.map((_, k) => rows[(k + i) % rows.length]);
    for (const row of order) results.get(row).push(await once(row, fn, label));
  }
  return rows.map((row) => results.get(row));
}

let nextPort = 39400;

// --- the step curve -----------------------------------------------------------------------------

async function stepsTiming(row, port) {
  const started = process.hrtime.bigint();
  const child = start(row, port, false);
  try {
    await firstOk(child, port);
    const startMs = ms(started);
    const latencies = [];
    for (const area of AREAS) {
      const before = process.hrtime.bigint();
      await getOk(port, row.routeOf(area.name));
      latencies.push(ms(before));
    }
    return { startMs, latencies };
  } finally {
    await stop(child);
  }
}

async function stepsMeasure(row, port) {
  const child = start(row, port, true);
  try {
    await firstOk(child, port);
    const steps = [await measure(child, AREA_PACKAGES)];
    for (const area of AREAS) {
      await getOk(port, row.routeOf(area.name));
      steps.push(await measure(child, AREA_PACKAGES));
    }
    return steps;
  } finally {
    await stop(child);
  }
}

// --- the simulated weeks ------------------------------------------------------------------------

/** A week of the areas: the modules and heap at every hour, the latency of the weekly call. */
async function areasWeek(row, port) {
  const child = start(row, port, true);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    await firstOk(child, port);
    const hours = [await measure(child, AREA_PACKAGES)];
    const counts = Object.fromEntries(AREAS.map((a) => [a.name, 0]));
    let weeklyMs;
    for (let minute = 0; minute < WEEK_MINUTES; minute++) {
      const at = minuteAt(minute);
      for (const area of AREAS) {
        if (!AREA_DUE[area.freq](at)) continue;
        const before = process.hrtime.bigint();
        await getOk(port, row.routeOf(area.name), agent);
        if (area.freq === 'weekly') weeklyMs = ms(before);
        counts[area.name]++;
      }
      if ((minute + 1) % 60 === 0) hours.push(await measure(child, AREA_PACKAGES));
    }
    return { hours, weeklyMs, counts };
  } finally {
    agent.destroy();
    await stop(child);
  }
}

/** Pass 1 of the jobs: the start and the first run of each job, nothing preloaded. */
async function jobsTiming(row, port) {
  const started = process.hrtime.bigint();
  const child = start(row, port, false);
  try {
    await firstOk(child, port);
    const startMs = ms(started);
    const firstRunMs = {};
    for (const job of JOBS) firstRunMs[job.name] = await runJob(child, job.name, minuteAt(0));
    return { startMs, firstRunMs };
  } finally {
    await stop(child);
  }
}

/** Pass 2 of the jobs: a week of runs; the modules and heap at every hour. */
async function jobsWeek(row, port) {
  const child = start(row, port, true);
  try {
    await firstOk(child, port);
    const hours = [await measure(child, JOB_PACKAGES)];
    const counts = Object.fromEntries(JOBS.map((j) => [j.name, 0]));
    const runMs = Object.fromEntries(JOBS.map((j) => [j.name, []]));
    for (let minute = 0; minute < WEEK_MINUTES; minute++) {
      const at = minuteAt(minute);
      for (const job of JOBS) {
        if (!job.isDue(at)) continue;
        runMs[job.name].push(await runJob(child, job.name, at));
        counts[job.name]++;
      }
      if ((minute + 1) % 60 === 0) hours.push(await measure(child, JOB_PACKAGES));
    }
    return { hours, counts, runMs };
  } finally {
    await stop(child);
  }
}

// --- the heavy calls, on the main thread and in a worker ----------------------------------------

const HEAVY = [
  { name: 'admin', pkg: 'exceljs' },
  { name: 'reports', pkg: 'pdfkit' },
];
const HEAVY_CALLS = 5;
const SETTLE_MS = 1000;
const isRss = process.argv.includes('--rss');
/** `--rss`: the seconds after the fifth call at which the memory is read (`--settle 1,10,30,60`). */
const RSS_SETTLE_S = (
  process.argv.includes('--settle') ? process.argv[process.argv.indexOf('--settle') + 1] : '1,10'
)
  .split(',')
  .map(Number);
/** `--rss`: the heavy areas to call (`--areas admin`); both by default. */
const RSS_AREAS = (
  process.argv.includes('--areas')
    ? process.argv[process.argv.indexOf('--areas') + 1]
    : 'admin,reports'
).split(',');
const CGROUP = '/sys/fs/cgroup';

/**
 * The memory of the cgroup this command runs in (cgroup v2), in MB: `memory.current`, what a
 * Kubernetes limit counts (this command, the row's process and the page cache together), and the
 * anonymous memory of `memory.stat`; undefined outside a cgroup v2 (macOS).
 */
function cgroupMemory() {
  try {
    const current = Number(fs.readFileSync(path.join(CGROUP, 'memory.current'), 'utf8'));
    const stat = fs.readFileSync(path.join(CGROUP, 'memory.stat'), 'utf8');
    const anon = Number(/^anon (\d+)$/m.exec(stat)[1]);
    return { currentMb: current / 1024 / 1024, anonMb: anon / 1024 / 1024 };
  } catch {
    return undefined;
  }
}

/** The cgroup's `memory.max` as the name of a part: `512m`, `1g`, `max`. */
function cgroupLimit() {
  try {
    const max = fs.readFileSync(path.join(CGROUP, 'memory.max'), 'utf8').trim();
    if (max === 'max') return max;
    const mb = Number(max) / 1024 / 1024;
    return mb % 1024 === 0 ? `${mb / 1024}g` : `${mb}m`;
  } catch {
    return 'none';
  }
}

/**
 * Five calls of a heavy area in a fresh process, `measure.cjs` preloaded: the time of each, and
 * the modules, heap and RSS of the main process before the first, at the peak during it, right
 * after it, one second later, and one second after the fifth.
 */
async function heavyCalls(row, port, heavy) {
  const child = start(row, port, true);
  try {
    await firstOk(child, port);
    const before = await measure(child, [heavy.pkg]);
    await call(child, 'watch', (m) => m && m.watching);
    const started = process.hrtime.bigint();
    await getOk(port, row.routeOf(heavy.name));
    const callsMs = [ms(started)];
    const { peak } = await call(child, 'peak', (m) => m && m.peak);
    const after = await measure(child, [heavy.pkg]);
    await sleep(SETTLE_MS);
    const settled = await measure(child, [heavy.pkg]);
    const afterCalls = [after];
    for (let i = 1; i < HEAVY_CALLS; i++) {
      const at = process.hrtime.bigint();
      await getOk(port, row.routeOf(heavy.name));
      callsMs.push(ms(at));
      if (isRss) afterCalls.push(await measure(child, [heavy.pkg]));
    }
    await sleep(SETTLE_MS);
    const afterAll = await measure(child, [heavy.pkg]);
    if (isRss) {
      const settled = [afterAll];
      for (const [k, seconds] of RSS_SETTLE_S.entries()) {
        if (k === 0) continue;
        await sleep((seconds - RSS_SETTLE_S[k - 1]) * 1000);
        settled.push(await measure(child, [heavy.pkg]));
      }
      return { callsMs, before, afterCalls, settled };
    }
    return {
      callsMs,
      before,
      peak: { heapMb: peak.heapUsed / 1024 / 1024, rssMb: peak.rss / 1024 / 1024 },
      after,
      settled,
      afterAll,
    };
  } finally {
    await stop(child);
  }
}

// --- the tables ---------------------------------------------------------------------------------

const sum = (values) => values.reduce((a, b) => a + b, 0);
const round1 = (v) => Math.round(v * 10) / 10;
const STEP_POINTS = [0, 1, 3, 5, 10, 15, 20];
const HOUR_POINTS = [
  [0, '0 h'],
  [1, '1 h'],
  [24, '1 day'],
  [122, '5 days 2 h (before the weekly)'],
  [168, '1 week'],
];

/** The comparison tables of `pairs`, each measure given as `[label, values of a row, digits, unit]`. */
function pairTables(title, pairs, rows, measures, out, comparisons) {
  const index = new Map(rows.map((row, r) => [row.name, r]));
  for (const [leyyoName, nestName, pairTitle] of pairs) {
    out.push(`#### ${title}: ${pairTitle}`);
    out.push('');
    out.push('| Measure | Leyyo | NestJS | (Nest − Leyyo) / Nest |');
    out.push('| --- | --- | --- | --- |');
    const data = [];
    for (const [label, valuesOf, digits, unit] of measures) {
      const c = compareRow(
        label,
        valuesOf(index.get(nestName)),
        valuesOf(index.get(leyyoName)),
        digits,
        unit,
      );
      out.push(c.line);
      data.push(c.data);
    }
    out.push('');
    comparisons.push({ part: title, leyyo: leyyoName, nest: nestName, data });
  }
}

function stepsTables(timing, samples, out, comparisons) {
  out.push('### Step curve');
  out.push('');
  out.push(
    '| Row | Step | Area called (package) | Modules | Area packages loaded | Heap after gc | RSS | Latency of the step |',
  );
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [r, row] of AREA_ROWS.entries()) {
    for (const step of STEP_POINTS) {
      const at = samples[r].map((s) => s[step]);
      const area =
        step === 0 ? 'start (`/ping`)' : `${AREAS[step - 1].name} (${AREAS[step - 1].pkg})`;
      const latency =
        step === 0
          ? `${spread(
              timing[r].map((t) => t.startMs),
              0,
              ' ms',
            )} to the first 200`
          : spread(
              timing[r].map((t) => t.latencies[step - 1]),
              1,
              ' ms',
            );
      out.push(
        `| ${row.label} | ${step} | ${area} | ${spread(
          at.map((s) => s.modules),
          0,
          '',
        )} | ` +
          `${spread(
            at.map((s) => s.watched),
            0,
            '',
          )} | ${spread(
            at.map((s) => s.heapMb),
            1,
            ' MB',
          )} | ` +
          `${spread(
            at.map((s) => s.rssMb),
            0,
            ' MB',
          )} | ${latency} |`,
      );
    }
  }
  out.push('');
  out.push('| Row | Steps 1–20, sum of the latencies | Start plus steps 1–20 |');
  out.push('| --- | --- | --- |');
  for (const [r, row] of AREA_ROWS.entries()) {
    const sums = timing[r].map((t) => sum(t.latencies));
    out.push(
      `| ${row.label} | ${spread(sums, 0, ' ms')} | ${spread(
        timing[r].map((t, k) => t.startMs + sums[k]),
        0,
        ' ms',
      )} |`,
    );
  }
  out.push('');
  const step = (n, key) => (r) => samples[r].map((s) => s[n][key]);
  pairTables(
    'Step curve',
    AREA_PAIRS,
    AREA_ROWS,
    [
      ['First 200 of `/ping`', (r) => timing[r].map((t) => t.startMs), 0, ' ms'],
      ['Modules at start', step(0, 'modules'), 0, ''],
      ['Heap at start', step(0, 'heapMb'), 1, ' MB'],
      ['RSS at start', step(0, 'rssMb'), 0, ' MB'],
      ['Modules at step 10', step(10, 'modules'), 0, ''],
      ['Heap at step 10', step(10, 'heapMb'), 1, ' MB'],
      ['Modules at step 20', step(20, 'modules'), 0, ''],
      ['Heap at step 20', step(20, 'heapMb'), 1, ' MB'],
      ['RSS at step 20', step(20, 'rssMb'), 0, ' MB'],
      ['Steps 1–20, sum of the latencies', (r) => timing[r].map((t) => sum(t.latencies)), 0, ' ms'],
      [
        'Start plus steps 1–20',
        (r) => timing[r].map((t) => t.startMs + sum(t.latencies)),
        0,
        ' ms',
      ],
    ],
    out,
    comparisons,
  );
}

function weekTable(title, rows, runs, out, extra) {
  out.push(`### ${title}`);
  out.push('');
  out.push('| Row | Time | Modules | Packages watched loaded | Heap after gc | RSS |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  for (const [r, row] of rows.entries()) {
    for (const [hour, label] of HOUR_POINTS) {
      const at = runs[r].map((w) => w.hours[hour]);
      out.push(
        `| ${row.label} | ${label} | ${spread(
          at.map((s) => s.modules),
          0,
          '',
        )} | ` +
          `${spread(
            at.map((s) => s.watched),
            0,
            '',
          )} | ${spread(
            at.map((s) => s.heapMb),
            1,
            ' MB',
          )} | ` +
          `${spread(
            at.map((s) => s.rssMb),
            0,
            ' MB',
          )} |`,
      );
    }
  }
  out.push('');
  extra?.();
}

/** The measures of a week at the hours of `HOUR_POINTS` but the first. */
function weekMeasures(runs) {
  const at = (hour, key) => (r) => runs[r].map((w) => w.hours[hour][key]);
  return HOUR_POINTS.slice(1).flatMap(([hour, label]) => [
    [`Modules, ${label}`, at(hour, 'modules'), 0, ''],
    [`Heap, ${label}`, at(hour, 'heapMb'), 1, ' MB'],
    [`RSS, ${label}`, at(hour, 'rssMb'), 0, ' MB'],
  ]);
}

function isolatedTables(results, out, comparisons) {
  out.push('### The heavy calls, on the main thread and in a worker');
  out.push('');
  out.push(
    '| Row | Area (package) | First call | Calls 2–5 | Main modules before → after | Area package on the main thread after | Heap before → peak → after → 1 s later | RSS before → peak → after → 1 s later → 1 s after call 5 |',
  );
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const heavy of HEAVY) {
    for (const [r, row] of ISOLATED_ROWS.entries()) {
      const runs = results[heavy.name][r];
      const v = (phase, key) => runs.map((x) => x[phase][key]);
      const mb = (key, digits) =>
        ['before', 'peak', 'after', 'settled', ...(key === 'rssMb' ? ['afterAll'] : [])]
          .map((phase) => spread(v(phase, key), digits, ''))
          .join(' → ');
      out.push(
        `| ${row.label} | ${heavy.name} (${heavy.pkg}) | ${spread(
          runs.map((x) => x.callsMs[0]),
          1,
          ' ms',
        )} | ` +
          `${spread(
            runs.flatMap((x) => x.callsMs.slice(1)),
            1,
            ' ms',
          )} | ` +
          `${spread(v('before', 'modules'), 0, '')} → ${spread(v('after', 'modules'), 0, '')} | ` +
          `${runs[0].after.watched ? 'yes' : 'no'} | ${mb('heapMb', 1)} MB | ${mb('rssMb', 0)} MB |`,
      );
    }
  }
  out.push('');
  for (const heavy of HEAVY) {
    const v = (phase, key) => (r) => results[heavy.name][r].map((x) => x[phase][key]);
    pairTables(
      `${heavy.name} (${heavy.pkg})`,
      ISOLATED_PAIRS,
      ISOLATED_ROWS,
      [
        ['First call', (r) => results[heavy.name][r].map((x) => x.callsMs[0]), 1, ' ms'],
        ['Calls 2–5', (r) => results[heavy.name][r].flatMap((x) => x.callsMs.slice(1)), 1, ' ms'],
        ['Main modules after the call', v('after', 'modules'), 0, ''],
        ['Heap after the call', v('after', 'heapMb'), 1, ' MB'],
        ['Peak RSS during the call', v('peak', 'rssMb'), 0, ' MB'],
        ['RSS 1 s after the call', v('settled', 'rssMb'), 0, ' MB'],
        ['RSS 1 s after call 5', v('afterAll', 'rssMb'), 0, ' MB'],
      ],
      out,
      comparisons,
    );
  }
}

/** The memory per call of `--rss`: RSS, and the cgroup's where there is one. */
function rssTables(results, out) {
  const heavies = HEAVY.filter((h) => RSS_AREAS.includes(h.name));
  const points = (x) => [x.before, ...x.afterCalls, ...x.settled];
  const columns = `before | call 1 | call 2 | call 3 | call 4 | call 5 | ${RSS_SETTLE_S.map((t) => `${t} s`).join(' | ')}`;
  const measures = [
    ['RSS', (s) => s.rssMb],
    ['cgroup `memory.current`', (s) => s.cgroup?.currentMb],
    ['cgroup anonymous', (s) => s.cgroup?.anonMb],
  ];
  for (const [title, valueOf] of measures) {
    if (valueOf(results[heavies[0].name][0][0].before) === undefined) continue;
    out.push(`### ${title}, MB, after each heavy call (limit ${cgroupLimit()})`);
    out.push('');
    out.push(`| Row | Area | ${columns} |`);
    out.push(
      `| --- | --- | ${columns
        .split(' | ')
        .map(() => '---')
        .join(' | ')} |`,
    );
    for (const heavy of heavies) {
      for (const [r, row] of ISOLATED_ROWS.entries()) {
        const runs = results[heavy.name][r];
        const cells = points(runs[0]).map((_, k) =>
          spread(
            runs.map((x) => valueOf(points(x)[k])),
            0,
            '',
          ),
        );
        out.push(`| ${row.label} | ${heavy.name} | ${cells.join(' | ')} |`);
      }
    }
    out.push('');
  }
}

async function main() {
  const runs = Number(arg('--runs', '20'));
  const only = isRss ? ['rss'] : arg('--only', 'steps,week,jobs,isolated').split(',');
  const isTimingOnly = process.argv.includes('--timing-only');
  const fileSuffix = arg('--suffix', '');
  const nvmrc = fs.readFileSync(path.join(REPO, '.nvmrc'), 'utf8').trim();
  if (process.versions.node.split('.')[0] !== nvmrc.split('.')[0]) {
    throw new Error(`run on Node.js ${nvmrc} (.nvmrc), not ${process.versions.node}`);
  }
  if (!process.argv.includes('--no-build')) {
    log('building');
    for (const dir of ['leyyo', 'nest']) {
      execFileSync('npm', ['run', 'build'], { cwd: path.join(TOPIC, dir), stdio: 'ignore' });
    }
  }
  const out = [];
  const raw = {};
  const comparisons = [];
  const meta = {
    date: new Date().toISOString(),
    node: process.versions.node,
    platform: `${os.platform()} ${os.arch()}`,
    cpu: os.cpus()[0].model,
    versions: Object.fromEntries(
      [
        '@leyyo/core',
        '@leyyo/server',
        '@leyyo/scheduler',
        '@nestjs/core',
        '@nestjs/schedule',
        'cron',
        'piscina',
      ].map((name) => [name, version(name)]),
    ),
    runs,
    ...(isTimingOnly ? { passes: ['timing'] } : {}),
  };
  out.push(
    `Node.js ${meta.node}, ${meta.platform}, ${meta.cpu}; ES modules; ` +
      Object.entries(meta.versions)
        .map(([name, v]) => `${name} ${v}`)
        .join(', ') +
      `; ${runs} fresh processes per row and pass.`,
  );
  out.push('');
  // The result file of the day: every part replaces its own entries, so parts can run apart
  // (`--only`), and each is written as soon as it is done.
  const name = `curve-${meta.date.slice(0, 10)}${fileSuffix ? `-${fileSuffix}` : ''}.json`;
  const file = path.join(TOPIC, 'results', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const save = () => {
    const parts = Object.keys(raw);
    const merged = { ...kept, meta, ...raw };
    merged.comparisons = [
      ...(kept.comparisons ?? []).filter((c) => !comparisons.some((n) => n.part === c.part)),
      ...comparisons,
    ];
    merged.parts = [...new Set([...(kept.parts ?? []), ...parts])];
    fs.writeFileSync(file, `${JSON.stringify(merged, null, 1)}\n`);
    process.stdout.write(`${out.join('\n')}\n`);
    out.length = 0;
  };

  log('warm-up: 1 start per row, not counted');
  for (const row of isRss ? ISOLATED_ROWS : [...AREA_ROWS, ...JOB_ROWS]) {
    const child = start(row, nextPort, false);
    await firstOk(child, nextPort++);
    await stop(child);
  }

  if (only.includes('steps') && isTimingOnly) {
    const timing = await alternate(AREA_ROWS, runs, 'steps, timing', stepsTiming);
    pairTables(
      'Step curve',
      AREA_PAIRS,
      AREA_ROWS,
      [
        ['First 200 of `/ping`', (r) => timing[r].map((t) => t.startMs), 0, ' ms'],
        [
          'Steps 1–20, sum of the latencies',
          (r) => timing[r].map((t) => sum(t.latencies)),
          0,
          ' ms',
        ],
        [
          'Start plus steps 1–20',
          (r) => timing[r].map((t) => t.startMs + sum(t.latencies)),
          0,
          ' ms',
        ],
      ],
      out,
      comparisons,
    );
    raw.steps = AREA_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      latencyMs: timing[r].map((t) => t.latencies.map(round1)),
    }));
  } else if (only.includes('steps')) {
    const timing = await alternate(AREA_ROWS, runs, 'steps, timing', stepsTiming);
    const samples = await alternate(AREA_ROWS, runs, 'steps, modules and heap', stepsMeasure);
    stepsTables(timing, samples, out, comparisons);
    raw.steps = AREA_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      latencyMs: timing[r].map((t) => t.latencies.map(round1)),
      modules: samples[r].map((s) => s.map((x) => x.modules)),
      watched: samples[r].map((s) => s.map((x) => x.watched)),
      heapMb: samples[r].map((s) => s.map((x) => round1(x.heapMb))),
      rssMb: samples[r].map((s) => s.map((x) => round1(x.rssMb))),
    }));
  }
  save();
  if (only.includes('week')) {
    const weeks = await alternate(AREA_ROWS, runs, 'areas, simulated week', areasWeek);
    weekTable('A week of the areas', AREA_ROWS, weeks, out, () => {
      out.push(
        `Calls in the week: ${Object.entries(weeks[0][0].counts)
          .map(([name, count]) => `${name} ${count}`)
          .join(', ')}.`,
      );
      out.push('');
      out.push('| Row | Latency of the weekly call (admin, exceljs), measure.cjs preloaded |');
      out.push('| --- | --- |');
      for (const [r, row] of AREA_ROWS.entries()) {
        out.push(
          `| ${row.label} | ${spread(
            weeks[r].map((w) => w.weeklyMs),
            1,
            ' ms',
          )} |`,
        );
      }
      out.push('');
    });
    pairTables(
      'A week of the areas',
      AREA_PAIRS,
      AREA_ROWS,
      [
        ...weekMeasures(weeks),
        ['The weekly call', (r) => weeks[r].map((w) => w.weeklyMs), 1, ' ms'],
      ],
      out,
      comparisons,
    );
    raw.week = AREA_ROWS.map((row, r) => ({
      row: row.name,
      modules: weeks[r].map((w) => w.hours.map((h) => h.modules)),
      watched: weeks[r].map((w) => w.hours.map((h) => h.watched)),
      heapMb: weeks[r].map((w) => w.hours.map((h) => round1(h.heapMb))),
      rssMb: weeks[r].map((w) => w.hours.map((h) => round1(h.rssMb))),
      weeklyMs: weeks[r].map((w) => round1(w.weeklyMs)),
    }));
  }
  save();
  if (only.includes('jobs') && isTimingOnly) {
    const timing = await alternate(JOB_ROWS, runs, 'jobs, timing', jobsTiming);
    pairTables(
      'A week of the jobs',
      JOB_PAIRS,
      JOB_ROWS,
      [
        ['First 200 of `/ping`', (r) => timing[r].map((t) => t.startMs), 0, ' ms'],
        ...JOBS.map((j) => [
          `First run of ${j.name}`,
          (r) => timing[r].map((t) => t.firstRunMs[j.name]),
          1,
          ' ms',
        ]),
      ],
      out,
      comparisons,
    );
    raw.jobs = JOB_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      firstRunMs: timing[r].map((t) => t.firstRunMs),
    }));
  } else if (only.includes('jobs')) {
    const timing = await alternate(JOB_ROWS, runs, 'jobs, timing', jobsTiming);
    const weeks = await alternate(JOB_ROWS, runs, 'jobs, simulated week', jobsWeek);
    weekTable('A week of the jobs', JOB_ROWS, weeks, out, () => {
      out.push(
        `Runs in the week: ${Object.entries(weeks[0][0].counts)
          .map(([name, count]) => `${name} ${count}`)
          .join(', ')}.`,
      );
      out.push('');
      out.push(
        `| Row | First 200 of \`/ping\` | ${JOBS.map((j) => `First run of ${j.name} (${j.pkg})`).join(' | ')} | weekly-export (exceljs) on hour 123 of the week, measure.cjs preloaded |`,
      );
      out.push(`| --- | --- | ${JOBS.map(() => '---').join(' | ')} | --- |`);
      for (const [r, row] of JOB_ROWS.entries()) {
        out.push(
          `| ${row.label} | ${spread(
            timing[r].map((t) => t.startMs),
            0,
            ' ms',
          )} | ` +
            `${JOBS.map((j) =>
              spread(
                timing[r].map((t) => t.firstRunMs[j.name]),
                1,
                ' ms',
              ),
            ).join(' | ')} | ` +
            `${spread(
              weeks[r].map((w) => w.runMs['weekly-export'][0]),
              1,
              ' ms',
            )} |`,
        );
      }
      out.push('');
    });
    pairTables(
      'A week of the jobs',
      JOB_PAIRS,
      JOB_ROWS,
      [
        ['First 200 of `/ping`', (r) => timing[r].map((t) => t.startMs), 0, ' ms'],
        ['Modules at start', (r) => weeks[r].map((w) => w.hours[0].modules), 0, ''],
        ['Heap at start', (r) => weeks[r].map((w) => w.hours[0].heapMb), 1, ' MB'],
        ['RSS at start', (r) => weeks[r].map((w) => w.hours[0].rssMb), 0, ' MB'],
        ...weekMeasures(weeks),
        ...JOBS.map((j) => [
          `First run of ${j.name}`,
          (r) => timing[r].map((t) => t.firstRunMs[j.name]),
          1,
          ' ms',
        ]),
      ],
      out,
      comparisons,
    );
    raw.jobs = JOB_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      firstRunMs: timing[r].map((t) => t.firstRunMs),
      modules: weeks[r].map((w) => w.hours.map((h) => h.modules)),
      watched: weeks[r].map((w) => w.hours.map((h) => h.watched)),
      heapMb: weeks[r].map((w) => w.hours.map((h) => round1(h.heapMb))),
      rssMb: weeks[r].map((w) => w.hours.map((h) => round1(h.rssMb))),
      weeklyExportMs: weeks[r].map((w) => w.runMs['weekly-export'].map(round1)),
    }));
  }
  save();
  if (only.includes('isolated')) {
    const results = {};
    for (const heavy of HEAVY) {
      results[heavy.name] = await alternate(
        ISOLATED_ROWS,
        runs,
        `heavy calls, ${heavy.name}`,
        (row, port) => heavyCalls(row, port, heavy),
      );
    }
    isolatedTables(results, out, comparisons);
    raw.isolated = Object.fromEntries(
      HEAVY.map((heavy) => [
        heavy.name,
        ISOLATED_ROWS.map((row, r) => ({
          row: row.name,
          runs: results[heavy.name][r].map((x) => ({
            callsMs: x.callsMs.map(round1),
            ...Object.fromEntries(
              ['before', 'peak', 'after', 'settled', 'afterAll'].map((phase) => [
                phase,
                {
                  modules: x[phase].modules,
                  watched: x[phase].watched,
                  heapMb: round1(x[phase].heapMb),
                  rssMb: round1(x[phase].rssMb),
                },
              ]),
            ),
          })),
        })),
      ]),
    );
  }
  save();
  if (isRss) {
    const results = {};
    for (const heavy of HEAVY.filter((h) => RSS_AREAS.includes(h.name))) {
      results[heavy.name] = await alternate(
        ISOLATED_ROWS,
        runs,
        `heavy calls with the memory of every call, ${heavy.name}`,
        (row, port) => heavyCalls(row, port, heavy),
      );
    }
    rssTables(results, out);
    const point = (s) => ({
      modules: s.modules,
      watched: s.watched,
      heapMb: round1(s.heapMb),
      rssMb: round1(s.rssMb),
      ...(s.cgroup
        ? { cgroupMb: round1(s.cgroup.currentMb), anonMb: round1(s.cgroup.anonMb) }
        : {}),
    });
    raw[`rss-${cgroupLimit()}${RSS_SETTLE_S.at(-1) === 10 ? '' : `-${RSS_SETTLE_S.at(-1)}s`}`] =
      Object.fromEntries(
        HEAVY.filter((h) => RSS_AREAS.includes(h.name)).map((heavy) => [
          heavy.name,
          ISOLATED_ROWS.map((row, r) => ({
            row: row.name,
            runs: results[heavy.name][r].map((x) => ({
              callsMs: x.callsMs.map(round1),
              before: point(x.before),
              afterCalls: x.afterCalls.map(point),
              ...Object.fromEntries(
                RSS_SETTLE_S.map((seconds, k) => [`after${seconds}s`, point(x.settled[k])]),
              ),
            })),
          })),
        ]),
      );
  }
  save();
  out.push(`Every run: \`${path.relative(REPO, file)}\`.`);
  save();
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
  process.exitCode = 1;
});
