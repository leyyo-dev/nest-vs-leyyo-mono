// A secret added to the config: the step each side lets a developer forget, and what it costs.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  bodyOf,
  get,
  jsonLinesOf,
  MAIL_KEY,
  post,
  REQUIRED,
  rowOf,
  rowsOf,
  TEST_TIMEOUT_MS,
} from './runs.ts';

const NEST_ROWS = ['plain', 'joi', 'validate', 'zod'] as const;
const REQUESTS = [get('/probe/env'), post('/probe/dump')];

describe('a secret added', () => {
  test(
    '[nvl-t457] NestJS, `SHOP_MAIL_KEY` added to the namespace and not to the schema: every row starts without the key, the application holds `undefined` for it and no line says so',
    async () => {
      const runs = await rowsOf({ env: REQUIRED, requests: REQUESTS }, NEST_ROWS);
      for (const row of NEST_ROWS) {
        assert.equal(runs[row].isListening, true, row);
        // The lengths of the password, the supplier's key and the mail key as the namespace holds them.
        assert.deepEqual(bodyOf(runs[row], 0)['lengths'], [11, 15, 0], row);
        assert.match(runs[row].output, /mailKey: undefined/, row);
        assert.doesNotMatch(runs[row].output, /SHOP_MAIL_KEY/, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t458] Leyyo, `mailKey` added without `@Secret()`: the application starts and holds it, the key stays in `process.env` and the dump writes it in clear, while the two `@Secret` fields are removed and masked',
    async () => {
      const run = await rowOf('leyyo', {
        env: { ...REQUIRED, SHOP_MAIL_KEY: MAIL_KEY },
        requests: REQUESTS,
      });
      assert.deepEqual(bodyOf(run, 0), {
        keys: ['SHOP_MAIL_KEY', 'SHOP_PORT', 'SHOP_SUPPLIER_URL'],
        lengths: [11, 15, 16],
      });
      const dump = jsonLinesOf(run.output).find((line) => line['message'] === 'shop config');
      const fields = dump?.['fields'] as Record<string, unknown>;
      assert.equal(fields['mailKey'], MAIL_KEY);
      // Two `@Secret` fields, two masks: the one with a rule of its own (`@Matches`) is `***`.
      assert.equal(fields['dbPassword'], '[Redacted]');
      assert.equal(fields['supplierKey'], '***');
    },
    TEST_TIMEOUT_MS,
  );
});
