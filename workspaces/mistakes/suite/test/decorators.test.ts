// Mistakes 2 and 3, side by side: a decorator on the wrong target, and two decorators on one
// member that cannot hold together.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { get, loggedErrorOf, post, runOf, TEST_TIMEOUT_MS, toolOf } from './runs.ts';

describe('decorators', () => {
  // The lint config a `leyyo new` project gets finds mistake 2 before anything runs; the root
  // config turns the rule off for this one file, which is wrong on purpose (nvl-1071).
  test('[nvl-t1098] mistake 2: the lint config of a Leyyo project names @Get on a class before the build, with the file and the line', async () => {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));
    const file = fileURLToPath(
      new URL('../../leyyo/src/assets/unbuilt/wrong-target/bikes.controller.ts', import.meta.url),
    );
    // The file is in src/assets, which ESLint skips; it is linted here as a project would lint it.
    const eslint = new ESLint({
      cwd: root,
      ignore: false,
      overrideConfig: { rules: { 'leyyo/decorator-target': 'error' } },
    });
    const [result] = await eslint.lintFiles([file]);
    const found = result?.messages.filter((m) => m.ruleId === 'leyyo/decorator-target') ?? [];
    assert.deepEqual(
      found.map((m) => [m.line, m.message]),
      [[10, '@Get of @leyyo/common-http is for: method; here it is on the class']],
    );
  });

  // `@Get` above the class, where `@Controller` was meant. TypeScript's legacy decorators are
  // typed by target, so NestJS's does not compile (the file is in src/assets/unbuilt, out of the
  // build). Leyyo's route decorators are typed by target too since `@leyyo/core` 2.0.313 and
  // `@leyyo/common-http` 2.0.99 (nvl-1039): before, they were typed alike for every target, so the
  // file compiled and the class failed only when it was defined. Since `@leyyo/cli` 2.0.178
  // `leyyo extract` refuses it too (build-cost nvl-t978), so it is out of the build on both sides, and
  // compiled here alone (the Leyyo build emits it with `--noCheck`, to run it).
  test(
    '[nvl-t107] mistake 2: @Get on a class does not compile on either side (TS1238; on Leyyo since core 2.0.313); emitted anyway, Leyyo stops the import with leyyo.core.decorator.invalid-target, whose where is the line of the class in the source',
    async () => {
      const [nestCompile, leyyoCompile] = await Promise.all([
        toolOf('nest', 'tsc', ['-p', 'src/assets/unbuilt/wrong-target']),
        toolOf('leyyo', 'tsc', ['-p', 'src/assets/unbuilt/wrong-target']),
      ]);
      assert.equal(nestCompile.code, 2);
      assert.match(
        nestCompile.output,
        /bikes\.controller\.ts\(4,1\): error TS1238: Unable to resolve signature of class decorator when called as an expression\.\n {2}The runtime will invoke the decorator with 1 arguments, but the decorator expects 3\./,
      );
      assert.equal(leyyoCompile.code, 2);
      assert.match(
        leyyoCompile.output,
        /bikes\.controller\.ts\(10,2\): error TS1238: Unable to resolve signature of class decorator when called as an expression\.\n {2}Argument of type 'ClassDecoratorContext<typeof BikesController>' is not assignable to parameter of type 'ClassMethodDecoratorContext</,
      );
      // That one error only.
      assert.equal(leyyoCompile.output.match(/error TS/g)?.length, 1);

      // tsc emits despite the error; run anyway, both stop while the file is loaded.
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'unbuilt/wrong-target/main'),
        runOf('leyyo', 'assets/unbuilt/wrong-target/main'),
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
      // Since `@leyyo/core` 2.0.202 `where` is the line of the source, through the source map next to
      // the emitted file: the class the decorator was put on (line 12, `export class
      // BikesController`), no longer the line of `dist/` that applies the decorators.
      assert.match(
        leyyo.output,
        /where: 'src\/assets\/unbuilt\/wrong-target\/bikes\.controller\.ts:12'/,
      );
      assert.doesNotMatch(leyyo.output, /where: 'dist\//);
      // Thrown before the lifecycle: Node.js prints it, no log line of Leyyo.
      assert.doesNotMatch(leyyo.output, /"logger"|application start failed/);
    },
    TEST_TIMEOUT_MS,
  );

  // The id of a review said to come from the path and from the body: `@Path() @Body()` on the
  // DTO field on Leyyo, `@Param('id') @Body('id')` on the parameter on NestJS.
  test(
    '[nvl-t108] mistake 3: two sources on one input never surface on NestJS (the path wins silently); Leyyo fails the start with leyyo.core.decorator.conflict, which names the class and the field (since @leyyo/core 2.0.302; the import failed on it before, naming the field only)',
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
      // Since `@leyyo/core` 2.0.302 the conflict waits for the start's checks (nvl-1016), and the
      // check of the class names it: `velo.shop.NewReview.id`, not `id` as at the import.
      const failed = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(failed?.code, 'leyyo.core.decorator.conflict');
      assert.equal(
        failed.message,
        '@leyyo.http.Path and @leyyo.http.Body cannot be used together: velo.shop.NewReview.id',
      );
      assert.equal(failed.params['target'], 'velo.shop.NewReview.id');
      assert.match(
        String(failed.params['hint']),
        /^The two decorators are declared as conflicting/,
      );
      assert.equal(
        failed.params['fix'],
        'Remove @leyyo.http.Path or @leyyo.http.Body from velo.shop.NewReview.id; an inherited one is cleared with @ClearProto.',
      );
      // `where` is the line of the source: the class (line 7, `export class NewReviewDto`).
      assert.equal(failed.where, 'src/conflict/review.dto.ts:7');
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
