// A26, an event handler that throws, in process: the complaint is that a failing handler of
// `@nestjs/cqrs` brings the process down. Nest 12's EventBus catches it (UnhandledExceptionBus)
// and logs it; the other handler runs. Leyyo's local events (`@leyyo/app-events`) do the same.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;

let leyyo: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

describe('in-process events', () => {
  test(
    '[samples-t21] A26 one of two event handlers throws: on both the process stays up, the other handler runs and the error is logged',
    async () => {
      for (const app of [leyyo, nest]) {
        for (const repairId of ['repair-000001', 'repair-000002']) {
          const reply = await app.send({
            method: 'POST',
            path: '/repairs',
            body: { repairId, bikeId: 'bike-000002' },
          });
          assert.equal(reply.status, 201);
        }
        // Nest publishes without waiting for its handlers; the board fills a moment later.
        const board = await until(
          async () => (await app.send({ method: 'GET', path: '/repairs/board' })).body,
          (b) => Array.isArray(b) && b.length === 2,
          2_000,
        );
        assert.deepEqual(board, ['repair-000001', 'repair-000002']);
        assert.equal(app.isRunning, true);
      }
      const nestLogged = /"MailHandler" has thrown an unhandled exception/;
      assert.match(await nest.outputMatching(nestLogged), nestLogged);
      const leyyoLogged = /"message":"a local event listener failed".*ServiceUnavailableError/;
      assert.match(await leyyo.outputMatching(leyyoLogged), leyyoLogged);
    },
    TEST_TIMEOUT_MS,
  );
});
