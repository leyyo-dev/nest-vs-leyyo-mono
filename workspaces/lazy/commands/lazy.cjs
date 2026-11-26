'use strict';
/*
 * Lazy loading, NestJS next to Leyyo: one application of five feature areas (rentals, billing,
 * reports, notifications, admin), each with a controller, a service and a package of its own.
 *
 *   node workspaces/lazy/commands/lazy.cjs [--runs 10] [--no-build]
 *
 * Three rows, each started from its build (`node dist/....js`, ES modules as `nest new` 12 makes
 * them) on the Node.js of `.nvmrc`, in a fresh process every time:
 *   - leyyo       the areas' services are catalog units (`defineUnit`), imported on demand
 *   - nest-eager  the areas are modules imported by the application module
 *   - nest-lazy   the controllers load their area's module with `LazyModuleLoader`
 *
 * Two passes of N runs each, the rows alternating:
 *   1. Timing, with nothing preloaded: from the spawn to the first 200 of `GET /ping` (no area),
 *      then the time of the first `GET /reports` (the reports area, PDFKit).
 *   2. Modules and heap, with `measure.cjs` preloaded: the modules loaded (module.registerHooks,
 *      ESM and CommonJS alike) and the heap after a full collection, once after the first 200 of
 *      `/ping` and once after the first `/reports`.
 *
 * The method and the last results are in workspaces/lazy/README.md.
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const MEASURE = path.join(__dirname, 'measure.cjs');
const AREA_PACKAGES = ['luxon', 'stripe', 'pdfkit', 'nodemailer', 'exceljs'];
const START_TIMEOUT_MS = 30000;

const ROWS = [
  { name: 'leyyo', label: 'Leyyo, units', cwd: path.join(TOPIC, 'leyyo'), entry: 'dist/main.js' },
  {
    name: 'nest-eager',
    label: 'NestJS, eager modules',
    cwd: path.join(TOPIC, 'nest'),
    entry: 'dist/eager-main.js',
  },
  {
    name: 'nest-lazy',
    label: 'NestJS, `LazyModuleLoader`',
    cwd: path.join(TOPIC, 'nest'),
    entry: 'dist/lazy-main.js',
  },
];

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const log = (line) => process.stderr.write(`${line}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function version(name) {
  return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
    .version;
}

/** One GET on a new connection; resolves with the status, rejects when the connection fails. */
function get(port, route) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: route, agent: false }, (res) => {
      res.resume();
      res.once('end', () => resolve(res.statusCode));
    });
    req.once('error', reject);
  });
}

/** Polls `route` every 2 ms until it answers 200; refused connections are retried. */
async function firstOk(child, port, route) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`exited with ${child.exitCode}`);
    try {
      const status = await get(port, route);
      if (status === 200) return;
      throw new Error(`answered ${status} on ${route}`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('answered')) throw e;
      if (Date.now() > deadline) throw new Error(`no answer in ${START_TIMEOUT_MS} ms`);
      await sleep(2);
    }
  }
}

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
    stdio: preload ? ['ignore', 'ignore', 'ignore', 'ipc'] : 'ignore',
  });
}

function stop(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('exit', () => resolve());
    child.kill('SIGKILL');
  });
}

const ms = (from) => Number(process.hrtime.bigint() - from) / 1e6;

/** Pass 1: spawn to the first 200 of /ping, then the first /reports. */
async function timeRun(row, port) {
  const started = process.hrtime.bigint();
  const child = start(row, port, false);
  try {
    await firstOk(child, port, '/ping');
    const startMs = ms(started);
    const before = process.hrtime.bigint();
    const status = await get(port, '/reports');
    if (status !== 200) throw new Error(`${row.name} answered ${status} on /reports`);
    return { startMs, reportMs: ms(before) };
  } finally {
    await stop(child);
  }
}

function ask(child) {
  return new Promise((resolve) => {
    child.once('message', resolve);
    child.send('measure');
  });
}

/** The package of a node_modules path: `pdfkit`, `@nestjs/core`. */
function packageOf(url) {
  const parts = url.split('/node_modules/').pop().split('/');
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

function summarize(sample) {
  const files = sample.urls.filter((u) => u.startsWith('file:'));
  const deps = files.filter((u) => u.includes('/node_modules/'));
  const packages = new Set(deps.map(packageOf));
  return {
    modules: files.length,
    appModules: files.length - deps.length,
    builtins: sample.urls.filter((u) => u.startsWith('node:')).length,
    packages: packages.size,
    areaPackages: AREA_PACKAGES.filter((p) => packages.has(p)),
    heapMb: sample.heapUsed / 1024 / 1024,
    rssMb: sample.rss / 1024 / 1024,
  };
}

/** Pass 2: modules and heap after the start and after the first /reports. */
async function measureRun(row, port) {
  const child = start(row, port, true);
  try {
    await firstOk(child, port, '/ping');
    const atStart = summarize(await ask(child));
    const status = await get(port, '/reports');
    if (status !== 200) throw new Error(`${row.name} answered ${status} on /reports`);
    const afterReports = summarize(await ask(child));
    return { atStart, afterReports };
  } finally {
    await stop(child);
  }
}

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

async function main() {
  const runs = Number(arg('--runs', '10'));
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
  for (const row of ROWS) {
    row.times = [];
    row.samples = [];
  }

  let port = 39200;
  // One start per row first, not counted: it fills the file cache of the operating system.
  log('warm-up: 1 start per row, not counted');
  for (const row of ROWS) await timeRun(row, port++);
  log(`timing: ${runs} runs per row, alternating`);
  for (let i = 0; i < runs; i++) {
    const order = ROWS.map((_, k) => ROWS[(k + i) % ROWS.length]);
    for (const row of order) row.times.push(await timeRun(row, port++));
  }
  log(`modules and heap: ${runs} runs per row, alternating`);
  for (let i = 0; i < runs; i++) {
    const order = ROWS.map((_, k) => ROWS[(k + i) % ROWS.length]);
    for (const row of order) row.samples.push(await measureRun(row, port++));
  }

  const results = ROWS.map((row) => {
    const pick = (phase, key) => row.samples.map((s) => s[phase][key]);
    return {
      row: row.name,
      startMs: row.times.map((t) => t.startMs),
      reportMs: row.times.map((t) => t.reportMs),
      untilReportMs: row.times.map((t) => t.startMs + t.reportMs),
      modulesAtStart: pick('atStart', 'modules'),
      modulesAfter: pick('afterReports', 'modules'),
      appModulesAtStart: pick('atStart', 'appModules'),
      appModulesAfter: pick('afterReports', 'appModules'),
      packagesAtStart: pick('atStart', 'packages'),
      packagesAfter: pick('afterReports', 'packages'),
      builtinsAtStart: pick('atStart', 'builtins'),
      builtinsAfter: pick('afterReports', 'builtins'),
      areaAtStart: row.samples[0].atStart.areaPackages,
      areaAfter: row.samples[0].afterReports.areaPackages,
      heapAtStartMb: pick('atStart', 'heapMb'),
      heapAfterMb: pick('afterReports', 'heapMb'),
      rssAtStartMb: pick('atStart', 'rssMb'),
    };
  });

  const out = [];
  out.push(
    `Node.js ${process.versions.node}, ${os.platform()} ${os.arch()}, ${os.cpus()[0].model}; ` +
      `ES modules (\`"type": "module"\`, \`module: nodenext\`); ` +
      `@leyyo/core ${version('@leyyo/core')}, @leyyo/server ${version('@leyyo/server')}, ` +
      `@nestjs/core ${version('@nestjs/core')} on Express; ${runs} fresh processes per row and pass.`,
  );
  out.push('');
  out.push(
    '| Row | Modules at start (app + packages) | Packages at start | Area packages at start | Modules after `/reports` | Packages after | First 200 of `/ping` | First `/reports` | Spawn to `/reports` | Heap at start | Heap after `/reports` |',
  );
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [index, r] of results.entries()) {
    const area = (list) => (list.length ? list.join(', ') : 'none');
    out.push(
      `| ${ROWS[index].label} | ${spread(r.modulesAtStart, 0, '')} (${spread(r.appModulesAtStart, 0, '')} + ` +
        `${spread(r.modulesAtStart.map((m, k) => m - r.appModulesAtStart[k]), 0, '')}) | ` +
        `${spread(r.packagesAtStart, 0, '')} | ${area(r.areaAtStart)} | ${spread(r.modulesAfter, 0, '')} | ` +
        `${spread(r.packagesAfter, 0, '')} | ${spread(r.startMs, 0, ' ms')} | ${spread(r.reportMs, 1, ' ms')} | ` +
        `${spread(r.untilReportMs, 0, ' ms')} | ${spread(r.heapAtStartMb, 1, ' MB')} | ${spread(r.heapAfterMb, 1, ' MB')} |`,
    );
  }
  out.push('');
  out.push('```json');
  out.push(
    JSON.stringify(
      results.map((r) => ({
        ...r,
        startMs: r.startMs.map(Math.round),
        reportMs: r.reportMs.map((v) => Math.round(v * 10) / 10),
        untilReportMs: r.untilReportMs.map(Math.round),
        heapAtStartMb: r.heapAtStartMb.map((v) => Math.round(v * 10) / 10),
        heapAfterMb: r.heapAfterMb.map((v) => Math.round(v * 10) / 10),
        rssAtStartMb: r.rssAtStartMb.map(Math.round),
      })),
    ),
  );
  out.push('```');
  process.stdout.write(`${out.join('\n')}\n`);
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
  process.exitCode = 1;
});
