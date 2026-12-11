// Mistakes 8 and 9, side by side: a handler returns more than its type declares, and a handler
// returns an object that points back at itself.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, loggedErrorOf, loggedFieldsOf, runOf, TEST_TIMEOUT_MS } from './runs.ts';

const BIKE = { id: 'gravel-one', name: 'Gravel One', priceCents: 79_900 };
const NEST_500 = { status: 500, body: { statusCode: 500, message: 'Internal server error' } };

const FIX_HEAD = 'Fix in what BikesController.one returns, or in its @Output type:';

describe('the answer of a handler', () => {
  // The row of the stock has `costCents`; the type of the answer has not. NestJS with the
  // `ClassSerializerInterceptor` of its "Serialization" page, three ways.
  test(
    '[nvl-t117] mistake 8: NestJS sends the undeclared field, also with the class given to the serializer, and leaves it out only with @Expose and excludeExtraneousValues; Leyyo drops it and logs a warning with a key',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'extra-field.main', {
          requests: [
            get('/bikes/gravel-one'),
            get('/bikes/gravel-one/typed'),
            get('/bikes/gravel-one/exposed'),
          ],
        }),
        runOf('leyyo', 'extra-field.main', {
          requests: [get('/bikes/gravel-one')],
          logged: /undeclared output fields were dropped/,
        }),
      ]);
      assert.deepEqual(nest.replies, [
        { status: 200, body: { ...BIKE, costCents: 41_200 } },
        { status: 200, body: { ...BIKE, costCents: 41_200 } },
        { status: 200, body: BIKE },
      ]);
      assert.doesNotMatch(nest.output, /ERROR|WARN|costCents/);

      assert.deepEqual(leyyo.replies, [{ status: 200, body: BIKE }]);
      assert.deepEqual(loggedFieldsOf(leyyo.output, 'undeclared output fields were dropped'), {
        key: 'leyyo.core.dto.output.dropped',
        type: 'velo.shop.Bike',
        keys: ['costCents'],
        fix: 'Declare the fields in the DTO of the answer, or leave them out of what the handler returns.',
      });
      assert.match(leyyo.output, /"level":"warn","logger":"leyyo\.core\.Dto"/);
      assert.match(leyyo.output, /"code\.function\.name":"BikesController\.one"/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t118] mistake 9: both answer a plain 500; the log of NestJS has the TypeError of JSON.stringify with the path of the circle, the log of Leyyo leyyo.core.handler.invalid-output with one type mismatch, of the array 21 times round the circle, no word of a circle, and the depth limit only in its stack',
    async () => {
      const requests = [get('/bikes/gravel-one')];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'circular.main', { requests, logged: /ExceptionsHandler/ }),
        runOf('leyyo', 'circular.main', { requests, logged: /handler failed/ }),
      ]);
      assert.deepEqual(nest.replies, [NEST_500]);
      assert.match(
        nest.output,
        /ERROR \[ExceptionsHandler\] TypeError: Converting circular structure to JSON\n {4}--> starting at object with constructor 'Object'\n {4}\| {5}property 'set' -> object with constructor 'Object'\n {4}\| {5}property 'bikes' -> object with constructor 'Array'\n {4}--- index 0 closes the circle/,
      );
      // The handler shows only as the last frame of the stack, in a file of NestJS.
      assert.match(
        nest.output,
        /at async BikesController\.one \(.*@nestjs\/core\/router\/router-proxy\.js/,
      );
      assert.doesNotMatch(nest.output, /dist\/circular\/bikes\.controller\.js/);

      assert.equal(leyyo.replies[0]?.status, 500);
      const body = leyyo.replies[0].body as Record<string, unknown>;
      assert.equal(body['name'], 'leyyo.core.InternalError');
      assert.equal(body['message'], 'Internal error');
      assert.deepEqual(body['params'], {});
      assert.deepEqual(loggedFieldsOf(leyyo.output, 'handler failed'), {
        context: 'http',
        target: 'BikesController.one',
        status: 500,
      });
      const error = loggedErrorOf(leyyo.output, 'handler failed');
      assert.equal(error?.code, 'leyyo.core.handler.invalid-output');
      assert.equal(
        error.message,
        'BikesController.one returned a value that does not match its @Output',
      );
      const mismatches = error.params['mismatches'] as string[];
      // Since `@leyyo/core` 2.0.195 a typed field counts levels like a free object, and only an
      // object or an array past the limit is too deep: 64 nested parts pass (21 times `set`,
      // `bikes` and `[0]`, then `set`), the 65th, the array `bikes`, is the one mismatch. The text
      // field `name` beside it, a mismatch up to 2.0.194, passes.
      assert.deepEqual(mismatches, [
        `$${'.set.bikes[0]'.repeat(21)}.set.bikes: expected velo.shop.BikeWithSet[], got array`,
      ]);
      assert.equal(error.params['fix'], `${FIX_HEAD}\n${mismatches[0] ?? ''}`);
      // The message, the mismatch and the fix say nothing of a depth; the stack does, in the
      // header of the suppressed type mismatch.
      assert.doesNotMatch(
        JSON.stringify([error.message, error.params]),
        /deep|depth|levels|nest(ed|ing)/i,
      );
      assert.ok(
        error.stack?.includes(
          `Suppressed: TypeMismatchError: Expected velo.shop.BikeWithSet[] at $${'.set.bikes[0]'.repeat(21)}.set.bikes, got array (deeper than 64 levels)\n`,
        ),
        error.stack,
      );
      assert.doesNotMatch(leyyo.output, /circular|\bcycle/i);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t119] mistake 9, the other rows: Leyyo with @RawOutput logs leyyo.core.handler.circular-output with why, fix and the path of the circle; NestJS with the ClassSerializerInterceptor logs a RangeError of class-transformer',
    async () => {
      const requests = [get('/bikes/gravel-one')];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'circular-serializer.main', { requests, logged: /ExceptionsHandler/ }),
        runOf('leyyo', 'circular-raw.main', { requests, logged: /handler failed/ }),
      ]);
      assert.deepEqual(nest.replies, [NEST_500]);
      // Where the stack runs out differs from run to run: the first frames are of class-transformer
      // or of Node.js itself (`Array.values`), with class-transformer's executor below them.
      assert.match(
        nest.output,
        /ERROR \[ExceptionsHandler\] RangeError: Maximum call stack size exceeded\n(?: {4}at .*\n){0,3}? {4}at .*class-transformer\/cjs\/TransformOperationExecutor\.js/,
      );
      assert.doesNotMatch(nest.output, /circular|BikesController\.one/i);

      assert.equal(leyyo.replies[0]?.status, 500);
      assert.equal(
        (leyyo.replies[0].body as Record<string, unknown>)['name'],
        'leyyo.core.InternalError',
      );
      const error = loggedErrorOf(leyyo.output, 'handler failed');
      assert.equal(error?.code, 'leyyo.core.handler.circular-output');
      assert.equal(error.message, 'Output has a circular reference: $.set.bikes[0] is $ again');
      assert.equal(error.address, 'https://leyyo.dev/e-leyyo.core.handler.circular-output/');
      assert.deepEqual(Object.keys(error.params), ['path', 'target', 'hint', 'fix']);
      // Where the circle closes, and the object it comes back to.
      assert.equal(error.params['path'], '$.set.bikes[0]');
      assert.equal(error.params['target'], '$');
      assert.match(String(error.params['fix']), /^Return a tree without back references/);
      assert.equal(
        loggedFieldsOf(leyyo.output, 'handler failed')?.['target'],
        'BikesController.one',
      );
    },
    TEST_TIMEOUT_MS,
  );
});
