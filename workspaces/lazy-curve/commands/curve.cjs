'use strict';
/*
 * Where lazy loading pays, NestJS next to Leyyo: twenty feature areas and four scheduled jobs,
 * called slowly, as a process meets them over its life.
 *
 *   node workspaces/lazy-curve/commands/curve.cjs [--runs 10] [--no-build] [--only steps,week,jobs]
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
 *
 * The clock is compressed: a simulated minute is the requests and the job runs due in it, sent
 * one after the other with no wait between them; the week starts on Wednesday 2026-11-25 00:00
 * UTC, so the weekly call (Monday 03:00) falls on hour 123. The method and the last results are in
 * workspaces/lazy-curve/README.md.
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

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

const app = (folder, entry, name, label) => ({
  name,
  label,
  cwd: path.join(TOPIC, folder),
  entry,
});
const AREA_ROWS = [
  app('leyyo', 'dist/main.js', 'leyyo', 'Leyyo, units'),
  app('nest', 'dist/eager-main.js', 'nest-eager', 'NestJS, eager modules'),
  app('nest', 'dist/lazy-main.js', 'nest-lazy', 'NestJS, `LazyModuleLoader`'),
];
const JOB_ROWS = [
  app('leyyo', 'dist/jobs-main.js', 'leyyo-units', 'Leyyo, job resolves a unit in `run()`'),
  app('leyyo', 'dist/jobs-plain-main.js', 'leyyo-plain', 'Leyyo, job imports its service'),
  app('leyyo', 'dist/jobs-lazy-main.js', 'leyyo-lazy', 'Leyyo, `scheduler.lazy` (scheduler-230)'),
  app('nest', 'dist/jobs-eager-main.js', 'nest-eager', 'NestJS, `@Cron` with the service imported'),
  app('nest', 'dist/jobs-lazy-main.js', 'nest-lazy', 'NestJS, `@Cron` with `LazyModuleLoader`'),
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

/** Polls `/ping` every 2 ms until it answers 200; refused connections are retried. */
async function firstOk(child, port) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`exited with ${child.exitCode}`);
    try {
      await getOk(port, '/ping');
      return;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('answered')) throw e;
      if (Date.now() > deadline) throw new Error(`no answer in ${START_TIMEOUT_MS} ms`);
      await sleep(2);
    }
  }
}

/** Starts a row; with `preload` measure.cjs and `--expose-gc`. IPC is always open (the clock). */
function start(row, port, preload) {
  const args = preload ? ['--require', MEASURE, '--expose-gc', row.entry] : [row.entry];
  return spawn(process.execPath, args, {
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
  };
}

/** Runs a job of a jobs row as its scheduled run of `at`; resolves with the run's time inside. */
async function runJob(child, name, at) {
  const answer = await call(child, { due: name, at: at.toISOString() }, (m) => m && m.due === name);
  if (answer.status === 'failed') throw new Error(`${name} failed: ${answer.error}`);
  return answer.ms;
}

/** Runs `fn` once per run and row, the rows alternating; one start per row first, not counted. */
async function alternate(rows, runs, label, fn) {
  const results = new Map(rows.map((row) => [row, []]));
  log(`${label}: ${runs} runs per row, alternating`);
  for (let i = 0; i < runs; i++) {
    const order = rows.map((_, k) => rows[(k + i) % rows.length]);
    for (const row of order) results.get(row).push(await fn(row, nextPort++));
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
      await getOk(port, `/${area.name}`);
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
      await getOk(port, `/${area.name}`);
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
        await getOk(port, `/${area.name}`, agent);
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

// --- the tables ---------------------------------------------------------------------------------

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** `196 ms (194–198)`, or the value alone when every run gave the same. */
function spread(values, digits, unit) {
  const f = (v) => v.toFixed(digits);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const text = `${f(median(values))}${unit}`;
  return f(min) === f(max) ? text : `${text} (${f(min)}–${f(max)})`;
}

const sum = (values) => values.reduce((a, b) => a + b, 0);
const STEP_POINTS = [0, 1, 3, 5, 10, 15, 20];
const HOUR_POINTS = [
  [0, '0 h'],
  [1, '1 h'],
  [24, '1 day'],
  [122, '5 days 2 h (before the weekly)'],
  [168, '1 week'],
];

function stepsTables(timing, samples, out) {
  out.push('### Step curve');
  out.push('');
  out.push(
    '| Row | Step | Area called (package) | Modules | Area packages loaded | Heap after gc | Latency of the step |',
  );
  out.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const [r, row] of AREA_ROWS.entries()) {
    for (const step of STEP_POINTS) {
      const at = samples[r].map((s) => s[step]);
      const area = step === 0 ? 'start (`/ping`)' : `${AREAS[step - 1].name} (${AREAS[step - 1].pkg})`;
      const latency =
        step === 0
          ? `${spread(timing[r].map((t) => t.startMs), 0, ' ms')} to the first 200`
          : spread(timing[r].map((t) => t.latencies[step - 1]), 1, ' ms');
      out.push(
        `| ${row.label} | ${step} | ${area} | ${spread(at.map((s) => s.modules), 0, '')} | ` +
          `${spread(at.map((s) => s.watched), 0, '')} | ${spread(at.map((s) => s.heapMb), 1, ' MB')} | ${latency} |`,
      );
    }
  }
  out.push('');
  out.push('| Row | Steps 1–20, sum of the latencies | Start plus steps 1–20 |');
  out.push('| --- | --- | --- |');
  for (const [r, row] of AREA_ROWS.entries()) {
    const sums = timing[r].map((t) => sum(t.latencies));
    out.push(
      `| ${row.label} | ${spread(sums, 0, ' ms')} | ${spread(timing[r].map((t, k) => t.startMs + sums[k]), 0, ' ms')} |`,
    );
  }
  out.push('');
}

function weekTable(title, rows, runs, out, extra) {
  out.push(`### ${title}`);
  out.push('');
  out.push('| Row | Time | Modules | Packages watched loaded | Heap after gc |');
  out.push('| --- | --- | --- | --- | --- |');
  for (const [r, row] of rows.entries()) {
    for (const [hour, label] of HOUR_POINTS) {
      const at = runs[r].map((w) => w.hours[hour]);
      out.push(
        `| ${row.label} | ${label} | ${spread(at.map((s) => s.modules), 0, '')} | ` +
          `${spread(at.map((s) => s.watched), 0, '')} | ${spread(at.map((s) => s.heapMb), 1, ' MB')} |`,
      );
    }
  }
  out.push('');
  extra?.();
}

async function main() {
  const runs = Number(arg('--runs', '10'));
  const only = arg('--only', 'steps,week,jobs').split(',');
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
  out.push(
    `Node.js ${process.versions.node}, ${os.platform()} ${os.arch()}, ${os.cpus()[0].model}; ` +
      `ES modules; @leyyo/core ${version('@leyyo/core')}, @leyyo/server ${version('@leyyo/server')}, ` +
      `@leyyo/scheduler ${version('@leyyo/scheduler')}, @nestjs/core ${version('@nestjs/core')} on Express, ` +
      `@nestjs/schedule ${version('@nestjs/schedule')} (cron ${version('cron')}); ${runs} fresh processes per row and pass.`,
  );
  out.push('');

  log('warm-up: 1 start per row, not counted');
  for (const row of [...AREA_ROWS, ...JOB_ROWS]) {
    const child = start(row, nextPort, false);
    await firstOk(child, nextPort++);
    await stop(child);
  }

  if (only.includes('steps')) {
    const timing = await alternate(AREA_ROWS, runs, 'steps, timing', stepsTiming);
    const samples = await alternate(AREA_ROWS, runs, 'steps, modules and heap', stepsMeasure);
    stepsTables(timing, samples, out);
    raw.steps = AREA_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      latencyMs: timing[r].map((t) => t.latencies.map((v) => Math.round(v * 10) / 10)),
      modules: samples[r].map((s) => s.map((x) => x.modules)),
      heapMb: samples[r].map((s) => s.map((x) => Math.round(x.heapMb * 10) / 10)),
    }));
  }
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
        out.push(`| ${row.label} | ${spread(weeks[r].map((w) => w.weeklyMs), 1, ' ms')} |`);
      }
      out.push('');
    });
    raw.week = AREA_ROWS.map((row, r) => ({
      row: row.name,
      modules: weeks[r].map((w) => w.hours.map((h) => h.modules)),
      heapMb: weeks[r].map((w) => w.hours.map((h) => Math.round(h.heapMb * 10) / 10)),
      weeklyMs: weeks[r].map((w) => Math.round(w.weeklyMs * 10) / 10),
    }));
  }
  if (only.includes('jobs')) {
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
          `| ${row.label} | ${spread(timing[r].map((t) => t.startMs), 0, ' ms')} | ` +
            `${JOBS.map((j) => spread(timing[r].map((t) => t.firstRunMs[j.name]), 1, ' ms')).join(' | ')} | ` +
            `${spread(weeks[r].map((w) => w.runMs['weekly-export'][0]), 1, ' ms')} |`,
        );
      }
      out.push('');
    });
    raw.jobs = JOB_ROWS.map((row, r) => ({
      row: row.name,
      startMs: timing[r].map((t) => Math.round(t.startMs)),
      firstRunMs: timing[r].map((t) => t.firstRunMs),
      modules: weeks[r].map((w) => w.hours.map((h) => h.modules)),
      heapMb: weeks[r].map((w) => w.hours.map((h) => Math.round(h.heapMb * 10) / 10)),
    }));
  }
  out.push('```json');
  out.push(JSON.stringify(raw));
  out.push('```');
  process.stdout.write(`${out.join('\n')}\n`);
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
  process.exitCode = 1;
});
