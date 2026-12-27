'use strict';
/*
 * Footprint of a fresh `leyyo new` application against a fresh `nest new` hello world:
 * node_modules size, number of packages and time to the first 200 answer.
 *
 *   node workspaces/footprint/commands/footprint.cjs [--runs 10] [--dir <folder>] [--keep] [--reuse]
 *
 * Both applications are generated into a temporary folder outside the monorepo (an npm workspace
 * would hoist their packages into the root node_modules), installed with the same npm, built with
 * their own `npm run build`, copied with `npm ci --omit=dev` into a production folder and started
 * there the same way: `node dist/main.js` with NODE_ENV=production on the Node.js of `.nvmrc`.
 * The method and the last results are in workspaces/footprint/README.md.
 */
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const REPO = path.resolve(__dirname, '..', '..', '..');
const CLI_MONO = path.resolve(REPO, '..', 'cli-mono');
const NPM_FLAGS = ['--no-audit', '--no-fund', '--loglevel=error'];

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function run(cmd, args, cwd, extraEnv) {
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...extraEnv },
    maxBuffer: 64 * 1024 * 1024,
  });
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function compareVersions(a, b) {
  const pa = a.split(/[.-]/).map((p) => Number(p) || 0);
  const pb = b.split(/[.-]/).map((p) => Number(p) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

/** The leyyo CLI to run `leyyo new` with: the global one, or cli-mono's build when that is newer. */
function pickLeyyoCli() {
  let global;
  try {
    const root = run('npm', ['root', '-g'], REPO).trim();
    const file = path.join(root, '@leyyo', 'cli-runner', 'package.json');
    if (fs.existsSync(file)) global = { version: readJson(file).version, bin: 'leyyo' };
  } catch {
    // no global npm root
  }
  const localPkg = path.join(CLI_MONO, 'workspaces', 'runner', 'package.json');
  const localBin = path.join(CLI_MONO, 'workspaces', 'runner', 'bin', 'leyyo.js');
  let local;
  if (fs.existsSync(localPkg) && fs.existsSync(path.join(path.dirname(localBin), '..', 'dist'))) {
    local = { version: readJson(localPkg).version, bin: localBin };
  }
  if (global && (!local || compareVersions(global.version, local.version) >= 0)) {
    return { ...global, source: 'global' };
  }
  if (local) return { ...local, source: 'cli-mono build' };
  throw new Error('no leyyo CLI: install @leyyo/cli-runner globally or build cli-mono');
}

/** Apparent size, file count and installed packages of a node_modules folder. */
function measureModules(dir) {
  let bytes = 0;
  let files = 0;
  const packages = new Set();
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        bytes += fs.statSync(full).size;
        files++;
        if (entry.name === 'package.json') {
          const parent = path.dirname(full);
          const up = path.basename(path.dirname(parent));
          const upUp = path.basename(path.dirname(path.dirname(parent)));
          if (up === 'node_modules' || (up.startsWith('@') && upUp === 'node_modules')) {
            packages.add(path.relative(dir, parent));
          }
        }
      }
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return { bytes, files, packages: packages.size };
}

function directDeps(pkg) {
  return {
    prod: Object.keys(pkg.dependencies || {}).length,
    dev: Object.keys(pkg.devDependencies || {}).length,
  };
}

function lockVersion(dir, name) {
  const lock = readJson(path.join(dir, 'package-lock.json'));
  const entry = lock.packages && lock.packages[`node_modules/${name}`];
  return entry ? entry.version : '?';
}

/** One cold start: spawn, poll until the first 200, then stop the process. */
function coldStart(app, port) {
  return new Promise((resolve, reject) => {
    const started = process.hrtime.bigint();
    const child = spawn(process.execPath, ['dist/main.js'], {
      cwd: app.prodDir,
      env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
      stdio: 'ignore',
    });
    let done = false;
    const finish = (error, ms) => {
      if (done) return;
      done = true;
      let rssKb = 0;
      try {
        rssKb = Number(run('ps', ['-o', 'rss=', '-p', String(child.pid)], app.prodDir).trim());
      } catch {
        // process already gone
      }
      child.once('exit', () => (error ? reject(error) : resolve({ ms, rssKb })));
      child.kill('SIGKILL');
    };
    child.once('exit', (code) => finish(new Error(`${app.name} exited with ${code}`)));
    const deadline = Date.now() + 30000;
    const poll = () => {
      const req = http.get({ host: '127.0.0.1', port, path: app.route, agent: false }, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          finish(undefined, Number(process.hrtime.bigint() - started) / 1e6);
        } else finish(new Error(`${app.name} answered ${res.statusCode} on ${app.route}`));
      });
      req.on('error', () => {
        if (Date.now() > deadline) finish(new Error(`${app.name} did not answer in 30 s`));
        else setTimeout(poll, 2);
      });
    };
    poll();
  });
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Generates both applications in `work`, installs and builds them, and copies each to `-prod`. */
async function generate(apps, cli, work, log) {
  for (const app of apps) fs.rmSync(app.dir, { recursive: true, force: true });
  log('generating');
  const leyyoArgs = ['new', 'hello-leyyo', '--no-git'];
  if (cli.source === 'global') run('leyyo', leyyoArgs, work);
  else run(process.execPath, [cli.bin, ...leyyoArgs], work);
  run(
    'npx',
    [
      '--yes',
      '@nestjs/cli@12',
      'new',
      'hello-nest',
      '--package-manager',
      'npm',
      '--skip-git',
      '--skip-install',
    ],
    work,
  );

  for (const app of apps) {
    log(`installing and building ${app.name}`);
    run('npm', ['install', ...NPM_FLAGS], app.dir);
    run('npm', ['run', 'build'], app.dir);
    const prodDir = `${app.dir}-prod`;
    fs.rmSync(prodDir, { recursive: true, force: true });
    fs.mkdirSync(prodDir);
    for (const file of ['package.json', 'package-lock.json']) {
      fs.copyFileSync(path.join(app.dir, file), path.join(prodDir, file));
    }
    fs.cpSync(path.join(app.dir, 'dist'), path.join(prodDir, 'dist'), { recursive: true });
    run('npm', ['ci', '--omit=dev', ...NPM_FLAGS], prodDir);
  }
}

async function main() {
  const runs = Number(arg('--runs', '10'));
  const nvmrc = fs.readFileSync(path.join(REPO, '.nvmrc'), 'utf8').trim();
  if (process.versions.node.split('.')[0] !== nvmrc.split('.')[0]) {
    throw new Error(`run on Node.js ${nvmrc} (.nvmrc), not ${process.versions.node}`);
  }
  const work = arg('--dir', fs.mkdtempSync(path.join(os.tmpdir(), 'leyyo-footprint-')));
  fs.mkdirSync(work, { recursive: true });
  const cli = pickLeyyoCli();
  const log = (line) => process.stderr.write(`${line}\n`);
  log(`work folder ${work}; leyyo CLI ${cli.version} (${cli.source})`);

  const apps = [
    { name: 'leyyo', dir: path.join(work, 'hello-leyyo'), route: '/hello' },
    { name: 'nest', dir: path.join(work, 'hello-nest'), route: '/' },
  ];
  // `--reuse` (with `--dir`): the applications a run with `--keep` left there are timed again as
  // they are, nothing generated or installed, so the registry can be off while they run.
  const isReused = process.argv.includes('--reuse');
  if (isReused && !process.argv.includes('--dir')) throw new Error('--reuse needs --dir');
  if (!isReused) await generate(apps, cli, work, log);
  const nestCli = run('npx', ['--yes', '@nestjs/cli@12', '--version'], work).trim();
  for (const app of apps) {
    app.prodDir = `${app.dir}-prod`;
    app.direct = directDeps(readJson(path.join(app.dir, 'package.json')));
    app.full = measureModules(path.join(app.dir, 'node_modules'));
    app.prod = measureModules(path.join(app.prodDir, 'node_modules'));
    app.dist = measureModules(path.join(app.prodDir, 'dist'));
    app.core = lockVersion(app.dir, app.name === 'leyyo' ? '@leyyo/core' : '@nestjs/core');
    app.starts = [];
  }

  log(`cold starts: ${runs} per application, alternating`);
  let port = 39100;
  for (let i = 0; i < runs; i++) {
    const order = i % 2 ? [...apps].reverse() : apps;
    for (const app of order) app.starts.push(await coldStart(app, port++));
  }

  const rows = apps.map((app) => {
    const ms = app.starts.map((s) => s.ms);
    return {
      app: app.name,
      core: app.core,
      directProd: app.direct.prod,
      directDev: app.direct.dev,
      packagesProd: app.prod.packages,
      packagesAll: app.full.packages,
      bytesProd: app.prod.bytes,
      bytesAll: app.full.bytes,
      filesProd: app.prod.files,
      filesAll: app.full.files,
      medianMs: Math.round(median(ms)),
      minMs: Math.round(Math.min(...ms)),
      maxMs: Math.round(Math.max(...ms)),
      rssMb: Math.round(median(app.starts.map((s) => s.rssKb)) / 1024),
      runsMs: ms.map((m) => Math.round(m)),
    };
  });

  const out = [];
  out.push(
    `Node.js ${process.versions.node}, ${os.platform()} ${os.arch()}, ${os.cpus()[0].model}; ` +
      `leyyo CLI ${cli.version} (${cli.source}), @nestjs/cli ${nestCli}; ${runs} cold starts each.`,
  );
  out.push('');
  out.push(
    '| Application | Core | Direct deps (prod + dev) | Packages, prod | Packages, all | node_modules, prod | node_modules, all | First 200, median (min–max) | RSS at first 200 |',
  );
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rows) {
    out.push(
      `| ${r.app} | ${r.core} | ${r.directProd} + ${r.directDev} | ${r.packagesProd} | ${r.packagesAll} | ` +
        `${mb(r.bytesProd)} (${r.filesProd} files) | ${mb(r.bytesAll)} (${r.filesAll} files) | ` +
        `${r.medianMs} ms (${r.minMs}–${r.maxMs}) | ${r.rssMb} MB |`,
    );
  }
  out.push('');
  out.push('```json');
  out.push(JSON.stringify(rows));
  out.push('```');
  process.stdout.write(`${out.join('\n')}\n`);

  if (process.argv.includes('--keep')) log(`kept ${work}`);
  else if (!process.argv.includes('--dir')) fs.rmSync(work, { recursive: true, force: true });
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
  process.exitCode = 1;
});
