// Save to running (nvl-52): the watch command of each scaffold (`npm run dev` of
// `npm create @leyyo`, `npm run start:dev` of `nest new`) and the SWC builder the NestJS
// documentation names, started in a temporary folder outside the repository; a handler body, a
// DTO field, a new route, a new file, a type error and a syntax error saved under each, and what
// the loop then serves, refuses and lets through. No time is asserted: the times are those of
// `../../commands/measure.cjs`. It needs the registries (npm, and the one of the `@leyyo` scope)
// and takes minutes, so every test is skipped without `NVL_WATCH_LOOP=1`.
import { strict as assert } from 'node:assert';
import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { editsOf, writtenOf, type EditName, type Side } from './edits.ts';
import { watchAll, type RowName, type Seen, type Watched } from './loops.ts';

const IS_ENABLED = process.env['NVL_WATCH_LOOP'] === '1';
const WATCH_TIMEOUT_MS = 1_200_000;
const ROW_NAMES: readonly RowName[] = ['leyyo', 'nest', 'nest-swc', 'nest-swc-check'];
const NEST_ROWS: readonly RowName[] = ['nest', 'nest-swc', 'nest-swc-check'];
/**
 * Leyyo's start line: a JSON line, or the text line `npm run dev` writes in development since
 * `@leyyo/create` 2.0.128 (`... leyyo.core.Lifecycle  application started  app#1`).
 */
const STARTED = /"message":"application started"| {2}application started( {2}|$)/m;

describe.skipIf(!IS_ENABLED)('save to running: the watch loop', () => {
  let work = '';
  let watched: Watched;

  const seen = (row: RowName, edit: EditName): Seen => watched.loops[row].edits[edit];
  const written = (side: Side, edit: EditName): string => {
    const { files, added, removed } = writtenOf(editsOf(side).edits[edit].changes);
    return `${String(files)} files, +${String(added)} -${String(removed)}`;
  };

  beforeAll(async () => {
    work = mkdtempSync(join(tmpdir(), 'nvl-watch-loop-'));
    watched = await watchAll(work);
  }, WATCH_TIMEOUT_MS);

  afterAll(async () => {
    await rm(work, { recursive: true, force: true });
  });

  test('[nvl-t887] the watch command of each scaffold answers the starting state: `leyyo extract --watch --run` on tsx for Leyyo, `nest start --watch` for NestJS, and the SWC builder with and without its type check', () => {
    assert.equal(
      watched.loops.leyyo.script,
      'leyyo extract --watch --run "node --env-file-if-exists=.env --import tsx src/main.ts"',
    );
    assert.equal(watched.loops.nest.script, 'nest start --watch');
    for (const row of ROW_NAMES) {
      assert.equal(watched.loops[row].isStarted, true, row);
    }
    assert.match(watched.loops.leyyo.startLog, /leyyo\.cli\.Extract {2}up to date {2}workspace=\./);
    assert.match(watched.loops.nest.startLog, /Found 0 errors\. Watching for file changes\./);
    assert.match(watched.loops['nest-swc'].startLog, /Successfully compiled: \d+ files with swc/);
    assert.match(watched.loops['nest-swc-check'].startLog, /TSC {2}Found 0 issues\./);
  });

  test('[nvl-t888] a handler body saved: every row serves the new body with nothing else typed', () => {
    for (const row of ROW_NAMES) {
      assert.equal(seen(row, 'body').isServed, true, row);
    }
    assert.equal(written('leyyo', 'body'), '1 files, +1 -1');
    assert.equal(written('nest', 'body'), '1 files, +1 -1');
  });

  test('[nvl-t889] a field added to the DTO and returned: every row serves it; two lines on Leyyo for the field, one on NestJS', () => {
    for (const row of ROW_NAMES) {
      assert.equal(seen(row, 'dto').isServed, true, row);
      assert.match(seen(row, 'dto').after.body, /"colour":"red-\d+"/);
    }
    assert.equal(written('leyyo', 'dto'), '2 files, +3 -1');
    assert.equal(written('nest', 'dto'), '2 files, +2 -1');
  });

  test('[nvl-t890] a new route in the controller: every row serves it; the Leyyo watcher writes the generated type records again before it restarts the application', () => {
    for (const row of ROW_NAMES) {
      assert.equal(seen(row, 'route').isServed, true, row);
    }
    const leyyo = seen('leyyo', 'route');
    assert.match(leyyo.log, /leyyo\.cli\.Extract {2}written {2}workspace=\./);
    assert.match(leyyo.generated, /"veloshop\.BikeController\.count"/);
    // A body needs no new record: the watcher only says so.
    assert.match(seen('leyyo', 'body').log, /leyyo\.cli\.Extract {2}up to date {2}workspace=\./);
    assert.doesNotMatch(seen('leyyo', 'body').generated, /BikeController\.count/);
    assert.equal(written('leyyo', 'route'), '1 files, +7 -1');
    assert.equal(written('nest', 'route'), '1 files, +4 -0');
  });

  test('[nvl-t891] a new file with a controller, registered: every row serves it; one import line registers it on Leyyo, an import and the module on NestJS', () => {
    for (const row of ROW_NAMES) {
      assert.equal(seen(row, 'file').isServed, true, row);
    }
    assert.equal(written('leyyo', 'file'), '2 files, +15 -0');
    assert.equal(written('nest', 'file'), '2 files, +10 -1');
  });

  test('[nvl-t892] the new file registered nowhere: every row restarts and answers 404, and no row says that nothing imports the file', () => {
    for (const row of ROW_NAMES) {
      assert.equal(seen(row, 'file-forgotten').isServed, false, row);
      assert.equal(seen(row, 'file-forgotten').after.status, 404, row);
      // The SWC rows name the file as compiled, the access lines of Leyyo the path asked for
      // (`/wheels`, 404); no other line of any row names it.
      const rest = seen(row, 'file-forgotten')
        .log.replaceAll(/^Successfully compiled.*$/gm, '')
        .replaceAll(/^.*("logger":"leyyo\.http\.Access"| {2}leyyo\.http\.Access {2}).*$/gm, '');
      assert.doesNotMatch(rest, /wheel/i, row);
    }
    assert.match(seen('leyyo', 'file-forgotten').log, STARTED);
    assert.match(seen('nest', 'file-forgotten').log, /Found 0 errors\./);
  });

  test('[nvl-t893] a type error saved, Leyyo: `npm run dev` serves the code and warns of the error beside it (since @leyyo/cli 2.0.177); `tsc --noEmit` of `npm run check` reports it too', () => {
    const leyyo = seen('leyyo', 'type-error');
    assert.equal(leyyo.isServed, true);
    assert.match(leyyo.after.body, /Roadster three-\d+/);
    // Up to @leyyo/cli 2.0.176 the loop said nothing (nvl-1057).
    assert.match(
      leyyo.log,
      /leyyo\.cli\.Extract {2}type error, served as it is {2}.*file="?src\/bike\.controller\.ts:\d+:\d+"? ts=TS2322 message="Type 'string' is not assignable to type 'number'\."/,
    );
    assert.notEqual(watched.leyyo.typeCheck.code, 0);
    assert.match(
      watched.leyyo.typeCheck.output,
      /src\/bike\.controller\.ts\(\d+,\d+\): error TS2322: Type 'string' is not assignable to type 'number'\./,
    );
  });

  test('[nvl-t894] a type error saved, NestJS as scaffolded: `nest start --watch` prints the error, does not restart, and the application of before keeps answering', () => {
    const nest = seen('nest', 'type-error');
    assert.equal(nest.isServed, false);
    assert.equal(nest.after.status, 200);
    assert.match(nest.after.body, /"name":"Roadster"\}/);
    assert.match(
      nest.log,
      /src\/bikes\/bikes\.service\.ts:\d+:\d+ - error TS2322: Type 'string' is not assignable to type 'number'\./,
    );
    assert.match(nest.log, /Found 1 error\. Watching for file changes\./);
    assert.doesNotMatch(nest.log, /successfully started/);
  });

  test('[nvl-t895] a type error saved, the SWC builder: without `--type-check` it is served and nothing is said; with it the code is served all the same and the error is printed beside it', () => {
    const swc = seen('nest-swc', 'type-error');
    assert.equal(swc.isServed, true);
    assert.doesNotMatch(swc.log, /TS2322|not assignable|error/i);
    const checked = seen('nest-swc-check', 'type-error');
    assert.equal(checked.isServed, true);
    assert.match(checked.after.body, /Roadster three-\d+/);
    assert.match(checked.log, /error TS2322: Type 'string' is not assignable to type 'number'\./);
    assert.match(checked.log, /TSC {2}Found 1 error\./);
    assert.match(checked.log, /successfully started/);
    // Outside the loop: the build of the scaffold stops on it, the SWC build does not.
    assert.notEqual(watched.nest.build.code, 0);
    assert.match(watched.nest.build.output, /error TS2322/);
    assert.equal(watched.nest.swcBuild.code, 0, watched.nest.swcBuild.output);
  });

  test('[nvl-t896] a field returned that the DTO does not declare, Leyyo: TypeScript accepts it, the answer leaves the field out and the log of `npm run dev` names it', () => {
    const leyyo = seen('leyyo', 'dto-forgotten');
    assert.equal(leyyo.isServed, false);
    assert.equal(leyyo.after.status, 200);
    assert.doesNotMatch(leyyo.after.body, /colour/);
    assert.match(
      leyyo.log,
      /"message":"undeclared output fields were dropped"| {2}undeclared output fields were dropped {2}/,
    );
    assert.match(
      leyyo.log,
      /"type":"veloshop\.BikeDto","keys":\["colour"\]| type=veloshop\.BikeDto keys=\["colour"\]/,
    );
    assert.equal(
      watched.leyyo.forgottenFieldTypeCheck.code,
      0,
      watched.leyyo.forgottenFieldTypeCheck.output,
    );
  });

  test('[nvl-t897] a field returned that the class does not declare, NestJS: the default loop refuses it as a type error; the SWC rows serve the field, `--type-check` printing the error beside it', () => {
    const nest = seen('nest', 'dto-forgotten');
    assert.equal(nest.isServed, false);
    assert.doesNotMatch(nest.after.body, /colour/);
    assert.match(
      nest.log,
      /error TS2353: Object literal may only specify known properties, and 'colour' does not exist in type 'Bike'\./,
    );
    assert.equal(seen('nest-swc', 'dto-forgotten').isServed, true);
    assert.doesNotMatch(seen('nest-swc', 'dto-forgotten').log, /TS2353|error/i);
    assert.equal(seen('nest-swc-check', 'dto-forgotten').isServed, true);
    assert.match(seen('nest-swc-check', 'dto-forgotten').log, /error TS2353/);
  });

  test('[nvl-t898] a syntax error saved, Leyyo: the loop prints it with file and place, restarts nothing, and the application of before keeps answering (since @leyyo/cli 2.0.177)', () => {
    const leyyo = seen('leyyo', 'syntax-error');
    assert.equal(leyyo.isServed, false);
    // Up to @leyyo/cli 2.0.176 the application was stopped and nothing answered (nvl-1057).
    assert.equal(leyyo.after.status, 200);
    assert.match(leyyo.after.body, /"name":"Roadster"/);
    assert.match(
      leyyo.log,
      /leyyo\.cli\.Extract {2}syntax error, the running command is kept {2}.*file="?src\/bike\.controller\.ts:\d+:\d+"? ts=TS\d+/,
    );
    assert.doesNotMatch(leyyo.log, /the command ended; it starts again on the next change/);
    // That it came back is asserted by the loop itself after every edit (`loops.ts`).
  });

  test('[nvl-t899] a syntax error saved, NestJS: every row prints it and keeps the application of before answering', () => {
    for (const row of NEST_ROWS) {
      assert.equal(seen(row, 'syntax-error').isServed, false, row);
      assert.equal(seen(row, 'syntax-error').after.status, 200, row);
      assert.match(seen(row, 'syntax-error').after.body, /"name":"Roadster"\}/, row);
      assert.doesNotMatch(seen(row, 'syntax-error').log, /successfully started/, row);
    }
    assert.match(seen('nest', 'syntax-error').log, /error TS1005: ',' expected\./);
    assert.match(seen('nest-swc', 'syntax-error').log, /Expected ',', got '\]'/);
    assert.match(seen('nest-swc', 'syntax-error').log, /src\/bikes\/bikes\.service\.ts:\d+:\d+/);
  });

  test('[nvl-t900] Leyyo: the watcher keeps the generated files current, so `leyyo extract --check` passes after the loop; a route saved with no watcher fails that check by name until `leyyo extract` runs', () => {
    assert.equal(watched.leyyo.checkAfterLoop.code, 0, watched.leyyo.checkAfterLoop.output);
    assert.notEqual(watched.leyyo.checkStale.code, 0);
    assert.match(
      watched.leyyo.checkStale.output,
      /out of date {2}workspace=\. file=src\/assets\/leyyo\/types\.json/,
    );
    assert.match(watched.leyyo.checkStale.output, /leyyo\.cli\.extract\.open/);
    assert.match(watched.leyyo.checkStale.output, /1 generated files are out of date/);
    assert.equal(watched.leyyo.gen.code, 0, watched.leyyo.gen.output);
    assert.match(
      watched.leyyo.gen.output,
      /written {2}workspace=\. file=src\/assets\/leyyo\/types\.json/,
    );
    assert.equal(watched.leyyo.checkAfterGen.code, 0, watched.leyyo.checkAfterGen.output);
  });

  test('[nvl-t901] Leyyo: the new route served without `leyyo extract` (the application started by hand, the generated file of before) answers 500, and the log names the missing type record', () => {
    assert.equal(watched.leyyo.staleRoute.status, 500);
    assert.match(watched.leyyo.staleRoute.body, /"name":"leyyo\.core\.InternalError"/);
    assert.match(watched.leyyo.staleLog, /"code":"leyyo\.core\.handler\.untyped-output"/);
    assert.match(watched.leyyo.staleLog, /veloshop\.BikeController\.count/);
  });

  test('[nvl-t902] every row restarts the whole application for a save: Leyyo stops the running one with SIGTERM and its shutdown runs; the NestJS rows start a process with a new pid', () => {
    const leyyo = seen('leyyo', 'body').log;
    assert.match(
      leyyo,
      /"message":"shutting down","fields":\{"signal":"SIGTERM"\}| {2}shutting down {2}signal=SIGTERM/,
    );
    assert.match(leyyo, /"message":"application stopped"| {2}application stopped( {2}|$)/m);
    assert.match(leyyo, STARTED);
    for (const row of NEST_ROWS) {
      const before = /\[Nest\] (\d+) /.exec(watched.loops[row].startLog)?.[1];
      const after = /\[Nest\] (\d+) /.exec(seen(row, 'body').log)?.[1];
      assert.notEqual(before, undefined, row);
      assert.notEqual(after, undefined, row);
      assert.notEqual(before, after, row);
    }
  });
});
