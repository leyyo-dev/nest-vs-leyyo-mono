// Two wrong uses of a decorator through every build command of both sides: a route decorator
// above the class (measured at the start of the process in ../mistakes, nvl-t107), and a
// misspelt name in the decorator that says what a field of the input is.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { Copy, TEST_TIMEOUT_MS } from './copies.ts';

describe('a wrong decorator use', () => {
  let target: Copy;
  let targetSwc: Copy;
  let name: Copy;
  let nameSwc: Copy;

  beforeAll(() => {
    target = new Copy('decorator-target');
    targetSwc = new Copy('decorator-target-swc');
    name = new Copy('decorator-name');
    nameSwc = new Copy('decorator-name-swc');

    // `@Get` above the class, where a method was meant.
    const controller = 'src/areas/bike/bike.controller.ts';
    target.edit('leyyo', controller, 'import { HttpList }', 'import { Get, HttpList }');
    target.edit('leyyo', controller, '@Controller()\n', "@Controller()\n@Get('/extra')\n");
    for (const copy of [target, targetSwc]) {
      copy.edit(
        'nest',
        'src/areas/bikes/bikes.controller.ts',
        "@Controller('bikes')\n",
        "@Controller('bikes')\n@Get('extra')\n",
      );
    }

    // The integer of the price, misspelt: a type name in a string on Leyyo, an imported
    // function on NestJS.
    name.edit(
      'leyyo',
      'src/areas/bike/new-bike.dto.ts',
      "@Field('leyyo.core.Integer')",
      "@Field('leyyo.core.Intger')",
    );
    for (const copy of [name, nameSwc]) {
      const dto = 'src/areas/bikes/dto/create-bike.dto.ts';
      copy.edit('nest', dto, 'import { IsInt,', 'import { IsIntt,');
      copy.edit('nest', dto, '@IsInt()', '@IsIntt()');
    }
  });

  afterAll(() => {
    target.remove();
    targetSwc.remove();
    name.remove();
    nameSwc.remove();
  });

  // Since `@leyyo/cli` 2.0.178 `leyyo gen`, the first step of the build, reads the targets of the
  // decorators in the manifests of the dependencies (nvl-1062); before, the build passed and the
  // built application stopped at the import with leyyo.core.decorator.invalid-target.
  test(
    '[nvl-t978] @Get above the class, Leyyo: npm run build fails at its first step, leyyo gen, with the decorator, the class, the file and the line; tsc and the manifest never run',
    async () => {
      const build = await target.npm('leyyo', 'build');
      assert.notEqual(build.code, 0);
      assert.match(
        build.output,
        /WARN {3}leyyo\.cli\.Cli {2}@Get cannot be used on a class \(BikeController\); allowed: method {2}workspace=\. file=src\/areas\/bike\/bike\.controller\.ts:16 member=BikeController\n/,
      );
      assert.match(
        build.output,
        /leyyo\.core\.DeveloperError \[leyyo\.cli\.gen\.open, developer\]: 0 generated files are out of date, 1 problems found/,
      );
      assert.doesNotMatch(build.output, /manifest written/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t979] @Get above the class, NestJS: nest build on tsc and SWC with --type-check fail with TS1238 at the line; SWC alone builds it, and the application stops at the import with a TypeError of @nestjs/common that names neither the decorator nor the class',
    async () => {
      const [tsc, swc] = await Promise.all([
        target.npm('nest', 'build'),
        targetSwc.npm('nest', 'build:swc'),
      ]);
      assert.notEqual(tsc.code, 0);
      assert.match(
        tsc.output,
        /src\/areas\/bikes\/bikes\.controller\.ts:9:1 - error TS1238: Unable to resolve signature of class decorator when called as an expression\./,
      );
      assert.match(tsc.output, /Found 2 compilation error\(s\)\./);

      assert.equal(swc.code, 0, swc.output);
      assert.match(swc.output, /Successfully compiled: 15 files with swc/);
      const run = await targetSwc.apps.exit('nest', 'main');
      assert.notEqual(run.code, 0);
      assert.match(
        run.output,
        /TypeError: Cannot read properties of undefined \(reading 'value'\)/,
      );
      assert.match(run.output, /request-mapping\.decorator\.js/);
      assert.doesNotMatch(run.output, /\[Nest\]|@Get|BikesController/);

      const checked = await targetSwc.npm('nest', 'build:swc:check');
      assert.notEqual(checked.code, 0);
      assert.match(checked.output, /bikes\.controller\.ts:9:1 - error TS1238/);
      assert.match(checked.output, /Found 2 type error\(s\) during compilation\./);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t980] a misspelt name: the Leyyo build fails at leyyo gen with the field, the file, the line and the near name leyyo.core.Integer; the misspelt validator of NestJS fails on tsc and on SWC with --type-check, and SWC alone builds an application that does not start',
    async () => {
      const [leyyoBuild, nestTsc, nestSwc] = await Promise.all([
        name.npm('leyyo', 'build'),
        name.npm('nest', 'build'),
        nameSwc.npm('nest', 'build:swc'),
      ]);
      // Since `@leyyo/cli` 2.0.178 (nvl-1062) `leyyo gen` names the near type, as NestJS's tsc offers
      // `IsInt` for `IsIntt`; before, the build passed and the start refused the handler.
      assert.notEqual(leyyoBuild.code, 0);
      assert.match(
        leyyoBuild.output,
        /WARN {3}leyyo\.cli\.Cli {2}@Field of NewBikeDto\.price names a type no package defines: "leyyo\.core\.Intger"; did you mean leyyo\.core\.Integer\? {2}workspace=\. file=src\/areas\/bike\/new-bike\.dto\.ts:9 member=NewBikeDto\.price\n/,
      );
      assert.doesNotMatch(leyyoBuild.output, /manifest written/);

      assert.notEqual(nestTsc.code, 0);
      assert.match(
        nestTsc.output,
        /src\/areas\/bikes\/dto\/create-bike\.dto\.ts:1:10 - error TS2724: '"class-validator"' has no exported member named 'IsIntt'\. Did you mean 'IsInt'\?/,
      );
      assert.equal(nestSwc.code, 0, nestSwc.output);
      const run = await nameSwc.apps.exit('nest', 'main');
      assert.notEqual(run.code, 0);
      assert.match(
        run.output,
        /SyntaxError: The requested module 'class-validator' does not provide an export named 'IsIntt'/,
      );
      const checked = await nameSwc.npm('nest', 'build:swc:check');
      assert.notEqual(checked.code, 0);
      assert.match(checked.output, /error TS2724/);
    },
    TEST_TIMEOUT_MS,
  );
});
