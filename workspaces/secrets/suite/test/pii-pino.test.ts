// Part A, the community row: nestjs-pino with pino's `redact`, whose paths a team writes by hand.
// Three lists: none, the three field names, and the list after reading the handlers and the logs.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { ADA, clearPathsIn, LINUS } from './customers.ts';
import { ALL, placesOf, type Place, type PlacesRun } from './places.ts';
import { jsonLinesOf, TEST_TIMEOUT_MS } from './runs.ts';

const pino = (list: string): Promise<PlacesRun> =>
  placesOf('nest', 'pii-pino.main', { SHOP_LOG_REDACT: list });

/** The paths with personal data in clear in the lines of a place. */
const pathsOf = (run: PlacesRun, place: Place): string[] =>
  clearPathsIn(run.step(place).log, ADA, LINUS);

/** What the caller gets is the same with every list: `redact` works on the log only. */
const CLIENT = {
  'fail-field': 'email',
  'fail-record': ALL,
  'fail-text': 'email taxNo',
} as const;

/** Which fields are in clear in the log of each place. */
const logLeaksOf = (run: PlacesRun): Record<string, string> =>
  Object.fromEntries(Object.entries(run.leaks()).map(([place, leak]) => [place, leak.log]));

describe('personal data, nestjs-pino', () => {
  test(
    '[nvl-t229] nestjs-pino without `redact`: every place is in clear, and with its LoggerErrorInterceptor the 409s are logged too, with their bodies',
    async () => {
      const run = await pino('none');
      assert.deepEqual(logLeaksOf(run), {
        log: ALL,
        'log-nested': ALL,
        'log-list': ALL,
        'log-copy': ALL,
        'log-row': ALL,
        'log-text': ALL,
        'fail-field': 'email',
        'fail-record': ALL,
        'fail-text': 'email taxNo',
        'fail-500': ALL,
        'fail-chain': 'email',
        'fail-chain-409': ALL,
      });
      const refused = jsonLinesOf(run.step('fail-record').log);
      assert.equal(refused.length, 1);
      assert.equal(refused[0]?.['msg'], 'request errored');
      assert.deepEqual(pathsOf(run, 'fail-record'), [
        'err.response.customer.email',
        'err.response.customer.phone',
        'err.response.customer.taxNo',
      ]);
      // The chain: the messages of the causes are joined into `err.message` and `err.stack`; the
      // params of the causes are not written, except below the `options` of an HTTP exception.
      assert.deepEqual(pathsOf(run, 'fail-chain'), ['err.message', 'err.stack']);
      assert.equal(
        (jsonLinesOf(run.step('fail-chain').log)[0]?.['err'] as { message: string }).message,
        'Signup failed: The store could not write: Email ada@velo.example is taken',
      );
      assert.deepEqual(pathsOf(run, 'fail-chain-409'), [
        'err.message',
        'err.options.cause.params.customer.email',
        'err.options.cause.params.customer.phone',
        'err.options.cause.params.customer.taxNo',
        'err.stack',
      ]);
      for (const [place, client] of Object.entries(CLIENT)) {
        assert.equal(run.leak(place as Place).client, client);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t230] `redact: ['email', 'phone', 'taxNo']`: only the record written as the line itself is masked; nested, in a list, under another name, in an error and in a text it stays in clear",
    async () => {
      const run = await pino('first');
      assert.deepEqual(logLeaksOf(run), {
        log: '',
        'log-nested': ALL,
        'log-list': ALL,
        'log-copy': 'phone taxNo',
        'log-row': '',
        'log-text': ALL,
        'fail-field': 'email',
        'fail-record': ALL,
        'fail-text': 'email taxNo',
        'fail-500': ALL,
        'fail-chain': 'email',
        'fail-chain-409': ALL,
      });
      const saved = jsonLinesOf(run.step('log').log).find((l) => l['id'] === 'c-1');
      assert.equal(saved?.['email'], '[Redacted]');
      assert.equal(saved['phone'], '[Redacted]');
      assert.equal(saved['taxNo'], '[Redacted]');
      assert.deepEqual(pathsOf(run, 'log-nested'), [
        'customer.email',
        'customer.phone',
        'customer.taxNo',
      ]);
      assert.deepEqual(pathsOf(run, 'log-list'), [
        'customers[].email',
        'customers[].phone',
        'customers[].taxNo',
      ]);
      for (const [place, client] of Object.entries(CLIENT)) {
        assert.equal(run.leak(place as Place).client, client);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t231] the widened list (16 paths): the record is masked nested, in a list and in the body and params of an error; what stays in clear is the value under another name, every text, and the params of a cause',
    async () => {
      const run = await pino('wide');
      assert.deepEqual(logLeaksOf(run), {
        log: '',
        'log-nested': '',
        'log-list': '',
        'log-copy': 'phone taxNo',
        'log-row': '',
        'log-text': ALL,
        'fail-field': 'email',
        'fail-record': '',
        'fail-text': 'email taxNo',
        'fail-500': 'taxNo',
        'fail-chain': 'email',
        'fail-chain-409': ALL,
      });
      assert.deepEqual(pathsOf(run, 'log-copy'), ['contact', 'reference']);
      assert.deepEqual(pathsOf(run, 'log-text'), ['msg']);
      assert.deepEqual(pathsOf(run, 'fail-field'), [
        'err.message',
        'err.response.message',
        'err.stack',
      ]);
      assert.deepEqual(pathsOf(run, 'fail-text'), [
        'err.message',
        'err.response.message',
        'err.stack',
      ]);
      assert.deepEqual(pathsOf(run, 'fail-500'), ['err.params.reference']);
      assert.deepEqual(pathsOf(run, 'fail-chain'), ['err.message', 'err.stack']);
      assert.deepEqual(pathsOf(run, 'fail-chain-409'), [
        'err.message',
        'err.options.cause.params.customer.email',
        'err.options.cause.params.customer.phone',
        'err.options.cause.params.customer.taxNo',
        'err.stack',
      ]);
      // The caller still gets the 409s in clear.
      for (const [place, client] of Object.entries(CLIENT)) {
        assert.equal(run.leak(place as Place).client, client);
      }
      assert.deepEqual(run.step('fail-record').reply.body, {
        message: 'Customer exists',
        customer: ADA,
      });
    },
    TEST_TIMEOUT_MS,
  );
});
