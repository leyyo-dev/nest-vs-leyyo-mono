'use strict';
// Times the builds of the topic: `leyyo extract` + tsc against `nest build` on tsc and on SWC (with
// and without its type check), for the same application at two sizes, one command at a time.
//
//   node workspaces/build-cost/commands/measure.cjs            # 20 and 200 areas, 7 runs per row
//   node workspaces/build-cost/commands/measure.cjs --quick    # 2 and 3 areas, 1 run: does it work
//   node workspaces/build-cost/commands/measure.cjs --sizes 20,200,1000 --runs 5
//   node workspaces/build-cost/commands/measure.cjs --no-write # tables only, no results file
//   node workspaces/build-cost/commands/measure.cjs --keep     # keep the generated copies
//
// It writes the applications with commands/generate.cjs into .run-measure-<areas>/ of the topic
// (removed at the end, also after a failure), runs every row once without counting it, then
// `runs` rounds in which every row runs once, in the order of the table, so the two sides
// alternate. The clock is the wall clock around the command; the memory is the peak resident set
// size of the largest process of the command, as /usr/bin/time reports it. It prints the tables
// of the README as Markdown and writes results/build-cost-<date>.json.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { TOPIC, generate, countSource } = require('./generate.cjs');

const ROOT = path.resolve(TOPIC, '../..');
const BIN = path.join(ROOT, 'node_modules/.bin');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback) => {
  const at = args.indexOf(name);
  return at === -1 ? fallback : args[at + 1];
};
const QUICK = flag('--quick');
const SIZES = String(value('--sizes', QUICK ? '2,3' : '20,200'))
  .split(',')
  .map(Number);
const RUNS = Number(value('--runs', QUICK ? '1' : '7'));

// ---------------------------------------------------------------------------------------------
// Running one command

/** How /usr/bin/time is asked for the peak RSS on this platform, if it is there. */
const TIME = (() => {
  if (!fs.existsSync('/usr/bin/time')) {
    return undefined;
  }
  return process.platform === 'darwin'
    ? { flag: '-l', read: /(\d+)\s+maximum resident set size/, toMb: (n) => n / 1024 / 1024 }
    : { flag: '-v', read: /Maximum resident set size \(kbytes\): (\d+)/, toMb: (n) => n / 1024 };
})();

/** Runs a command in a folder; the wall clock in ms, the peak RSS in MB, the exit code. */
function time(cwd, command, commandArgs) {
  const env = { ...process.env, NO_COLOR: '1' };
  const full =
    TIME === undefined
      ? [command, commandArgs]
      : ['/usr/bin/time', [TIME.flag, command, ...commandArgs]];
  const start = process.hrtime.bigint();
  const result = spawnSync(full[0], full[1], { cwd, env, encoding: 'utf8' });
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  const found = TIME === undefined ? null : TIME.read.exec(result.stderr ?? '');
  return {
    ms,
    rssMb: found === null ? null : TIME.toMb(Number(found[1])),
    code: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

function must(cwd, command, commandArgs) {
  const result = time(cwd, command, commandArgs);
  if (result.code !== 0) {
    throw new Error(`${command} ${commandArgs.join(' ')} failed in ${cwd}:\n${result.output}`);
  }
  return result;
}

/** A tool of the root, else of a side's own install, where npm put a version the root doesn't share. */
const bin = (name) =>
  [BIN, ...['leyyo', 'nest'].map((side) => path.join(__dirname, '..', side, 'node_modules/.bin'))]
    .map((folder) => path.join(folder, name))
    .find((file) => fs.existsSync(file)) ?? path.join(BIN, name);
const rm = (...parts) => fs.rmSync(path.join(...parts), { recursive: true, force: true });

/** Changes one string of one service, back and forth: the one changed file of a rebuild. */
function touch(folder, side) {
  const file =
    side === 'leyyo'
      ? path.join(folder, 'src/areas/bike/bike.service.ts')
      : path.join(folder, 'src/areas/bikes/bikes.service.ts');
  const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(
    file,
    text.includes('Bike One') ? text.replace('Bike One', 'Bike Uno') : text.replace('Bike Uno', 'Bike One'),
  );
}

// ---------------------------------------------------------------------------------------------
// The rows. `prepare` is not timed; `run` is the command of the row.

const INCREMENTAL = ['-p', 'tsconfig.build.json', '--incremental', '--tsBuildInfoFile', '.tsbuildinfo'];

function rowsOf(leyyo, nest) {
  const leyyoBuilt = () => {
    if (!fs.existsSync(path.join(leyyo, 'dist/main.js'))) {
      must(leyyo, 'npm', ['run', 'build']);
    }
  };
  const nestBuilt = (script) => () => {
    if (!fs.existsSync(path.join(nest, 'dist/main.js'))) {
      must(nest, 'npm', ['run', script]);
    }
    touch(nest, 'nest');
  };
  return [
    // --- cold build
    {
      id: 'leyyo-build-cold',
      group: 'Cold build',
      side: 'Leyyo',
      label: '`npm run build`: `leyyo extract`, `rimraf dist`, `tsc`, the assets, `leyyo-build manifest`',
      prepare: () => rm(leyyo, 'dist'),
      run: () => time(leyyo, 'npm', ['run', 'build']),
    },
    {
      id: 'nest-tsc-cold',
      group: 'Cold build',
      side: 'NestJS',
      label: '`npm run build`: `nest build` (tsc, the default builder)',
      prepare: () => {
        rm(nest, 'dist');
        rm(nest, 'tsconfig.build.tsbuildinfo');
      },
      run: () => time(nest, 'npm', ['run', 'build']),
    },
    {
      id: 'nest-swc-cold',
      group: 'Cold build',
      side: 'NestJS',
      label: '`nest build --builder swc` (no type check)',
      prepare: () => rm(nest, 'dist'),
      run: () => time(nest, 'npm', ['run', 'build:swc']),
    },
    {
      id: 'nest-swc-check-cold',
      group: 'Cold build',
      side: 'NestJS',
      label: '`nest build --builder swc --type-check`',
      prepare: () => rm(nest, 'dist'),
      run: () => time(nest, 'npm', ['run', 'build:swc:check']),
    },
    {
      id: 'nest-tsc-plain-cold',
      group: 'Cold build',
      side: 'NestJS',
      label:
        '`nest build -p tsconfig.plain.json`: tsc without declarations and without the incremental cache, the emit of the Leyyo build',
      prepare: () => rm(nest, 'dist'),
      run: () => time(nest, bin('nest'), ['build', '-p', 'tsconfig.plain.json']),
    },
    // --- rebuild after one changed file
    {
      id: 'leyyo-build-warm',
      group: 'Rebuild after one changed file',
      side: 'Leyyo',
      label: '`npm run build`',
      prepare: () => {
        leyyoBuilt();
        touch(leyyo, 'leyyo');
      },
      run: () => time(leyyo, 'npm', ['run', 'build']),
    },
    {
      id: 'nest-tsc-warm',
      group: 'Rebuild after one changed file',
      side: 'NestJS',
      label: '`npm run build`: `nest build` (tsc)',
      prepare: nestBuilt('build'),
      run: () => time(nest, 'npm', ['run', 'build']),
    },
    {
      id: 'nest-swc-warm',
      group: 'Rebuild after one changed file',
      side: 'NestJS',
      label: '`nest build --builder swc`',
      prepare: nestBuilt('build:swc'),
      run: () => time(nest, 'npm', ['run', 'build:swc']),
    },
    {
      id: 'nest-swc-check-warm',
      group: 'Rebuild after one changed file',
      side: 'NestJS',
      label: '`nest build --builder swc --type-check`',
      prepare: nestBuilt('build:swc:check'),
      run: () => time(nest, 'npm', ['run', 'build:swc:check']),
    },
    {
      id: 'leyyo-incremental-warm',
      group: 'Rebuild after one changed file',
      side: 'Leyyo',
      label:
        'by hand, not in the scaffold: `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, `dist` kept',
      prepare: () => {
        // The other rows delete dist; the cache must match an output that is there.
        rm(leyyo, 'dist');
        rm(leyyo, '.tsbuildinfo');
        must(leyyo, bin('tsc'), INCREMENTAL);
        touch(leyyo, 'leyyo');
      },
      run: () => time(leyyo, bin('tsc'), INCREMENTAL),
    },
    {
      id: 'nest-keep-warm',
      group: 'Rebuild after one changed file',
      side: 'NestJS',
      label:
        'by hand, not in the scaffold: `nest build -c nest-cli.keep.json` (`deleteOutDir: false`), so the incremental cache of `nest new` is read',
      prepare: () => {
        rm(nest, 'dist');
        rm(nest, 'tsconfig.build.tsbuildinfo');
        must(nest, bin('nest'), ['build', '-c', 'nest-cli.keep.json']);
        touch(nest, 'nest');
      },
      run: () => time(nest, bin('nest'), ['build', '-c', 'nest-cli.keep.json']),
    },
    // --- type check only
    {
      id: 'leyyo-type',
      group: 'Type check only',
      side: 'Leyyo',
      label: '`npm run x:type`: `tsc --noEmit`',
      prepare: () => {},
      run: () => time(leyyo, 'npm', ['run', 'x:type']),
    },
    {
      id: 'nest-type',
      group: 'Type check only',
      side: 'NestJS',
      label: '`npm run x:type`: `tsc --noEmit`',
      prepare: () => {},
      run: () => time(nest, 'npm', ['run', 'x:type']),
    },
    {
      id: 'leyyo-gen-check',
      group: 'Type check only',
      side: 'Leyyo',
      label: '`leyyo extract --check`, the first step of `npm run check` of `leyyo new`',
      prepare: () => must(leyyo, bin('leyyo'), ['extract']),
      run: () => time(leyyo, bin('leyyo'), ['extract', '--check']),
    },
    // --- leyyo extract alone
    {
      id: 'leyyo-gen-cold',
      group: '`leyyo extract` alone',
      side: 'Leyyo',
      label: '`leyyo extract`, its type records deleted before',
      prepare: () => rm(leyyo, 'src/assets/leyyo'),
      run: () => time(leyyo, bin('leyyo'), ['extract']),
    },
    {
      id: 'leyyo-gen-again',
      group: '`leyyo extract` alone',
      side: 'Leyyo',
      label: '`leyyo extract` again, nothing changed',
      prepare: () => must(leyyo, bin('leyyo'), ['extract']),
      run: () => time(leyyo, bin('leyyo'), ['extract']),
    },
    // --- the other steps of the Leyyo build
    {
      id: 'leyyo-tsc-build',
      group: 'The other steps of the Leyyo build',
      side: 'Leyyo',
      label: '`tsc -p tsconfig.build.json`, no `dist`',
      prepare: () => rm(leyyo, 'dist'),
      run: () => time(leyyo, bin('tsc'), ['-p', 'tsconfig.build.json']),
    },
    {
      id: 'leyyo-manifest',
      group: 'The other steps of the Leyyo build',
      side: 'Leyyo',
      label: '`leyyo-build manifest`',
      prepare: leyyoBuilt,
      run: () => time(leyyo, bin('leyyo-build'), ['manifest']),
    },
  ];
}

// ---------------------------------------------------------------------------------------------
// What a build wrote

function sizeOf(folder) {
  const kinds = { js: [0, 0], map: [0, 0], dts: [0, 0], other: [0, 0] };
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(file);
        continue;
      }
      const kind = entry.name.endsWith('.js.map')
        ? 'map'
        : entry.name.endsWith('.d.ts')
          ? 'dts'
          : entry.name.endsWith('.js')
            ? 'js'
            : 'other';
      kinds[kind][0] += 1;
      kinds[kind][1] += fs.statSync(file).size;
    }
  };
  walk(folder);
  const total = Object.values(kinds).reduce((a, k) => [a[0] + k[0], a[1] + k[1]], [0, 0]);
  return { ...kinds, total };
}

function outputs(leyyo, nest) {
  const found = [];
  rm(leyyo, 'dist');
  must(leyyo, 'npm', ['run', 'build']);
  found.push({ build: 'Leyyo, `npm run build`', ...sizeOf(path.join(leyyo, 'dist')) });
  for (const [build, command, commandArgs] of [
    ['NestJS, `nest build` (tsc)', 'npm', ['run', 'build']],
    ['NestJS, `nest build --builder swc`', 'npm', ['run', 'build:swc']],
    ['NestJS, `nest build -p tsconfig.plain.json`', bin('nest'), ['build', '-p', 'tsconfig.plain.json']],
  ]) {
    rm(nest, 'dist');
    must(nest, command, commandArgs);
    found.push({ build, ...sizeOf(path.join(nest, 'dist')) });
  }
  return found;
}

/** How many records are the application's own; those of the installed packages are merged in. */
const own = (records) => Object.keys(records ?? {}).filter((k) => !k.startsWith('leyyo.')).length;

/** The files `leyyo extract` writes, with what is in them. */
function genFiles(leyyo) {
  const files = [];
  const records = path.join(leyyo, 'src/assets/leyyo/types.json');
  if (fs.existsSync(records)) {
    const json = JSON.parse(fs.readFileSync(records, 'utf8'));
    files.push({
      file: 'src/assets/leyyo/types.json',
      bytes: fs.statSync(records).size,
      holds: `${String(own(json.types))} types, ${String(own(json.handlers))} handler signatures`,
    });
  }
  const gen = path.join(leyyo, 'src/leyyo/gen');
  for (const name of fs.existsSync(gen) ? fs.readdirSync(gen) : []) {
    const text = fs.readFileSync(path.join(gen, name), 'utf8');
    files.push({
      file: `src/leyyo/gen/${name}`,
      bytes: text.length,
      holds: `${String((text.match(/lazyRecords\.register/g) ?? []).length)} records of @Lazy() classes`,
    });
  }
  return files;
}

// ---------------------------------------------------------------------------------------------
// Tables

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const seconds = (ms) => (ms / 1000).toFixed(2);
const spread = (values) =>
  `${seconds(median(values))} s (${seconds(Math.min(...values))}–${seconds(Math.max(...values))})`;
const kb = (bytes) => `${(bytes / 1024).toFixed(0)} kB`;
const cell = (pair) => (pair[0] === 0 ? '–' : `${String(pair[0])} files, ${kb(pair[1])}`);

function timingTable(result, out) {
  out.push(`### ${String(result.areas)} areas: every command`, '');
  out.push('| Step | Side | Command | Median (min–max) | Peak RSS, median |');
  out.push('| --- | --- | --- | --- | --- |');
  for (const row of result.rows) {
    const rss = row.rssMb.filter((v) => v !== null);
    out.push(
      `| ${row.group} | ${row.side} | ${row.label} | ${spread(row.ms)} | ${rss.length === 0 ? 'not read' : `${median(rss).toFixed(0)} MB`} |`,
    );
  }
  out.push('');
}

/** (Nest − Leyyo) / Nest of the medians; "equal" where the min–max ranges overlap. */
function compare(leyyo, nest) {
  const overlap = Math.min(...leyyo.ms) <= Math.max(...nest.ms) && Math.min(...nest.ms) <= Math.max(...leyyo.ms);
  const share = ((median(nest.ms) - median(leyyo.ms)) / median(nest.ms)) * 100;
  if (overlap) {
    return 'equal (the ranges overlap)';
  }
  return share > 0
    ? `Leyyo ${share.toFixed(0)} % less`
    : `NestJS ${((median(leyyo.ms) - median(nest.ms)) / median(leyyo.ms) * 100).toFixed(0)} % less`;
}

function headline(results, out) {
  const pairs = [
    ['Cold build', 'leyyo-build-cold', 'nest-tsc-cold', '`nest build` (tsc)'],
    ['Cold build', 'leyyo-build-cold', 'nest-tsc-plain-cold', '`nest build` (tsc), no declarations'],
    ['Cold build', 'leyyo-build-cold', 'nest-swc-check-cold', '`nest build -b swc --type-check`'],
    ['Cold build', 'leyyo-build-cold', 'nest-swc-cold', '`nest build -b swc`, no type check'],
    ['Rebuild after one changed file', 'leyyo-build-warm', 'nest-tsc-warm', '`nest build` (tsc)'],
    ['Rebuild after one changed file', 'leyyo-build-warm', 'nest-swc-check-warm', '`nest build -b swc --type-check`'],
    ['Rebuild after one changed file', 'leyyo-build-warm', 'nest-swc-warm', '`nest build -b swc`, no type check'],
    ['Rebuild, incremental cache by hand', 'leyyo-incremental-warm', 'nest-keep-warm', '`nest build`, `deleteOutDir: false`'],
    ['Type check only', 'leyyo-type', 'nest-type', '`tsc --noEmit`'],
  ];
  out.push('### The builds side by side', '');
  out.push('| Step | Areas | Leyyo | NestJS | NestJS command | Comparison |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  for (const [step, leyyoId, nestId, command] of pairs) {
    for (const result of results) {
      const leyyo = result.rows.find((r) => r.id === leyyoId);
      const nest = result.rows.find((r) => r.id === nestId);
      out.push(
        `| ${step} | ${String(result.areas)} | ${spread(leyyo.ms)} | ${spread(nest.ms)} | ${command} | ${compare(leyyo, nest)} |`,
      );
    }
  }
  out.push('');
  out.push(
    'The Leyyo column is `npm run build` in the build rows (`tsc -p tsconfig.build.json --incremental` in the row of the cache by hand) and `tsc --noEmit` in the last. Comparison: (NestJS − Leyyo) / NestJS of the medians.',
    '',
  );
}

function applicationTable(results, out) {
  out.push('### The application at each size', '');
  out.push('| Areas | Routes | Leyyo, source | NestJS, source |');
  out.push('| --- | --- | --- | --- |');
  for (const r of results) {
    out.push(
      `| ${String(r.areas)} | ${String(r.areas * 5 + 1)} | ${String(r.source.leyyo.files)} files, ${String(r.source.leyyo.lines)} lines | ${String(r.source.nest.files)} files, ${String(r.source.nest.lines)} lines |`,
    );
  }
  out.push('');
}

function outputTable(results, out) {
  out.push('### The size of the output', '');
  out.push('| Areas | Build | `.js` | `.js.map` | `.d.ts` | Other | `dist` in all |');
  out.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of results) {
    for (const o of r.output) {
      out.push(
        `| ${String(r.areas)} | ${o.build} | ${cell(o.js)} | ${cell(o.map)} | ${cell(o.dts)} | ${cell(o.other)} | ${cell(o.total)} |`,
      );
    }
  }
  out.push('');
}

function genTable(results, out) {
  out.push('### What `leyyo extract` writes', '');
  out.push('| Areas | File | Size | Holds |');
  out.push('| --- | --- | --- | --- |');
  for (const r of results) {
    for (const f of r.gen) {
      out.push(`| ${String(r.areas)} | \`${f.file}\` | ${kb(f.bytes)} | ${f.holds} |`);
    }
  }
  out.push('');
}

// ---------------------------------------------------------------------------------------------

function version(name, from = ROOT) {
  // Read from the folder: not every package exports its package.json.
  // The root first, then a side's own install (like `bin`).
  const file = [from, path.join(__dirname, '../leyyo'), path.join(__dirname, '../nest')]
    .map((folder) => path.join(folder, 'node_modules', name, 'package.json'))
    .find((candidate) => fs.existsSync(candidate));
  return file === undefined ? 'not found' : JSON.parse(fs.readFileSync(file, 'utf8')).version;
}

function measure(areas) {
  const out = `.run-measure-${String(areas)}`;
  const root = generate(out, areas);
  const leyyo = path.join(root, 'leyyo');
  const nest = path.join(root, 'nest');
  // The two configurations that are not in the scaffolds, for the rows that say so.
  fs.writeFileSync(
    path.join(nest, 'nest-cli.keep.json'),
    `${JSON.stringify({ collection: '@nestjs/schematics', sourceRoot: 'src', compilerOptions: { deleteOutDir: false } }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(nest, 'tsconfig.plain.json'),
    `${JSON.stringify({ extends: './tsconfig.build.json', compilerOptions: { declaration: false, incremental: false } }, null, 2)}\n`,
  );
  try {
    const source = {
      leyyo: countSource(path.join(leyyo, 'src')),
      nest: countSource(path.join(nest, 'src')),
    };
    const output = outputs(leyyo, nest);
    const gen = genFiles(leyyo);
    const rows = rowsOf(leyyo, nest).map((row) => ({ ...row, ms: [], rssMb: [] }));
    // --quick has no round that is not counted.
    for (let round = QUICK ? 1 : 0; round <= RUNS; round += 1) {
      for (const row of rows) {
        row.prepare();
        const result = row.run();
        if (result.code !== 0) {
          throw new Error(`${row.id} failed at ${String(areas)} areas:\n${result.output}`);
        }
        // Round 0 warms the file cache of every command and is not counted.
        if (round > 0) {
          row.ms.push(Math.round(result.ms));
          row.rssMb.push(result.rssMb === null ? null : Math.round(result.rssMb));
        }
      }
      process.stderr.write(`${String(areas)} areas: round ${String(round)} of ${String(RUNS)}\n`);
    }
    return {
      areas,
      routes: areas * 5 + 1,
      source,
      output,
      gen,
      rows: rows.map(({ id, group, side, label, ms, rssMb }) => ({ id, group, side, label, ms, rssMb })),
    };
  } finally {
    if (!flag('--keep')) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
}

function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) {
    throw new Error(`Node.js 24 or later (.nvmrc), not ${process.version}`);
  }
  const started = Date.now();
  const results = SIZES.map((areas) => measure(areas));
  const nestModules = path.join(TOPIC, 'nest');
  const report = {
    topic: 'build-cost',
    date: new Date().toISOString().slice(0, 10),
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.cpus().length,
    versions: {
      typescript: version('typescript'),
      '@leyyo/core': version('@leyyo/core'),
      '@leyyo/server': version('@leyyo/server'),
      '@leyyo/common-http': version('@leyyo/common-http'),
      '@leyyo/cli': version('@leyyo/cli'),
      '@leyyo/cli-runner': version('@leyyo/cli-runner'),
      '@leyyo/build': version('@leyyo/build'),
      '@nestjs/cli': version('@nestjs/cli'),
      '@nestjs/core': version('@nestjs/core'),
      '@nestjs/common': version('@nestjs/common'),
      '@swc/core': version('@swc/core'),
      '@swc/cli': version('@swc/cli', nestModules),
    },
    parameters: { sizes: SIZES, runs: RUNS, quick: QUICK, memory: TIME === undefined ? 'not read' : `/usr/bin/time ${TIME.flag}` },
    durationSeconds: Math.round((Date.now() - started) / 1000),
    results,
  };

  const out = [];
  out.push(
    `Measured ${report.date}: Node.js ${report.node}, ${report.platform}, ${report.cpu} (${String(report.cpus)} cores); TypeScript ${report.versions.typescript}; \`@leyyo/cli\` ${report.versions['@leyyo/cli']}, \`@leyyo/build\` ${report.versions['@leyyo/build']}, \`@leyyo/core\` ${report.versions['@leyyo/core']}; \`@nestjs/cli\` ${report.versions['@nestjs/cli']}, \`@swc/core\` ${report.versions['@swc/core']}, \`@swc/cli\` ${report.versions['@swc/cli']}; ${String(RUNS)} runs per row after one that is not counted; the whole run took ${String(report.durationSeconds)} s.`,
    '',
  );
  applicationTable(results, out);
  headline(results, out);
  for (const result of results) {
    timingTable(result, out);
  }
  outputTable(results, out);
  genTable(results, out);
  console.log(out.join('\n'));

  if (!flag('--no-write')) {
    const file = path.join(TOPIC, 'results', `build-cost-${report.date}${QUICK ? '-quick' : ''}.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(report, null, 1)}\n`);
    process.stderr.write(`written: workspaces/build-cost/results/${path.basename(file)}\n`);
  }
}

// The copies are removed after Ctrl+C too.
process.on('SIGINT', () => {
  if (!flag('--keep')) {
    for (const areas of SIZES) {
      fs.rmSync(path.join(TOPIC, `.run-measure-${String(areas)}`), { recursive: true, force: true });
    }
  }
  process.exit(130);
});

main();
