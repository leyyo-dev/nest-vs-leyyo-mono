// Cold start (nvl-14): the same application at 50 and at 200 routes, every controller loaded at
// the start, as `tsc` builds it and bundled with esbuild, on Leyyo, on NestJS with Express and on
// NestJS with Fastify. The tests assert what does not depend on the clock: which routes answer,
// what a start loads and writes, that a bundle answers as its build does, and ceilings of the
// heap. The times and the memory are measured by `../commands/measure.cjs`, not here.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { execFile } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { homedir, hostname, userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Deployment, type Build, type Kind, type Observed, type Size } from './deployment.ts';

const TEST_TIMEOUT_MS = 60_000;
const FULL_TIMEOUT_MS = 300_000;
const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const run = promisify(execFile);
const KINDS: readonly Kind[] = ['leyyo', 'nest-express', 'nest-fastify'];
const BUILDS: readonly Build[] = ['tsc', 'bundle'];
const SIZES: readonly Size[] = [50, 200];
const MB = 1024 * 1024;
/** The files of a resource that run: on both sides six (Leyyo's seventh is an interface). */
const RESOURCE_MODULES = 6;

/** The statuses of the five routes of every resource, in the order they are called. */
const statusesOf = (observed: Observed): number[] =>
  [...observed.replies.values()].map((reply) => reply.status);

/** The lines a process wrote until it said that it had started. */
const linesOf = (observed: Observed): string[] =>
  observed.startOutput.split('\n').filter((line) => line !== '');

/** A table of Markdown as its cells, whatever the padding; the line under the header left out. */
const cellsOf = (markdown: string): string[] =>
  markdown
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|[\s|:-]+\|$/.test(line))
    .map((line) =>
      line
        .split('|')
        .map((cell) => cell.trim())
        .join('|'),
    );

describe('cold start', () => {
  let deployment: Deployment;

  beforeAll(async () => {
    deployment = await Deployment.create();
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await deployment.remove();
  });

  test(
    '[nvl-t839] Leyyo answers every route of its 50 and of its 200 routes and logs their number',
    async () => {
      for (const size of SIZES) {
        const observed = await deployment.observe('leyyo', 'tsc', size);
        const resources = size / 5;
        assert.equal(observed.replies.size, size);
        assert.deepEqual(
          statusesOf(observed),
          Array.from({ length: resources }, () => [200, 200, 201, 200, 204]).flat(),
        );
        // The routes of the resources and `/ping`.
        assert.match(observed.startOutput, new RegExp(`"routes":${String(size + 1)}[,}]`));
        assert.equal(observed.fortieth.status, size === 200 ? 200 : 404);
      }
      const first = (await deployment.observe('leyyo', 'tsc', 50)).replies;
      assert.deepEqual(first.get('GET /bikes')?.body, {
        items: [{ id: 'bike-1', name: 'First bike', price: 1900, stock: 3 }],
        pagination: { limit: 20, offset: 0, total: 1 },
      });
      assert.deepEqual(first.get('PATCH /bikes/bike-1')?.body, {
        id: 'bike-1',
        name: 'First bike',
        price: 7,
        stock: 3,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t840] NestJS on Express answers every route of its 50 and of its 200 routes and logs a line per route',
    async () => {
      for (const size of SIZES) {
        const observed = await deployment.observe('nest-express', 'tsc', size);
        assert.equal(observed.replies.size, size);
        assert.deepEqual(
          statusesOf(observed),
          Array.from({ length: size / 5 }, () => [200, 200, 201, 200, 200]).flat(),
        );
        const mapped = linesOf(observed).filter((line) => /Mapped \{.+\} route/.test(line));
        assert.equal(mapped.length, size + 1);
        assert.equal(observed.fortieth.status, size === 200 ? 200 : 404);
      }
      const first = (await deployment.observe('nest-express', 'tsc', 50)).replies;
      assert.deepEqual(first.get('GET /bikes')?.body, [
        { id: 'bike-1', name: 'First bike', price: 1900, stock: 3 },
      ]);
      assert.deepEqual(first.get('PATCH /bikes/bike-1')?.body, {
        id: 'bike-1',
        name: 'First bike',
        price: 7,
        stock: 3,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t841] NestJS on Fastify answers what NestJS on Express answers, route by route',
    async () => {
      for (const size of SIZES) {
        const express = await deployment.observe('nest-express', 'tsc', size);
        const fastify = await deployment.observe('nest-fastify', 'tsc', size);
        assert.equal(fastify.replies.size, size);
        assert.deepEqual([...fastify.replies], [...express.replies]);
        const mapped = linesOf(fastify).filter((line) => /Mapped \{.+\} route/.test(line));
        assert.equal(mapped.length, size + 1);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t842] the Leyyo bundle, started outside the repository, answers as the tsc output does',
    async () => {
      for (const size of SIZES) {
        const built = await deployment.observe('leyyo', 'tsc', size);
        const bundled = await deployment.observe('leyyo', 'bundle', size);
        assert.deepEqual([...bundled.replies], [...built.replies]);
        assert.match(bundled.startOutput, new RegExp(`"routes":${String(size + 1)}[,}]`));
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t843] the NestJS bundles, with class-validator and class-transformer installed beside them, answer as the tsc output does',
    async () => {
      for (const kind of ['nest-express', 'nest-fastify'] as const) {
        for (const size of SIZES) {
          const built = await deployment.observe(kind, 'tsc', size);
          const bundled = await deployment.observe(kind, 'bundle', size);
          assert.deepEqual([...bundled.replies], [...built.replies], `${kind} ${String(size)}`);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t844] a NestJS bundle with every package inside and nothing beside it starts, answers a PATCH with 200 and changes nothing, without a word',
    async () => {
      const app = await deployment.start(deployment.naiveFolder, 'express-50.main.mjs');
      try {
        // `PartialType` found no class-validator, so `whitelist` drops every field of the body.
        assert.deepEqual(await app.send('PATCH', '/bikes/bike-1', { price: 7 }), {
          status: 200,
          body: { id: 'bike-1', name: 'First bike', price: 1900, stock: 3 },
        });
        // A wrong value is not refused either.
        assert.equal((await app.send('PATCH', '/bikes/bike-1', { price: 'a lot' })).status, 200);
        // `CreateBikeDto` has its own decorators and is still checked.
        assert.equal((await app.send('POST', '/bikes', { price: 'a lot' })).status, 400);
        assert.doesNotMatch(app.output(), /ERROR|WARN|class-validator/);
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t845] a Leyyo bundle is one module; a NestJS bundle is one module and the files of class-validator and class-transformer',
    async () => {
      const beside =
        /\/node_modules\/(class-validator|class-transformer|validator|libphonenumber-js)\//;
      for (const size of SIZES) {
        const leyyo = await deployment.observe('leyyo', 'bundle', size);
        assert.equal(leyyo.atStart.files.length, 1);
        assert.equal(leyyo.afterRoutes.files.length, 1);
        for (const kind of ['nest-express', 'nest-fastify'] as const) {
          const nest = (await deployment.observe(kind, 'bundle', size)).afterRoutes;
          assert.equal(nest.files.length - nest.packageFiles.length, 1, kind);
          assert.ok(nest.packageFiles.length > 0, kind);
          assert.ok(
            nest.packageFiles.every((u) => beside.test(u)),
            kind,
          );
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t846] from 50 to 200 routes a start loads the files of 30 more resources and no package more; NestJS loads several times the package files of Leyyo',
    async () => {
      const packageFiles: Partial<Record<Kind, number>> = {};
      for (const kind of KINDS) {
        const small = (await deployment.observe(kind, 'tsc', 50)).atStart;
        const large = (await deployment.observe(kind, 'tsc', 200)).atStart;
        assert.equal(large.packageFiles.length, small.packageFiles.length, kind);
        const own = (sample: typeof small): number =>
          sample.files.length - sample.packageFiles.length;
        assert.equal(own(large) - own(small), 30 * RESOURCE_MODULES, kind);
        packageFiles[kind] = small.packageFiles.length;
      }
      const leyyo = packageFiles.leyyo ?? 0;
      assert.ok(leyyo > 0);
      assert.ok((packageFiles['nest-express'] ?? 0) > 3 * leyyo);
      assert.ok((packageFiles['nest-fastify'] ?? 0) > 3 * leyyo);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t847] started from the workspace NestJS loads two packages of other topics, started from its own installation it does not',
    async () => {
      const optional = /\/node_modules\/@nestjs\/(microservices|websockets)\//;
      const deployed = await deployment.observe('nest-express', 'tsc', 50);
      assert.equal(deployed.atStart.packageFiles.filter((u) => optional.test(u)).length, 0);

      const app = await deployment.start(`${TOPIC}nest`, 'dist/express-50.main.js');
      try {
        const hoisted = await app.sample();
        const loaded = new Set(hoisted.packageFiles.flatMap((u) => optional.exec(u)?.[1] ?? []));
        assert.deepEqual([...loaded].sort(), ['microservices', 'websockets']);
        assert.ok(hoisted.packageFiles.length > deployed.atStart.packageFiles.length);
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t848] the heap after a start at 200 routes stays under twice the heap at 50 routes, and under 64 MB, on every row',
    async () => {
      for (const kind of KINDS) {
        for (const build of BUILDS) {
          const small = (await deployment.observe(kind, build, 50)).atStart.heapUsed;
          const large = (await deployment.observe(kind, build, 200)).atStart.heapUsed;
          assert.ok(large > small, `${kind} ${build}: 200 routes hold more than 50`);
          assert.ok(
            large < 2 * small,
            `${kind} ${build}: ${String(large)} against ${String(small)}`,
          );
          assert.ok(large < 64 * MB, `${kind} ${build}: ${String(large)}`);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t849] calling every route once adds less than half of the heap of the start, on every row',
    async () => {
      for (const kind of KINDS) {
        for (const build of BUILDS) {
          for (const size of SIZES) {
            const observed = await deployment.observe(kind, build, size);
            assert.ok(
              observed.afterRoutes.heapUsed < 1.5 * observed.atStart.heapUsed,
              `${kind} ${build} ${String(size)}`,
            );
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t850] in production Leyyo writes the same four lines at 50 and at 200 routes; NestJS writes a line per module, controller and route',
    async () => {
      for (const build of BUILDS) {
        const small = linesOf(await deployment.observe('leyyo', build, 50));
        const large = linesOf(await deployment.observe('leyyo', build, 200));
        assert.equal(small.length, 4);
        assert.equal(large.length, 4);
        assert.deepEqual(
          large.map((line) => (JSON.parse(line) as { message: string }).message),
          ['config loaded', 'http server listening', 'providers', 'application started'],
        );
      }
      for (const kind of ['nest-express', 'nest-fastify'] as const) {
        for (const build of BUILDS) {
          const small = linesOf(await deployment.observe(kind, build, 50));
          const large = linesOf(await deployment.observe(kind, build, 200));
          // 30 more modules, 30 more controllers, 150 more routes.
          assert.equal(large.length - small.length, 30 + 30 + 150, `${kind} ${build}`);
          assert.ok(large.every((line) => line.startsWith('[Nest] ')));
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t851] the same requests, the answers that differ: the list, a removal, a wrong body',
    async () => {
      const wrong = { name: 'City', price: 'a lot' };
      const extra = { name: 'City', price: 100, stock: 2, discount: 5 };

      const leyyoPlace = deployment.placeOf('leyyo', 'tsc', 50);
      const leyyo = await deployment.start(leyyoPlace.cwd, leyyoPlace.entry);
      try {
        const refused = await leyyo.send('POST', '/bikes', wrong);
        assert.equal(refused.status, 422);
        assert.equal((refused.body as { name: string }).name, 'leyyo.core.ValidationError');
        const kept = await leyyo.send('POST', '/bikes', extra);
        assert.deepEqual(kept, {
          status: 201,
          body: { id: 'bike-2', name: 'City', price: 100, stock: 2 },
        });
        assert.equal((await leyyo.send('DELETE', '/bikes/bike-2')).status, 204);
        assert.equal((await leyyo.send('DELETE', '/bikes/bike-2')).status, 404);
      } finally {
        await leyyo.stop();
      }

      for (const kind of ['nest-express', 'nest-fastify'] as const) {
        const place = deployment.placeOf(kind, 'tsc', 50);
        const nest = await deployment.start(place.cwd, place.entry);
        try {
          assert.deepEqual(await nest.send('POST', '/bikes', wrong), {
            status: 400,
            body: {
              message: ['price must be an integer number', 'stock must be an integer number'],
              error: 'Bad Request',
              statusCode: 400,
            },
          });
          assert.deepEqual(await nest.send('POST', '/bikes', extra), {
            status: 201,
            body: { id: 'bike-2', name: 'City', price: 100, stock: 2 },
          });
          assert.equal((await nest.send('DELETE', '/bikes/bike-2')).status, 200);
          assert.equal((await nest.send('DELETE', '/bikes/bike-2')).status, 404);
        } finally {
          await nest.stop();
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t852] the committed resources are what commands/generate.cjs writes',
    async () => {
      const { stdout } = await run(process.execPath, [`${TOPIC}commands/generate.cjs`, '--check']);
      assert.equal(stdout.trim(), '524 files as generated');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t853] the code counts of the README are those commands/measure.cjs counts',
    async () => {
      const { stdout } = await run(process.execPath, [`${TOPIC}commands/measure.cjs`, '--counts']);
      const counted = cellsOf(stdout);
      const readme = cellsOf(readFileSync(`${TOPIC}README.md`, 'utf8'));
      assert.equal(counted.length, 4);
      for (const line of counted) {
        assert.ok(readme.includes(line), line);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test.skipIf(process.env['NVL_COLD_START_FULL'] !== '1')(
    '[nvl-t854] the quick run of commands/measure.cjs ends well and writes results that name no machine and no user',
    async () => {
      const { stdout, stderr } = await run(
        process.execPath,
        [`${TOPIC}commands/measure.cjs`, '--quick', '--no-build'],
        { maxBuffer: 16 * MB },
      );
      const file = /written (workspaces\/cold-start\/results\/[\w.-]+\.json)/.exec(stderr)?.[1];
      assert.ok(file !== undefined, stderr);
      const path = `${TOPIC}../../${file}`;
      try {
        const text = readFileSync(path, 'utf8');
        const results = JSON.parse(text) as { rows: { timing: unknown[]; memory: unknown[] }[] };
        assert.equal(results.rows.length, 12);
        assert.ok(results.rows.every((row) => row.timing.length === 2 && row.memory.length === 1));
        for (const secret of [hostname(), userInfo().username, homedir()]) {
          assert.ok(!text.includes(secret));
        }
        assert.match(stdout, /#### Process start to the first answer/);
        assert.match(stdout, /#### Like with like/);
      } finally {
        rmSync(path, { force: true });
      }
    },
    FULL_TIMEOUT_MS,
  );
});
