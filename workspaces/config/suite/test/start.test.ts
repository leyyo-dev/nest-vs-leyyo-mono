// A start with a key missing or wrong: does it stop, what does the message name, and does it show a value.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  bodyOf,
  CHECKED,
  folderOf,
  get,
  leyyoKeysOf,
  leyyoStartErrorOf,
  linesOf,
  REQUIRED,
  rowOf,
  rowsOf,
  runOf,
  SECRET,
  SUPPLIER_URL,
  TEST_TIMEOUT_MS,
} from './runs.ts';

const CONFIG = [get('/probe/config')];

const LEYYO_KEYS = [
  'SHOP_SUPPLIER_URL: required, not set (a value of leyyo.core.Url)',
  'SHOP_DB_PASSWORD: required, not set (a value of leyyo.core.PlainText)',
  'SHOP_SUPPLIER_KEY: required, not set (a value of leyyo.core.PlainText)',
];
const HELD_MEMBER =
  'leyyo.core.Integer is part of number, so number | leyyo.core.Integer is number';
const REQUIRES_CLASS =
  '@leyyo.core.OnBootstrap can be used only in classes marked with @leyyo.core.Injectable: PriceList.warm (src/several/price-list.ts:15) is in a class with no class decorator';

describe('config checked at the start', () => {
  test(
    '[nvl-t446] the three required keys missing: without a schema the application starts and reads `undefined`; Joi, class-validator, zod and Leyyo stop with exit code 1 and name all three in one start; on Leyyo that start also names a hook in a class without @Injectable and a union mistake of a DTO, in one StartCheckError, and with the keys given the next start names the two, each once',
    async () => {
      const runs = await rowsOf({ requests: CONFIG });
      assert.equal(runs.plain.isListening, true);
      assert.equal(bodyOf(runs.plain, 0)['supplierUrl'], 'undefined:undefined');
      assert.doesNotMatch(runs.plain.output, /SHOP_/);
      for (const row of CHECKED) {
        assert.equal(runs[row].isListening, false, row);
        assert.equal(runs[row].code, 1, row);
      }
      assert.match(
        runs.joi.output,
        /Error: Config validation error: SHOP_SUPPLIER_URL: "SHOP_SUPPLIER_URL" is required\nSHOP_DB_PASSWORD: "SHOP_DB_PASSWORD" is required\nSHOP_SUPPLIER_KEY: "SHOP_SUPPLIER_KEY" is required\n/,
      );
      const validate = linesOf(runs.validate);
      assert.match(
        validate,
        /property SHOP_SUPPLIER_URL has failed the following constraints: isUrl/,
      );
      assert.match(
        validate,
        /property SHOP_DB_PASSWORD has failed the following constraints: isString/,
      );
      assert.match(
        validate,
        /property SHOP_SUPPLIER_KEY has failed the following constraints: matches/,
      );
      const zod = runs.zod.output;
      assert.equal(
        zod.split('"message": "Invalid input: expected string, received undefined"').length,
        4,
      );
      for (const key of ['SHOP_SUPPLIER_URL', 'SHOP_DB_PASSWORD', 'SHOP_SUPPLIER_KEY']) {
        assert.match(zod, new RegExp(`"path": \\[\\s+"${key}"\\s+\\]`));
      }
      // No class of `config.main` has a problem, so the error is the `ConfigLoadError` itself.
      assert.equal(leyyoStartErrorOf(runs.leyyo)?.name, 'leyyo.core.ConfigLoadError');
      assert.equal(leyyoStartErrorOf(runs.leyyo)?.params?.count, 3);
      assert.deepEqual(leyyoKeysOf(runs.leyyo), LEYYO_KEYS);
      // What to do, per key: the three keys have no default, and no fix offers one.
      for (const [key, type] of [
        ['SHOP_SUPPLIER_URL', 'leyyo.core.Url'],
        ['SHOP_DB_PASSWORD', 'leyyo.core.PlainText'],
        ['SHOP_SUPPLIER_KEY', 'leyyo.core.PlainText'],
      ] as const) {
        assert.ok(runs.leyyo.output.includes(`"fix":"Set ${key} to a value of ${type}."`), key);
      }
      assert.doesNotMatch(runs.leyyo.output, /unset (them )?for (their|the field's) default/);

      // The same three keys missing in an application with two mistakes of another kind
      // (`several.main`): a DTO field whose union names a type and the type it is part of, and
      // a class with `@OnBootstrap()` and no `@Injectable()`. Since `@leyyo/core` 2.0.167 a
      // start whose config fails runs the checks of the classes too.
      const first = await runOf('leyyo', 'several.main');
      assert.equal(first.code, 1);
      const found = leyyoStartErrorOf(first);
      assert.equal(found?.name, 'leyyo.core.StartCheckError');
      // Since `@leyyo/core` 2.0.215 the hook without `@Injectable()` is one of them: the start
      // names its member and its source line (before, it was left out here and the hook never ran).
      assert.equal(found.message, 'The start found 3 problems');
      assert.equal(found.params?.count, 3);
      assert.deepEqual(
        found.items?.map((i) => [i.name, i.code, i.message]),
        [
          ['leyyo.core.ConfigLoadError', undefined, 'Config could not be loaded'],
          ['leyyo.core.DeveloperError', 'leyyo.core.decorator.requires-class', REQUIRES_CLASS],
          ['leyyo.core.DeveloperError', 'leyyo.core.type.held-member', HELD_MEMBER],
        ],
      );
      assert.equal(
        found.items[1]?.params?.fix,
        'Mark the class of PriceList.warm (src/several/price-list.ts:15) with @leyyo.core.Injectable, or move the member to such a class.',
      );
      assert.deepEqual((found.items[0]?.params?.fix ?? '').split('\n').slice(1), LEYYO_KEYS);
      assert.equal(found.items[0]?.items?.length, 3);
      assert.equal(
        found.items[2]?.params?.fix,
        'Write number alone, or drop number: leyyo.core.Integer.',
      );

      // The second start, the keys given: since `@leyyo/core` 2.0.223 a failed lock also runs the
      // checks that read only the classes, so the hook and the union are named together, each
      // once (up to 2.0.216 the hook came alone; on 2.0.222 it was named twice and the union not).
      // The union stops a start on its own too (`several.union.main`).
      const second = await runOf('leyyo', 'several.main', { env: REQUIRED });
      assert.equal(second.code, 1);
      const both = leyyoStartErrorOf(second);
      assert.equal(both?.name, 'leyyo.core.StartCheckError');
      assert.equal(both.message, 'The start found 2 problems');
      assert.deepEqual(
        both.items?.map((i) => [i.name, i.code, i.message]),
        [
          ['leyyo.core.DeveloperError', 'leyyo.core.decorator.requires-class', REQUIRES_CLASS],
          ['leyyo.core.DeveloperError', 'leyyo.core.type.held-member', HELD_MEMBER],
        ],
      );
      const union = await runOf('leyyo', 'several.union.main', { env: REQUIRED });
      assert.equal(union.code, 1);
      assert.deepEqual(
        [leyyoStartErrorOf(union)?.code, leyyoStartErrorOf(union)?.message],
        ['leyyo.core.type.held-member', HELD_MEMBER],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t447] `SHOP_PORT=abc`: without a schema NestJS logs "successfully started" and listens on a Unix socket named abc in its folder; the four rows that check stop and name the key',
    async () => {
      const folder = folderOf({});
      try {
        const options = { env: REQUIRED, port: 'abc', cwd: folder.path };
        const plain = await rowOf('plain', { ...options, started: /successfully started/ });
        assert.equal(plain.code, null);
        assert.equal(plain.isListening, false);
        assert.match(plain.output, /Nest application successfully started/);
        assert.doesNotMatch(plain.output, /SHOP_PORT|abc/);
        assert.equal(folder.has('abc'), true);
        const runs = await rowsOf(options, CHECKED);
        for (const row of CHECKED) {
          assert.equal(runs[row].code, 1, row);
        }
        assert.match(
          runs.joi.output,
          /Config validation error: SHOP_PORT: "SHOP_PORT" must be a number/,
        );
        assert.match(
          linesOf(runs.validate),
          /property SHOP_PORT has failed the following constraints: max, min, isInt/,
        );
        assert.match(
          runs.zod.output,
          /"SHOP_PORT"\s+\],\s+"message": "Invalid input: expected number, received NaN"/,
        );
        assert.deepEqual(leyyoKeysOf(runs.leyyo), [
          'SHOP_PORT: must be a value of leyyo.core.Port',
        ]);
        // A key with a default: its fix says it may be left unset.
        assert.ok(
          runs.leyyo.output.includes(
            `"fix":"Set SHOP_PORT to a value of leyyo.core.Port, or leave it unset for the field's default."`,
          ),
        );
      } finally {
        folder.dispose();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t448] `SHOP_CURRENCY=USD`, not one of the two allowed: without a schema the application runs with USD; the four rows that check stop, and Joi, zod and Leyyo list the allowed values',
    async () => {
      const runs = await rowsOf({ env: { ...REQUIRED, SHOP_CURRENCY: 'USD' }, requests: CONFIG });
      assert.equal(bodyOf(runs.plain, 0)['currency'], 'string:"USD"');
      for (const row of CHECKED) {
        assert.equal(runs[row].code, 1, row);
        assert.doesNotMatch(runs[row].output, /USD/, row);
      }
      assert.match(runs.joi.output, /SHOP_CURRENCY: "SHOP_CURRENCY" must be one of \[EUR, TRY\]/);
      assert.match(
        linesOf(runs.validate),
        /property SHOP_CURRENCY has failed the following constraints: isIn/,
      );
      assert.match(
        runs.zod.output,
        /"message": "Invalid option: expected one of \\"EUR\\"\|\\"TRY\\""/,
      );
      assert.deepEqual(leyyoKeysOf(runs.leyyo), ["SHOP_CURRENCY: must be one of 'EUR' | 'TRY'"]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t449] `SHOP_SUPPLIER_URL=supplier`, no URL: without a schema the application runs with it; the four rows that check stop and name the key, none prints the value',
    async () => {
      const runs = await rowsOf({
        env: { ...REQUIRED, SHOP_SUPPLIER_URL: 'supplier' },
        requests: CONFIG,
      });
      assert.equal(bodyOf(runs.plain, 0)['supplierUrl'], 'string:"supplier"');
      for (const row of CHECKED) {
        assert.equal(runs[row].code, 1, row);
        assert.doesNotMatch(runs[row].output, /supplier\b(?!Url)/, row);
      }
      assert.match(runs.joi.output, /SHOP_SUPPLIER_URL: "SHOP_SUPPLIER_URL" must be a valid uri/);
      assert.match(
        linesOf(runs.validate),
        /property SHOP_SUPPLIER_URL has failed the following constraints: isUrl/,
      );
      assert.match(runs.zod.output, /"SHOP_SUPPLIER_URL"\s+\],\s+"message": "Invalid URL"/);
      assert.deepEqual(leyyoKeysOf(runs.leyyo), ['SHOP_SUPPLIER_URL: Must be a URL']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t456] the password pasted into `SHOP_SUPPLIER_KEY`, which must end with -key: the four rows that check stop and name the key and the pattern, none prints the value',
    async () => {
      const runs = await rowsOf({
        env: {
          SHOP_SUPPLIER_URL: SUPPLIER_URL,
          SHOP_DB_PASSWORD: SECRET,
          SHOP_SUPPLIER_KEY: SECRET,
        },
        requests: CONFIG,
      });
      assert.equal(runs.plain.isListening, true);
      for (const row of CHECKED) {
        assert.equal(runs[row].code, 1, row);
        assert.equal(runs[row].output.includes(SECRET), false, row);
      }
      assert.match(
        runs.joi.output,
        /SHOP_SUPPLIER_KEY: "SHOP_SUPPLIER_KEY" fails to match the required pattern: \/-key\$\//,
      );
      assert.match(
        linesOf(runs.validate),
        /property SHOP_SUPPLIER_KEY has failed the following constraints: matches/,
      );
      assert.match(runs.zod.output, /"message": "Invalid string: must match pattern \/-key\$\/"/);
      assert.deepEqual(leyyoKeysOf(runs.leyyo), ['SHOP_SUPPLIER_KEY: Must match /-key$/']);
    },
    TEST_TIMEOUT_MS,
  );
});
