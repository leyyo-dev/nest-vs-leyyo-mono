// Mistake 10, side by side: a second copy of the framework in node_modules. The build of each
// application copies the installed package next to the built files of a plugin
// (`dist/second-copy/plugin/node_modules`), so the plugin loads its own copy, as when a
// dependency brings another version.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, runOf, TEST_TIMEOUT_MS } from './runs.ts';

describe('a second copy of the framework', () => {
  test(
    '[nvl-t120] mistake 10: NestJS starts and never names it, a 404 thrown by the plugin is answered 500; Leyyo stops the import with leyyo.core.package.duplicate',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'second-copy.main', {
          requests: [get('/discounts/city-e'), get('/discounts/nope'), get('/bikes/nope')],
          logged: /ExceptionsHandler/,
        }),
        runOf('leyyo', 'second-copy.main'),
      ]);
      assert.equal(nest.isListening, true);
      assert.deepEqual(nest.replies[0], { status: 200, body: { bikeId: 'city-e', percent: 10 } });
      // `NotFoundException` of the second copy is no `HttpException` of the first.
      assert.deepEqual(nest.replies[1], {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      // The same exception thrown by a file on the first copy.
      assert.deepEqual(nest.replies[2], {
        status: 404,
        body: { message: 'Bike nope not found', error: 'Not Found', statusCode: 404 },
      });
      assert.match(
        nest.output,
        /ERROR \[ExceptionsHandler\] NotFoundException: Bike nope not found\n {4}at DiscountsController\.one \(.*dist\/second-copy\/plugin\/discounts\.controller\.js/,
      );
      assert.doesNotMatch(
        nest.output,
        /second copy|two copies|duplicate|node_modules\/@nestjs\/common\/.*node_modules\/@nestjs\/common/i,
      );

      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /DeveloperError: A second copy of @leyyo\/core was loaded; force one version with overrides/,
      );
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.package\.duplicate'/);
      assert.match(leyyo.output, /hint: 'Two copies of a package have their own classes and state/);
      assert.match(
        leyyo.output,
        /fix: 'Find the copies with npm ls @leyyo\/core and force one version/,
      );
      // No `where`; the folder of the second copy is in the stack only.
      assert.match(leyyo.output, /where: undefined/);
      assert.match(
        leyyo.output,
        /at file:\/\/.*dist\/second-copy\/plugin\/node_modules\/@leyyo\/core\/dist\//,
      );
    },
    TEST_TIMEOUT_MS,
  );
});
