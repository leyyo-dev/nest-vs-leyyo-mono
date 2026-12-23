// A3, two copies of the framework in one process: the stock package of another team brings its
// own copy, as npm installs it under the package when the two version ranges do not meet
// (`node_modules/<package>/node_modules/@nestjs/common`, `.../@leyyo/core`). The scenario copies
// the installed framework there, starts the applications again and removes the copies after it.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { cpSync, realpathSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 60_000;

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const TOPIC = fileURLToPath(new URL('../../', import.meta.url));

/** The folder of an installed package at the root of the repository. */
const installed = (name: string): string => realpathSync(`${ROOT}node_modules/${name}`);

/** The second copies: the installed framework, copied under each stock package. */
const COPIES = [
  { name: '@nestjs/common', into: `${TOPIC}stock-nest/node_modules/@nestjs/common` },
  { name: '@leyyo/core', into: `${TOPIC}stock-leyyo/node_modules/@leyyo/core` },
] as const;

const removeCopies = (): void => {
  for (const copy of COPIES) {
    rmSync(copy.into, { recursive: true, force: true });
  }
};

let leyyo: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  removeCopies();
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
  removeCopies();
});

const answerOf = async (app: ShopApp, model: string): Promise<[number, unknown]> => {
  const reply = await app.send({ method: 'GET', path: `/stock/${model}` });
  return [reply.status, reply.body];
};

describe('two copies of the framework', () => {
  test(
    '[nvl-t1006] one copy: the stock of a model is 200 and a model the shop has not is 404 on both, the 404 thrown inside the package of the other team',
    async () => {
      assert.deepEqual(await answerOf(leyyo, 'city-e'), [200, { model: 'city-e', count: 3 }]);
      assert.deepEqual(await answerOf(nest, 'city-e'), [200, { model: 'city-e', count: 3 }]);
      assert.equal((await answerOf(leyyo, 'birk'))[0], 404);
      assert.deepEqual(await answerOf(nest, 'birk'), [
        404,
        { message: 'No stock of birk', error: 'Not Found', statusCode: 404 },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1007] the package of the other team with its own copy: NestJS starts without a word and serves the stock, but the 404 of the package is no HttpException of the application: 500 "Internal server error" with an ERROR line of the ExceptionsHandler that shows the status 404 inside it; Leyyo does not start (leyyo.core.package.duplicate), naming the folder of each copy',
    async () => {
      for (const copy of COPIES) {
        cpSync(installed(copy.name), copy.into, { recursive: true, dereference: true });
      }
      const twice = await apps.start('nest');
      try {
        assert.deepEqual(await answerOf(twice, 'city-e'), [200, { model: 'city-e', count: 3 }]);
        assert.deepEqual(await answerOf(twice, 'birk'), [
          500,
          { statusCode: 500, message: 'Internal server error' },
        ]);
        const logged = await twice.outputMatching(/No stock of birk/).catch(() => twice.output);
        assert.match(logged, /ERROR/);
        assert.match(logged, /No stock of birk/);
      } finally {
        await twice.stop();
      }
      const leyyoTwice = await apps.exit('leyyo', 'main');
      assert.notEqual(leyyoTwice.code, 0);
      assert.match(leyyoTwice.output, /leyyo\.core\.package\.duplicate/);
      assert.match(leyyoTwice.output, /stock-leyyo\/node_modules\/@leyyo\/core/);
    },
    TEST_TIMEOUT_MS,
  );
});
