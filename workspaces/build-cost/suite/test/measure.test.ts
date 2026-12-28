// The measurement command end to end; it builds for about a minute, so it runs only when asked.
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { generator } from './generator.ts';

describe.skipIf(process.env['NVL_BUILD_COST_FULL'] !== '1')('the measurement command', () => {
  test('[nvl-t982] measure.cjs --quick builds both sides at two sizes with every command of the tables and prints them; no row fails', async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [
      join(generator.TOPIC, 'commands/measure.cjs'),
      '--quick',
      '--no-write',
    ]);
    assert.match(stdout, /### The builds side by side/);
    assert.match(stdout, /### 2 areas: every command/);
    assert.match(stdout, /### 3 areas: every command/);
    assert.match(stdout, /### The size of the output/);
    assert.match(stdout, /### What `leyyo extract` writes/);
    // Eighteen commands per size, each with a time.
    assert.equal(stdout.match(/^\| .* \| (Leyyo|NestJS) \| .* \| \d+\.\d\d s \(/gm)?.length, 36);
  }, 600_000);
});
