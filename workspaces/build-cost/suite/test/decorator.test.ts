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

  test(
    '[nvl-t978] @Get above the class, Leyyo: leyyo gen, tsc and the manifest pass, npm run build exits 0; the built application stops at the import with leyyo.core.decorator.invalid-target',
    async () => {
      const build = await target.npm('leyyo', 'build');
      assert.equal(build.code, 0, build.output);
      assert.match(build.output, /manifest written: dist\/leyyo\.manifest\.json/);
      assert.equal((await target.npm('leyyo', 'x:type')).code, 0);

      const run = await target.apps.exit('leyyo', 'main');
      assert.notEqual(run.code, 0);
      assert.match(
        run.output,
        /DeveloperError: @leyyo\.http\.Get cannot be used on a class \(BikeController\); allowed: method/,
      );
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
    '[nvl-t980] a misspelt name: @Field of an unknown type passes every step of the Leyyo build and the start, and the first request of that route is a 500; the misspelt validator of NestJS fails on tsc and on SWC with --type-check, and SWC alone builds an application that does not start',
    async () => {
      const [leyyoBuild, nestTsc, nestSwc] = await Promise.all([
        name.npm('leyyo', 'build'),
        name.npm('nest', 'build'),
        nameSwc.npm('nest', 'build:swc'),
      ]);
      assert.equal(leyyoBuild.code, 0, leyyoBuild.output);
      assert.deepEqual(await name.tool('leyyo', 'leyyo', ['gen', '--check']), {
        code: 0,
        output: '',
      });
      const app = await name.apps.start('leyyo');
      try {
        assert.doesNotMatch(app.output, /Intger/);
        assert.equal((await app.send({ method: 'GET', path: '/bikes' })).status, 200);
        const reply = await app.send({
          method: 'POST',
          path: '/bikes',
          body: { name: 'Gravel', price: 5 },
        });
        assert.equal(reply.status, 500);
        assert.equal((reply.body as { name: string }).name, 'leyyo.core.InternalError');
        const log = await app.outputMatching(/Unknown type/);
        assert.match(log, /"code":"leyyo\.core\.type\.unknown"/);
        assert.match(log, /"message":"Unknown type \\"leyyo\.core\.Intger\\""/);
      } finally {
        await app.stop();
      }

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
