// The read site: a key misspelled where it is read, and a value read while the modules load.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { bodyOf, folderOf, get, REQUIRED, rowsOf, runOf, TEST_TIMEOUT_MS, tscOf } from './runs.ts';

const NEST_ROWS = ['plain', 'joi', 'validate', 'zod'] as const;

/** A `.env` file with every key of the shop. */
const ENV_FILE = `${Object.entries({ ...REQUIRED, SHOP_PAGE_SIZE: '25' })
  .map(([key, value]) => `${key}=${value}`)
  .join('\n')}\n`;

describe('config at the read site', () => {
  test(
    "[nvl-t450] `get('SHOP_PAGE_SZIE')` on NestJS, built and running: `undefined`, flat or dotted into the namespace, on every row and without a line; with a default the default; `getOrThrow` answers 500 at the request",
    async () => {
      const runs = await rowsOf(
        { env: REQUIRED, requests: [get('/probe/typo'), get('/probe/typo-throw')] },
        NEST_ROWS,
      );
      for (const row of NEST_ROWS) {
        assert.deepEqual(
          bodyOf(runs[row], 0),
          { flat: 'undefined:undefined', dotted: 'undefined:undefined', withDefault: 'number:20' },
          row,
        );
        assert.deepEqual(
          runs[row].replies[1],
          { status: 500, body: { statusCode: 500, message: 'Internal server error' } },
          row,
        );
        assert.equal(runs[row].output.split('SHOP_PAGE_SZIE').length, 2, row);
        assert.match(
          runs[row].output,
          /ERROR \[ExceptionsHandler\] TypeError: Configuration key "SHOP_PAGE_SZIE" does not exist/,
          row,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t451] the misspelled read at compile time: `ConfigService<Env, true>`, the injected namespace and the Leyyo section do not compile, the last two with "Did you mean \'pageSize\'?"',
    async () => {
      const [typed, namespace, section] = await Promise.all([
        tscOf('nest', 'src/assets/typo/typed-service'),
        tscOf('nest', 'src/assets/typo/namespace'),
        tscOf('leyyo', 'src/assets/typo/section'),
      ]);
      assert.notEqual(typed.code, 0);
      assert.match(
        typed.output,
        /price-list\.service\.ts\(11,35\): error TS2769: No overload matches this call\./,
      );
      assert.match(
        typed.output,
        /Argument of type '"SHOP_PAGE_SZIE"' is not assignable to parameter of type/,
      );
      assert.notEqual(namespace.code, 0);
      assert.match(
        namespace.output,
        /price-list\.service\.ts\(11,22\): error TS2551: Property 'pageSzie' does not exist on type '\{ isPreview: boolean; pageSize: number; .*\}'\. Did you mean 'pageSize'\?/,
      );
      assert.notEqual(section.code, 0);
      assert.match(
        section.output,
        /price-list\.service\.ts\(8,35\): error TS2551: Property 'pageSzie' does not exist on type 'ShopConfig'\. Did you mean 'pageSize'\?/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t452] a value read while the modules load: `process.env` on NestJS is `undefined` when the key is in the `.env` file and the string when it is in the environment, and the application starts either way; `config.get` on Leyyo stops the process with leyyo.core.config.not-loaded',
    async () => {
      const folder = folderOf({ '.env': ENV_FILE });
      try {
        const requests = [get('/probe/config')];
        const [fromFile, fromEnv, leyyo] = await Promise.all([
          runOf('nest', 'early.main', { cwd: folder.path, requests }),
          runOf('nest', 'early.main', {
            cwd: folder.path,
            env: { SHOP_PAGE_SIZE: '30' },
            requests,
          }),
          runOf('leyyo', 'early.main', { env: { ...REQUIRED, SHOP_PAGE_SIZE: '25' }, requests }),
        ]);
        assert.match(fromFile.output, /^read at import: undefined:undefined$/m);
        assert.equal(bodyOf(fromFile, 0)['pageSize'], 'number:25');
        assert.match(fromEnv.output, /^read at import: string:"30"$/m);
        assert.equal(bodyOf(fromEnv, 0)['pageSize'], 'number:30');
        assert.equal(leyyo.isListening, false);
        assert.equal(leyyo.code, 1);
        assert.doesNotMatch(leyyo.output, /read at import/);
        assert.match(
          leyyo.output,
          /DeveloperError: Config is read before it is loaded \(velo\.shop\.ShopConfig\); load runs at the config stage/,
        );
        assert.match(leyyo.output, /'\$code': 'leyyo\.core\.config\.not-loaded'/);
        assert.match(
          leyyo.output,
          /fix: 'Read velo\.shop\.ShopConfig with config\.get\(\.\.\.\) after the config stage, e\.g\. in an @OnBootstrap hook or a handler, never at module load\.'/,
        );
        assert.match(leyyo.output, /where: 'dist\/early\/price-list\.js:4'/);
      } finally {
        folder.dispose();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
