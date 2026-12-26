// Zero to the first endpoint (nvl-51): `npm create @leyyo` and `nest new` run in a temporary
// folder outside the repository, each project installed, started, given `GET /bikes` by its own
// generator and asked until it answers 200. It needs the registries (npm, and the one of the
// `@leyyo` scope) and takes minutes, so every test is skipped without `NVL_FIRST_ENDPOINT=1`.
import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { LEYYO_CREATE_VERSION, runLeyyoJourney, type LeyyoJourney } from './leyyo-journey.ts';
import { NEST_CLI_VERSION, runNestJourney, type NestJourney } from './nest-journey.ts';

const IS_ENABLED = process.env['NVL_FIRST_ENDPOINT'] === '1';
/** Where the projects are made; a folder of the system's temporary folder without it. */
const GIVEN_FOLDER = process.env['NVL_FIRST_ENDPOINT_DIR'];
const JOURNEY_TIMEOUT_MS = 900_000;

describe.skipIf(!IS_ENABLED)('zero to the first endpoint', () => {
  let work = '';
  let leyyo: LeyyoJourney;
  let nest: NestJourney;

  beforeAll(async () => {
    if (GIVEN_FOLDER !== undefined) {
      mkdirSync(GIVEN_FOLDER, { recursive: true });
    }
    work = mkdtempSync(join(GIVEN_FOLDER ?? tmpdir(), 'nvl-first-endpoint-'));
    mkdirSync(`${work}/leyyo`);
    mkdirSync(`${work}/nest`);
    // One after the other, so the times of a side are not those of two installs at once.
    leyyo = await runLeyyoJourney(`${work}/leyyo`);
    nest = await runNestJourney(`${work}/nest`);
    writeFileSync(`${work}/results.json`, JSON.stringify({ leyyo, nest }, null, 2));
  }, JOURNEY_TIMEOUT_MS);

  afterAll(async () => {
    // The record of a run stays when the folder was given; the projects never do.
    await rm(`${work}/leyyo`, { recursive: true, force: true });
    await rm(`${work}/nest`, { recursive: true, force: true });
    if (GIVEN_FOLDER === undefined) {
      await rm(work, { recursive: true, force: true });
    }
  });

  test('[nvl-t502] `npm create leyyo` is not the 2.x scaffolder yet: the name on the default registry is an older package, and the registry of the scope serves no other package', () => {
    const { createName } = leyyo;
    assert.equal(createName.onDefault.runsLeyyoCreate, false);
    assert.equal(createName.onDefault.version.startsWith('4.'), true);
    assert.equal(createName.onScope.runsLeyyoCreate, true);
    assert.equal(createName.onScope.version.startsWith('2.'), true);
    assert.notEqual(createName.attempt.code, 0);
    assert.match(createName.attempt.output, /E403/);
    assert.match(createName.attempt.output, /is not allowed to access package/);
    assert.equal(createName.attemptWroteProject, false);
  });

  test('[nvl-t503] Leyyo: `npm create @leyyo velo-shop` writes 24 files, installs the packages itself (26 with the lock and the records of `leyyo gen`) and prints the next three steps', () => {
    assert.equal(leyyo.create.code, 0, leyyo.create.output);
    // Since `@leyyo/create` 2.0.122 the command runs `npm install` after `git init`, as
    // `nest new` installs (nvl-1038); up to 2.0.121 `npm install` was the next step it printed.
    assert.equal(leyyo.scaffold.length, 26);
    assert.match(leyyo.create.output, /created {2}dir=\S+velo-shop files=24/);
    const steps = [...leyyo.create.output.matchAll(/next {2}step="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(steps, ['cd velo-shop', 'npm run dev', 'curl http://localhost:8040/hello']);
    assert.equal(leyyo.scaffold.includes('package-lock.json'), true);
    assert.equal(leyyo.install.code, 0, leyyo.install.output);
  });

  test('[nvl-t504] NestJS: `nest new velo-shop` writes 63 files, installs the packages itself and prints the next two steps', () => {
    assert.equal(nest.create.code, 0, nest.create.output);
    assert.equal(nest.scaffold.length, 63);
    assert.match(nest.create.output, /Successfully created project velo-shop/);
    assert.match(nest.create.output, /\$ cd velo-shop\n\$ npm run start/);
    // 44 of the files are the agent skills, written twice.
    assert.equal(nest.scaffold.filter((path) => path.startsWith('.agents/')).length, 22);
    assert.equal(nest.scaffold.filter((path) => path.startsWith('.claude/')).length, 22);
  });

  test('[nvl-t505] the code of each new project: files and lines without blanks and comments', () => {
    assert.deepEqual(leyyo.source, { files: 5, lines: 36 });
    assert.deepEqual(leyyo.tests, { files: 1, lines: 13 });
    assert.deepEqual(nest.source, { files: 4, lines: 45 });
    assert.deepEqual(nest.tests, { files: 2, lines: 42 });
  });

  test('[nvl-t506] the packages of each new project: 6 and 16 named by Leyyo, 6 and 16 by NestJS; NestJS installs more packages, the folders are of one size', () => {
    assert.deepEqual([leyyo.installed.runtime, leyyo.installed.development], [6, 16]);
    assert.deepEqual([nest.installed.runtime, nest.installed.development], [6, 16]);
    // The numbers move with every release of a dependency; the README holds those of the run.
    assert.equal(leyyo.installed.packages > 150 && leyyo.installed.packages < 400, true);
    assert.equal(nest.installed.packages > leyyo.installed.packages, true);
    assert.equal(leyyo.installed.megabytes > 50 && leyyo.installed.megabytes < 500, true);
    assert.equal(nest.installed.megabytes > 50 && nest.installed.megabytes < 500, true);
  });

  test('[nvl-t507] Leyyo: the first `npm run check` of the new project passes, because the `prepare` script of the scaffold writes the generated files during `npm install`; `npm test` passes too', () => {
    // Up to `@leyyo/create` 2.0.48 this check failed with `leyyo.cli.gen.open` until `leyyo gen` ran.
    assert.match(leyyo.install.output, /> leyyo gen && git config core\.hooksPath \.githooks/);
    assert.match(
      leyyo.install.output,
      /written {2}workspace=\. file=src\/assets\/leyyo\/types\.json/,
    );
    // Written by the install the command runs itself, so it is among the files it leaves.
    assert.equal(leyyo.scaffold.includes('src/assets/leyyo/types.json'), true);
    assert.equal(leyyo.firstCheck.code, 0, leyyo.firstCheck.output);
    assert.doesNotMatch(leyyo.firstCheck.output, /leyyo\.cli\.gen\.open|out of date/);
    assert.match(leyyo.firstCheck.output, /Test Files {2}1 passed \(1\)/);
    assert.equal(leyyo.firstTest.code, 0, leyyo.firstTest.output);
  });

  test('[nvl-t508] the first 200 of each new project: `GET /hello` of `npm run dev`, `GET /` of `npm run start:dev`', () => {
    assert.deepEqual(leyyo.hello, { status: 200, body: '"Hello from Leyyo!"' });
    assert.deepEqual(nest.hello, { status: 200, body: 'Hello World!' });
    assert.equal(nest.before.status, 404);
  });

  test('[nvl-t509] Leyyo: `leyyo generate resource Bike` writes 6 files, imports the controller in `src/main.ts`, warns that its routes are closed in production and leaves a TODO line above the class that says so; `npm run check` passes right after it, under `npm run dev` and without it: the command writes the type records itself', () => {
    assert.equal(leyyo.generate.code, 0, leyyo.generate.output);
    assert.deepEqual(leyyo.generated, [
      'src/bike.api.ts',
      'src/bike.controller.ts',
      'src/bike.dto.ts',
      'test/bike.api.test.ts',
      'test/bike.controller.test.ts',
      'test/bike.dto.test.ts',
    ]);
    assert.deepEqual(leyyo.generatedSource, { files: 3, lines: 120 });
    assert.deepEqual(leyyo.generatedTests, { files: 3, lines: 27 });
    // Up to `@leyyo/cli` 2.0.109 the entry stayed as it was and `GET /bikes` was a 404.
    assert.equal(leyyo.isEntryChanged, true);
    assert.deepEqual(leyyo.entryAdded, [`import './bike.controller.ts';`]);
    assert.match(leyyo.generate.output, /changed {2}file=src\/main\.ts/);
    assert.match(
      leyyo.generate.output,
      /WARN {3}leyyo\.cli\.Cli {2}the routes of BikeController are closed in production until something says who may call them: .* or @Public\(\) for routes open to everyone \(--public\)/,
    );
    // Since `@leyyo/cli` 2.0.112 the warning is in the file too, as a comment above the class; up
    // to 2.0.111 it was only in the output of the command.
    assert.match(
      leyyo.generatedController,
      /\n\n\/\/ TODO\(leyyo\): say who may call these routes: @Public\(\) or a security rule\n\/\*\* Serves `BikeApi`\. \*\/\n@Controller\(\)\n/,
    );
    assert.equal(leyyo.generatedController.match(/TODO/g)?.length, 1);
    // The route is there with nothing written by hand: no 404 (its answer is nvl-t511).
    assert.notEqual(leyyo.stub.status, 404);
    // `npm run dev` (`leyyo gen --watch`) had written the generated files again.
    assert.equal(leyyo.generatedCheck.code, 0, leyyo.generatedCheck.output);
    assert.match(leyyo.generatedCheck.output, /Test Files {2}4 passed \(4\)/);
    // A second resource with no watcher running: the check passes at once. Up to `@leyyo/cli`
    // 2.0.110 it failed with `leyyo.cli.gen.open` (`1 generated files are out of date`) until
    // `leyyo gen` ran.
    assert.equal(leyyo.offlineGenerate.code, 0, leyyo.offlineGenerate.output);
    assert.match(leyyo.offlineGenerate.output, /changed {2}file=src\/main\.ts/);
    assert.equal(leyyo.offlineCheck.code, 0, leyyo.offlineCheck.output);
    assert.doesNotMatch(leyyo.offlineCheck.output, /leyyo\.cli\.gen\.open|out of date/);
    assert.match(leyyo.offlineCheck.output, /Test Files {2}7 passed \(7\)/);
    // `leyyo gen` after it finds nothing to write.
    assert.equal(leyyo.offlineGen.code, 0, leyyo.offlineGen.output);
    assert.doesNotMatch(leyyo.offlineGen.output, /written/);
    assert.equal(leyyo.offlineCheckAfter.code, 0, leyyo.offlineCheckAfter.output);
    assert.match(leyyo.offlineCheckAfter.output, /Test Files {2}7 passed \(7\)/);
  });

  test('[nvl-t510] NestJS: `nest generate resource bikes` writes 8 files, registers the module and `GET /bikes` answers 200 with nothing written by hand', () => {
    assert.equal(nest.generate.code, 0, nest.generate.output);
    assert.equal(nest.generated.length, 8);
    assert.deepEqual(nest.generatedSource, { files: 6, lines: 62 });
    assert.deepEqual(nest.generatedTests, { files: 2, lines: 30 });
    assert.match(nest.generate.output, /UPDATE src\/app\.module\.ts/);
    assert.equal(nest.isModuleChanged, true);
    assert.deepEqual(nest.addedDependencies, ['@nestjs/mapped-types']);
    assert.deepEqual(nest.first200, { status: 200, body: 'This action returns all bikes' });
  });

  test('[nvl-t511] Leyyo: right after the generator, with nothing written by hand, `GET /bikes` answers 500: the generated `list` rejects, and the log names the method that is not written', () => {
    assert.equal(leyyo.stub.status, 500);
    assert.match(leyyo.stub.body, /"name":"leyyo\.core\.InternalError"/);
    // `npm run dev` runs in `development`, where the answer carries the hidden error's chain
    // since `@leyyo/core` 2.0.305 (nvl-1020): it names the method, never outside development.
    assert.deepEqual((JSON.parse(leyyo.stub.body) as { chain?: unknown }).chain, [
      { name: 'leyyo.core.DeveloperError', message: 'BikeController.list is not written yet' },
    ]);
    assert.match(leyyo.stubLog, /\[veloshop\.bike\.not-implemented, developer\]/);
    assert.match(leyyo.stubLog, /: BikeController\.list is not written yet\n/);
  });

  test('[nvl-t512] Leyyo: `GET /bikes` answers 200 after 2 lines written by hand in 1 file, the body of `list` and its import', () => {
    assert.deepEqual(leyyo.first200, {
      status: 200,
      body: '{"items":[{"id":"b-1","name":"Roadster"}],"pagination":{}}',
    });
    assert.deepEqual(leyyo.handWritten.added, [
      `import { HttpList } from '@leyyo/common-http';`,
      `return Promise.resolve(HttpList.of([{ id: 'b-1', name: 'Roadster' }]));`,
    ]);
    assert.equal(leyyo.handWritten.removed.length, 4);
  });

  test('[nvl-t513] the built Leyyo application closes the route that says nothing of who may call it: 500 and a warning until `list` is `@Public()`, 2 lines by hand at the place the TODO line of the generator marks; that line stays in the file', () => {
    assert.equal(leyyo.build.code, 0, leyyo.build.output);
    assert.equal(leyyo.builtHello.status, 200);
    assert.equal(leyyo.builtBikes.status, 500);
    assert.match(leyyo.builtBikes.body, /"name":"leyyo\.core\.InternalError"/);
    assert.match(leyyo.builtLog, /\[leyyo\.server\.route\.unsecured, developer\]/);
    assert.match(
      leyyo.builtLog,
      /: GET \/bikes of BikeController\.list has neither security nor @Public\n/,
    );
    assert.deepEqual(leyyo.publicHandWritten.added, [
      `import { Public } from '@leyyo/security';`,
      '@Public()',
    ]);
    assert.equal(leyyo.publicBikes.status, 200);
    // Nothing takes the TODO line out: `@Public()` on `list` leaves it above the class, whose
    // other four routes still say nothing, and `npm run check` passes with it (nvl-t515).
    assert.match(
      leyyo.finalController,
      /\/\/ TODO\(leyyo\): say who may call these routes: @Public\(\) or a security rule\n/,
    );
  });

  test('[nvl-t514] the built NestJS application serves the five generated routes to everyone and says nothing', () => {
    assert.equal(nest.build.code, 0, nest.build.output);
    assert.equal(nest.created.status, 201);
    assert.equal(nest.removed.status, 200);
    assert.equal(nest.builtBikes.status, 200);
    assert.deepEqual(nest.builtRemoved, { status: 200, body: 'This action removes a #1 bike' });
    assert.doesNotMatch(nest.builtLog, /WARN|ERROR/);
  });

  test("[nvl-t515] each project's own checks on the generated code: Leyyo's `npm run check` passes; NestJS's tests and build pass, its lint warns twice and Prettier would change the controller", () => {
    assert.equal(leyyo.finalCheck.code, 0, leyyo.finalCheck.output);
    assert.match(leyyo.finalCheck.output, /Test Files {2}4 passed \(4\)/);
    assert.equal(nest.test.code, 0, nest.test.output);
    assert.match(nest.test.output, /Test Files {2}3 passed \(3\)/);
    assert.equal(nest.lint.code, 0, nest.lint.output);
    assert.match(nest.lint.output, /Found 2 warnings and 0 errors/);
    assert.equal(nest.lint.output.match(/eslint\(no-unused-vars\)/g)?.length, 2);
    assert.notEqual(nest.format.code, 0);
    assert.match(nest.format.output, /\[warn\] src\/bikes\/bikes\.controller\.ts/);
  });

  test('[nvl-t516] `PORT=abc`, Leyyo: the start fails and names `PORT`', () => {
    assert.notEqual(leyyo.badPortCode, undefined);
    assert.notEqual(leyyo.badPortCode, 0);
    assert.match(leyyo.badPortLog, /leyyo\.core\.ConfigLoadError \[developer\]/);
    assert.match(
      leyyo.badPortLog,
      /(?<!SERVER_)PORT: Expected leyyo\.core\.Integer at \$\.port, got string/,
    );
  });

  test('[nvl-t517] `PORT=abc`, NestJS: the application starts, listening on a socket file named `abc`', () => {
    assert.equal(nest.badPortCode, undefined);
    assert.match(nest.badPortLog, /Nest application successfully started/);
    assert.equal(nest.isBadPortSocket, true);
    assert.doesNotMatch(nest.badPortLog, /WARN|ERROR/);
  });

  test('[nvl-t518] NestJS, a resource registered nowhere (`--skip-import`): build and tests pass, its route is a 404', () => {
    assert.equal(nest.skipped.code, 0, nest.skipped.output);
    assert.doesNotMatch(nest.skipped.output, /UPDATE src\/app\.module\.ts/);
    assert.equal(nest.skippedBuild.code, 0, nest.skippedBuild.output);
    assert.equal(nest.skippedTest.code, 0, nest.skippedTest.output);
    assert.equal(nest.skippedBikes.status, 200);
    assert.equal(nest.skippedWheels.status, 404);
    assert.match(nest.skippedWheels.body, /"message":"Cannot GET \/wheels"/);
  });

  test('[nvl-t519] the wall clock of every step is recorded, never asserted: the README gives it as indicative', () => {
    const steps = [
      leyyo.create.ms,
      leyyo.install.ms,
      leyyo.helloMs,
      leyyo.generate.ms,
      leyyo.registeredMs,
      leyyo.first200Ms,
      nest.create.ms,
      nest.helloMs,
      nest.generate.ms,
      nest.first200Ms,
    ];
    assert.equal(
      steps.every((ms) => Number.isInteger(ms) && ms > 0),
      true,
    );
    assert.equal(LEYYO_CREATE_VERSION, '2.0.122');
    assert.equal(NEST_CLI_VERSION, '12.0.15');
  });
});
