// Mistake 4, side by side: a DTO field the framework knows nothing about.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  emittedLineOf,
  frameLineOf,
  loggedFieldsOf,
  post,
  runOf,
  TEST_TIMEOUT_MS,
  toolOf,
} from './runs.ts';

describe('a DTO field with no type', () => {
  test(
    '[nvl-t110] mistake 4, no decorator on the field: both drop the value before the handler and answer 201; NestJS says nothing, Leyyo logs a warning with a key that names the field',
    async () => {
      const requests = [post('/bikes/gravel-one/reviews', { comment: 'fast' })];
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'dto-field.main', { requests }),
        runOf('leyyo', 'dto-field.main', {
          requests,
          logged: /undeclared input fields were dropped/,
        }),
      ]);
      // The handler answers the comment it got: none.
      assert.deepEqual(nest.replies, [{ status: 201, body: { bikeId: 'gravel-one' } }]);
      assert.doesNotMatch(nest.output, /ERROR|WARN|comment/);

      assert.deepEqual(leyyo.replies, [{ status: 201, body: { bikeId: 'gravel-one' } }]);
      assert.deepEqual(loggedFieldsOf(leyyo.output, 'undeclared input fields were dropped'), {
        key: 'leyyo.core.dto.input.dropped',
        type: 'velo.shop.NewReview',
        keys: ['comment'],
        fix: 'Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict().',
      });
      // A plain warning with its key as a field: no address, and nothing at the start.
      assert.match(leyyo.output, /"level":"warn","logger":"leyyo\.core\.Dto"/);
      assert.equal(leyyo.output.match(/leyyo\.core\.dto\./g)?.length, 1);
      assert.doesNotMatch(leyyo.output, /"level":"error"|developer warning|leyyo\.dev\/e-/);
    },
    TEST_TIMEOUT_MS,
  );

  // `@Field()` is what `leyyo fill` completes with the type; left as it is, the build step of a
  // Leyyo application (`leyyo-build manifest`) refuses it, so the file is in src/assets/unbuilt.
  // NestJS has no counterpart: its decorators read the type from the emitted metadata.
  test(
    '[nvl-t111] mistake 4, @Field() with no type on Leyyo: tsc passes, the build step names the file, the line, the class and the field; run anyway, the import stops with leyyo.core.dto.no-type, names the field only and the line of the emitted file that decorates it',
    async () => {
      const compile = await toolOf('leyyo', 'tsc', ['-p', 'src/assets/unbuilt/field-type']);
      assert.equal(compile.code, 0);
      const build = await toolOf('leyyo', 'leyyo-build', [
        'manifest',
        'src/assets/unbuilt/field-type',
      ]);
      assert.equal(build.code, 1);
      assert.equal(
        build.output.trim(),
        'src/review.dto.ts:11 @Field() of NewReviewDto.comment has no type; run leyyo fill',
      );

      const leyyo = await runOf('leyyo', 'unbuilt/field-type/src/main');
      assert.equal(leyyo.code, 1);
      assert.match(leyyo.output, /DeveloperError: @Field\(\) of comment has no type yet\n/);
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.dto\.no-type'/);
      assert.match(leyyo.output, /field: 'comment',/);
      assert.match(
        leyyo.output,
        /hint: 'Standard decorators carry no runtime type information; @Field\(\) is a placeholder that leyyo fill replaces with the TypeScript type of the field\.',/,
      );
      // The fix says what the argument is and gives three forms of it, the first of which
      // (`@Field('string')`) is the type of this field; it does not read the type itself.
      assert.ok(
        leyyo.output.includes(
          `fix: "Run leyyo fill in the project, or write the TypeScript type of comment as the argument: @Field('string') for a string, @Field('number[]') for a list, @Field(AddressDto) for a DTO.",`,
        ),
      );
      // `where` is the line of the emitted file that applies the decorators of the field, as in
      // mistakes 2 and 3, not the helper of tsc.
      const where = /where: '(dist\/unbuilt\/field-type\/src\/review\.dto\.js:(\d+))'/.exec(
        leyyo.output,
      );
      assert.notEqual(where, null);
      assert.equal(where?.[2], frameLineOf(leyyo.output, '<static_initializer>', 'review.dto.js'));
      assert.notEqual(where?.[2], frameLineOf(leyyo.output, '__esDecorate', 'review.dto.js'));
      assert.match(
        emittedLineOf(where?.[1] ?? ''),
        /^\s+__esDecorate\(null, null, _comment_decorators, \{ kind: "field", name: "comment",/,
      );
      assert.doesNotMatch(leyyo.output, /NewReviewDto|NewReview\b/);
    },
    TEST_TIMEOUT_MS,
  );
});
