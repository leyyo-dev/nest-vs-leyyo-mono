// Mistakes 2 and 3, side by side: a decorator on the wrong target, and two decorators on one
// member that cannot hold together.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { emittedLineOf, frameLineOf, get, post, runOf, TEST_TIMEOUT_MS, toolOf } from './runs.ts';

describe('decorators', () => {
  // `@Get` above the class, where `@Controller` was meant. TypeScript's legacy decorators are
  // typed by target, so NestJS's does not compile (the file is in src/assets/unbuilt, out of the
  // build); the standard decorators of Leyyo are typed alike for every target, so it compiles and
  // the class fails when it is defined.
  test(
    '[nvl-t107] mistake 2: @Get on a class does not compile on NestJS (TS1238); on Leyyo it compiles and stops the import with leyyo.core.decorator.invalid-target, whose where is the line of the emitted file that decorates the class',
    async () => {
      const [nestCompile, leyyoCompile] = await Promise.all([
        toolOf('nest', 'tsc', ['-p', 'src/assets/unbuilt/wrong-target']),
        toolOf('leyyo', 'tsc', ['--noEmit']),
      ]);
      assert.equal(nestCompile.code, 2);
      assert.match(
        nestCompile.output,
        /bikes\.controller\.ts\(4,1\): error TS1238: Unable to resolve signature of class decorator when called as an expression\.\n {2}The runtime will invoke the decorator with 1 arguments, but the decorator expects 3\./,
      );
      assert.equal(leyyoCompile.code, 0);
      assert.equal(leyyoCompile.output, '');

      // tsc emits despite the error; run anyway, both stop while the file is loaded.
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'unbuilt/wrong-target/main'),
        runOf('leyyo', 'wrong-target.main'),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /TypeError: Cannot read properties of undefined \(reading 'value'\)/,
      );
      assert.match(
        nest.output,
        /@nestjs\/common\/decorators\/http\/request-mapping\.decorator\.js/,
      );
      assert.match(nest.output, /dist\/unbuilt\/wrong-target\/bikes\.controller\.js/);
      assert.doesNotMatch(nest.output, /\[Nest\]|BikesController|@Get/);

      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /DeveloperError: @leyyo\.http\.Get cannot be used on a class \(BikesController\); allowed: method/,
      );
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.decorator\.invalid-target'/);
      assert.match(leyyo.output, /hint: 'A decorator is defined for some kinds of targets only/);
      assert.match(
        leyyo.output,
        /fix: 'Move @leyyo\.http\.Get to a method, or use a decorator meant for a class\.'/,
      );
      // `where` names the emitted file and the line in it where the decorators of the class are
      // applied (the frame of the class's static block), no longer the frame of tsc's
      // `__esDecorate` helper; it is a line of `dist/`, not of the source.
      const where = /where: '(dist\/wrong-target\/bikes\.controller\.js:(\d+))'/.exec(leyyo.output);
      assert.notEqual(where, null);
      assert.equal(
        where?.[2],
        frameLineOf(leyyo.output, '<static_initializer>', 'bikes.controller.js'),
      );
      assert.notEqual(where?.[2], frameLineOf(leyyo.output, '__esDecorate', 'bikes.controller.js'));
      assert.match(
        emittedLineOf(where?.[1] ?? ''),
        /^\s+__esDecorate\(null, _classDescriptor = .*\{ kind: "class", name: _classThis\.name,/,
      );
      // Thrown before the lifecycle: Node.js prints it, no log line of Leyyo.
      assert.doesNotMatch(leyyo.output, /"logger"|application start failed/);
    },
    TEST_TIMEOUT_MS,
  );

  // The id of a review said to come from the path and from the body: `@Path() @Body()` on the
  // DTO field on Leyyo, `@Param('id') @Body('id')` on the parameter on NestJS.
  test(
    '[nvl-t108] mistake 3: two sources on one input never surface on NestJS (the path wins silently); Leyyo stops the import with leyyo.core.decorator.conflict, which names the field and not its class; its where is the line of the emitted file that decorates the field',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'conflict.main', {
          requests: [post('/bikes/gravel-one/reviews', { id: 'from-body', comment: 'fast' })],
        }),
        runOf('leyyo', 'conflict.main'),
      ]);
      assert.equal(nest.isListening, true);
      assert.deepEqual(nest.replies, [
        { status: 201, body: { bikeId: 'gravel-one', comment: 'fast' } },
      ]);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);

      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /DeveloperError: @leyyo\.http\.Path and @leyyo\.http\.Body cannot be used together: id\n/,
      );
      assert.match(leyyo.output, /target: 'id',/);
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.decorator\.conflict'/);
      assert.match(leyyo.output, /hint: 'The two decorators are declared as conflicting/);
      assert.match(
        leyyo.output,
        /fix: 'Remove @leyyo\.http\.Path or @leyyo\.http\.Body from id\.'/,
      );
      // Refused when the second decorator is applied, before the class has its name: the class
      // (`NewReviewDto`, `velo.shop.NewReview`) is in no line of the output, only its file is.
      assert.doesNotMatch(leyyo.output, /NewReview/);
      // As in mistake 2, `where` is the line of the emitted file that applies the decorators,
      // here those of the field, not the helper of tsc (`__esDecorate`).
      const where = /where: '(dist\/conflict\/review\.dto\.js:(\d+))'/.exec(leyyo.output);
      assert.notEqual(where, null);
      assert.equal(where?.[2], frameLineOf(leyyo.output, '<static_initializer>', 'review.dto.js'));
      assert.notEqual(where?.[2], frameLineOf(leyyo.output, '__esDecorate', 'review.dto.js'));
      assert.match(
        emittedLineOf(where?.[1] ?? ''),
        /^\s+__esDecorate\(null, null, _id_decorators, \{ kind: "field", name: "id",/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t109] mistake 3, @Get and @Post on one handler: NestJS maps GET only and says nothing; on Leyyo it is no mistake, both are mounted',
    async () => {
      const requests = [get('/bikes/gravel-one'), post('/bikes/gravel-one', undefined)];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'two-methods.main', { requests }),
        runOf('leyyo', 'two-methods.main', { requests }),
      ]);
      assert.equal(nest.replies[0]?.status, 200);
      assert.deepEqual(nest.replies[1], {
        status: 404,
        body: { message: 'Cannot POST /bikes/gravel-one', error: 'Not Found', statusCode: 404 },
      });
      assert.equal(nest.output.match(/Mapped \{\/bikes\/:id, /g)?.length, 1);
      assert.match(nest.output, /Mapped \{\/bikes\/:id, GET\} route/);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);

      assert.equal(leyyo.replies[0]?.status, 200);
      assert.equal(leyyo.replies[1]?.status, 201);
      assert.deepEqual(leyyo.replies[1].body, leyyo.replies[0].body);
      assert.match(leyyo.output, /"message":"http server listening".*"routes":2/);
      assert.doesNotMatch(leyyo.output, /"level":"error"|developer warning/);
    },
    TEST_TIMEOUT_MS,
  );
});
