'use strict';
/*
 * Cold start, NestJS next to Leyyo (nvl-14): the same application at 50 and at 200 routes, every
 * controller loaded at the start on both sides, as `tsc` builds it and bundled with esbuild.
 *
 *   node workspaces/cold-start/commands/measure.cjs            # the real run: builds, 20 + 10 processes per row
 *   node workspaces/cold-start/commands/measure.cjs --quick    # 2 + 1 processes per row, to see that it works
 *   node workspaces/cold-start/commands/measure.cjs --runs 30 --no-build
 *   node workspaces/cold-start/commands/measure.cjs --counts   # only the code counts, nothing started
 *
 * Twelve rows: {Leyyo, NestJS on Express, NestJS on Fastify} x {50, 200 routes} x {tsc output,
 * esbuild bundle}. Each is started from a copy outside the repository (`deploy.cjs`: the tsc
 * output with the production packages of the application alone, the bundle with only what its
 * side deploys beside it), ONE process at a time, with NODE_ENV=production and the output thrown away.
 *
 * Pass 1, timing, nothing preloaded (`--runs`, 20): the clock starts right before the spawn and
 * stops at the first 200 of `GET /ping` (polled every 2 ms on a new connection, a refused
 * connection retried). Then the RSS of the process is read with `ps`, the first `POST /bikes` is
 * timed (the first request with a body: validation and the handler), and the first `GET` of the
 * list of every resource (10 or 40 requests, summed). A start of `node -e ""` is timed in every
 * round as the floor.
 *
 * Pass 2, memory, `workspaces/lazy/commands/measure.cjs` preloaded (half of `--runs`, 10): after
 * the first 200 it answers the modules loaded (module.registerHooks), the heap after a full
 * collection and the RSS; again after every route has answered once (5 requests per resource).
 * The lines and bytes the process wrote to stdout and stderr by then are counted.
 *
 * The rows alternate, every round in another order; one start per row before the runs is not
 * counted. It prints the tables of the README as Markdown on stdout (progress on stderr) and
 * writes every run to `workspaces/cold-start/results/cold-start-<date>.json`.
 */
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { deploy } = require('./deploy.cjs');
const { RESOURCES, SIZES } = require('./generate.cjs');
const { median, spread, compare, pctText } = require('../../lazy/commands/stats.cjs');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const PRELOAD = path.join(REPO, 'workspaces', 'lazy', 'commands', 'measure.cjs');
const START_TIMEOUT_MS = 60000;
const MB = 1024 * 1024;

const KINDS = [
  { kind: 'leyyo', label: 'Leyyo', side: 'leyyo', entry: (size) => `main-${size}` },
  {
    kind: 'nest-express',
    label: 'NestJS, Express',
    side: 'nest',
    entry: (size) => `express-${size}.main`,
  },
  {
    kind: 'nest-fastify',
    label: 'NestJS, Fastify',
    side: 'nest',
    entry: (size) => `fastify-${size}.main`,
  },
];
const BUILDS = [
  { build: 'tsc', label: '`tsc` output' },
  { build: 'bundle', label: 'esbuild bundle' },
];
const ROWS = [];
for (const k of KINDS) {
  for (const b of BUILDS) {
    for (const size of Object.keys(SIZES).map(Number)) {
      ROWS.push({
        name: `${k.kind}-${b.build}-${size}`,
        kind: k.kind,
        side: k.side,
        build: b.build,
        size,
        label: `${k.label}, ${b.label}`,
        folder: b.build === 'tsc' ? k.side : `${k.side}-bundle`,
        entry: b.build === 'tsc' ? `dist/${k.entry(size)}.js` : `${k.entry(size)}.mjs`,
      });
    }
  }
}

const log = (line) => process.stderr.write(`${line}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function version(name) {
  return JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules', name, 'package.json'), 'utf8'))
    .version;
}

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

/** One request on a new connection; resolves with the status, rejects when the connection fails. */
function send(port, method, route, body) {
  return new Promise((resolve, reject) => {
    const text = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: route,
        method,
        agent: false,
        headers:
          text === undefined
            ? {}
            : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) },
      },
      (res) => {
        res.resume();
        res.once('end', () => resolve(res.statusCode));
      },
    );
    req.once('error', reject);
    req.end(text);
  });
}

/** Sends a request that must be answered with a status under 300. */
async function ok(port, method, route, body) {
  const status = await send(port, method, route, body);
  if (status >= 300) throw new Error(`${method} ${route} answered ${status}`);
}

/** Polls `GET /ping` every 2 ms until it answers 200; refused connections are retried. */
async function firstOk(child, port) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`exited with ${child.exitCode}`);
    try {
      const status = await send(port, 'GET', '/ping');
      if (status === 200) return;
      throw new Error(`answered ${status} on /ping`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('answered')) throw e;
      if (Date.now() > deadline) throw new Error(`no answer in ${START_TIMEOUT_MS} ms`);
      await sleep(2);
    }
  }
}

/** The processes started and not stopped yet; killed on every way out of this command. */
const alive = new Set();
/** The folder of the copies; removed on every way out. */
let target;
process.on('exit', () => {
  for (const child of alive) child.kill('SIGKILL');
  if (target !== undefined) fs.rmSync(target, { recursive: true, force: true });
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));

function stop(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      alive.delete(child);
      resolve();
      return;
    }
    child.once('exit', () => {
      alive.delete(child);
      resolve();
    });
    child.kill('SIGKILL');
  });
}

function start(row, port, isPreloaded) {
  const child = spawn(
    process.execPath,
    isPreloaded ? ['--require', PRELOAD, row.entry] : [row.entry],
    {
      cwd: path.join(target, row.folder),
      env: {
        PATH: process.env.PATH,
        NODE_ENV: 'production',
        PORT: String(port),
        PRJ_PORT: String(port),
        NO_COLOR: '1',
      },
      stdio: isPreloaded ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['ignore', 'ignore', 'ignore'],
    },
  );
  alive.add(child);
  return child;
}

/** The RSS of a process as the operating system counts it, in bytes. */
function rssOf(pid) {
  const out = execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' });
  return Number(out.trim()) * 1024;
}

const resourcesOf = (row) => RESOURCES.slice(0, SIZES[row.size]);
const NEW_ROW = { name: 'City', price: 100, stock: 2 };

/** Pass 1: the times of one fresh process. */
async function timeRun(row) {
  const port = await freePort();
  const t0 = performance.now();
  const child = start(row, port, false);
  try {
    await firstOk(child, port);
    const firstAnswerMs = performance.now() - t0;
    const rss = rssOf(child.pid);
    const t1 = performance.now();
    await ok(port, 'POST', '/bikes', NEW_ROW);
    const firstPostMs = performance.now() - t1;
    const t2 = performance.now();
    for (const [, p] of resourcesOf(row)) await ok(port, 'GET', `/${p}`);
    const listsMs = performance.now() - t2;
    return { firstAnswerMs, rss, firstPostMs, listsMs };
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

/** What a sample of the preload says: modules, heap and RSS. */
function sample(answer) {
  const files = answer.urls.filter((url) => url.startsWith('file:'));
  const inPackages = files.filter((url) => url.includes('/node_modules/'));
  const packages = new Set(
    inPackages.map((url) => {
      const parts = url.split('/node_modules/').pop().split('/');
      return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
    }),
  );
  return {
    modules: files.length,
    ownModules: files.length - inPackages.length,
    packageModules: inPackages.length,
    packages: packages.size,
    heapUsed: answer.heapUsed,
    rss: answer.rss,
  };
}

/** Pass 2: the memory, the modules and the output of one fresh process with the preload. */
async function memoryRun(row) {
  const port = await freePort();
  const child = start(row, port, true);
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  try {
    await firstOk(child, port);
    const atStart = sample(await ask(child));
    await sleep(100);
    const outputLines = output.split('\n').filter((line) => line !== '').length;
    const outputBytes = Buffer.byteLength(output);
    let requests = 0;
    for (const [s, p] of resourcesOf(row)) {
      await ok(port, 'GET', `/${p}`);
      await ok(port, 'GET', `/${p}/${s}-1`);
      await ok(port, 'POST', `/${p}`, NEW_ROW);
      await ok(port, 'PATCH', `/${p}/${s}-1`, { price: 7 });
      await ok(port, 'DELETE', `/${p}/${s}-2`);
      requests += 5;
    }
    const afterRoutes = sample(await ask(child));
    return { atStart, afterRoutes, requests, outputLines, outputBytes };
  } finally {
    await stop(child);
  }
}

/** A start of Node.js alone: the spawn to the exit of `node -e ""`. */
function nodeAloneMs() {
  const t0 = performance.now();
  spawnSync(process.execPath, ['-e', ''], { stdio: 'ignore' });
  return performance.now() - t0;
}

// ---------------------------------------------------------------------------------------------
// What each side writes: files and lines without blanks and comments.
// ---------------------------------------------------------------------------------------------

function codeLines(file) {
  const text = fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('//'));
  return text.length;
}

function countFolder(dir) {
  let files = 0;
  let lines = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    files += 1;
    lines += codeLines(path.join(entry.parentPath, entry.name));
  }
  return { files, lines };
}

function countFiles(dir, names) {
  return {
    files: names.length,
    lines: names.reduce((sum, name) => sum + codeLines(path.join(dir, name)), 0),
  };
}

function codeCounts() {
  const leyyo = path.join(TOPIC, 'leyyo', 'src');
  const nest = path.join(TOPIC, 'nest', 'src');
  const add = (a, b) => ({ files: a.files + b.files, lines: a.lines + b.lines });
  const leyyoShared = add(countFolder(path.join(leyyo, 'shop')), countFiles(leyyo, ['ping.controller.ts']));
  const nestShared = countFiles(nest, ['ping.controller.ts']);
  const sides = {
    leyyo: {
      resource: countFolder(path.join(leyyo, 'resources', 'bikes')),
      shared: leyyoShared,
      entry50: countFiles(leyyo, ['main-50.ts']),
      entry200: countFiles(leyyo, ['main-200.ts']),
    },
    'nest-express': {
      resource: countFolder(path.join(nest, 'bikes')),
      shared: nestShared,
      entry50: countFiles(nest, ['express-50.main.ts', 'app-50.module.ts']),
      entry200: countFiles(nest, ['express-200.main.ts', 'app-200.module.ts']),
    },
    'nest-fastify': {
      resource: countFolder(path.join(nest, 'bikes')),
      shared: nestShared,
      entry50: countFiles(nest, ['fastify-50.main.ts', 'app-50.module.ts']),
      entry200: countFiles(nest, ['fastify-200.main.ts', 'app-200.module.ts']),
    },
  };
  // The totals count every resource's own files: Prettier wraps a line of a longer name.
  for (const [kind, side] of Object.entries(sides)) {
    const folderOf = ([, p]) => (kind === 'leyyo' ? path.join(leyyo, 'resources', p) : path.join(nest, p));
    const resources = (n) => RESOURCES.slice(0, n).map(folderOf).map(countFolder).reduce(add);
    side.total50 = add(add(resources(SIZES[50]), side.shared), side.entry50);
    side.total200 = add(add(resources(SIZES[200]), side.shared), side.entry200);
  }
  return sides;
}

function countsTable(counts) {
  const cell = (c) => `${c.files} file${c.files === 1 ? "" : "s"}, ${c.lines.toLocaleString('en-US')} lines`;
  const out = [
    '| Side | One resource (5 routes; `bikes`) | Shared (ping, setup) | Entry, 50 routes | Entry, 200 routes | The application, 50 routes | The application, 200 routes |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const k of KINDS) {
    const c = counts[k.kind];
    out.push(
      `| ${k.label} | ${cell(c.resource)} | ${cell(c.shared)} | ${cell(c.entry50)} | ${cell(c.entry200)} | ${cell(c.total50)} | ${cell(c.total200)} |`,
    );
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// The tables.
// ---------------------------------------------------------------------------------------------

const MEASURES = [
  { key: 'firstAnswerMs', label: 'Process start to the first answer', digits: 0, unit: ' ms', of: (r) => r.timing.map((t) => t.firstAnswerMs) },
  { key: 'rss', label: 'RSS at the first answer (`ps`)', digits: 0, unit: ' MB', of: (r) => r.timing.map((t) => t.rss / MB) },
  { key: 'heapAtStart', label: 'Heap after the start, after `gc()`', digits: 1, unit: ' MB', of: (r) => r.memory.map((m) => m.atStart.heapUsed / MB) },
  { key: 'heapAfterRoutes', label: 'Heap after every route answered once, after `gc()`', digits: 1, unit: ' MB', of: (r) => r.memory.map((m) => m.afterRoutes.heapUsed / MB) },
  { key: 'firstPostMs', label: 'First `POST /bikes`', digits: 1, unit: ' ms', of: (r) => r.timing.map((t) => t.firstPostMs) },
  { key: 'listsMs', label: 'First `GET` of every list (10 or 40 requests)', digits: 1, unit: ' ms', of: (r) => r.timing.map((t) => t.listsMs) },
];

function tables(results, meta) {
  const row = (kind, build, size) => results.find((r) => r.kind === kind && r.build === build && r.size === size);
  const out = [];
  const fixed = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  for (const m of MEASURES) {
    out.push(`#### ${m.label}`, '');
    out.push(`| Row | 50 routes | 200 routes | 200 against 50 (medians) | Per route more |`);
    out.push('| --- | --- | --- | --- | --- |');
    for (const k of KINDS) {
      for (const b of BUILDS) {
        const small = m.of(row(k.kind, b.build, 50));
        const large = m.of(row(k.kind, b.build, 200));
        const diff = median(large) - median(small);
        const sign = diff >= 0 ? '+' : '−';
        const perRoute =
          m.unit === ' ms'
            ? `${fixed((Math.abs(diff) * 1000) / 150, 0)} µs`
            : `${fixed((Math.abs(diff) * 1024) / 150, 1)} KB`;
        out.push(
          `| ${k.label}, ${b.label} | ${spread(small, m.digits, m.unit)} | ${spread(large, m.digits, m.unit)} | ${sign}${fixed(Math.abs(diff), m.digits)}${m.unit} | ${sign}${perRoute} |`,
        );
      }
    }
    if (m.key === 'firstAnswerMs') {
      out.push('', `Node.js alone (\`node -e ""\`, the spawn to the exit): ${spread(meta.nodeAloneMs, 0, ' ms')}.`);
    }
    out.push('');
  }

  out.push('#### Modules loaded at the start, and what the process wrote by its first answer', '');
  out.push('| Row | Modules, 50 routes (own + packages) | Modules, 200 routes (own + packages) | Packages loaded | Output, 50 routes | Output, 200 routes |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  for (const k of KINDS) {
    for (const b of BUILDS) {
      const cells = [50, 200].map((size) => {
        const runs = row(k.kind, b.build, size).memory;
        const s = runs[0].atStart;
        return {
          modules: `${s.modules.toLocaleString('en-US')} (${s.ownModules} + ${s.packageModules.toLocaleString('en-US')})`,
          packages: s.packages,
          output: `${spread(runs.map((r) => r.outputLines), 0, ' lines')}, ${spread(runs.map((r) => r.outputBytes / 1024), 1, ' KB')}`,
        };
      });
      out.push(`| ${k.label}, ${b.label} | ${cells[0].modules} | ${cells[1].modules} | ${cells[1].packages} | ${cells[0].output} | ${cells[1].output} |`);
    }
  }
  out.push('');

  out.push('#### Like with like', '');
  out.push('(Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower, negative when NestJS is; "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).', '');
  const comparisons = [];
  for (const nest of ['nest-express', 'nest-fastify']) {
    const nestLabel = KINDS.find((k) => k.kind === nest).label;
    out.push(`| Leyyo against ${nestLabel} | \`tsc\` output, 50 routes | \`tsc\` output, 200 routes | Bundle, 50 routes | Bundle, 200 routes |`);
    out.push('| --- | --- | --- | --- | --- |');
    for (const m of MEASURES) {
      const cells = [];
      for (const b of BUILDS) {
        for (const size of [50, 200]) {
          const c = compare(m.of(row(nest, b.build, size)), m.of(row('leyyo', b.build, size)), m.digits);
          comparisons.push({ measure: m.key, nest, build: b.build, size, ...c });
          cells.push(pctText(c));
        }
      }
      out.push(`| ${m.label} | ${cells.join(' | ')} |`);
    }
    out.push('');
  }

  out.push('#### What is deployed', '');
  out.push('| Side | Production packages | `node_modules` | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  const size = (s) => `${fixed(s.bytes / MB, 1)} MB (${s.files.toLocaleString('en-US')} files)`;
  for (const k of KINDS) {
    const d = meta.deployed[k.side];
    const bundle = (n) => `${fixed(d.bundles[`${k.kind}-${n}`] / MB, 2)} MB`;
    out.push(`| ${k.label} | ${d.packages.length} | ${size(d.installed)} | ${size(d.dist)} | ${bundle(50)} | ${bundle(200)} |`);
  }
  out.push('', `Beside its bundles Leyyo deploys the assets of its packages (\`leyyo-build assets\`): ${size(meta.deployed.leyyo.beside)}. NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (${meta.deployed.nest.besidePackages.join(', ')}): ${size(meta.deployed.nest.beside)}. The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).`, '');

  out.push('#### What each side writes', '', ...countsTable(meta.codeCounts), '');
  return { text: out.join('\n'), comparisons };
}

// ---------------------------------------------------------------------------------------------

async function main() {
  const counts = codeCounts();
  if (process.argv.includes('--counts')) {
    process.stdout.write(`${countsTable(counts).join('\n')}\n`);
    return;
  }
  const major = Number(process.versions.node.split('.')[0]);
  const wanted = Number(fs.readFileSync(path.join(REPO, '.nvmrc'), 'utf8').trim().replace(/^v/, '').split('.')[0]);
  if (major !== wanted) {
    log(`Node.js ${wanted} of .nvmrc is needed, this is ${process.version}`);
    process.exit(2);
  }
  const isQuick = process.argv.includes('--quick');
  const runs = Number(arg('--runs', isQuick ? 2 : 20));
  const memoryRuns = Math.max(1, Math.floor(runs / 2));
  const startedAt = Date.now();

  if (!process.argv.includes('--no-build')) {
    for (const side of ['leyyo', 'nest']) {
      log(`building ${side}`);
      execFileSync('npm', ['run', 'build'], { cwd: path.join(TOPIC, side), stdio: ['ignore', 'ignore', 'inherit'] });
    }
  }
  target = fs.mkdtempSync(path.join(os.tmpdir(), 'nvl-cold-start-'));
  const deployed = {};
  for (const side of ['leyyo', 'nest']) {
    const d = deploy(side, target);
    const bundles = {};
    for (const r of ROWS.filter((x) => x.side === side && x.build === 'bundle')) {
      bundles[`${r.kind}-${r.size}`] = fs.statSync(path.join(d.bundle, r.entry)).size;
    }
    const bundleFiles = Object.values(bundles).reduce((sum, bytes) => sum + bytes, 0);
    deployed[side] = {
      packages: d.packages,
      installed: d.installed,
      dist: d.dist,
      bundles,
      besidePackages: d.besidePackages,
      beside: { files: d.bundled.files - Object.keys(bundles).length, bytes: d.bundled.bytes - bundleFiles },
    };
  }

  const results = ROWS.map((r) => ({ ...r, timing: [], memory: [] }));
  const nodeAlone = [];
  log(`warming up ${results.length} rows`);
  for (const r of results) await timeRun(r);
  for (let round = 0; round < runs; round += 1) {
    log(`timing, round ${round + 1} of ${runs}`);
    nodeAlone.push(nodeAloneMs());
    for (let i = 0; i < results.length; i += 1) {
      const r = results[(i + round) % results.length];
      r.timing.push(await timeRun(r));
    }
  }
  for (let round = 0; round < memoryRuns; round += 1) {
    log(`memory, round ${round + 1} of ${memoryRuns}`);
    for (let i = 0; i < results.length; i += 1) {
      const r = results[(i + round) % results.length];
      r.memory.push(await memoryRun(r));
    }
  }

  const date = new Date().toISOString().slice(0, 10);
  const meta = {
    date,
    node: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.cpus().length,
    versions: Object.fromEntries(
      [
        '@leyyo/core',
        '@leyyo/server',
        '@leyyo/server-node',
        '@leyyo/common-http',
        '@leyyo/security',
        '@leyyo/build',
        '@nestjs/core',
        '@nestjs/common',
        '@nestjs/platform-express',
        '@nestjs/platform-fastify',
        '@nestjs/mapped-types',
        'express',
        'fastify',
        'class-validator',
        'class-transformer',
        'esbuild',
        'typescript',
      ].map((name) => [name, version(name)]),
    ),
    parameters: {
      isQuick,
      runs,
      memoryRuns,
      routes: Object.fromEntries(Object.entries(SIZES).map(([size, n]) => [size, n * 5 + 1])),
      env: { NODE_ENV: 'production' },
    },
    nodeAloneMs: nodeAlone,
    deployed,
    codeCounts: counts,
  };
  const { text, comparisons } = tables(results, meta);
  const seconds = Math.round((Date.now() - startedAt) / 1000);
  meta.durationSeconds = seconds;
  const file = path.join(TOPIC, 'results', `cold-start-${date}${isQuick ? '-quick' : ''}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `${JSON.stringify({ meta, rows: results.map(({ folder, entry, ...rest }) => ({ ...rest, entry })), comparisons }, null, 2)}\n`,
  );

  const v = meta.versions;
  process.stdout.write(
    [
      `Node.js ${process.versions.node}, ${meta.platform}, ${meta.cpu}; \`@leyyo/core\` ${v['@leyyo/core']}, \`@leyyo/server\` ${v['@leyyo/server']}, \`@leyyo/server-node\` ${v['@leyyo/server-node']}; \`@nestjs/core\` ${v['@nestjs/core']} on Express ${v.express} and on Fastify ${v.fastify}, class-validator ${v['class-validator']}; TypeScript ${v.typescript}, esbuild ${v.esbuild}; ${runs} fresh processes per row for the times and the RSS, ${memoryRuns} more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: \`results/${path.basename(file)}\`. The run took ${seconds} s.`,
      '',
      text,
    ].join('\n'),
  );
  log(`written ${path.relative(REPO, file)} in ${seconds} s`);
}

main().then(
  () => process.exit(0),
  (e) => {
    log(e instanceof Error ? (e.stack ?? e.message) : String(e));
    process.exit(1);
  },
);
