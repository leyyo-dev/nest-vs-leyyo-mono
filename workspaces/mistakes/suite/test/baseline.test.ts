// The shop with no mistake in it, side by side: what every other scenario of the topic departs from.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, runOf, TEST_TIMEOUT_MS } from './runs.ts';

describe('the shop without a mistake', () => {
  test(
    '[nvl-t105] no mistake: both start, answer the bike without its cost, and answer 404 for a bike that is not there',
    async () => {
      const requests = [get('/bikes/gravel-one'), get('/bikes/nope')];
      const [leyyo, nest] = await Promise.all([
        runOf('leyyo', 'baseline.main', { requests }),
        runOf('nest', 'baseline.main', { requests }),
      ]);
      const bike = { id: 'gravel-one', name: 'Gravel One', priceCents: 79_900 };
      assert.deepEqual(leyyo.replies[0], { status: 200, body: bike });
      assert.deepEqual(nest.replies[0], { status: 200, body: bike });
      assert.equal(leyyo.replies[1]?.status, 404);
      assert.equal(nest.replies[1]?.status, 404);
      assert.doesNotMatch(leyyo.output, /"level":"error"|developer warning/);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );
});
