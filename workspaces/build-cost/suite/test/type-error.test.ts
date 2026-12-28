// One deliberate type error, the price of a new bike taken from its name (a string where a
// number is declared), through every build command of both sides.
import { cpSync } from 'node:fs';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { Copy, TEST_TIMEOUT_MS } from './copies.ts';

const NEW_BIKE = { method: 'POST', path: '/bikes', body: { name: 'Gravel', price: 5 } } as const;

describe('a type error', () => {
  let tsc: Copy;
  let swc: Copy;
  let checked: Copy;

  beforeAll(() => {
    tsc = new Copy('type-error-tsc');
    swc = new Copy('type-error-swc');
    checked = new Copy('type-error-swc-check');
    tsc.edit('leyyo', 'src/areas/bike/bike.service.ts', 'price: input.price', 'price: input.name');
    for (const copy of [tsc, swc, checked]) {
      copy.edit(
        'nest',
        'src/areas/bikes/bikes.service.ts',
        'createBikeDto.name, createBikeDto.price',
        'createBikeDto.name, createBikeDto.name',
      );
    }
  });

  afterAll(() => {
    tsc.remove();
    swc.remove();
    checked.remove();
  });

  test(
    '[nvl-t974] Leyyo: npm run build fails on the type error and leaves no dist; the one tsc alone emits beside its error answers 500 where the wrong value would leave: its output check refuses it',
    async () => {
      const build = await tsc.npm('leyyo', 'build');
      assert.notEqual(build.code, 0);
      assert.match(
        build.output,
        /src\/areas\/bike\/bike\.service\.ts\(32,47\): error TS2322: Type 'string' is not assignable to type 'number'\./,
      );
      // A build that fails puts the last `dist` back (`@leyyo/build` of 2026-12-28); here is none.
      assert.equal(tsc.has('leyyo', 'dist'), false);

      const check = await tsc.npm('leyyo', 'x:type');
      assert.notEqual(check.code, 0);
      assert.match(check.output, /bike\.service\.ts\(32,47\): error TS2322/);

      // The steps by hand, past the error: tsc emits all the same.
      await tsc.tool('leyyo', 'leyyo', ['extract']);
      assert.notEqual((await tsc.tool('leyyo', 'tsc', ['-p', 'tsconfig.build.json'])).code, 0);
      const folder = tsc.folderOf('leyyo');
      cpSync(`${folder}/src/assets`, `${folder}/dist/assets`, { recursive: true });

      const app = await tsc.apps.start('leyyo');
      try {
        // The output check of the runtime refuses the string: the wrong value does not leave
        // the process. The record is kept all the same, so the list fails from then on.
        const reply = await app.send(NEW_BIKE);
        assert.equal(reply.status, 500);
        assert.equal((reply.body as { name: string }).name, 'leyyo.core.InternalError');
        const log = await app.outputMatching(/invalid-output/);
        assert.match(log, /"code":"leyyo\.core\.handler\.invalid-output"/);
        assert.match(log, /\$\.price: expected leyyo\.core\.Integer, got string/);
        assert.equal((await app.send({ method: 'GET', path: '/bikes' })).status, 500);
        assert.equal((await app.send({ method: 'GET', path: '/rentals' })).status, 200);
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t975] NestJS, nest build on tsc: fails on the type error with the line and the source; tsc has emitted all the same, and the application left in dist answers the wrong value',
    async () => {
      const build = await tsc.npm('nest', 'build');
      assert.notEqual(build.code, 0);
      assert.match(
        build.output,
        /src\/areas\/bikes\/bikes\.service\.ts:18:44 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'\./,
      );
      assert.match(
        build.output,
        /18 {5}return this\.insert\(createBikeDto\.name, createBikeDto\.name\);/,
      );
      assert.match(build.output, /Found 1 compilation error\(s\)\./);
      assert.equal(tsc.has('nest', 'dist/main.js'), true);

      const app = await tsc.apps.start('nest');
      try {
        assert.deepEqual(await app.send(NEW_BIKE), {
          status: 201,
          body: { id: 'bike-2', name: 'Gravel', price: 'Gravel' },
        });
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t976] NestJS, nest build --builder swc: the build passes with the type error in it, and the application answers the wrong value',
    async () => {
      const build = await swc.npm('nest', 'build:swc');
      assert.equal(build.code, 0, build.output);
      assert.match(build.output, /Successfully compiled: 15 files with swc/);
      assert.doesNotMatch(build.output, /TS2345|error/i);

      const app = await swc.apps.start('nest');
      try {
        assert.deepEqual(await app.send(NEW_BIKE), {
          status: 201,
          body: { id: 'bike-2', name: 'Gravel', price: 'Gravel' },
        });
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t977] NestJS, nest build --builder swc --type-check: fails on the type error before SWC runs and leaves no dist',
    async () => {
      const build = await checked.npm('nest', 'build:swc:check');
      assert.notEqual(build.code, 0);
      assert.match(
        build.output,
        /src\/areas\/bikes\/bikes\.service\.ts:18:44 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'\./,
      );
      assert.match(build.output, /Found 1 type error\(s\) during compilation\./);
      assert.doesNotMatch(build.output, /Successfully compiled/);
      assert.equal(checked.has('nest', 'dist'), false);
    },
    TEST_TIMEOUT_MS,
  );
});
