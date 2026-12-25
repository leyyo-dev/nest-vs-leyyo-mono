// Idempotency (nvl-64) on a shared store, for a service of several pods (nvl-1072): two processes
// of each side on one PostgreSQL. Leyyo: `@leyyo/caller-idempotency-records` and
// `@leyyo/lock-records` on a record store; NestJS: `@nestjs/idempotency` with a store the
// application writes (`nest/src/shared`), which passes the contract suite of
// `@nestjs/idempotency/testing`, the concurrent cases included.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { apps } from './apps.ts';
import { CHARGE, ledger, post } from './calls.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const TIMEOUT_MS = 90_000;
const FIRST = { id: 'ch_1', ...CHARGE };

describe.skipIf(HOST === undefined)('idempotency: two pods on one store', () => {
  test(
    '[nvl-t1133] two processes on one PostgreSQL store, both sides: the key of the first is replayed by the second with no charge there; the same key sent to both at once charges once, the other answers 409; a restarted process still knows the key',
    async () => {
      for (const framework of ['leyyo', 'nest'] as const) {
        const one = await apps.start(framework, 'shared.main');
        const two = await apps.start(framework, 'shared.main');
        const key = `pay-${randomUUID()}`;
        const raced = `race-${randomUUID()}`;
        try {
          const first = await post(one, { key });
          const elsewhere = await post(two, { key });
          assert.deepEqual(
            [first.status, first.body, first.replayed],
            [201, FIRST, null],
            framework,
          );
          assert.deepEqual(
            [elsewhere.status, elsewhere.body, elsewhere.replayed],
            [201, FIRST, 'true'],
            framework,
          );
          assert.deepEqual(await ledger(two), { charges: 0, refunds: 0 }, framework);

          const both = await Promise.all([post(one, { key: raced }), post(two, { key: raced })]);
          assert.deepEqual(
            both.map((a) => a.status).sort(),
            [201, 409],
            `${framework} ${JSON.stringify(both.map((a) => [a.status, a.body]))}`,
          );
          const charges = [await ledger(one), await ledger(two)].map((l) => Number(l['charges']));
          assert.equal((charges[0] ?? 0) + (charges[1] ?? 0), 2, framework);
        } finally {
          await Promise.all([one.stop(), two.stop()]);
        }
        const restarted = await apps.start(framework, 'shared.main');
        try {
          const again = await post(restarted, { key });
          assert.deepEqual(
            [again.status, again.body, again.replayed],
            [201, FIRST, 'true'],
            framework,
          );
          assert.deepEqual(await ledger(restarted), { charges: 0, refunds: 0 }, framework);
        } finally {
          await restarted.stop();
        }
      }
    },
    TIMEOUT_MS,
  );
});
