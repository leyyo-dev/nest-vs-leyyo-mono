// Mistake 5, side by side: one method and path declared by two handlers.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, loggedErrorOf, runOf, TEST_TIMEOUT_MS } from './runs.ts';

describe('a route declared twice', () => {
  test(
    '[nvl-t112] mistake 5: both start and the first handler answers; NestJS logs both as mapped, Leyyo warns at the start with leyyo.server.route.duplicate and closes the second',
    async () => {
      const requests = [get('/bikes/gravel-one')];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'duplicate-route.main', { requests }),
        runOf('leyyo', 'duplicate-route.main', { requests }),
      ]);
      const first = { id: 'gravel-one', name: 'Gravel One', priceCents: 79_900 };
      assert.deepEqual(nest.replies, [{ status: 200, body: first }]);
      assert.equal(nest.output.match(/Mapped \{\/bikes\/:id, GET\} route/g)?.length, 2);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);

      assert.deepEqual(leyyo.replies, [{ status: 200, body: first }]);
      const warning = loggedErrorOf(leyyo.output, 'developer warning');
      assert.equal(warning?.name, 'DeveloperWarning');
      assert.equal(warning.code, 'leyyo.server.route.duplicate');
      assert.equal(
        warning.message,
        'GET /bikes/:id is served by both BikesController.one and BikesController.detail; BikesController.detail is closed',
      );
      assert.equal(warning.address, 'https://leyyo.dev/e-leyyo.server.route.duplicate/');
      assert.match(String(warning.params['hint']), /the second one is never reached/);
      assert.match(String(warning.params['fix']), /^Give one of BikesController\.one and/);
      assert.match(leyyo.output, /"level":"warn","logger":"leyyo\.core\.DeveloperWarning"/);
      assert.match(leyyo.output, /"message":"http server listening".*"routes":1/);
    },
    TEST_TIMEOUT_MS,
  );
});
