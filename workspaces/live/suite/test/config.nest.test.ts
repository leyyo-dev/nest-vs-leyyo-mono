// Part C on NestJS: `ConfigService` holds what `@nestjs/config` read when the process started, and
// `ConfigService#set` with `changes$` changes it in the process whose route was called.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { PODS, startNestPods, TEST_TIMEOUT_MS } from './pods.ts';

describe('config changed while running: NestJS', () => {
  test(
    '[nvl-t301] NestJS: the env file of each process changes after the start and `ConfigService` keeps the old limit; only a process started again reads the new one',
    async () => {
      const folder = mkdtempSync(join(tmpdir(), 'nvl-live-config-'));
      const fileOf = (pod: string): string => join(folder, `${pod}.env`);
      for (const pod of PODS) {
        writeFileSync(fileOf(pod), 'LIMITS_MAX_ITEMS=10\n');
      }
      const pods = await startNestPods('main', (pod) => ({ ENV_FILE: fileOf(pod) }));
      try {
        const before = await pods.get('/limits');
        for (const pod of PODS) {
          assert.deepEqual(before[pod].body, { maxItems: 10 }, pod);
          writeFileSync(fileOf(pod), 'LIMITS_MAX_ITEMS=20\n');
        }
        await new Promise((resolve) => {
          setTimeout(resolve, 1_000);
        });
        const after = await pods.get('/limits');
        for (const pod of PODS) {
          assert.deepEqual(after[pod].body, { maxItems: 10 }, pod);
        }
        const restarted = await apps.start('nest', 'main', { ENV_FILE: fileOf('pod-a') });
        try {
          const reply = await restarted.send({ method: 'GET', path: '/limits' });
          assert.deepEqual(reply.body, { maxItems: 20 });
        } finally {
          await restarted.stop();
        }
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
  test(
    '[nvl-t1097] NestJS as documented, `ConfigService#set` behind a route and a listener on `changes$`: the process that was called has the new limit and its listener ran; the other keeps the old one; a value outside the rule (500) is taken as it is, with nothing refused or rolled back',
    async () => {
      const folder = mkdtempSync(join(tmpdir(), 'nvl-live-config-set-'));
      const file = join(folder, 'shop.env');
      writeFileSync(file, 'LIMITS_MAX_ITEMS=10\n');
      const pods = await startNestPods('main', () => ({ ENV_FILE: file }));
      try {
        const change = async (value: string): Promise<number> =>
          (
            await pods.of('pod-a').send({
              method: 'POST',
              path: '/admin/config',
              body: { key: 'LIMITS_MAX_ITEMS', value },
            })
          ).status;
        assert.equal(await change('20'), 204);
        const after = await pods.get('/limits');
        assert.deepEqual(after['pod-a'].body, { maxItems: 20 });
        assert.deepEqual(after['pod-b'].body, { maxItems: 10 });
        const heard = await pods.get('/admin/config/changes');
        assert.deepEqual(heard['pod-a'].body, { heard: ['LIMITS_MAX_ITEMS 10 -> 20'] });
        assert.deepEqual(heard['pod-b'].body, { heard: [] });
        // No rule is checked on the way in: the value of Leyyo's refused change (nvl-t297) is set.
        assert.equal(await change('500'), 204);
        assert.deepEqual((await pods.get('/limits'))['pod-a'].body, { maxItems: 500 });
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
