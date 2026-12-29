// The watch loop of each row over every edit: the two projects scaffolded in a temporary folder,
// the watch command started, each edit saved, what the loop then serves and writes kept, the edit
// taken back. Every observation is kept for the scenarios; nothing is asserted here but that a
// loop came back to its starting state.
import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { editsOf, probeOf, save, type EditName, type Side } from './edits.ts';
import { run, start, type Ran, type Reply, type Running } from './shell.ts';

/** The releases of the two scaffolders the loops run on; `../../commands/loop.cjs` pins the same. */
const LEYYO_CREATE_VERSION = '2.0.147';
const NEST_CLI_VERSION = '12.1.0';

/** The rows: a watch command on the project of a side. */
export type RowName = 'leyyo' | 'nest' | 'nest-swc' | 'nest-swc-check';

interface Row {
  readonly side: Side;
  readonly command: string;
  readonly args: readonly string[];
  /** What the command has written when its round for a save is over, served or not. */
  readonly cycle: readonly RegExp[];
}

const ROWS: Readonly<Record<RowName, Row>> = {
  leyyo: {
    side: 'leyyo',
    command: 'npm',
    args: ['run', 'dev'],
    cycle: [/"message":"application started"| {2}application started( {2}|$)|the command ended/m],
  },
  nest: {
    side: 'nest',
    command: 'npm',
    args: ['run', 'start:dev'],
    cycle: [/Found 0 errors[\s\S]*successfully started|Found [1-9]\d* errors?\. Watching/],
  },
  'nest-swc': {
    side: 'nest',
    command: 'npx',
    args: ['nest', 'start', '--watch', '-b', 'swc'],
    cycle: [/successfully started|Syntax Error/],
  },
  'nest-swc-check': {
    side: 'nest',
    command: 'npx',
    args: ['nest', 'start', '--watch', '-b', 'swc', '--type-check'],
    cycle: [/successfully started|Syntax Error/, /TSC {2}Found/],
  },
};

const EDIT_NAMES: readonly EditName[] = [
  'body',
  'dto',
  'dto-forgotten',
  'route',
  'file',
  'file-forgotten',
  'type-error',
  'syntax-error',
];

/** What a loop did with one save. */
export interface Seen {
  /** Whether a request got the new behaviour. */
  readonly isServed: boolean;
  /** The answer of the edit's path once the loop was quiet again. */
  readonly after: Reply;
  /** Everything the watch command wrote from the save until it was quiet. */
  readonly log: string;
  /** `src/assets/leyyo/types.json` at that moment, on the Leyyo side. */
  readonly generated: string;
}

/** A row over all edits. */
interface Loop {
  /** The script or command of the row as the project has it. */
  readonly script: string;
  /** Whether the first answer of the watch command was the starting state. */
  readonly isStarted: boolean;
  /** Everything the command wrote until that answer. */
  readonly startLog: string;
  readonly edits: Readonly<Record<EditName, Seen>>;
}

/** What the Leyyo project does outside its loop. */
interface LeyyoFacts {
  /** `leyyo extract --check` after the loop ran every edit and took it back. */
  readonly checkAfterLoop: Ran;
  /** The new route saved with no watcher running: `leyyo extract --check`. */
  readonly checkStale: Ran;
  /** The application started by hand (`node --import tsx src/main.ts`, no watcher) in that state. */
  readonly staleRoute: Reply;
  readonly staleLog: string;
  /** `leyyo extract`, then `leyyo extract --check`. */
  readonly gen: Ran;
  readonly checkAfterGen: Ran;
  /** `tsc --noEmit`, a step of `npm run check`, with the type error saved. */
  readonly typeCheck: Ran;
  /** `tsc --noEmit` with the field returned that the DTO does not declare. */
  readonly forgottenFieldTypeCheck: Ran;
}

/** What the NestJS project does outside its loop. */
interface NestFacts {
  /** `npm run build` (`nest build`, tsc) with the type error saved. */
  readonly build: Ran;
  /** `nest build -b swc` in the same state. */
  readonly swcBuild: Ran;
}

/** Everything the suite saw. */
export interface Watched {
  readonly loops: Readonly<Record<RowName, Loop>>;
  readonly leyyo: LeyyoFacts;
  readonly nest: NestFacts;
}

const START_TIMEOUT_MS = 120_000;
const SAVE_TIMEOUT_MS = 60_000;

const must = async (cwd: string, command: string, args: readonly string[]): Promise<void> => {
  const ran = await run(cwd, command, args);
  assert.equal(ran.code, 0, `${ran.command}\n${ran.output.slice(-3_000)}`);
};

const scriptOf = (project: string, name: string): string =>
  (
    JSON.parse(readFileSync(`${project}/package.json`, 'utf8')) as {
      scripts: Record<string, string>;
    }
  ).scripts[name] ?? '';

/** The Leyyo project: scaffolded, installed, the resource generated, one bike answered. */
const scaffoldLeyyo = async (work: string): Promise<string> => {
  mkdirSync(work, { recursive: true });
  await must(work, 'npm', ['create', '--yes', `@leyyo@${LEYYO_CREATE_VERSION}`, 'velo-shop']);
  const project = `${work}/velo-shop`;
  await must(project, 'npm', ['install']);
  await must(project, 'npx', ['leyyo', 'generate', 'resource', 'Bike', '--no-remote']);
  save(project, editsOf('leyyo').setup, 0);
  return project;
};

/** The NestJS project: the same, with the two packages the SWC builder asks for. */
const scaffoldNest = async (work: string): Promise<string> => {
  mkdirSync(work, { recursive: true });
  await must(work, 'npx', [
    '--yes',
    `@nestjs/cli@${NEST_CLI_VERSION}`,
    'new',
    'velo-shop',
    '--package-manager',
    'npm',
  ]);
  const project = `${work}/velo-shop`;
  await must(project, 'npx', ['nest', 'generate', 'resource', 'bikes', '--type', 'rest', '--crud']);
  await must(project, 'npm', ['install', '--save-dev', '@swc/cli', '@swc/core']);
  save(project, editsOf('nest').setup, 0);
  return project;
};

let saves = 0;

const generatedOf = (project: string): string => {
  const file = `${project}/src/assets/leyyo/types.json`;
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};

/** Saves one edit under a running loop, keeps what the loop did, and takes the edit back. */
const watchEdit = async (
  project: string,
  row: Row,
  running: Running,
  name: EditName,
): Promise<Seen> => {
  const side = editsOf(row.side);
  const edit = side.edits[name];
  saves += 1;
  const probe = probeOf(edit.probe, saves);
  const mark = running.mark();
  const undo = save(project, edit.changes, saves);
  let seen: Seen;
  try {
    const isServed = await running.serves(probe, mark, row.cycle, SAVE_TIMEOUT_MS);
    await running.settled(mark, row.cycle, SAVE_TIMEOUT_MS);
    seen = {
      isServed,
      after: await running.get(probe.path),
      log: running.since(mark),
      generated: generatedOf(project),
    };
  } finally {
    const back = running.mark();
    undo();
    // A loop does not always restart for what is taken back: the SWC rows compile a file that is
    // again what they last ran and leave the application as it is, and do not see a deleted one.
    await running.settled(back, row.cycle, SAVE_TIMEOUT_MS, 4_000);
    const isBack = await running.serves(side.baseline, back, [], SAVE_TIMEOUT_MS);
    assert.equal(isBack, true, `${name}: the loop did not come back\n${running.since(back)}`);
  }
  return seen;
};

const watchRow = async (project: string, name: RowName, script: string): Promise<Loop> => {
  const row = ROWS[name];
  const running = await start(project, row.command, row.args);
  try {
    const isStarted = await running.serves(editsOf(row.side).baseline, 0, [], START_TIMEOUT_MS);
    await running.settled(0, row.cycle, START_TIMEOUT_MS);
    const startLog = running.since(0);
    assert.equal(isStarted, true, `${name} did not start\n${startLog.slice(-3_000)}`);
    const edits: Partial<Record<EditName, Seen>> = {};
    for (const edit of EDIT_NAMES) {
      edits[edit] = await watchEdit(project, row, running, edit);
    }
    return { script, isStarted, startLog, edits: edits as Record<EditName, Seen> };
  } finally {
    await running.stop();
  }
};

const leyyoFactsOf = async (project: string): Promise<LeyyoFacts> => {
  const edits = editsOf('leyyo').edits;
  const checkAfterLoop = await run(project, 'npx', ['leyyo', 'extract', '--check']);

  let undo = save(project, edits.route.changes, 1);
  let facts: Pick<LeyyoFacts, 'checkStale' | 'staleRoute' | 'staleLog' | 'gen' | 'checkAfterGen'>;
  try {
    const checkStale = await run(project, 'npx', ['leyyo', 'extract', '--check']);
    // `leyyo extract --run` gives its command `DEPLOY_ENV=development` when nothing states an
    // environment; started by hand without it, the routes that are not `@Public` are closed.
    const byHand = await start(project, 'node', ['--import', 'tsx', 'src/main.ts'], {
      DEPLOY_ENV: 'development',
    });
    let staleRoute: Reply;
    let staleLog: string;
    try {
      const isUp = await byHand.serves(editsOf('leyyo').baseline, 0, [], START_TIMEOUT_MS);
      assert.equal(isUp, true, byHand.since(0).slice(-3_000));
      const mark = byHand.mark();
      staleRoute = await byHand.get(edits.route.probe.path);
      await byHand.settled(mark, [/handler failed/], 5_000);
      staleLog = byHand.since(mark);
    } finally {
      await byHand.stop();
    }
    const gen = await run(project, 'npx', ['leyyo', 'extract']);
    const checkAfterGen = await run(project, 'npx', ['leyyo', 'extract', '--check']);
    facts = { checkStale, staleRoute, staleLog, gen, checkAfterGen };
  } finally {
    undo();
    await run(project, 'npx', ['leyyo', 'extract']);
  }

  undo = save(project, edits['type-error'].changes, 1);
  const typeCheck = await run(project, 'npx', ['tsc', '--noEmit']);
  undo();
  undo = save(project, edits['dto-forgotten'].changes, 1);
  const forgottenFieldTypeCheck = await run(project, 'npx', ['tsc', '--noEmit']);
  undo();
  return { checkAfterLoop, ...facts, typeCheck, forgottenFieldTypeCheck };
};

const nestFactsOf = async (project: string): Promise<NestFacts> => {
  const undo = save(project, editsOf('nest').edits['type-error'].changes, 1);
  try {
    return {
      build: await run(project, 'npm', ['run', 'build']),
      swcBuild: await run(project, 'npx', ['nest', 'build', '-b', 'swc']),
    };
  } finally {
    undo();
  }
};

/** Runs every row in `work`, which must be outside every repository and npm workspace. */
export const watchAll = async (work: string): Promise<Watched> => {
  // One after the other: never two watch commands at once.
  const leyyoProject = await scaffoldLeyyo(`${work}/leyyo`);
  const leyyo = await watchRow(leyyoProject, 'leyyo', scriptOf(leyyoProject, 'dev'));
  const leyyoFacts = await leyyoFactsOf(leyyoProject);

  const nestProject = await scaffoldNest(`${work}/nest`);
  const script = scriptOf(nestProject, 'start:dev');
  const nest = await watchRow(nestProject, 'nest', script);
  const swc = await watchRow(nestProject, 'nest-swc', 'nest start --watch -b swc');
  const swcCheck = await watchRow(
    nestProject,
    'nest-swc-check',
    'nest start --watch -b swc --type-check',
  );
  const nestFacts = await nestFactsOf(nestProject);

  return {
    loops: { leyyo, nest, 'nest-swc': swc, 'nest-swc-check': swcCheck },
    leyyo: leyyoFacts,
    nest: nestFacts,
  };
};
