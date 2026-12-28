// The same mistakes on a developer machine (`IS_LOCAL=true`): the text log of Leyyo, and which
// mistakes are also written to `.TODO.md` in the folder the application runs from. The runs of this
// file come one after another: they share that file.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { get, post, runOf, SECRET, TEST_TIMEOUT_MS, todoFile, type RunOptions } from './runs.ts';

const LOCAL = { IS_LOCAL: 'true' };

/**
 * The warning of a start without the records of `leyyo extract`. The build of the application of this
 * topic runs `leyyo extract` (since 2026-12-25), so no entry point has it.
 */
const NO_RECORDS = 'leyyo.core.di.records.missing';

/** Every mistake of the topic that a run of the Leyyo application shows, with what the run needs. */
const LEYYO_RUNS: readonly (readonly [entry: string, options: RunOptions])[] = [
  ['provider.main', {}],
  ['assets/unbuilt/wrong-target/main', {}],
  ['conflict.main', {}],
  [
    'dto-field.main',
    {
      requests: [post('/bikes/gravel-one/reviews', { comment: 'fast' })],
      logged: /undeclared input fields/,
    },
  ],
  ['duplicate-route.main', { requests: [get('/bikes/gravel-one')] }],
  ['env.main', {}],
  [
    'secret-log.main',
    { requests: [post('/logins/text', { user: 'ada', password: SECRET })], logged: /login of ada/ },
  ],
  [
    'extra-field.main',
    { requests: [get('/bikes/gravel-one')], logged: /undeclared output fields/ },
  ],
  ['circular.main', { requests: [get('/bikes/gravel-one')], logged: /handler failed/ }],
  ['circular-raw.main', { requests: [get('/bikes/gravel-one')], logged: /handler failed/ }],
  ['second-copy.main', {}],
  ['many.fixed-conflict.main', {}],
];

/** The mistakes NestJS reports at all, run the same way. */
const NEST_RUNS: readonly (readonly [entry: string, options: RunOptions])[] = [
  ['provider.main', {}],
  ['env.main', {}],
  ['duplicate-route.main', { requests: [get('/bikes/gravel-one')] }],
  ['circular.main', { requests: [get('/bikes/gravel-one')], logged: /ExceptionsHandler/ }],
  ['conflict.main', { requests: [post('/bikes/gravel-one/reviews', { comment: 'fast' })] }],
  ['dto-field.main', { requests: [post('/bikes/gravel-one/reviews', { comment: 'fast' })] }],
  ['secret-log.main', { requests: [post('/logins/text', { user: 'ada', password: SECRET })] }],
  ['extra-field.main', { requests: [get('/bikes/gravel-one')] }],
  ['second-copy.main', { requests: [get('/discounts/nope')] }],
  ['secret-log-pino.main', { requests: [post('/logins', { user: 'ada', password: SECRET })] }],
  ['circular-serializer.main', { requests: [get('/bikes/gravel-one')] }],
];

describe('on a developer machine', () => {
  test(
    '[nvl-t121] IS_LOCAL=true: Leyyo writes the error as a text block with its key and where, hint, fix and docs lines, and no warning of missing records, as built with leyyo extract; NestJS writes what it writes everywhere',
    async () => {
      const leyyo = await runOf('leyyo', 'provider.main', { env: LOCAL });
      const nest = await runOf('nest', 'provider.main', { env: LOCAL });
      assert.equal(leyyo.code, 1);
      // On a developer machine the error also says where: since `@leyyo/core` 2.0.202 the line of
      // the accessor in the source (line 14, `private accessor _stock`), through the source map,
      // in the message and as a line of its own.
      const block =
        / ERROR {2}leyyo\.core\.Lifecycle {2}application start failed {2}durationMs=\d+ .*\n {2}leyyo\.core\.DeveloperError \[leyyo\.core\.di\.no-provider, developer\]: No provider for StockService, required by the @Inject accessor BikesController\._stock \((src\/provider\/bikes\.controller\.ts:14)\)\n {4}where: (src\/provider\/bikes\.controller\.ts:14)\n {4}hint: {2}An @Inject accessor reads its key on first use;.*\n {4}fix: {3}Mark the class @Injectable\(\), or provide the key before start:\n {11}container\.provide\(StockService, \{ useValue: \.\.\. \}\) {2}\/\/ or useClass \/ useFactory\n {11}Check that the file defining it is imported somewhere, or remove the accessor _stock from BikesController\.\n {4}docs: {2}https:\/\/leyyo\.dev\/e-leyyo\.core\.di\.no-provider\/\n/.exec(
          leyyo.output,
        );
      assert.notEqual(block, null, leyyo.output);
      assert.equal(block?.[1], block?.[2]);
      // Built with `leyyo extract`, the start has no warning of missing records before it.
      assert.equal(leyyo.output.includes(NO_RECORDS), false);
      assert.doesNotMatch(leyyo.output, /\n {4}why: /);
      assert.doesNotMatch(leyyo.output, /^\{/m);

      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /ERROR \[ExceptionHandler\] UnknownDependenciesException \[Error\]: Nest can't resolve dependencies of the BikesController \(\?\)\./,
      );
      assert.match(nest.output, /Potential solutions:/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t122] .TODO.md: Leyyo writes the missing provider, the route declared twice (one entry) and both circular answers to it, and nothing for the six other mistakes, nor a warning of missing records, as built with leyyo extract; NestJS writes no such file',
    async () => {
      const written: Record<string, readonly string[]> = {};
      let entryOfDuplicate = '';
      try {
        for (const [entry, options] of LEYYO_RUNS) {
          todoFile.remove('leyyo');
          await runOf('leyyo', entry, { ...options, env: LOCAL });
          written[entry] = todoFile.keys('leyyo');
          if (entry === 'duplicate-route.main') {
            entryOfDuplicate = todoFile.text('leyyo');
          }
        }
        assert.deepEqual(written, {
          'provider.main': ['leyyo.core.di.no-provider'],
          // Stopped at the import, before the code that writes the file runs.
          'assets/unbuilt/wrong-target/main': [],
          // Since `@leyyo/core` 2.0.302 the conflict fails the start, which writes it (nvl-1016).
          'conflict.main': ['leyyo.core.decorator.conflict'],
          // The dropped field is a log line only.
          'dto-field.main': [],
          // One mistake, one entry since `@leyyo/server` 2.0.103: the warning, which names the
          // error it carries.
          'duplicate-route.main': ['leyyo.server.route.duplicate'],
          // The config fails to load before the start knows it is a developer machine.
          'env.main': [],
          'secret-log.main': [],
          'extra-field.main': [],
          'circular.main': ['leyyo.core.handler.circular-output'],
          'circular-raw.main': ['leyyo.core.handler.circular-output'],
          'second-copy.main': [],
          'many.fixed-conflict.main': [],
        });
        assert.match(
          entryOfDuplicate,
          /(?:^|\n)## \S+ DeveloperWarning: GET \/bikes\/:id is served by both BikesController\.one and BikesController\.detail; BikesController\.detail is closed\n\nSee https:\/\/leyyo\.dev\/e-leyyo\.server\.route\.duplicate\/\n\n- Key: `leyyo\.server\.route\.duplicate`\n/,
        );
        assert.match(entryOfDuplicate, /"error": "leyyo\.http\.duplicate-route"/);
        assert.doesNotMatch(entryOfDuplicate, /DeveloperError|"\$code"/);
        assert.equal(
          entryOfDuplicate.match(
            /^Give one of BikesController\.one and BikesController\.detail another path, method or version \(@Version\), or remove one of them\.$/gm,
          )?.length,
          1,
        );

        todoFile.remove('nest');
        for (const [entry, options] of NEST_RUNS) {
          await runOf('nest', entry, { ...options, env: LOCAL });
          assert.equal(todoFile.exists('nest'), false);
        }
      } finally {
        todoFile.remove('leyyo');
        todoFile.remove('nest');
      }
    },
    TEST_TIMEOUT_MS,
  );
});
