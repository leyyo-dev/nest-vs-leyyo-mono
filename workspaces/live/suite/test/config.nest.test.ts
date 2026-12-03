// Part C on NestJS: `ConfigService` holds what `@nestjs/config` read when the process started.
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
});
