// What the application holds after a start that passed: the type of a number and of a boolean at
// run time, a default, an empty value, a unit, and a key misspelled in the environment.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  bodyOf,
  get,
  jsonLinesOf,
  leyyoKeysOf,
  linesOf,
  REQUIRED,
  ROWS,
  rowsOf,
  TEST_TIMEOUT_MS,
  type Row,
  type Run,
} from './runs.ts';

const CONFIG = [get('/probe/config')];

/** One field of the config probe per row; `stopped` for a row that did not start. */
const fieldOf = (runs: Record<Row, Run>, field: string): Record<Row, unknown> =>
  Object.fromEntries(
    ROWS.map((row) => [row, runs[row].isListening ? bodyOf(runs[row], 0)[field] : 'stopped']),
  ) as Record<Row, unknown>;

let given: Promise<Record<Row, Run>> | undefined;

/** Every row with `SHOP_IS_PREVIEW=false` and `SHOP_PAGE_SIZE=25`, shared by the scenarios. */
const givenRuns = (): Promise<Record<Row, Run>> =>
  (given ??= rowsOf({
    env: { ...REQUIRED, SHOP_IS_PREVIEW: 'false', SHOP_PAGE_SIZE: '25' },
    requests: CONFIG,
  }));

describe('config values after the start', () => {
  test(
    '[nvl-t442] a number of the environment: `get<number>()` without a schema hands the string and 25 + 1 is "251"; Joi, class-validator, zod and Leyyo hand a number',
    async () => {
      const runs = await givenRuns();
      assert.deepEqual(fieldOf(runs, 'port'), {
        plain: 'string',
        joi: 'number',
        validate: 'number',
        zod: 'number',
        leyyo: 'number',
      });
      assert.deepEqual(fieldOf(runs, 'pageSize'), {
        plain: 'string:"25"',
        joi: 'number:25',
        validate: 'number:25',
        zod: 'number:25',
        leyyo: 'number:25',
      });
      // The handler typed it `number` on every NestJS row; what `pageSize + 1` gave:
      assert.deepEqual(
        (['plain', 'joi', 'validate', 'zod'] as const).map(
          (row) => bodyOf(runs[row], 0)['secondPage'],
        ),
        ['string:"251"', 'number:26', 'number:26', 'number:26'],
      );
      // The namespace of the docs parses the number itself, on every NestJS row.
      assert.equal(bodyOf(runs.plain, 0)['namespacePageSize'], 'number:25');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t443] `SHOP_IS_PREVIEW=false`: without a schema it is the string "false" and the `if` takes it as true; the class-validator form of the docs hands `true`; Joi, zod (`stringbool`) and Leyyo hand `false`',
    async () => {
      const runs = await givenRuns();
      assert.deepEqual(fieldOf(runs, 'isPreview'), {
        plain: 'string:"false"',
        joi: 'boolean:false',
        validate: 'boolean:true',
        zod: 'boolean:false',
        leyyo: 'boolean:false',
      });
      assert.deepEqual(
        (['plain', 'joi', 'validate', 'zod'] as const).map(
          (row) => bodyOf(runs[row], 0)['isPreviewTaken'],
        ),
        ['string:"preview"', 'string:"season"', 'string:"preview"', 'string:"season"'],
      );
      // The namespace compares with 'true' itself and is right on every NestJS row.
      assert.equal(bodyOf(runs.validate, 0)['namespaceIsPreview'], 'boolean:false');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t444] a key that is not set: Joi, zod and Leyyo hand the default of the schema or the field; without a schema and with class-validator the value is `undefined` unless the read gives a default',
    async () => {
      const runs = await rowsOf({ env: REQUIRED, requests: CONFIG });
      assert.deepEqual(fieldOf(runs, 'pageSize'), {
        plain: 'undefined:undefined',
        joi: 'number:20',
        validate: 'undefined:undefined',
        zod: 'number:20',
        leyyo: 'number:20',
      });
      assert.deepEqual(fieldOf(runs, 'currency'), {
        plain: 'undefined:undefined',
        joi: 'string:"EUR"',
        validate: 'undefined:undefined',
        zod: 'string:"EUR"',
        leyyo: 'string:"EUR"',
      });
      assert.deepEqual(fieldOf(runs, 'isPreview'), {
        plain: 'undefined:undefined',
        joi: 'boolean:false',
        validate: 'undefined:undefined',
        zod: 'boolean:false',
        leyyo: 'boolean:false',
      });
      // `get('SHOP_PAGE_SIZE', 20)`, the default at the read, works on every NestJS row.
      assert.deepEqual(
        (['plain', 'joi', 'validate', 'zod'] as const).map(
          (row) => bodyOf(runs[row], 0)['pageSizeOr'],
        ),
        ['number:20', 'number:20', 'number:20', 'number:20'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t445] `SHOP_PAGE_SIZE=` (empty): without a schema it is "" and the default of the read is not used; Joi stops the start; class-validator and zod hand 0; Leyyo hands the default, 20',
    async () => {
      const runs = await rowsOf({ env: { ...REQUIRED, SHOP_PAGE_SIZE: '' }, requests: CONFIG });
      assert.deepEqual(fieldOf(runs, 'pageSize'), {
        plain: 'string:""',
        joi: 'stopped',
        validate: 'number:0',
        zod: 'number:0',
        leyyo: 'number:20',
      });
      assert.equal(bodyOf(runs.plain, 0)['pageSizeOr'], 'string:""');
      assert.equal(bodyOf(runs.plain, 0)['secondPage'], 'string:"1"');
      assert.equal(runs.joi.code, 1);
      assert.match(
        runs.joi.output,
        /Config validation error: SHOP_PAGE_SIZE: "SHOP_PAGE_SIZE" must be a number/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t455] a unit in a duration, `SHOP_CACHE_TTL_MS=30s`: no row has a type for it; the four rows that check stop the start, the `parseInt` of the namespace hands 30',
    async () => {
      const runs = await rowsOf({
        env: { ...REQUIRED, SHOP_CACHE_TTL_MS: '30s' },
        requests: CONFIG,
      });
      assert.deepEqual(fieldOf(runs, 'cacheTtlMs'), {
        plain: 'string:"30s"',
        joi: 'stopped',
        validate: 'stopped',
        zod: 'stopped',
        leyyo: 'stopped',
      });
      // 30 milliseconds, not 30 seconds, and no line about it.
      assert.equal(bodyOf(runs.plain, 0)['namespaceCacheTtlMs'], 'number:30');
      assert.doesNotMatch(runs.plain.output, /SHOP_CACHE_TTL_MS/);
      assert.match(runs.joi.output, /"SHOP_CACHE_TTL_MS" must be a number/);
      assert.match(
        linesOf(runs.validate),
        /property SHOP_CACHE_TTL_MS has failed the following constraints: isInt/,
      );
      assert.match(runs.zod.output, /"message": "Invalid input: expected number, received NaN"/);
      assert.deepEqual(leyyoKeysOf(runs.leyyo), [
        'SHOP_CACHE_TTL_MS: Expected leyyo.core.Integer at $.cacheTtlMs, got string',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t459] a key misspelled in the environment, `SHOP_PAGE_SZIE=50`: every row starts with the default; only Leyyo writes a warning that names the key',
    async () => {
      const runs = await rowsOf({ env: { ...REQUIRED, SHOP_PAGE_SZIE: '50' }, requests: CONFIG });
      assert.deepEqual(fieldOf(runs, 'pageSize'), {
        plain: 'undefined:undefined',
        joi: 'number:20',
        validate: 'undefined:undefined',
        zod: 'number:20',
        leyyo: 'number:20',
      });
      for (const row of ['plain', 'joi', 'validate', 'zod'] as const) {
        assert.doesNotMatch(runs[row].output, /SZIE/, row);
      }
      const warning = jsonLinesOf(runs.leyyo.output).find(
        (line) => line['level'] === 'warn' && JSON.stringify(line).includes('SZIE'),
      );
      const error = warning?.['error'] as Record<string, unknown> | undefined;
      assert.deepEqual(
        [error?.['code'], error?.['message']],
        ['leyyo.core.config.unmatched', 'SHOP_PAGE_SZIE (env) matches no config field'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t461] other words for a boolean: `yes` is true on zod and Leyyo, stops the start on Joi; `maybe` stops the start on Joi, zod and Leyyo; the class-validator form of the docs hands `true` for both',
    async () => {
      const wordOf = (word: string): Promise<Record<Row, Run>> =>
        rowsOf({ env: { ...REQUIRED, SHOP_IS_PREVIEW: word }, requests: CONFIG });
      const [yes, maybe] = await Promise.all([wordOf('yes'), wordOf('maybe')]);
      assert.deepEqual(fieldOf(yes, 'isPreview'), {
        plain: 'string:"yes"',
        joi: 'stopped',
        validate: 'boolean:true',
        zod: 'boolean:true',
        leyyo: 'boolean:true',
      });
      assert.deepEqual(fieldOf(maybe, 'isPreview'), {
        plain: 'string:"maybe"',
        joi: 'stopped',
        validate: 'boolean:true',
        zod: 'stopped',
        leyyo: 'stopped',
      });
      assert.match(maybe.joi.output, /SHOP_IS_PREVIEW: "SHOP_IS_PREVIEW" must be a boolean/);
      assert.deepEqual(leyyoKeysOf(maybe.leyyo), [
        'SHOP_IS_PREVIEW: Expected boolean at $.isPreview, got string',
      ]);
    },
    TEST_TIMEOUT_MS,
  );
});
