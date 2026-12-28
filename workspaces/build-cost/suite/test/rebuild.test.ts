// A second build after one changed file, and a build whose generated files are out of date.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { Framework } from '@leyyo/vs-nest-shared/testing';
import { Copy, TEST_TIMEOUT_MS } from './copies.ts';

const LEYYO_SERVICE = 'src/areas/bike/bike.service.ts';
const NEST_SERVICE = 'src/areas/bikes/bikes.service.ts';
const INCREMENTAL = [
  '-p',
  'tsconfig.build.json',
  '--incremental',
  '--tsBuildInfoFile',
  '.tsbuildinfo',
];

/** A lazy controller, as a developer adds one: mounted from its record of `leyyo extract`. */
const STOCK_CONTROLLER = `import { Fqn, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../leyyo/namespace.ts';

/** \`GET /bike-stock\`: lazy, mounted from its record of \`leyyo extract\`. */
@Controller({ path: '/bike-stock' })
@Fqn(FQN)
@Lazy()
@Public()
export class BikeStockController {
  /** The bikes in stock. */
  @Get()
  @NoInput()
  @Output('leyyo.core.Integer')
  count(): number {
    return 7;
  }
}
`;

describe('a second build', () => {
  let copy: Copy;
  let kept: Copy;
  let stale: Copy;

  beforeAll(() => {
    copy = new Copy('rebuild');
    kept = new Copy('rebuild-kept');
    stale = new Copy('stale-gen');
  });

  afterAll(() => {
    copy.remove();
    kept.remove();
    stale.remove();
  });

  /** The files of `dist` that a build wrote again or for the first time. */
  const rewritten = (
    of: Copy,
    side: Framework,
    before: Map<string, number>,
  ): { written: string[]; left: string[] } => {
    const after = of.files(side, 'dist');
    const written = [...after.keys()].filter((f) => after.get(f) !== before.get(f)).sort();
    const left = [...after.keys()].filter((f) => after.get(f) === before.get(f)).sort();
    return { written, left };
  };

  test(
    '[nvl-t972] after one changed file every build of the scaffolds writes every output file again: npm run build of Leyyo, nest build on tsc (the CLI deletes its incremental cache with dist) and on SWC',
    async () => {
      const builds = [
        ['leyyo', 'build', LEYYO_SERVICE],
        ['nest', 'build', NEST_SERVICE],
        ['nest', 'build:swc', NEST_SERVICE],
      ] as const;
      for (const [side, script, service] of builds) {
        const first = await copy.npm(side, script);
        assert.equal(first.code, 0, first.output);
        const before = copy.files(side, 'dist');
        assert.ok(before.size > 0);
        copy.edit(side, service, 'Bike One', 'Bike Uno');
        const second = await copy.npm(side, script);
        assert.equal(second.code, 0, second.output);
        const { written, left } = rewritten(copy, side, before);
        assert.deepEqual(left, [], `${side} ${script}`);
        assert.equal(written.length, before.size, `${side} ${script}`);
        copy.edit(side, service, 'Bike Uno', 'Bike One');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t973] with the cache kept by hand only the changed file is written again: tsc --incremental without rimraf on Leyyo, deleteOutDir: false on NestJS; neither scaffold is set up so',
    async () => {
      kept.write(
        'nest',
        'nest-cli.keep.json',
        JSON.stringify({ sourceRoot: 'src', compilerOptions: { deleteOutDir: false } }),
      );
      const [leyyoFirst, nestFirst] = await Promise.all([
        kept.tool('leyyo', 'tsc', INCREMENTAL),
        kept.tool('nest', 'nest', ['build', '-c', 'nest-cli.keep.json']),
      ]);
      assert.equal(leyyoFirst.code, 0, leyyoFirst.output);
      assert.equal(nestFirst.code, 0, nestFirst.output);
      const leyyoBefore = kept.files('leyyo', 'dist');
      const nestBefore = kept.files('nest', 'dist');

      kept.edit('leyyo', LEYYO_SERVICE, 'Bike One', 'Bike Uno');
      kept.edit('nest', NEST_SERVICE, 'Bike One', 'Bike Uno');
      const [leyyoSecond, nestSecond] = await Promise.all([
        kept.tool('leyyo', 'tsc', INCREMENTAL),
        kept.tool('nest', 'nest', ['build', '-c', 'nest-cli.keep.json']),
      ]);
      assert.equal(leyyoSecond.code, 0, leyyoSecond.output);
      assert.equal(nestSecond.code, 0, nestSecond.output);
      assert.deepEqual(rewritten(kept, 'leyyo', leyyoBefore).written, [
        'areas/bike/bike.service.js',
        'areas/bike/bike.service.js.map',
      ]);
      // tsc writes the declarations of the files that import the changed one again as well.
      const nestWritten = rewritten(kept, 'nest', nestBefore);
      assert.deepEqual(nestWritten.written, [
        'app.module.d.ts',
        'areas/bikes/bikes.controller.d.ts',
        'areas/bikes/bikes.module.d.ts',
        'areas/bikes/bikes.service.d.ts',
        'areas/bikes/bikes.service.js',
        'areas/bikes/bikes.service.js.map',
        'main.d.ts',
      ]);
      assert.equal(nestWritten.left.length, 38);
      assert.match(kept.text('nest', 'dist/areas/bikes/bikes.service.js'), /Bike Uno/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t981] a forgotten leyyo extract: tsc alone builds a new @Lazy() controller whose route is a 404 with no warning; leyyo extract --check names the two files out of date, and npm run build runs leyyo extract itself',
    async () => {
      assert.equal((await stale.npm('leyyo', 'build')).code, 0);
      stale.write('leyyo', 'src/areas/bike/bike-stock.controller.ts', STOCK_CONTROLLER);

      // The compiler alone, as a Dockerfile or a CI step that skips the script would run it.
      const bare = await stale.tool('leyyo', 'tsc', ['-p', 'tsconfig.build.json']);
      assert.deepEqual(bare, { code: 0, output: '' });
      let app = await stale.apps.start('leyyo');
      try {
        const reply = await app.send({ method: 'GET', path: '/bike-stock' });
        assert.equal(reply.status, 404);
        assert.equal((reply.body as { name: string }).name, 'leyyo.http.RouteNotFoundError');
        assert.equal((await app.send({ method: 'GET', path: '/bikes' })).status, 200);
        assert.doesNotMatch(app.output, /BikeStock|out of date|"level":"error"/);
      } finally {
        await app.stop();
      }

      const check = await stale.tool('leyyo', 'leyyo', ['extract', '--check']);
      assert.notEqual(check.code, 0);
      assert.match(
        check.output,
        /out of date {2}workspace=\. file=src\/assets\/leyyo\/types\.json/,
      );
      assert.match(check.output, /out of date {2}workspace=\. file=src\/leyyo\/gen\/lazy\.ts/);
      assert.match(
        check.output,
        /leyyo\.core\.DeveloperError \[leyyo\.cli\.extract\.open, developer\]: 2 generated files are out of date, 0 problems found/,
      );
      assert.match(check.output, /fix: {3}Run leyyo extract and commit/);

      const build = await stale.npm('leyyo', 'build');
      assert.equal(build.code, 0, build.output);
      assert.match(build.output, /written: src\/leyyo\/gen\/lazy\.ts/);
      app = await stale.apps.start('leyyo');
      try {
        assert.deepEqual(await app.send({ method: 'GET', path: '/bike-stock' }), {
          status: 200,
          body: 7,
        });
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
