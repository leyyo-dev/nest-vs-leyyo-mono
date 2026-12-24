// The `redact` option of NestJS's own default logger (`new ConsoleLogger({ redact: [...] })`, the
// "Logger" page): key names masked at any depth, in errors and their causes too. It is the
// documented one-option answer to both parts of the topic, so it is measured here next to `@Pii`
// and `@Secret`; the rows "NestJS, default logger" of the README stay as the setup written first.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { ADA } from './customers.ts';
import { ALL, placesOf, type PlacesRun } from './places.ts';
import { post, runOf, SECRET, SECRET_KEY, STORE_ENV, TEST_TIMEOUT_MS } from './runs.ts';

/** Which fields are in clear in the log of each place. */
const logLeaksOf = (run: PlacesRun): Record<string, string> =>
  Object.fromEntries(Object.entries(run.leaks()).map(([place, leak]) => [place, leak.log]));

/** Which fields are in clear in the answers of the 409s. */
const clientLeaksOf = (run: PlacesRun): Record<string, string> =>
  Object.fromEntries(
    (['fail-field', 'fail-record', 'fail-text'] as const).map((p) => [p, run.leak(p).client]),
  );

describe('the redact option of the default logger', () => {
  test(
    "[nvl-t1102] Part A, `new ConsoleLogger({ redact: ['email', 'phone', 'taxNo'] })`: the three names are masked at every depth, in a plain row and in the params of the causes; in clear stay a value under another name, every text (the message and stack of a cause too) and the answer of a 409, where Leyyo masks the values under other names, the params of a 500 and the chain, and leaves the tax number of the plain row",
    async () => {
      const [nest, leyyo] = await Promise.all([
        placesOf('nest', 'pii-redact.main'),
        placesOf('leyyo', 'pii.main'),
      ]);
      assert.deepEqual(logLeaksOf(nest), {
        log: '',
        'log-nested': '',
        'log-list': '',
        'log-copy': 'phone taxNo',
        'log-row': '',
        'log-text': ALL,
        'fail-field': '',
        'fail-record': '',
        'fail-text': '',
        'fail-500': 'taxNo',
        'fail-chain': 'email',
        'fail-chain-409': '',
      });
      const line = nest.step('log').log;
      assert.match(
        line,
        / {2}email: '\[REDACTED\]',\n {2}phone: '\[REDACTED\]',\n {2}taxNo: '\[REDACTED\]'/,
      );
      // A value under a name the list does not have.
      assert.match(
        nest.step('log-copy').log,
        /contact: '\+905550001122',\n {2}reference: 'TR-4471-2290-18'/,
      );
      // The record in the params of a cause, two levels down, is masked; the message of the
      // innermost cause and the `message` of its body are texts and stay as they are.
      const chain = nest.step('fail-chain').log;
      assert.match(chain, / {8}email: '\[REDACTED\]',\n {8}phone: '\[REDACTED\]'/);
      assert.match(chain, /\[cause\]: EmailTakenException: Email ada@velo\.example is taken/);
      assert.match(
        chain,
        /message: 'Email ada@velo\.example is taken',\n {8}email: '\[REDACTED\]'/,
      );
      // `redact` works on the log: the caller of a 409 gets what the exception was given.
      assert.deepEqual(clientLeaksOf(nest), {
        'fail-field': 'email',
        'fail-record': ALL,
        'fail-text': 'email taxNo',
      });
      assert.deepEqual(nest.step('fail-record').reply.body, {
        message: 'Customer exists',
        customer: ADA,
      });

      assert.deepEqual(logLeaksOf(leyyo), {
        log: '',
        'log-nested': '',
        'log-list': '',
        'log-copy': '',
        'log-row': 'taxNo',
        'log-text': ALL,
        'fail-field': '',
        'fail-record': '',
        'fail-text': '',
        'fail-500': '',
        'fail-chain': '',
        'fail-chain-409': '',
      });
      assert.deepEqual(clientLeaksOf(leyyo), {
        'fail-field': '',
        'fail-record': '',
        'fail-text': 'email taxNo',
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t1103] Part B, `new ConsoleLogger({ redact: ['dbPassword', 'apiKey'] })`: the two fields of the namespace are masked in the line at the start, in a dump and in the params of a 500; the same values under `password`, `credential` and in an address stay in clear, and so does the answer of a 409, where Leyyo masks every one of them",
    async () => {
      const requests = [
        post('/probe/dump'),
        post('/probe/fail-409'),
        post('/probe/fail-500'),
        post('/probe/fail-text'),
      ];
      const env = { ...STORE_ENV, STORE_POOL_SIZE: '7' };
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'env-redact.main', { env, requests }),
        runOf('leyyo', 'env.main', { env, requests }),
      ]);
      assert.ok(nest.isListening, nest.output);
      const [dump, shown, internal, text] = nest.steps;
      assert.ok(dump !== undefined && shown !== undefined);
      assert.ok(internal !== undefined && text !== undefined);
      // The start and the dump through the logger: masked.
      assert.match(
        nest.startLog,
        /LOG \[StartupLog\] Object\(2\) \{[^]*dbPassword: '\[REDACTED\]',\n {4}apiKey: '\[REDACTED\]'/,
      );
      assert.ok(!nest.startLog.includes(SECRET), nest.startLog);
      assert.match(dump.log, /dbPassword: '\[REDACTED\]',\n {2}apiKey: '\[REDACTED\]'/);
      // `JSON.stringify` on stdout is no log call.
      assert.ok(dump.log.includes(`"dbPassword":"${SECRET}"`));
      // The 409: the caller gets the values.
      assert.equal(shown.reply.status, 409);
      assert.equal((shown.reply.body as Record<string, unknown>)['password'], SECRET);
      // The 500: the namespace masked, the values under other names and in the address in clear.
      assert.match(internal.log, /dbPassword: '\[REDACTED\]',\n {6}apiKey: '\[REDACTED\]'/);
      assert.match(
        internal.log,
        new RegExp(`password: '${SECRET}',\\n {4}credential: '${SECRET_KEY}'`),
      );
      assert.match(
        internal.log,
        /address: 'postgres:\/\/velo:Foobar123!!@db\.velo\.example\/shop'/,
      );
      // A text: in clear, as on Leyyo (nvl-t237).
      assert.ok(text.log.includes(`velo:${SECRET}@`));

      assert.ok(leyyo.isListening, leyyo.output);
      const [, leyyoShown, leyyoInternal] = leyyo.steps;
      assert.ok(!JSON.stringify(leyyoShown?.reply.body).includes(SECRET));
      assert.ok(!(leyyoInternal?.log ?? SECRET).includes(SECRET), leyyoInternal?.log);
    },
    TEST_TIMEOUT_MS,
  );
});
