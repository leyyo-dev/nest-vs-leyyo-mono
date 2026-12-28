'use strict';
/*
 * Lazy loading, NestJS next to Leyyo: one application of five feature areas (rentals, billing,
 * reports, notifications, admin), each with a controller, a service and a package of its own.
 *
 *   node workspaces/lazy/commands/lazy.cjs [--runs 20] [--no-build] [--no-bundle] [--timing-only]
 *        [--suffix quiet]
 *
 * `--no-build` measures the builds as they are, the bundles too when they exist (`dist-bundle/`);
 * `--timing-only` runs pass 1 alone (modules, heap and RSS are deterministic); `--suffix quiet`
 * writes `lazy-<date>-quiet.json`, beside the file of a full run of the same day.
 *
 * Five rows, each started from its build (`node dist/....js`, ES modules as `nest new` 12 makes
 * them) on the Node.js of `.nvmrc`, in a fresh process every time:
 *   - leyyo-eager  the controllers import their services and packages at start
 *   - leyyo        the controllers are marked `@Lazy()`, mounted from `src/leyyo/gen/lazy.ts` and
 *                  imported, with their services and packages, by their first request
 *   - leyyo-units  the services are catalog units (`defineUnit`), taken through `lazyEntry`
 *   - nest-eager   the areas are modules imported by the application module
 *   - nest-lazy    the controllers load their area's module with `LazyModuleLoader`
 * and the same five bundled into one file each with esbuild (`dist-bundle/....mjs`; `--no-bundle`
 * leaves them out).
 *
 * Two passes of N runs each, the rows alternating:
 *   1. Timing, with nothing preloaded: from the spawn to the first 200 of `GET /ping` (no area),
 *      then the time of the first `GET /reports` (the reports area, PDFKit).
 *   2. Modules, heap and RSS, with `measure.cjs` preloaded: the modules loaded
 *      (module.registerHooks, ESM and CommonJS alike), the heap after a full collection and the
 *      RSS, once after the first 200 of `/ping` and once after the first `/reports`.
 *
 * It prints the tables (the rows, then eager against eager and lazy against lazy with
 * (Nest − Leyyo) / Nest) and writes every run to `workspaces/lazy/results/lazy-<date>.json`. The
 * method and the last results are in workspaces/lazy/README.md.
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spread, compareRow, bundle, NEST_OPTIONAL } = require('./stats.cjs');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const MEASURE = path.join(__dirname, 'measure.cjs');
const AREA_PACKAGES = ['luxon', 'stripe', 'pdfkit', 'nodemailer', 'exceljs'];
const START_TIMEOUT_MS = 30000;

const row = (name, label, folder, entry, prefix) => ({
  name,
  label,
  cwd: path.join(TOPIC, folder),
  entry: `dist/${entry}.js`,
  bundleOf: entry,
  prefix,
});
const PLAIN_ROWS = [
  row('leyyo-eager', 'Leyyo, eager controllers', 'leyyo', 'eager-main', '/eager'),
  row('leyyo', 'Leyyo, `@Lazy()` controllers', 'leyyo', 'main', ''),
  row('leyyo-units', 'Leyyo, units (`lazyEntry`)', 'leyyo', 'units-main', '/units'),
  row('nest-eager', 'NestJS, eager modules', 'nest', 'eager-main', ''),
  row('nest-lazy', 'NestJS, `LazyModuleLoader`', 'nest', 'lazy-main', ''),
];
const bundled = (r) => ({
  ...r,
  name: `${r.name}-bundle`,
  label: `${r.label}, bundled`,
  entry: `dist-bundle/${r.bundleOf}.mjs`,
});
/** Eager against eager, lazy against lazy: [Leyyo row, NestJS row]. */
const PAIRS = [
  ['leyyo-eager', 'nest-eager', 'Eager against eager'],
  ['leyyo', 'nest-lazy', 'Lazy against lazy: `@Lazy()` controllers and `LazyModuleLoader`'],
  ['leyyo-units', 'nest-lazy', 'Lazy against lazy: units and `LazyModuleLoader`'],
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

function start(r, port, preload) {
  const args = preload ? ['--require', MEASURE, r.entry] : [r.entry];
  const child = spawn(process.execPath, args, {
    cwd: r.cwd,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      DEPLOY_ENV: 'production',
      NO_COLOR: '1',
    },
    stdio: preload ? ['ignore', 'ignore', 'ignore', 'ipc'] : 'ignore',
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

const ms = (from) => Number(process.hrtime.bigint() - from) / 1e6;

async function getReports(r, port) {
  const status = await get(port, `${r.prefix}/reports`);
  if (status !== 200) throw new Error(`${r.name} answered ${status} on ${r.prefix}/reports`);
}

/** Pass 1: spawn to the first 200 of /ping, then the first /reports. */
async function timeRun(r, port) {
  const started = process.hrtime.bigint();
  const child = start(r, port, false);
  try {
    await firstOk(child, port, '/ping');
    const startMs = ms(started);
    const before = process.hrtime.bigint();
    await getReports(r, port);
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

/** Pass 2: modules, heap and RSS after the start and after the first /reports. */
async function measureRun(r, port) {
  const child = start(r, port, true);
  try {
    await firstOk(child, port, '/ping');
    const atStart = summarize(await ask(child));
    await getReports(r, port);
    const afterReports = summarize(await ask(child));
    return { atStart, afterReports };
  } finally {
    await stop(child);
  }
}

const round1 = (v) => Math.round(v * 10) / 10;

async function main() {
  const runs = Number(arg('--runs', '20'));
  const withBundle = !process.argv.includes('--no-bundle');
  const isBuilt = process.argv.includes('--no-build');
  const isTimingOnly = process.argv.includes('--timing-only');
  const fileSuffix = arg('--suffix', '');
  const nvmrc = fs.readFileSync(path.join(REPO, '.nvmrc'), 'utf8').trim();
  if (process.versions.node.split('.')[0] !== nvmrc.split('.')[0]) {
    throw new Error(`run on Node.js ${nvmrc} (.nvmrc), not ${process.versions.node}`);
  }
  if (!isBuilt) {
    log('building');
    for (const dir of ['leyyo', 'nest']) {
      execFileSync('npm', ['run', 'build'], { cwd: path.join(TOPIC, dir), stdio: 'ignore' });
    }
  }
  const rows = [...PLAIN_ROWS];
  if (withBundle) {
    log('bundling');
    for (const r of PLAIN_ROWS) {
      const b = bundled(r);
      // With --no-build an existing bundle is measured as it is, like the build it was made from.
      if (!isBuilt || !fs.existsSync(path.join(r.cwd, b.entry))) {
        bundle(r.cwd, r.bundleOf, r.name.startsWith('nest') ? NEST_OPTIONAL : []);
      }
      rows.push(b);
    }
  }
  for (const r of rows) {
    r.times = [];
    r.samples = [];
  }

  let port = 39200;
  // One start per row first, not counted: it fills the file cache of the operating system.
  log('warm-up: 1 start per row, not counted');
  for (const r of rows) await timeRun(r, port++);
  log(`timing: ${runs} runs per row, alternating`);
  for (let i = 0; i < runs; i++) {
    const order = rows.map((_, k) => rows[(k + i) % rows.length]);
    for (const r of order) r.times.push(await timeRun(r, port++));
  }
  if (!isTimingOnly) {
    log(`modules, heap and RSS: ${runs} runs per row, alternating`);
    for (let i = 0; i < runs; i++) {
      const order = rows.map((_, k) => rows[(k + i) % rows.length]);
      for (const r of order) r.samples.push(await measureRun(r, port++));
    }
  }

  const results = rows.map((r) => {
    const timing = {
      row: r.name,
      startMs: r.times.map((t) => t.startMs),
      reportMs: r.times.map((t) => t.reportMs),
      untilReportMs: r.times.map((t) => t.startMs + t.reportMs),
    };
    if (isTimingOnly) return timing;
    const pick = (phase, key) => r.samples.map((s) => s[phase][key]);
    return {
      ...timing,
      modulesAtStart: pick('atStart', 'modules'),
      modulesAfter: pick('afterReports', 'modules'),
      appModulesAtStart: pick('atStart', 'appModules'),
      appModulesAfter: pick('afterReports', 'appModules'),
      packagesAtStart: pick('atStart', 'packages'),
      packagesAfter: pick('afterReports', 'packages'),
      builtinsAtStart: pick('atStart', 'builtins'),
      builtinsAfter: pick('afterReports', 'builtins'),
      areaAtStart: r.samples[0].atStart.areaPackages,
      areaAfter: r.samples[0].afterReports.areaPackages,
      heapAtStartMb: pick('atStart', 'heapMb'),
      heapAfterMb: pick('afterReports', 'heapMb'),
      rssAtStartMb: pick('atStart', 'rssMb'),
      rssAfterMb: pick('afterReports', 'rssMb'),
    };
  });
  const byName = new Map(results.map((r) => [r.row, r]));

  const meta = {
    date: new Date().toISOString(),
    node: process.versions.node,
    platform: `${os.platform()} ${os.arch()}`,
    cpu: os.cpus()[0].model,
    versions: Object.fromEntries(
      [
        '@leyyo/core',
        '@leyyo/server',
        '@leyyo/server-node',
        '@nestjs/core',
        '@nestjs/platform-express',
        'esbuild',
      ].map((name) => [name, version(name)]),
    ),
    runs,
    passes: isTimingOnly ? ['timing'] : ['timing', 'modules'],
  };
  const out = [];
  out.push(
    `Node.js ${meta.node}, ${meta.platform}, ${meta.cpu}; ES modules (\`"type": "module"\`, ` +
      `\`module: nodenext\`); @leyyo/core ${meta.versions['@leyyo/core']}, @leyyo/server ` +
      `${meta.versions['@leyyo/server']}, @nestjs/core ${meta.versions['@nestjs/core']} on Express` +
      `${withBundle ? `, esbuild ${meta.versions.esbuild}` : ''}; ${runs} fresh processes per row and pass.`,
  );
  out.push('');
  if (!isTimingOnly) {
    out.push(
      '| Row | Modules at start (app + packages) | Packages at start | Area packages at start | Modules after `/reports` | First 200 of `/ping` | First `/reports` | Spawn to `/reports` | Heap at start | Heap after `/reports` | RSS at start | RSS after `/reports` |',
    );
    out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const [index, r] of results.entries()) {
      const area = (list) => (list.length ? list.join(', ') : 'none');
      out.push(
        `| ${rows[index].label} | ${spread(r.modulesAtStart, 0, '')} (${spread(r.appModulesAtStart, 0, '')} + ` +
          `${spread(r.modulesAtStart.map((m, k) => m - r.appModulesAtStart[k]), 0, '')}) | ` +
          `${spread(r.packagesAtStart, 0, '')} | ${area(r.areaAtStart)} | ${spread(r.modulesAfter, 0, '')} | ` +
          `${spread(r.startMs, 0, ' ms')} | ${spread(r.reportMs, 1, ' ms')} | ` +
          `${spread(r.untilReportMs, 0, ' ms')} | ${spread(r.heapAtStartMb, 1, ' MB')} | ${spread(r.heapAfterMb, 1, ' MB')} | ` +
          `${spread(r.rssAtStartMb, 0, ' MB')} | ${spread(r.rssAfterMb, 0, ' MB')} |`,
      );
    }
  }
  out.push('');
  const comparisons = [];
  const suffixes = withBundle ? ['', '-bundle'] : [''];
  for (const suffix of suffixes) {
    for (const [leyyoName, nestName, title] of PAIRS) {
      const l = byName.get(leyyoName + suffix);
      const n = byName.get(nestName + suffix);
      out.push(`#### ${title}${suffix ? ', bundled' : ''}`);
      out.push('');
      out.push('| Measure | Leyyo | NestJS | (Nest − Leyyo) / Nest |');
      out.push('| --- | --- | --- | --- |');
      const measures = [
        ['Modules at start', 'modulesAtStart', 0, ''],
        ['Modules after `/reports`', 'modulesAfter', 0, ''],
        ['First 200 of `/ping`', 'startMs', 0, ' ms'],
        ['First `/reports`', 'reportMs', 1, ' ms'],
        ['Spawn to `/reports`', 'untilReportMs', 0, ' ms'],
        ['Heap at start', 'heapAtStartMb', 1, ' MB'],
        ['Heap after `/reports`', 'heapAfterMb', 1, ' MB'],
        ['RSS at start', 'rssAtStartMb', 0, ' MB'],
        ['RSS after `/reports`', 'rssAfterMb', 0, ' MB'],
      ];
      const data = [];
      for (const [label, key, digits, unit] of measures) {
        if (suffix && key.startsWith('modules')) continue; // one file: the module count says nothing
        if (isTimingOnly && !key.endsWith('Ms')) continue; // pass 2 not run
        const c = compareRow(label, n[key], l[key], digits, unit);
        out.push(c.line);
        data.push(c.data);
      }
      out.push('');
      comparisons.push({ leyyo: leyyoName + suffix, nest: nestName + suffix, data });
    }
  }
  const raw = results.map((r) => ({
    ...r,
    startMs: r.startMs.map(Math.round),
    reportMs: r.reportMs.map(round1),
    untilReportMs: r.untilReportMs.map(Math.round),
    ...(isTimingOnly
      ? {}
      : {
          heapAtStartMb: r.heapAtStartMb.map(round1),
          heapAfterMb: r.heapAfterMb.map(round1),
          rssAtStartMb: r.rssAtStartMb.map(round1),
          rssAfterMb: r.rssAfterMb.map(round1),
        }),
  }));
  const name = `lazy-${meta.date.slice(0, 10)}${fileSuffix ? `-${fileSuffix}` : ''}.json`;
  const file = path.join(TOPIC, 'results', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ meta, rows: raw, comparisons }, null, 1)}\n`);
  out.push(`Every run: \`${path.relative(REPO, file)}\`.`);
  process.stdout.write(`${out.join('\n')}\n`);
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
  process.exitCode = 1;
});
