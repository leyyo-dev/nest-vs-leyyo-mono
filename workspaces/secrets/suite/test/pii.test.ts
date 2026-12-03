// Part A, the documented defaults side by side: a customer whose email, phone and tax number are
// personal data, followed through the log, the answers of errors and a chain of causes.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { ADA, clearIn, GRACE, LINUS } from './customers.ts';
import { ALL, NONE, placesOf, type PlacesRun } from './places.ts';
import { lineOf, TEST_TIMEOUT_MS } from './runs.ts';

const both = (): Promise<[PlacesRun, PlacesRun]> =>
  Promise.all([placesOf('nest', 'pii.main'), placesOf('leyyo', 'pii.main')]);

const MASKED_ADA = {
  id: 'c-1',
  city: 'Izmir',
  email: 'a***@velo.example',
  phone: '***',
  taxNo: '***',
};
const MASKED_LINUS = { ...MASKED_ADA, id: 'c-3', city: 'Bursa', email: 'l***@velo.example' };

/** The `error` of the `handler failed` line of a Leyyo log. */
const failureOf = (log: string): Record<string, unknown> =>
  lineOf(log, 'handler failed')?.['error'] as Record<string, unknown>;

describe('personal data, the documented defaults', () => {
  test(
    "[nvl-t222] place 1, the record as a log line: NestJS's default logger writes the three fields in clear; Leyyo masks the three @Pii fields",
    async () => {
      const [nest, leyyo] = await both();
      assert.equal(nest.status('log'), 201);
      assert.deepEqual(nest.leak('log'), { client: '', log: ALL });
      assert.match(
        nest.step('log').log,
        /LOG \[CustomersController\] CustomerDto \{\n {2}id: 'c-1',/,
      );
      assert.match(
        nest.step('log').log,
        / {2}email: 'ada@velo\.example',\n {2}phone: '\+905550001122',\n {2}taxNo: 'TR-4471-2290-18'/,
      );

      assert.equal(leyyo.status('log'), 201);
      assert.deepEqual(leyyo.leak('log'), NONE);
      assert.deepEqual(lineOf(leyyo.step('log').log, 'customer saved')?.['fields'], MASKED_ADA);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t223] place 4, the record inside an object and in a list: clear on NestJS at every depth; masked on Leyyo at every depth',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(nest.leaks(['log-nested', 'log-list']), {
        'log-nested': { client: '', log: ALL },
        'log-list': { client: '', log: ALL },
      });
      assert.match(
        nest.step('log-nested').log,
        / {2}customer: CustomerDto \{\n {4}id: 'c-1',\n {4}city: 'Izmir',\n {4}email: 'ada@velo\.example'/,
      );
      assert.match(
        nest.step('log-list').log,
        / {6}email: 'linus@velo\.example',\n {6}phone: '\+905550005566'/,
      );

      assert.deepEqual(leyyo.leaks(['log-nested', 'log-list']), {
        'log-nested': NONE,
        'log-list': NONE,
      });
      assert.deepEqual(lineOf(leyyo.step('log-nested').log, 'customer saved')?.['fields'], {
        source: 'signup',
        customer: MASKED_ADA,
      });
      assert.deepEqual(lineOf(leyyo.step('log-list').log, 'customers imported')?.['fields'], {
        customers: [MASKED_ADA, MASKED_LINUS],
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t224] the values outside the DTO: copied under other names Leyyo still masks them in that call; in a row that never was a DTO it masks email and phone by their key names and writes the tax number in clear until LOG_PII_KEYS names it; NestJS writes all in clear',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(nest.leaks(['log-copy', 'log-row']), {
        'log-copy': { client: '', log: ALL },
        'log-row': { client: '', log: ALL },
      });

      assert.deepEqual(leyyo.leak('log-copy'), NONE);
      assert.deepEqual(lineOf(leyyo.step('log-copy').log, 'customer saved')?.['fields'], {
        email: 'a***@velo.example',
        contact: '*********1122',
        reference: '[Redacted]',
      });
      assert.deepEqual(leyyo.leak('log-row'), { client: '', log: 'taxNo' });
      assert.deepEqual(lineOf(leyyo.step('log-row').log, 'customer found')?.['fields'], {
        id: 'c-2',
        city: 'Ankara',
        email: 'g***@velo.example',
        phone: '*********3344',
        taxNo: GRACE.taxNo,
      });
      // The key named to the logger (LOG_PII_KEYS) masks the plain row too.
      const keyed = await placesOf('leyyo', 'pii.main', { LOG_PII_KEYS: 'taxNo' });
      assert.deepEqual(keyed.leak('log-row'), NONE);
      assert.equal(
        (lineOf(keyed.step('log-row').log, 'customer found')?.['fields'] as { taxNo: string })
          .taxNo,
        '[Redacted]',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t225] place 5, the values written into a text: in clear on both sides, in the log line and in the message of the 409 the caller gets',
    async () => {
      const [nest, leyyo] = await both();
      const text = 'customer ada@velo.example saved, phone +905550001122, tax TR-4471-2290-18';
      assert.ok(nest.step('log-text').log.includes(`LOG [CustomersController] ${text}`));
      assert.equal(lineOf(leyyo.step('log-text').log, text)?.['level'], 'info');
      for (const run of [nest, leyyo]) {
        assert.deepEqual(run.leak('log-text'), { client: '', log: ALL });
        // A 409 is logged on neither side; its message goes to the caller as it was written.
        assert.equal(run.status('fail-text'), 409);
        assert.deepEqual(run.leak('fail-text'), { client: 'email taxNo', log: '' });
        assert.equal(
          (run.step('fail-text').reply.body as { message: string }).message,
          'Email ada@velo.example with tax number TR-4471-2290-18 is taken',
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t226] place 2, a 409 with the field and with the record: the caller of NestJS gets them in clear, the caller of Leyyo masked, also inside the message; neither side logs a 409',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(nest.leaks(['fail-field', 'fail-record']), {
        'fail-field': { client: 'email', log: '' },
        'fail-record': { client: ALL, log: '' },
      });
      assert.deepEqual(nest.step('fail-field').reply, {
        status: 409,
        body: { message: 'Email ada@velo.example is taken', email: ADA.email },
      });
      assert.deepEqual(nest.step('fail-record').reply, {
        status: 409,
        body: { message: 'Customer exists', customer: ADA },
      });

      assert.deepEqual(leyyo.leaks(['fail-field', 'fail-record']), {
        'fail-field': NONE,
        'fail-record': NONE,
      });
      const field = leyyo.step('fail-field').reply.body as Record<string, unknown>;
      assert.equal(leyyo.status('fail-field'), 409);
      assert.equal(field['name'], 'velo.shop.EmailTakenError');
      assert.equal(field['message'], 'Email a***@velo.example is taken');
      assert.deepEqual(field['params'], { email: 'a***@velo.example' });
      const record = leyyo.step('fail-record').reply.body as Record<string, unknown>;
      assert.equal(record['name'], 'velo.shop.CustomerExistsError');
      assert.deepEqual(record['params'], { customer: MASKED_ADA });

      for (const run of [nest, leyyo]) {
        assert.equal(run.step('fail-field').log, '');
        assert.equal(run.step('fail-record').log, '');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t227] place 2, a 500 with the record and a field in its params: the caller gets nothing of it on either side; the log of NestJS has the params in clear, the log of Leyyo masked',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(nest.step('fail-500').reply, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.deepEqual(nest.leak('fail-500'), { client: '', log: ALL });
      assert.match(
        nest.step('fail-500').log,
        /ERROR \[ExceptionsHandler\] StoreWriteError: The store could not write\n/,
      );
      assert.match(
        nest.step('fail-500').log,
        / {6}taxNo: 'TR-4471-2290-18'\n {4}\},\n {4}reference: 'TR-4471-2290-18'/,
      );

      assert.equal(leyyo.status('fail-500'), 500);
      const body = leyyo.step('fail-500').reply.body as Record<string, unknown>;
      assert.equal(body['name'], 'leyyo.core.InternalError');
      assert.deepEqual(body['params'], {});
      assert.deepEqual(leyyo.leak('fail-500'), NONE);
      const error = failureOf(leyyo.step('fail-500').log);
      assert.equal(error['name'], 'velo.shop.StoreWriteError');
      assert.deepEqual(error['params'], { customer: MASKED_ADA, reference: '[Redacted]' });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t228] place 3, a chain three errors deep: NestJS logs every level with its params in clear; Leyyo logs every level masked, also the message in the stack; under a 409 neither side logs or answers the chain',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(nest.leak('fail-chain'), { client: '', log: ALL });
      const nestLog = nest.step('fail-chain').log;
      assert.match(nestLog, /ERROR \[ExceptionsHandler\] SignupFailedError: Signup failed\n/);
      assert.match(nestLog, / {2}\[cause\]: StoreWriteError: The store could not write\n/);
      assert.match(nestLog, / {8}phone: '\+905550001122',\n/);
      assert.match(
        nestLog,
        / {4}\[cause\]: EmailTakenException: Email ada@velo\.example is taken\n/,
      );
      assert.match(nestLog, / {8}email: 'ada@velo\.example'\n/);

      assert.equal(leyyo.status('fail-chain'), 500);
      assert.deepEqual(leyyo.leak('fail-chain'), NONE);
      const error = failureOf(leyyo.step('fail-chain').log);
      assert.equal(error['name'], 'velo.shop.SignupFailedError');
      assert.deepEqual(error['causes'], [
        {
          name: 'velo.shop.StoreWriteError',
          message: 'The store could not write',
          params: { customer: MASKED_ADA },
        },
        {
          name: 'velo.shop.EmailTakenError',
          message: 'Email a***@velo.example is taken',
          params: { email: 'a***@velo.example' },
        },
      ]);
      assert.match(
        String(error['stack']),
        /\nCaused by: StoreWriteError: The store could not write\n[^]*\nCaused by: EmailTakenError: Email a\*\*\*@velo\.example is taken\n/,
      );

      assert.deepEqual(nest.step('fail-chain-409').reply, {
        status: 409,
        body: { message: 'Signup refused', error: 'Conflict', statusCode: 409 },
      });
      const shown = leyyo.step('fail-chain-409').reply.body as Record<string, unknown>;
      assert.equal(leyyo.status('fail-chain-409'), 409);
      assert.equal(shown['name'], 'velo.shop.SignupRefusedError');
      assert.deepEqual(shown['params'], {});
      for (const run of [nest, leyyo]) {
        assert.deepEqual(run.leak('fail-chain-409'), NONE);
        assert.equal(run.step('fail-chain-409').log, '');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t232] the text log of a developer machine (IS_LOCAL=true) masks like the JSON log: no field of the record, of the 500 or of the chain is in clear',
    async () => {
      const local = await placesOf('leyyo', 'pii.main', { IS_LOCAL: 'true' });
      assert.match(local.step('log').log, /INFO +CustomersController +customer saved/);
      assert.doesNotMatch(local.step('log').log, /^\{/m);
      for (const place of [
        'log',
        'log-nested',
        'log-list',
        'log-copy',
        'fail-500',
        'fail-chain',
      ] as const) {
        assert.equal(clearIn(local.step(place).log, ADA, LINUS), '', place);
      }
      assert.match(local.step('fail-chain').log, /Email a\*\*\*@velo\.example is taken/);
      assert.deepEqual(local.leak('log-row'), { client: '', log: 'taxNo' });
      assert.deepEqual(local.leak('log-text'), { client: '', log: ALL });
    },
    TEST_TIMEOUT_MS,
  );
});
