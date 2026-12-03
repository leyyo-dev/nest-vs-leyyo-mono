// The same mistakes on a developer machine (`IS_LOCAL=true`): the text log of Leyyo, and which
// mistakes are also written to `.TODO.md` in the folder the application runs from. The runs of this
// file come one after another: they share that file.
import { readFileSync } from 'node:fs';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { get, post, runOf, SECRET, TEST_TIMEOUT_MS, todoFile, type RunOptions } from './runs.ts';

const LOCAL = { IS_LOCAL: 'true' };

/** Every mistake of the topic that a run of the Leyyo application shows, with what the run needs. */
const LEYYO_RUNS: readonly (readonly [entry: string, options: RunOptions])[] = [
  ['provider.main', {}],
  ['wrong-target.main', {}],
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
    '[nvl-t121] IS_LOCAL=true: Leyyo writes the error as a text block with its key and why, fix and docs lines; NestJS writes what it writes everywhere',
    async () => {
      const leyyo = await runOf('leyyo', 'provider.main', { env: LOCAL });
      const nest = await runOf('nest', 'provider.main', { env: LOCAL });
      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        / ERROR {2}leyyo\.core\.Lifecycle {2}application start failed {2}durationMs=\d+ .*\n {2}leyyo\.core\.DeveloperError \[leyyo\.core\.di\.no-provider, developer\]: No provider for StockService, required by the @Inject accessor BikesController\._stock\n {4}why: {3}An @Inject accessor reads its key on first use;.*\n {4}fix: {3}Mark the class @Injectable\(\), or provide the key before start:\n/,
      );
      assert.match(
        leyyo.output,
        /\n {4}docs: {2}https:\/\/leyyo\.dev\/e-leyyo\.core\.di\.no-provider\/\n/,
      );
      assert.doesNotMatch(leyyo.output, /\n {4}where: /);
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
    '[nvl-t122] .TODO.md: Leyyo has the file, and of the mistakes of this topic writes only the route declared twice to it; NestJS writes no such file',
    async () => {
      const written: string[] = [];
      let entryOfDuplicate = '';
      try {
        for (const [entry, options] of LEYYO_RUNS) {
          todoFile.remove('leyyo');
          await runOf('leyyo', entry, { ...options, env: LOCAL });
          if (todoFile.exists('leyyo')) {
            written.push(entry);
            entryOfDuplicate = readFileSync(`${apps.folderOf('leyyo')}/.TODO.md`, 'utf8');
          }
        }
        assert.deepEqual(written, ['duplicate-route.main']);
        assert.match(
          entryOfDuplicate,
          /^## \S+ leyyo\.core\.DeveloperError: GET \/bikes\/:id is served by both BikesController\.one and BikesController\.detail; BikesController\.detail is closed\n\nSee https:\/\/leyyo\.dev\/e-leyyo\.http\.duplicate-route\/\n/,
        );
        // The entry has the key of the error; the log line of the same run has the warning's.
        assert.match(entryOfDuplicate, /"\$code": "leyyo\.http\.duplicate-route"/);
        assert.match(entryOfDuplicate, /"fix": "Give one of BikesController\.one and/);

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
