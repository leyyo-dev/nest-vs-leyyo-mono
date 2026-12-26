// Where the values come from: a `.env` file next to the real environment, and the files of Leyyo.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  bodyOf,
  folderOf,
  get,
  leyyoKeysOf,
  REQUIRED,
  rowOf,
  ROWS,
  TEST_TIMEOUT_MS,
  type Row,
  type Run,
} from './runs.ts';

const REQUESTS = [get('/probe/config'), get('/probe/env')];

/** A `.env` file with every key the shop needs, a page size and a currency. */
const ENV_FILE = `${Object.entries({ ...REQUIRED, SHOP_PAGE_SIZE: '25', SHOP_CURRENCY: 'TRY' })
  .map(([key, value]) => `${key}=${value}`)
  .join('\n')}\n`;

/** How `npm start` of `leyyo new` reads the file: Node.js does, Leyyo has no reader of `.env`. */
const ENV_FILE_FLAG = ['--env-file-if-exists=.env'];

describe('config sources', () => {
  test(
    '[nvl-t453] a `.env` file with SHOP_PAGE_SIZE=25 and the environment with 40: the environment wins on every row (40), the currency of the file is read (TRY); NestJS reads the file itself, Leyyo through `node --env-file-if-exists`',
    async () => {
      const folder = folderOf({ '.env': ENV_FILE });
      try {
        const options = { cwd: folder.path, env: { SHOP_PAGE_SIZE: '40' }, requests: REQUESTS };
        const runs = await Promise.all(
          ROWS.map((row) =>
            rowOf(row, row === 'leyyo' ? { ...options, nodeArgs: ENV_FILE_FLAG } : options),
          ),
        );
        const by = Object.fromEntries(ROWS.map((row, i) => [row, runs[i]])) as Record<Row, Run>;
        assert.deepEqual(
          ROWS.map((row) => bodyOf(by[row], 0)['pageSize']),
          ['string:"40"', 'number:40', 'number:40', 'number:40', 'number:40'],
        );
        for (const row of ROWS) {
          assert.equal(bodyOf(by[row], 0)['currency'], 'string:"TRY"', row);
        }
      } finally {
        folder.dispose();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t454] Leyyo and files: started with plain `node`, the `.env` file is not read and the start stops on the three keys, saying the file was not read; `config/default.json` is read, and the environment wins over it',
    async () => {
      const envFolder = folderOf({ '.env': ENV_FILE });
      const jsonFolder = folderOf({
        'config/default.json': JSON.stringify({ SHOP_CURRENCY: 'TRY', SHOP_PAGE_SIZE: 25 }),
      });
      try {
        const [plainNode, json] = await Promise.all([
          rowOf('leyyo', { cwd: envFolder.path, requests: REQUESTS }),
          rowOf('leyyo', {
            cwd: jsonFolder.path,
            env: { ...REQUIRED, SHOP_PAGE_SIZE: '40' },
            requests: REQUESTS,
          }),
        ]);
        assert.equal(plainNode.code, 1);
        assert.deepEqual(
          leyyoKeysOf(plainNode).map((line) => line.split(':')[0]),
          ['SHOP_SUPPLIER_URL', 'SHOP_DB_PASSWORD', 'SHOP_SUPPLIER_KEY'],
        );
        // Since `@leyyo/core` 2.0.307 (nvl-1034) the message says that the file holds the keys and
        // was not read, and how to read it; up to 2.0.305 it named ".env" among the places to fix.
        assert.match(
          plainNode.output,
          /has SHOP_SUPPLIER_URL, SHOP_DB_PASSWORD, SHOP_SUPPLIER_KEY, but this process did not read the file: Node\.js reads it only when started with --env-file \(node --env-file-if-exists=\.env/,
        );
        assert.equal(bodyOf(json, 0)['pageSize'], 'number:40');
        assert.equal(bodyOf(json, 0)['currency'], 'string:"TRY"');
      } finally {
        envFolder.dispose();
        jsonFolder.dispose();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t460] `process.env` after a start from the `.env` file: NestJS has put every key of the file into it, the two secrets too, and the Joi and zod rows also the defaults they filled; Leyyo has the keys of the file without its two secrets',
    async () => {
      const folder = folderOf({ '.env': ENV_FILE });
      try {
        const options = { cwd: folder.path, requests: REQUESTS };
        const runs = await Promise.all(
          ROWS.map((row) =>
            rowOf(row, row === 'leyyo' ? { ...options, nodeArgs: ENV_FILE_FLAG } : options),
          ),
        );
        const by = Object.fromEntries(ROWS.map((row, i) => [row, runs[i]])) as Record<Row, Run>;
        const keysOf = (row: Row): unknown => bodyOf(by[row], 1)['keys'];
        const fromFile = [
          'SHOP_CURRENCY',
          'SHOP_DB_PASSWORD',
          'SHOP_PAGE_SIZE',
          'SHOP_PORT',
          'SHOP_SUPPLIER_KEY',
          'SHOP_SUPPLIER_URL',
        ];
        const withDefaults = [...fromFile, 'SHOP_CACHE_TTL_MS', 'SHOP_IS_PREVIEW'].sort();
        assert.deepEqual(keysOf('plain'), fromFile);
        assert.deepEqual(keysOf('validate'), fromFile);
        assert.deepEqual(keysOf('joi'), withDefaults);
        assert.deepEqual(keysOf('zod'), withDefaults);
        assert.deepEqual(keysOf('leyyo'), [
          'SHOP_CURRENCY',
          'SHOP_PAGE_SIZE',
          'SHOP_PORT',
          'SHOP_SUPPLIER_URL',
        ]);
      } finally {
        folder.dispose();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
