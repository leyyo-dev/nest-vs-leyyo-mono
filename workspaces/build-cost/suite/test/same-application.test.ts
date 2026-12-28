// The application of the topic: what the generator writes for each side, what each side has to
// write by hand per feature area, that both built applications serve the same routes, what
// `leyyo extract` writes and what each build leaves in `dist`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { Framework, ShopApp } from '@leyyo/vs-nest-shared/testing';
import { apps } from './apps.ts';
import { Copy, ending, TEST_TIMEOUT_MS } from './copies.ts';
import { generator } from './generator.ts';

/** The files below a folder, by their path in it. */
const filesBelow = (folder: string): string[] => {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(file);
      } else {
        found.push(relative(folder, file));
      }
    }
  };
  walk(folder);
  return found.sort();
};

/** Files and code lines of what the generator writes for a side at a size. */
const sizeOf = (side: Framework, areas: number): { files: number; lines: number } => {
  const texts = Object.values(generator.generated(side, areas));
  return { files: texts.length, lines: texts.reduce((sum, t) => sum + generator.codeLines(t), 0) };
};

describe('the same application on both sides', () => {
  let copy: Copy;

  beforeAll(() => {
    copy = new Copy('same', 3);
  });

  afterAll(() => {
    copy.remove();
  });

  test('[nvl-t967] the areas kept in leyyo/src and nest/src are what the generator writes for two areas, file by file', () => {
    for (const side of ['leyyo', 'nest'] as const) {
      const folder = apps.folderOf(side);
      const written = generator.generated(side, generator.SAMPLE_AREAS);
      for (const [file, text] of Object.entries(written)) {
        assert.equal(readFileSync(join(folder, file), 'utf8'), text, `${side}/${file}`);
      }
      const kept = filesBelow(join(folder, 'src/areas')).map((f) => `src/areas/${f}`);
      assert.deepEqual(
        kept,
        Object.keys(written)
          .filter((f) => f.startsWith('src/areas/'))
          .sort(),
      );
    }
  });

  test(
    '[nvl-t968] both built applications serve the same five routes per area: list, one, create, change, remove; a wrong body is 422 on Leyyo and 400 on NestJS',
    async () => {
      const started: ShopApp[] = [];
      try {
        const [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
        started.push(leyyo, nest);
        const row = { id: 'rental-1', name: 'Rental One', price: 1001 };
        for (const app of [leyyo, nest]) {
          assert.deepEqual(await app.send({ method: 'GET', path: '/ping' }), {
            status: 200,
            body: 'pong',
          });
          assert.deepEqual(await app.send({ method: 'GET', path: '/rentals/rental-1' }), {
            status: 200,
            body: row,
          });
          assert.deepEqual(
            await app.send({ method: 'POST', path: '/bikes', body: { name: 'Gravel', price: 5 } }),
            { status: 201, body: { id: 'bike-2', name: 'Gravel', price: 5 } },
          );
          assert.deepEqual(
            await app.send({ method: 'PATCH', path: '/bikes/bike-2', body: { price: 7 } }),
            { status: 200, body: { id: 'bike-2', name: 'Gravel', price: 7 } },
          );
          assert.equal((await app.send({ method: 'GET', path: '/bikes/nope' })).status, 404);
        }
        // The list is each framework's own: Leyyo's list envelope, the array of `nest generate resource`.
        assert.deepEqual(await leyyo.send({ method: 'GET', path: '/rentals' }), {
          status: 200,
          body: { items: [row], pagination: { limit: 20, offset: 0, total: 1 } },
        });
        assert.deepEqual(await nest.send({ method: 'GET', path: '/rentals' }), {
          status: 200,
          body: [row],
        });
        const wrong = {
          method: 'POST',
          path: '/bikes',
          body: { name: 'Gravel', price: 'x' },
        } as const;
        assert.equal((await leyyo.send(wrong)).status, 422);
        assert.equal((await nest.send(wrong)).status, 400);
        assert.equal((await leyyo.send({ method: 'DELETE', path: '/bikes/bike-2' })).status, 204);
        assert.equal((await nest.send({ method: 'DELETE', path: '/bikes/bike-2' })).status, 200);
      } finally {
        await Promise.all(started.map((app) => app.stop()));
      }
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t969] an area is 9 files and 174 lines on Leyyo (contract, controller, service), 6 files and 96 lines on NestJS; 200 areas are 1,801 files and 34,800 lines against 1,201 and 19,408', () => {
    // The file that lists the areas grows by one line per area on Leyyo, by one import and at
    // most one line of the `imports` array on NestJS.
    assert.deepEqual(sizeOf('leyyo', 1), { files: 10, lines: 174 });
    assert.deepEqual(sizeOf('leyyo', 2), { files: 19, lines: 348 });
    assert.deepEqual(sizeOf('nest', 1), { files: 7, lines: 103 });
    assert.deepEqual(sizeOf('nest', 2), { files: 13, lines: 199 });
    assert.deepEqual(sizeOf('leyyo', 20), { files: 181, lines: 3480 });
    assert.deepEqual(sizeOf('nest', 20), { files: 121, lines: 1948 });
    assert.deepEqual(sizeOf('leyyo', 200), { files: 1801, lines: 34_800 });
    assert.deepEqual(sizeOf('nest', 200), { files: 1201, lines: 19_408 });
    // The part written by hand once: entry, setup and config, namespace, ping on Leyyo; entry
    // and ping on NestJS.
    const fixed = (side: Framework): string[] =>
      filesBelow(join(apps.folderOf(side), 'src')).filter(
        (f) =>
          f.endsWith('.ts') &&
          !f.startsWith('leyyo/gen/') &&
          !Object.hasOwn(generator.generated(side, generator.SAMPLE_AREAS), `src/${f}`),
      );
    assert.deepEqual(fixed('leyyo'), [
      'leyyo/namespace.ts',
      'main.ts',
      'ping.controller.ts',
      'shop/app-setup.service.ts',
    ]);
    assert.deepEqual(fixed('nest'), ['main.ts', 'ping.controller.ts']);
  });

  test(
    '[nvl-t970] leyyo extract writes one file for this application, the type records, and nothing on a second run; it is no type check: a type error passes it',
    async () => {
      const before = copy.text('leyyo', 'src/leyyo/gen/lazy.ts');
      assert.equal(copy.has('leyyo', 'src/assets/leyyo/types.json'), false);
      const first = await copy.tool('leyyo', 'leyyo', ['extract']);
      assert.equal(first.code, 0);
      assert.deepEqual(first.output.match(/written {2}.*$/gm), [
        'written  workspace=. file=src/assets/leyyo/types.json',
      ]);
      const records = JSON.parse(copy.text('leyyo', 'src/assets/leyyo/types.json')) as {
        types: Record<string, unknown>;
        handlers: Record<string, unknown>;
      };
      // The handlers whose input or output the runtime has to know: five per area and the ping.
      // The record interfaces the services answer with are no longer kept (since `@leyyo/cli` of
      // 2026-12-24); the contract of each route names its DTOs.
      // Those there are belong to the installed packages, merged in for the start.
      assert.deepEqual(
        Object.keys(records.types).filter((t) => !t.startsWith('leyyo.')),
        [],
      );
      assert.equal(Object.keys(records.handlers).filter((h) => !h.startsWith('leyyo.')).length, 16);
      // No class is @Lazy(), so the lazy records stay the empty module of the scaffold.
      assert.equal(copy.text('leyyo', 'src/leyyo/gen/lazy.ts'), before);
      assert.doesNotMatch(before, /lazyRecords/);

      const text = copy.text('leyyo', 'src/assets/leyyo/types.json');
      const second = await copy.tool('leyyo', 'leyyo', ['extract']);
      assert.equal(second.code, 0);
      assert.equal(second.output, '');
      assert.equal(copy.text('leyyo', 'src/assets/leyyo/types.json'), text);
      assert.deepEqual(await copy.tool('leyyo', 'leyyo', ['extract', '--check']), {
        code: 0,
        output: '',
      });

      copy.edit(
        'leyyo',
        'src/areas/rider/rider.service.ts',
        'price: input.price',
        'price: input.name',
      );
      assert.deepEqual(await copy.tool('leyyo', 'leyyo', ['extract', '--check']), {
        code: 0,
        output: '',
      });
      copy.edit(
        'leyyo',
        'src/areas/rider/rider.service.ts',
        'price: input.name',
        'price: input.price',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t971] the output: Leyyo emits no declarations and adds its manifest and its summary, nest build on tsc emits declarations and leaves an incremental cache next to dist, SWC emits neither; the SWC build serves the same answers',
    async () => {
      const [leyyoBuild, nestBuild] = await Promise.all([
        copy.npm('leyyo', 'build'),
        copy.npm('nest', 'build'),
      ]);
      assert.equal(leyyoBuild.code, 0, leyyoBuild.output);
      assert.equal(nestBuild.code, 0, nestBuild.output);

      // 3 areas: 32 source files and the lazy records on Leyyo, 21 source files on NestJS.
      const leyyo = copy.files('leyyo', 'dist');
      assert.equal(ending(leyyo, '.js').length, 33);
      assert.equal(ending(leyyo, '.js.map').length, 33);
      assert.equal(ending(leyyo, '.d.ts').length, 0);
      assert.deepEqual(
        [...leyyo.keys()].filter((f) => !f.endsWith('.js') && !f.endsWith('.js.map')).sort(),
        [
          'assets/.gitkeep',
          'assets/leyyo/types.json',
          'leyyo.manifest.json',
          'leyyo.summary.json',
          'llms.md',
        ],
      );

      const tsc = copy.files('nest', 'dist');
      assert.equal(ending(tsc, '.js').length, 21);
      assert.equal(ending(tsc, '.js.map').length, 21);
      assert.equal(ending(tsc, '.d.ts').length, 21);
      assert.equal(tsc.size, 63);
      assert.equal(copy.has('nest', 'tsconfig.build.tsbuildinfo'), true);

      // The same source, decorators and all: the standard decorators are written out by tsc
      // (no runtime runs them natively yet), the legacy ones are a helper call.
      const bytes = (side: Framework, file: string): number =>
        Buffer.byteLength(copy.text(side, file));
      const leyyoJs = ending(leyyo, '.js').reduce((sum, f) => sum + bytes('leyyo', `dist/${f}`), 0);
      const nestJs = ending(tsc, '.js').reduce((sum, f) => sum + bytes('nest', `dist/${f}`), 0);
      assert.ok(leyyoJs > 3 * nestJs, `${String(leyyoJs)} bytes against ${String(nestJs)}`);

      const swcBuild = await copy.npm('nest', 'build:swc');
      assert.equal(swcBuild.code, 0, swcBuild.output);
      assert.match(swcBuild.output, /Successfully compiled: 21 files with swc/);
      const swc = copy.files('nest', 'dist');
      assert.equal(ending(swc, '.js').length, 21);
      assert.equal(ending(swc, '.js.map').length, 21);
      assert.equal(swc.size, 42);
      // The CLI deleted the cache of the tsc build with `dist`, and SWC writes none.
      assert.equal(copy.has('nest', 'tsconfig.build.tsbuildinfo'), false);

      const app = await copy.apps.start('nest');
      try {
        assert.deepEqual(await app.send({ method: 'GET', path: '/riders' }), {
          status: 200,
          body: [{ id: 'rider-1', name: 'Rider One', price: 1002 }],
        });
        assert.equal(
          (await app.send({ method: 'POST', path: '/riders', body: { name: 'A', price: 'x' } }))
            .status,
          400,
        );
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
