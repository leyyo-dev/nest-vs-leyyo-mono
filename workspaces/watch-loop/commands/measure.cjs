'use strict';
/*
 * Save to running, NestJS next to Leyyo (nvl-52): how long each watch loop takes from a saved
 * file to the first answer with the new behaviour.
 *
 *   node workspaces/watch-loop/commands/measure.cjs [--quick] [--runs 10] [--resources 30]
 *
 * It scaffolds the two projects in a folder `nvl-watch-loop-*` of the system's temporary folder
 * (`npm create @leyyo`, `nest new`, the resource generator of each, the two packages of the SWC
 * builder; it needs the npm registry and the registry of the `@leyyo` scope), and removes the
 * folder at its end, also after a failure. Then, one watch command at a time, never two:
 *
 *   start    the watch command started three times: from the command to the first 200.
 *   saves    under the last start, the edits of ../edits.json saved in turn (a handler body, a DTO
 *            field, a new route, a new file, a type error), `--runs` rounds after one round of
 *            warm-up: from the save to the first answer with the new behaviour (asked every
 *            20 ms on a new connection), and to the verdict of the type check where the loop has
 *            one. Every edit is taken back, and the loop is waited for, before the next.
 *   rested   a handler body saved six times more, each after 20 seconds without a change.
 *   one-off  the commands a loop leaves to the developer, `--runs` times each: `leyyo extract`,
 *            `leyyo extract --check`, `tsc --noEmit`.
 *
 * All of it twice: on the project of the scaffold with one resource, and after `--resources`
 * more resources were added by the generator of each side.
 *
 * `--quick` is one round on three more resources: it shows that the command works, its numbers
 * mean nothing. The run is written to ../results/watch-loop-<date>.json (no host name, no user
 * name, no path of the machine) and the tables of the README are printed as Markdown.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  EDITS,
  LEYYO_CREATE_VERSION,
  NEST_CLI_VERSION,
  ROWS,
  probeOf,
  run,
  save,
  scaffold,
  start,
  versionsOf,
} = require('./loop.cjs');

const TOPIC = path.resolve(__dirname, '..');
const START_TIMEOUT_MS = 120000;
const SAVE_TIMEOUT_MS = 60000;
const STARTS = 3;

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
};
const IS_QUICK = process.argv.includes('--quick');
const RUNS = argOf('--runs', IS_QUICK ? 1 : 10);
/**
 * A developer saves after minutes, not after the half second of a round, and macOS reports a change
 * of a folder late after a rest; so a body is also saved after `REST_MS` without a change.
 */
const REST_MS = IS_QUICK ? 2000 : 20000;
const RESTED = IS_QUICK ? 1 : 6;
const RESOURCES = argOf('--resources', IS_QUICK ? 3 : 30);

/** The edits that are timed, in the order of a round. */
const TIMED = ['body', 'dto', 'route', 'file', 'type-error'];
const EDIT_TITLES = {
  body: 'a handler body',
  dto: 'a DTO field',
  route: 'a new route',
  file: 'a new file',
  'type-error': 'a type error',
};

/** Names of the resources added for the larger project. */
const PARTS = [
  'Saddle', 'Pedal', 'Chain', 'Brake', 'Frame', 'Fork', 'Rim', 'Spoke', 'Hub', 'Tyre',
  'Tube', 'Bell', 'Lamp', 'Rack', 'Stand', 'Lock', 'Pump', 'Helmet', 'Glove', 'Bottle',
  'Basket', 'Mirror', 'Seatpost', 'Stem', 'Crank', 'Cassette', 'Derailleur', 'Shifter', 'Cable',
  'Grip', 'Fender', 'Valve', 'Axle', 'Bearing', 'Sprocket', 'Lever', 'Rotor', 'Caliper',
  'Headset', 'Bracket', 'Pannier', 'Trailer', 'Sensor', 'Battery', 'Motor', 'Charger', 'Light',
  'Reflector', 'Kickstand', 'Mudguard', 'Carrier', 'Toolkit', 'Patch', 'Lube', 'Cleat', 'Strap',
  'Cage', 'Mount', 'Computer', 'Horn',
];

const log = (text) => process.stderr.write(`${text}\n`);

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** `median (min to max)` in milliseconds, or a dash for nothing measured. */
const cell = (values) => {
  const numbers = (values ?? []).filter((value) => typeof value === 'number');
  if (numbers.length === 0) {
    return '-';
  }
  const round = (value) => String(Math.round(value));
  return `${round(median(numbers))} (${round(Math.min(...numbers))} to ${round(Math.max(...numbers))})`;
};

const sourceFilesOf = (project) => {
  const walk = (folder) =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        return entry.name === 'assets' ? [] : walk(file);
      }
      return /\.ts$/.test(entry.name) && !/\.(spec|test)\.ts$/.test(entry.name) ? [file] : [];
    });
  return walk(path.join(project, 'src')).length;
};

/** Adds resources with the generator of the side. */
const grow = async (side, project, count) => {
  for (const part of PARTS.slice(0, count)) {
    const ran =
      side === 'leyyo'
        ? await run(project, 'npx', ['leyyo', 'generate', 'resource', part, '--no-remote'])
        : await run(project, 'npx', [
            'nest', 'generate', 'resource', `${part.toLowerCase()}s`, '--type', 'rest', '--crud',
          ]);
    if (ran.code !== 0) {
      throw new Error(`${ran.command} ended with ${ran.code}:\n${ran.output.slice(-2000)}`);
    }
  }
};

/** The time from now until the command wrote the pattern after the mark; nothing when it did not. */
const wroteAfter = async (running, pattern, mark, startedAt) => {
  const isWritten = await running.outputMatching(pattern, SAVE_TIMEOUT_MS, mark);
  return isWritten ? performance.now() - startedAt : undefined;
};

/**
 * Waits until the round of the loop for a save is over and it is quiet. With `idleMs`, a command
 * that wrote nothing more for that long is not waited for: the SWC rows do not restart for a file
 * that is again what they last ran.
 */
const settle = async (running, row, mark, idleMs = SAVE_TIMEOUT_MS) => {
  const deadline = Date.now() + SAVE_TIMEOUT_MS;
  let length = running.output.length;
  let since = Date.now();
  const isOver = () => row.cycle.every((pattern) => pattern.test(running.output.slice(mark)));
  while (!isOver() && Date.now() < deadline && Date.now() - since < idleMs) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    if (running.output.length !== length) {
      length = running.output.length;
      since = Date.now();
    }
  }
  if (idleMs === SAVE_TIMEOUT_MS && !isOver()) {
    // The time of the save is right all the same; only the wait after it was for nothing.
    log(`  ${row.id}: the end of a round was not seen in ${SAVE_TIMEOUT_MS / 1000} s, see \`cycle\``);
  }
  await running.quiet(400, 10000);
};

let saves = 0;

/** One save of an edit under a running loop: the times, then the edit taken back. */
const timeSave = async (project, row, running, name) => {
  const side = EDITS[row.side];
  const edit = side.edits[name];
  saves += 1;
  const mark = running.output.length;
  const startedAt = performance.now();
  const undo = save(project, edit.changes, saves);
  let result;
  try {
    const refuses = row.refuses.includes(name);
    const [served, verdictMs] = await Promise.all([
      refuses ? undefined : running.until(probeOf(edit.probe, saves), SAVE_TIMEOUT_MS),
      row.verdict === undefined ? undefined : wroteAfter(running, row.verdict, mark, startedAt),
    ]);
    if (served !== undefined && !served.isDone) {
      throw new Error(
        `${row.id}: ${name} was not served:\n${running.output.slice(mark).slice(-2000)}`,
      );
    }
    await settle(running, row, mark);
    result = { servedMs: served?.ms, verdictMs };
  } finally {
    const back = running.output.length;
    undo();
    await settle(running, row, back, 4000);
    const isBack = (await running.until(side.baseline, SAVE_TIMEOUT_MS)).isDone;
    await running.quiet(400, 10000);
    if (!isBack) {
      throw new Error(`${row.id}: ${name} did not come back`);
    }
  }
  return result;
};

/** A row on a project: the starts, then the rounds of saves. */
const measureRow = async (project, row) => {
  const side = EDITS[row.side];
  const startMs = [];
  let running;
  try {
    for (let index = 0; index < STARTS; index += 1) {
      if (running !== undefined) {
        await running.stop();
      }
      const startedAt = performance.now();
      running = await start(project, row);
      const first = await running.until(side.baseline, START_TIMEOUT_MS);
      if (!first.isDone) {
        throw new Error(`${row.id} did not start:\n${running.output.slice(-3000)}`);
      }
      startMs.push(performance.now() - startedAt);
      await settle(running, row, 0);
    }
    const edits = Object.fromEntries(
      TIMED.filter((name) => row.edits.includes(name)).map((name) => [
        name,
        { servedMs: [], verdictMs: [] },
      ]),
    );
    for (let round = 0; round <= RUNS; round += 1) {
      for (const name of Object.keys(edits)) {
        const { servedMs, verdictMs } = await timeSave(project, row, running, name);
        // Round 0 warms the loop up and is not kept.
        if (round > 0) {
          edits[name].servedMs.push(servedMs ?? null);
          edits[name].verdictMs.push(verdictMs ?? null);
        }
      }
      log(`  ${row.id}: round ${round} of ${RUNS}`);
    }
    const restedMs = [];
    for (let index = 0; index < RESTED; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, REST_MS));
      restedMs.push((await timeSave(project, row, running, 'body')).servedMs ?? null);
    }
    log(`  ${row.id}: ${RESTED} saves after a rest`);
    return { id: row.id, label: row.label, startMs, restedMs, edits };
  } finally {
    await running?.stop();
  }
};

/** The commands a loop leaves to the developer. */
const measureOneOff = async (side, project) => {
  const commands =
    side === 'leyyo'
      ? [
          ['`leyyo extract`, nothing to write', 'npx', ['leyyo', 'extract']],
          ['`leyyo extract --check`', 'npx', ['leyyo', 'extract', '--check']],
          ['`tsc --noEmit`', 'npx', ['tsc', '--noEmit']],
        ]
      : [['`tsc --noEmit`', 'npx', ['tsc', '--noEmit', '--incremental', 'false']]];
  const oneOff = [];
  for (const [label, command, args] of commands) {
    const ms = [];
    for (let index = 0; index <= RUNS; index += 1) {
      const ran = await run(project, command, args);
      if (ran.code !== 0) {
        throw new Error(`${ran.command} ended with ${ran.code}:\n${ran.output.slice(-2000)}`);
      }
      if (index > 0) {
        ms.push(ran.ms);
      }
    }
    oneOff.push({ side, label, ms });
  }
  return oneOff;
};

const table = (head, lines) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`]
    .concat(lines.map((line) => `| ${line.join(' | ')} |`))
    .join('\n');

const print = (result) => {
  const out = [];
  out.push(
    `Measured ${result.date} on ${result.cpu} (${result.cpus} cores), ${result.platform} ${result.arch}, Node.js ${result.node}; ${result.parameters.runs} saves per cell after one of warm-up, ${STARTS} starts per row. Milliseconds: median (smallest to largest).`,
  );
  for (const size of result.sizes) {
    const files = `${size.sourceFiles.leyyo} source files on Leyyo, ${size.sourceFiles.nest} on NestJS`;
    out.push(
      '',
      size.extraResources === 0
        ? `### The scaffold with one resource (${files})`
        : `### With ${size.extraResources} more resources (${files})`,
      '',
      'From the save to the first answer with the new behaviour:',
      '',
      table(
        [
          'Row',
          'start of the command',
          ...TIMED.map((name) => EDIT_TITLES[name]),
          `a handler body after ${REST_MS / 1000} s`,
        ],
        size.rows.map((row) => [
          row.label,
          cell(row.startMs),
          ...TIMED.map((name) => {
            if (row.edits[name] === undefined) {
              return 'not run';
            }
            const served = cell(row.edits[name].servedMs);
            return served === '-' ? 'not served' : served;
          }),
          cell(row.restedMs),
        ]),
      ),
      '',
      'From the save to the verdict of the type check, in the rows whose loop has one:',
      '',
      table(
        ['Row', ...TIMED.map((name) => EDIT_TITLES[name])],
        size.rows
          .filter((row) => Object.values(row.edits).some((edit) => cell(edit.verdictMs) !== '-'))
          .map((row) => [row.label, ...TIMED.map((name) => cell(row.edits[name]?.verdictMs))]),
      ),
      '',
      'The commands a loop leaves to the developer, each run to its end:',
      '',
      table(
        ['Side', 'Command', 'ms'],
        size.oneOff.map((entry) => [
          entry.side === 'leyyo' ? 'Leyyo' : 'NestJS',
          entry.label,
          cell(entry.ms),
        ]),
      ),
    );
  }
  process.stdout.write(`${out.join('\n')}\n`);
};

const main = async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'nvl-watch-loop-'));
  const result = {
    date: new Date().toISOString().slice(0, 10),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.cpus().length,
    parameters: { runs: RUNS, starts: STARTS, resources: RESOURCES, rested: RESTED, restMs: REST_MS, quick: IS_QUICK },
    scaffolders: { '@leyyo/create': LEYYO_CREATE_VERSION, '@nestjs/cli': NEST_CLI_VERSION },
    versions: {},
    sizes: [0, RESOURCES].map((extraResources) => ({
      extraResources,
      sourceFiles: {},
      rows: [],
      oneOff: [],
    })),
  };
  try {
    for (const side of ['leyyo', 'nest']) {
      log(`${side}: scaffolding`);
      const project = await scaffold(side, path.join(work, side));
      result.versions[side] = versionsOf(
        project,
        side === 'leyyo'
          ? ['@leyyo/core', '@leyyo/server', '@leyyo/cli', '@leyyo/cli-runner', 'tsx', 'esbuild', 'typescript']
          : ['@nestjs/core', '@nestjs/platform-express', '@nestjs/cli', '@swc/core', '@swc/cli', 'typescript'],
      );
      for (const size of result.sizes) {
        if (size.extraResources > 0) {
          log(`${side}: ${size.extraResources} more resources`);
          await grow(side, project, size.extraResources);
        }
        size.sourceFiles[side] = sourceFilesOf(project);
        for (const row of ROWS.filter((candidate) => candidate.side === side)) {
          log(`${side}: ${row.id}`);
          size.rows.push(await measureRow(project, row));
        }
        size.oneOff.push(...(await measureOneOff(side, project)));
      }
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  const file = path.join(TOPIC, 'results', `watch-loop-${result.date}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  log(`written ${path.relative(path.resolve(TOPIC, '..', '..'), file)}`);
  print(result);
};

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error}\n`);
  process.exitCode = 1;
});
