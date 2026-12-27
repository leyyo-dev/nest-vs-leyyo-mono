'use strict';
/*
 * The first minute of a process, as a serverless function lives it, NestJS next to Leyyo: the
 * twenty feature areas of `workspaces/lazy-curve`, built again in this topic, as plain
 * `node dist/<entry>.js` and bundled into one file with esbuild (`dist-bundle/<entry>.mjs`).
 *
 *   node workspaces/first-minute/commands/measure.cjs [--quick] [--no-build]
 *        [--only wake,minute] [--rows leyyo-lazy,nest-lazy] [--builds plain,bundled,split]
 *        [--runs 20] [--memory-runs 5] [--minute-runs 5] [--minute-memory-runs 2]
 *        [--points 1,10,30,60] [--rate 10] [--suffix linux-512m]
 *
 * One application process is alive at a time; the rows alternate from run to run. Two parts:
 *
 *   wake    the waking request: a fresh process is spawned and one route is asked until it
 *           answers 200 (a refused connection is asked again 2 ms later); the time from just
 *           before the spawn to the end of that answer. Four first requests: `/ping` (no area),
 *           rentals (luxon, light), billing (stripe, heavy) and admin (exceljs, the heaviest).
 *           Pass 1, nothing preloaded: the time, and the RSS of the process read from outside
 *           right after the answer. Pass 2, `../../lazy/commands/measure.cjs` preloaded: the
 *           modules, the area packages, the heap after a full collection and the RSS.
 *   minute  the first minute in real time: a fresh process, woken by rentals, then the three
 *           per-minute areas of lazy-curve (coupons, billing, rentals, in turn) at `--rate`
 *           requests a second on one kept-alive connection, one request at a time, until 60 s
 *           after the spawn. At 1, 10, 30 and 60 s after the spawn: the requests answered, the
 *           time spent answering (the waking request, spawn to answer, plus the time of every
 *           later request), p50 and p99 of the later requests, and the RSS from outside. Pass 2,
 *           with the preload: the modules, the heap after a full collection and the RSS at the
 *           same points.
 *
 * `--quick` proves the command end to end in about two minutes (one run per row, a 3 s minute);
 * its numbers mean nothing. Every run and every request is written to
 * `workspaces/first-minute/results/first-minute-<date>[-suffix].json`, and the tables of the
 * README are printed as Markdown. The README says how it runs on a function-shaped machine (one
 * vCPU, 512 MB or 1024 MB, a container limit).
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { median, percentile, spread, compare, pctText } = require('../../lazy/commands/stats.cjs');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const PRELOAD = path.join(REPO, 'workspaces', 'lazy', 'commands', 'measure.cjs');
const START_TIMEOUT_MS = 60000;
const MB = 1024 * 1024;

/** The packages of the twenty areas, in the order of lazy-curve. */
const AREA_PACKAGES = [
  'luxon',
  'nanoid',
  'class-transformer',
  'libphonenumber-js',
  'stripe',
  'validator',
  'html-entities',
  'smol-toml',
  'pdfkit',
  'yaml',
  'ajv',
  'croner',
  'nodemailer',
  'fflate',
  'graphql',
  'kafkajs',
  'exceljs',
  'pg',
  'ws',
  'dataloader',
];

const ROWS = [
  {
    name: 'leyyo-eager',
    side: 'leyyo',
    entry: 'eager-main',
    prefix: '/eager',
    label: 'Leyyo, eager controllers',
  },
  {
    name: 'leyyo-eager-warm',
    side: 'leyyo',
    entry: 'eager-main',
    prefix: '/eager',
    label: 'Leyyo, eager controllers, warmed after listen',
    env: { SERVER_SHOULD_WARM_UP: 'true' },
  },
  {
    name: 'leyyo-lazy',
    side: 'leyyo',
    entry: 'main',
    prefix: '',
    label: 'Leyyo, `@Lazy()` controllers',
  },
  {
    name: 'leyyo-units',
    side: 'leyyo',
    entry: 'units-main',
    prefix: '/units',
    label: 'Leyyo, units (`lazyEntry`)',
  },
  {
    name: 'nest-eager',
    side: 'nest',
    entry: 'eager-main',
    prefix: '',
    label: 'NestJS, eager modules',
  },
  {
    name: 'nest-lazy',
    side: 'nest',
    entry: 'lazy-main',
    prefix: '',
    label: 'NestJS, `LazyModuleLoader`',
  },
];
/** [Leyyo row, NestJS row, title]: eager against eager, lazy against lazy. */
const PAIRS = [
  ['leyyo-eager', 'nest-eager', 'Eager: Leyyo / NestJS'],
  ['leyyo-eager-warm', 'nest-eager', 'Eager: Leyyo warmed after listen / NestJS'],
  ['leyyo-lazy', 'nest-lazy', 'Lazy: `@Lazy()` / `LazyModuleLoader`'],
  ['leyyo-units', 'nest-lazy', 'Lazy: units / `LazyModuleLoader`'],
];
const BUILDS = [
  { name: 'plain', label: 'plain `node dist`', file: (row) => `dist/${row.entry}.js` },
  { name: 'bundled', label: 'bundled, one file', file: (row) => `dist-bundle/${row.entry}.mjs` },
  { name: 'split', label: 'bundled, split', file: (row) => `dist-split/${row.entry}.mjs` },
];
/** The first requests of the waking part; `area` is `undefined` for `/ping`. */
const FIRSTS = [
  { name: 'ping', label: '`/ping` (no area)' },
  { name: 'rentals', area: 'rentals', label: 'rentals (luxon)' },
  { name: 'billing', area: 'billing', label: 'billing (stripe)' },
  { name: 'admin', area: 'admin', label: 'admin (exceljs)' },
];
/** The traffic of the minute after the waking request (rentals): the per-minute areas in turn. */
const MINUTE_AREAS = ['coupons', 'billing', 'rentals'];

const has = (name) => process.argv.includes(name);
function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const list = (name, fallback) => arg(name, fallback).split(',').filter(Boolean);

const QUICK = has('--quick');
const ONLY = list('--only', 'wake,minute');
const RUNS = Number(arg('--runs', QUICK ? '1' : '20'));
const MEMORY_RUNS = Number(arg('--memory-runs', QUICK ? '1' : '5'));
const MINUTE_RUNS = Number(arg('--minute-runs', QUICK ? '1' : '5'));
const MINUTE_MEMORY_RUNS = Number(arg('--minute-memory-runs', QUICK ? '1' : '2'));
const POINTS = list('--points', QUICK ? '1,2,3' : '1,10,30,60').map(Number);
const RATE = Number(arg('--rate', '10'));
const SUFFIX = arg('--suffix', QUICK ? 'quick' : '');
const rows = ROWS.filter((r) => list('--rows', ROWS.map((x) => x.name).join(',')).includes(r.name));
const builds = BUILDS.filter((b) => list('--builds', 'plain,bundled').includes(b.name));

const log = (line) => process.stderr.write(`${line}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const since = (from) => Number(process.hrtime.bigint() - from) / 1e6;
const round = (value, digits = 3) => Number(value.toFixed(digits));
const routeOf = (row, area) => (area === undefined ? '/ping' : `${row.prefix}/${area}`);

function version(name) {
  return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
    .version;
}

/** A port nobody listens on now. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** One GET; resolves with the status once the body ended, rejects when the connection fails. */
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
 * Asks `route` until it answers 200; a refused connection, or the 503 Leyyo's `/ping` answers
 * until the server is warm (the startup probe of lazy-curve), is asked again 2 ms later.
 */
async function wake(child, port, route) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`exited with ${child.exitCode}`);
    try {
      await getOk(port, route);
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

/** The processes started and not stopped yet; killed on every way out of this command. */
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

/** Starts a row's build as a function platform starts it: production, nothing read from stdin. */
function start(row, build, port, isPreloaded) {
  const file = build.file(row);
  const args = isPreloaded ? ['--require', PRELOAD, file] : [file];
  const child = spawn(process.execPath, args, {
    cwd: path.join(TOPIC, row.side),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      DEPLOY_ENV: 'production',
      NO_COLOR: '1',
      ...row.env,
    },
    stdio: isPreloaded ? ['ignore', 'ignore', 'ignore', 'ipc'] : ['ignore', 'ignore', 'ignore'],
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

/** The RSS of a process in MB, read from outside it: `/proc` on Linux, `ps` elsewhere. */
function rssOf(pid) {
  try {
    if (process.platform === 'linux') {
      const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      return Number(/VmRSS:\s+(\d+)/.exec(status)[1]) / 1024;
    }
    return (
      Number(execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' })) / 1024
    );
  } catch {
    return Number.NaN;
  }
}

/** A file of the cgroup v2 this command runs in (a container), or `undefined`. */
function cgroup(file) {
  try {
    return fs.readFileSync(`/sys/fs/cgroup/${file}`, 'utf8').trim();
  } catch {
    return undefined;
  }
}

/** The package of a node_modules URL: `pdfkit`, `@nestjs/core`. */
function packageOf(url) {
  const parts = url.split('/node_modules/').pop().split('/');
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

/** Modules, area packages, heap after a full collection and RSS, through the preload. */
function measure(child) {
  return new Promise((resolve, reject) => {
    const onExit = (code) => reject(new Error(`exited with ${code}`));
    const onMessage = (m) => {
      if (!m || !Array.isArray(m.urls)) return;
      child.off('message', onMessage);
      child.off('exit', onExit);
      const files = m.urls.filter((u) => u.startsWith('file:'));
      const packages = new Set(files.filter((u) => u.includes('/node_modules/')).map(packageOf));
      resolve({
        modules: files.length,
        areaPackages: AREA_PACKAGES.filter((p) => packages.has(p)).length,
        heapMb: round(m.heapUsed / MB),
        rssMb: round(m.rss / MB),
      });
    };
    child.on('message', onMessage);
    child.once('exit', onExit);
    child.send('measure');
  });
}

/** One run; a run whose process fails is logged and run once more, so one stray failure does not lose the pass. */
async function once(label, fn) {
  try {
    return await fn();
  } catch (e) {
    log(`${label}: ${e instanceof Error ? e.message : String(e)}; run again`);
    return fn();
  }
}

/** The waking request of one fresh process. */
async function wakeRun(row, build, first, isPreloaded) {
  const port = await freePort();
  const route = routeOf(row, first.area);
  const from = process.hrtime.bigint();
  const child = start(row, build, port, isPreloaded);
  try {
    await wake(child, port, route);
    const wakeMs = round(since(from));
    if (isPreloaded) return await measure(child);
    return { wakeMs, rssMb: round(rssOf(child.pid)) };
  } finally {
    await stop(child);
  }
}

/** The first minute of one fresh process, in real time. */
async function minuteRun(row, build, isPreloaded) {
  const port = await freePort();
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const interval = 1000 / RATE;
  const from = process.hrtime.bigint();
  const child = start(row, build, port, isPreloaded);
  try {
    await wake(child, port, routeOf(row, 'rentals'));
    const wakeMs = since(from);
    const latencies = [];
    const points = [];
    const snapshot = async (at) => {
      const sorted = [...latencies];
      const point = {
        at,
        takenAtMs: round(since(from), 0),
        answered: latencies.length + 1,
        totalMs: round(wakeMs + latencies.reduce((sum, v) => sum + v, 0)),
        p50Ms: sorted.length ? round(percentile(sorted, 50)) : null,
        p99Ms: sorted.length ? round(percentile(sorted, 99)) : null,
        maxMs: sorted.length ? round(Math.max(...sorted)) : null,
      };
      if (isPreloaded) Object.assign(point, await measure(child));
      else point.rssMb = round(rssOf(child.pid));
      const current = cgroup('memory.current');
      if (current !== undefined) point.cgroupMb = round(Number(current) / MB);
      points.push(point);
    };
    const pending = [...POINTS];
    for (let k = 1; ; k++) {
      const due = wakeMs + k * interval;
      // A point that falls before the next request is read at its own time (later when the
      // waking request itself took longer; `takenAtMs` says when).
      while (pending.length > 0 && due >= pending[0] * 1000) {
        const wait = pending[0] * 1000 - since(from);
        if (wait > 0) await sleep(wait);
        await snapshot(pending.shift());
      }
      if (pending.length === 0) break;
      const wait = due - since(from);
      if (wait > 0) await sleep(wait);
      const sent = process.hrtime.bigint();
      await getOk(port, routeOf(row, MINUTE_AREAS[(k - 1) % MINUTE_AREAS.length]), agent);
      latencies.push(round(since(sent)));
    }
    return { wakeMs: round(wakeMs), points, latencies };
  } finally {
    agent.destroy();
    await stop(child);
  }
}

/** Runs `fn` `runs` times per cell, the cells alternating, one process at a time. */
async function alternate(cells, runs, label, fn) {
  const results = cells.map(() => []);
  for (let i = 0; i < runs; i++) {
    for (let k = 0; k < cells.length; k++) {
      const index = (k + i) % cells.length;
      results[index].push(await once(`${label}, ${cells[index].id}`, () => fn(cells[index])));
    }
    log(`${label}: run ${i + 1} of ${runs}`);
  }
  return results;
}

/** Lines of a file without blank lines and comments. */
function codeLines(file) {
  let isBlock = false;
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => {
      const text = line.trim();
      if (isBlock) {
        if (text.includes('*/')) isBlock = false;
        return false;
      }
      if (text.startsWith('/*')) {
        isBlock = !text.includes('*/');
        return false;
      }
      return text !== '' && !text.startsWith('//');
    }).length;
}

function buildAll() {
  for (const side of ['leyyo', 'nest']) {
    log(`build: ${side}`);
    execFileSync('npm', ['run', 'build'], { cwd: path.join(TOPIC, side), stdio: 'ignore' });
  }
}

const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '–');
const f0 = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString('en-US') : '–');
const table = (head, lines) => [
  `| ${head.join(' | ')} |`,
  `| ${head.map(() => '---').join(' | ')} |`,
  ...lines.map((cells) => `| ${cells.join(' | ')} |`),
];

async function main() {
  if (!has('--no-build')) buildAll();
  const started = Date.now();
  const out = [];
  const result = {
    topic: 'first-minute',
    date: new Date().toISOString().slice(0, 10),
    isQuick: QUICK,
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.availableParallelism(),
    cgroup: { memoryMax: cgroup('memory.max'), cpuMax: cgroup('cpu.max') },
    versions: Object.fromEntries(
      [
        '@leyyo/core',
        '@leyyo/server',
        '@leyyo/server-node',
        '@nestjs/core',
        '@nestjs/platform-express',
        'esbuild',
        ...AREA_PACKAGES,
      ].map((name) => [name, version(name)]),
    ),
    parameters: {
      runs: RUNS,
      memoryRuns: MEMORY_RUNS,
      minuteRuns: MINUTE_RUNS,
      minuteMemoryRuns: MINUTE_MEMORY_RUNS,
      points: POINTS,
      rate: RATE,
      rows: rows.map((r) => r.name),
      builds: builds.map((b) => b.name),
      firsts: FIRSTS.map((f) => f.name),
      minuteAreas: MINUTE_AREAS,
      env: { NODE_ENV: 'production', DEPLOY_ENV: 'production', NO_COLOR: '1' },
    },
    bundles: [],
    code: [],
    wake: [],
    minute: [],
    comparisons: [],
  };
  const limit = result.cgroup.memoryMax;
  out.push(
    `Node.js ${process.version.slice(1)}, ${result.platform}, ${result.cpu}, ${result.cpus} CPUs` +
      (limit && limit !== 'max' ? `, memory limit ${f0(Number(limit) / MB)} MB` : '') +
      (result.cgroup.cpuMax && !result.cgroup.cpuMax.startsWith('max')
        ? `, cpu.max ${result.cgroup.cpuMax}`
        : '') +
      `; \`@leyyo/core\` ${version('@leyyo/core')}, \`@leyyo/server\` ${version('@leyyo/server')}; ` +
      `\`@nestjs/core\` ${version('@nestjs/core')} on Express; esbuild ${version('esbuild')}; ` +
      `${RUNS} fresh processes per cell for the waking request and ${MEMORY_RUNS} more for the memory; ` +
      `${MINUTE_RUNS} minutes per row for the times and ${MINUTE_MEMORY_RUNS} more for the memory, ` +
      `${RATE} requests a second; median (min–max), a single value when every run gave the same.`,
    '',
  );

  // What each side carries and writes to be bundled.
  out.push('#### The packages', '');
  const sizeLines = [];
  for (const row of rows) {
    const cwd = path.join(TOPIC, row.side);
    const plain = fs
      .readdirSync(path.join(cwd, 'dist'), { recursive: true })
      .filter((file) => String(file).endsWith('.js'));
    const bundle = path.join(cwd, 'dist-bundle', `${row.entry}.mjs`);
    const bytes = fs.existsSync(bundle) ? fs.statSync(bundle).size : Number.NaN;
    result.bundles.push({
      row: row.name,
      file: `dist-bundle/${row.entry}.mjs`,
      bytes,
      distFiles: plain.length,
    });
    sizeLines.push([row.label, `\`dist-bundle/${row.entry}.mjs\``, `${f1(bytes / MB)} MB`]);
  }
  out.push(...table(['Row', 'Bundle', 'Size'], sizeLines), '');
  const codeRows = [];
  for (const side of ['leyyo', 'nest']) {
    const file = path.join(TOPIC, side, 'commands', 'bundle.cjs');
    const lines = codeLines(file);
    result.code.push({ side, file: `${side}/commands/bundle.cjs`, lines });
    codeRows.push([
      side === 'leyyo' ? 'Leyyo' : 'NestJS',
      `\`${side}/commands/bundle.cjs\``,
      '1',
      String(lines),
    ]);
  }
  out.push(...table(['Side', 'Written to be bundled', 'Files', 'Lines'], codeRows), '');

  const cells = builds.flatMap((build) =>
    rows.map((row) => ({ id: `${row.name} ${build.name}`, row, build })),
  );

  if (ONLY.includes('wake')) {
    const wakeCells = cells.flatMap((c) =>
      FIRSTS.map((first) => ({ ...c, id: `${c.id} ${first.name}`, first })),
    );
    const timings = await alternate(wakeCells, RUNS, 'wake, times', (c) =>
      wakeRun(c.row, c.build, c.first, false),
    );
    const memories = await alternate(wakeCells, MEMORY_RUNS, 'wake, memory', (c) =>
      wakeRun(c.row, c.build, c.first, true),
    );
    wakeCells.forEach((c, i) =>
      result.wake.push({
        row: c.row.name,
        build: c.build.name,
        first: c.first.name,
        runs: timings[i],
        memory: memories[i],
      }),
    );
    const of = (row, build, first) =>
      result.wake.find(
        (w) => w.row === row.name && w.build === build.name && w.first === first.name,
      );
    for (const build of builds) {
      out.push(`#### The waking request, ${build.label}: spawn to the answer`, '');
      out.push(
        ...table(
          ['Row', ...FIRSTS.map((f) => f.label)],
          rows.map((row) => [
            row.label,
            ...FIRSTS.map((first) =>
              spread(
                of(row, build, first).runs.map((r) => r.wakeMs),
                0,
                ' ms',
              ),
            ),
          ]),
        ),
        '',
      );
      out.push(`#### After the waking request, ${build.label}: memory`, '');
      const isPlain = build.name === 'plain';
      out.push(
        isPlain
          ? 'Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).'
          : 'Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.',
        '',
      );
      out.push(
        ...table(
          ['Row', ...FIRSTS.map((f) => f.label)],
          rows.map((row) => [
            row.label,
            ...FIRSTS.map((first) => {
              const w = of(row, build, first);
              const heap = `${f1(median(w.memory.map((m) => m.heapMb)))} MB`;
              const rss = `${f0(median(w.runs.map((r) => r.rssMb)))} MB`;
              if (!isPlain) return `${heap}, ${rss}`;
              const modules = f0(median(w.memory.map((m) => m.modules)));
              return `${modules}, ${median(w.memory.map((m) => m.areaPackages))}, ${heap}, ${rss}`;
            }),
          ]),
        ),
        '',
      );
    }
    // Like with like: (Nest − Leyyo) / Nest of the medians, "equal" where the ranges overlap.
    out.push('#### The waking request, like with like', '');
    const lines = [];
    for (const build of builds) {
      for (const first of FIRSTS) {
        const line = [`${build.label}, ${first.label}`];
        for (const [leyyoName, nestName, title] of PAIRS) {
          const leyyo = rows.find((r) => r.name === leyyoName);
          const nest = rows.find((r) => r.name === nestName);
          if (!leyyo || !nest) {
            line.push('–');
            continue;
          }
          const c = compare(
            of(nest, build, first).runs.map((r) => r.wakeMs),
            of(leyyo, build, first).runs.map((r) => r.wakeMs),
            0,
          );
          result.comparisons.push({
            part: 'wake',
            build: build.name,
            first: first.name,
            pair: title,
            ...c,
          });
          line.push(`${pctText(c)}: ${f0(c.leyyo.median)} / ${f0(c.nest.median)} ms`);
        }
        lines.push(line);
      }
    }
    out.push(...table(['Build, first request', ...PAIRS.map((p) => p[2])], lines), '');
    if (builds.length === 2) {
      const [a, b] = builds.map((x) => x.name);
      out.push(`#### ${a} against ${b}, each row against itself`, '');
      out.push(`(${a} − ${b}) / ${a} of the medians, positive when ${b} is faster.`, '');
      out.push(
        ...table(
          ['Row', ...FIRSTS.map((f) => f.label)],
          rows.map((row) => [
            row.label,
            ...FIRSTS.map((first) => {
              const c = compare(
                of(row, builds[0], first).runs.map((r) => r.wakeMs),
                of(row, builds[1], first).runs.map((r) => r.wakeMs),
                0,
              );
              result.comparisons.push({
                part: `${builds[0].name}-${builds[1].name}`,
                row: row.name,
                first: first.name,
                ...c,
              });
              return `${pctText(c)}: ${f0(c.nest.median)} → ${f0(c.leyyo.median)} ms`;
            }),
          ]),
        ),
        '',
      );
    }
  }

  if (ONLY.includes('minute')) {
    const timings = await alternate(cells, MINUTE_RUNS, 'minute, times', (c) =>
      minuteRun(c.row, c.build, false),
    );
    const memories = await alternate(cells, MINUTE_MEMORY_RUNS, 'minute, memory', (c) =>
      minuteRun(c.row, c.build, true),
    );
    cells.forEach((c, i) =>
      result.minute.push({
        row: c.row.name,
        build: c.build.name,
        runs: timings[i],
        memory: memories[i].map((m) => ({ wakeMs: m.wakeMs, points: m.points })),
      }),
    );
    const of = (row, build) =>
      result.minute.find((m) => m.row === row.name && m.build === build.name);
    const at = (runs, index, key) =>
      runs.map((r) => r.points[index][key]).filter((v) => v !== null);
    for (const build of builds) {
      out.push(`#### The first minute, ${build.label}`, '');
      const isPlain = build.name === 'plain';
      const lines = [];
      for (const row of rows) {
        const m = of(row, build);
        POINTS.forEach((point, index) => {
          const heap = `${f1(median(at(m.memory, index, 'heapMb')))} MB`;
          const modules = f0(median(at(m.memory, index, 'modules')));
          const packages = median(at(m.memory, index, 'areaPackages'));
          lines.push([
            index === 0 ? row.label : '',
            `${point} s`,
            f0(median(at(m.runs, index, 'answered'))),
            spread(at(m.runs, index, 'totalMs'), 0, ' ms'),
            at(m.runs, index, 'p50Ms').length ? spread(at(m.runs, index, 'p50Ms'), 2, ' ms') : '–',
            at(m.runs, index, 'p99Ms').length ? spread(at(m.runs, index, 'p99Ms'), 2, ' ms') : '–',
            isPlain ? `${modules}, ${packages}` : '–',
            heap,
            spread(at(m.runs, index, 'rssMb'), 0, ' MB'),
          ]);
        });
      }
      out.push(
        ...table(
          [
            'Row',
            'After the spawn',
            'Requests answered',
            'Time answering, the waking request included',
            'p50 of the later requests',
            'p99',
            'Modules, area packages',
            'Heap after `gc()`',
            'RSS',
          ],
          lines,
        ),
        '',
      );
    }
    out.push('#### The first minute, like with like', '');
    const last = POINTS.length - 1;
    const measures = [
      ['the waking request (rentals)', (m) => m.runs.map((r) => r.wakeMs), 0],
      ...POINTS.map((point, index) => [
        `time answering at ${point} s`,
        (m) => at(m.runs, index, 'totalMs'),
        0,
      ]),
      [`p50 at ${POINTS[last]} s`, (m) => at(m.runs, last, 'p50Ms'), 2],
      [`p99 at ${POINTS[last]} s`, (m) => at(m.runs, last, 'p99Ms'), 2],
      [`heap at ${POINTS[last]} s`, (m) => at(m.memory, last, 'heapMb'), 1],
      [`RSS at ${POINTS[0]} s`, (m) => at(m.runs, 0, 'rssMb'), 0],
      [`RSS at ${POINTS[last]} s`, (m) => at(m.runs, last, 'rssMb'), 0],
    ];
    const lines = [];
    for (const build of builds) {
      for (const [label, values, digits] of measures) {
        const line = [`${build.label}, ${label}`];
        for (const [leyyoName, nestName, title] of PAIRS) {
          const leyyo = rows.find((r) => r.name === leyyoName);
          const nest = rows.find((r) => r.name === nestName);
          if (!leyyo || !nest) {
            line.push('–');
            continue;
          }
          const c = compare(values(of(nest, build)), values(of(leyyo, build)), digits);
          result.comparisons.push({
            part: 'minute',
            build: build.name,
            measure: label,
            pair: title,
            ...c,
          });
          line.push(
            `${pctText(c)}: ${c.leyyo.median.toFixed(digits)} / ${c.nest.median.toFixed(digits)}`,
          );
        }
        lines.push(line);
      }
    }
    out.push(
      ...table(['Build, measure (Leyyo / NestJS; ms, MB)', ...PAIRS.map((p) => p[2])], lines),
      '',
    );
  }

  result.elapsedSeconds = Math.round((Date.now() - started) / 1000);
  const name = `first-minute-${result.date}${SUFFIX ? `-${SUFFIX}` : ''}.json`;
  fs.mkdirSync(path.join(TOPIC, 'results'), { recursive: true });
  fs.writeFileSync(path.join(TOPIC, 'results', name), `${JSON.stringify(result)}\n`);
  out.push(
    `Every run and every request: \`results/${name}\`; the run took ${f0(result.elapsedSeconds)} s.`,
  );
  process.stdout.write(`${out.join('\n')}\n`);
}

main().then(
  () => process.exit(0),
  (e) => {
    log(e instanceof Error ? (e.stack ?? e.message) : String(e));
    killAlive();
    process.exit(1);
  },
);
