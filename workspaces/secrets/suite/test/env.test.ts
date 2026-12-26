// Part B: a database password and an API key read from the environment, `@nestjs/config` next to
// `@Secret` fields of a Leyyo config section. Where are they after the start, and where do they go?
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  get,
  jsonLinesOf,
  lineOf,
  post,
  runOf,
  SECRET,
  SECRET_KEY,
  STORE_ENV,
  TEST_TIMEOUT_MS,
  type Run,
} from './runs.ts';

const ENV = { ...STORE_ENV, STORE_POOL_SIZE: '7' };
const REQUESTS = [
  get('/probe/env'),
  get('/probe/child'),
  post('/probe/dump'),
  post('/probe/fail-409'),
  post('/probe/fail-500'),
  post('/probe/fail-text'),
];
const [ENV_STEP, CHILD_STEP, DUMP_STEP, SHOWN_STEP, INTERNAL_STEP, TEXT_STEP] = [0, 1, 2, 3, 4, 5];
const ADDRESS = `postgres://velo:${SECRET}@db.velo.example/shop`;
const STORE = { host: 'db.velo.example', poolSize: 7, dbPassword: SECRET, apiKey: SECRET_KEY };
const MASKED_STORE = { ...STORE, dbPassword: '[Redacted]', apiKey: '[Redacted]' };
const MASKED_TRIED = {
  password: '[Redacted]',
  credential: '[Redacted]',
  options: MASKED_STORE,
  address: 'p***@db.velo.example/shop',
};

const cache = new Map<Framework, Promise<Run>>();

/** One run of the probes per application, shared by the scenarios. */
const probesOf = (framework: Framework): Promise<Run> => {
  let run = cache.get(framework);
  if (run === undefined) {
    run = runOf(framework, 'env.main', { env: ENV, requests: REQUESTS });
    cache.set(framework, run);
  }
  return run;
};

const both = (): Promise<[Run, Run]> => Promise.all([probesOf('nest'), probesOf('leyyo')]);

const stepOf = (run: Run, index: number | undefined): Run['steps'][number] => {
  const step = run.steps[index ?? -1];
  if (step === undefined) {
    throw new Error(`the run has no such request:\n${run.output}`);
  }
  return step;
};

/** How often the secret (alone or inside the API key or an address) stands in a text. */
const countIn = (text: string): number => text.split(SECRET).length - 1;

/** The `STORE_*` entries in what the operating system lists as the environment of a process. */
const osEnvironOf = (pid: number): string[] => {
  const listed =
    process.platform === 'linux'
      ? readFileSync(`/proc/${String(pid)}/environ`, 'utf8').split('\0')
      : execFileSync('ps', ['eww', '-o', 'command=', '-p', String(pid)], {
          encoding: 'utf8',
        }).split(/\s+/);
  return listed.filter((entry) => entry.startsWith('STORE_')).sort();
};

describe('secrets of the environment', () => {
  test(
    '[nvl-t233] process.env after the start: NestJS still has both secrets; Leyyo has removed both and its report says `removed`; both applications still hold the values',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(stepOf(nest, ENV_STEP).reply, {
        status: 200,
        body: {
          keys: ['STORE_API_KEY', 'STORE_DB_PASSWORD', 'STORE_POOL_SIZE'],
          lengths: [11, 15],
        },
      });
      assert.deepEqual(stepOf(leyyo, ENV_STEP).reply, {
        status: 200,
        body: { keys: ['STORE_POOL_SIZE'], lengths: [11, 15] },
      });
      const report = lineOf(stepOf(leyyo, DUMP_STEP).log, 'config keys')?.['fields'];
      assert.deepEqual(report, {
        keys: [
          { key: 'STORE_HOST', section: 'velo.shop.StoreConfig', status: 'default' },
          {
            key: 'STORE_POOL_SIZE',
            section: 'velo.shop.StoreConfig',
            status: 'filled',
            source: 'env',
          },
          {
            key: 'STORE_DB_PASSWORD',
            section: 'velo.shop.StoreConfig',
            status: 'removed',
            source: 'env',
          },
          {
            key: 'STORE_API_KEY',
            section: 'velo.shop.StoreConfig',
            status: 'removed',
            source: 'env',
          },
        ],
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t234] a child process the application starts: on NestJS it inherits both secrets; on Leyyo it inherits neither',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual((stepOf(nest, CHILD_STEP).reply.body as { keys: string[] }).keys, [
        'STORE_API_KEY',
        'STORE_DB_PASSWORD',
        'STORE_POOL_SIZE',
      ]);
      assert.deepEqual((stepOf(leyyo, CHILD_STEP).reply.body as { keys: string[] }).keys, [
        'STORE_POOL_SIZE',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t235] the config in the log, at the start and as a dump: NestJS's logger writes both secrets in clear; Leyyo writes [Redacted] for both; JSON.stringify of the config on stdout is in clear on both sides",
    async () => {
      const [nest, leyyo] = await both();
      assert.match(
        nest.startLog,
        /LOG \[StartupLog\] Object\(2\) \{\n {2}msg: 'store configured',\n {2}store: \{\n {4}host: 'db\.velo\.example',\n {4}poolSize: 7,\n {4}dbPassword: 'Foobar123!!',\n {4}apiKey: 'Foobar123!!-key'\n/,
      );
      assert.equal(countIn(nest.startLog), 2);
      const nestDump = stepOf(nest, DUMP_STEP).log;
      assert.match(nestDump, / {2}dbPassword: 'Foobar123!!',\n {2}apiKey: 'Foobar123!!-key'\n/);

      assert.equal(countIn(leyyo.startLog), 0);
      assert.deepEqual(lineOf(leyyo.startLog, 'store configured')?.['fields'], {
        store: MASKED_STORE,
      });
      // Leyyo's own line about the config counts the keys and names none.
      const loaded = lineOf(leyyo.startLog, 'config loaded')?.['fields'] as Record<string, number>;
      assert.equal(loaded['removed'], 2);
      assert.deepEqual(Object.keys(loaded).sort(), ['default', 'empty', 'filled', 'removed']);
      const leyyoDump = stepOf(leyyo, DUMP_STEP).log;
      assert.deepEqual(lineOf(leyyoDump, 'store config')?.['fields'], MASKED_STORE);

      // Outside the logger nothing masks: the section holds the values, as the application needs them.
      const json = `store config as JSON: ${JSON.stringify(STORE)}\n`;
      assert.ok(nestDump.includes(json));
      assert.ok(leyyoDump.includes(json));
      assert.equal(countIn(leyyoDump), 2);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t236] the secrets in the params of an error: the caller of a 409 gets them in clear from NestJS and masked from Leyyo; the log of a 500 has them in clear on NestJS and masked on Leyyo',
    async () => {
      const [nest, leyyo] = await both();
      assert.deepEqual(stepOf(nest, SHOWN_STEP).reply, {
        status: 409,
        body: {
          message: 'The store refused the connection',
          password: SECRET,
          credential: SECRET_KEY,
          options: STORE,
          address: ADDRESS,
        },
      });
      assert.equal(stepOf(nest, SHOWN_STEP).log, '');
      const nestLog = stepOf(nest, INTERNAL_STEP).log;
      assert.match(nestLog, /ERROR \[ExceptionsHandler\] StoreDownError: The store is down\n/);
      assert.match(
        nestLog,
        / {2}params: \{\n {4}password: 'Foobar123!!',\n {4}credential: 'Foobar123!!-key',\n/,
      );
      assert.equal(countIn(nestLog), 5);

      const shown = stepOf(leyyo, SHOWN_STEP).reply;
      assert.equal(shown.status, 409);
      assert.equal((shown.body as { name: string }).name, 'velo.shop.StoreRefusedError');
      assert.deepEqual((shown.body as { params: unknown }).params, MASKED_TRIED);
      assert.equal(stepOf(leyyo, SHOWN_STEP).log, '');
      const leyyoLog = stepOf(leyyo, INTERNAL_STEP).log;
      assert.equal(countIn(leyyoLog), 0);
      const error = lineOf(leyyoLog, 'handler failed')?.['error'] as Record<string, unknown>;
      assert.equal(error['name'], 'velo.shop.StoreDownError');
      assert.deepEqual(error['params'], MASKED_TRIED);
      for (const run of [nest, leyyo]) {
        assert.equal(stepOf(run, INTERNAL_STEP).reply.status, 500);
        assert.equal(countIn(JSON.stringify(stepOf(run, INTERNAL_STEP).reply.body)), 0);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t237] the password written into the message of an error (a connection address): the log of the 500 has it in clear on both sides, in the message and in the stack; the caller gets it on neither',
    async () => {
      const [nest, leyyo] = await both();
      const message = `no answer from ${ADDRESS}`;
      assert.ok(
        stepOf(nest, TEXT_STEP).log.includes(
          `ERROR [ExceptionsHandler] StoreDownError: ${message}\n`,
        ),
      );
      assert.equal(countIn(stepOf(nest, TEXT_STEP).log), 1);
      const error = lineOf(stepOf(leyyo, TEXT_STEP).log, 'handler failed')?.['error'] as {
        message: string;
        stack: string;
      };
      assert.equal(error.message, message);
      assert.ok(error.stack.startsWith(`StoreDownError: ${message}\n`));
      assert.equal(countIn(stepOf(leyyo, TEXT_STEP).log), 2);
      for (const run of [nest, leyyo]) {
        assert.equal(stepOf(run, TEXT_STEP).reply.status, 500);
        assert.equal(countIn(JSON.stringify(stepOf(run, TEXT_STEP).reply.body)), 0);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t238] a malformed key next to the secrets (STORE_POOL_SIZE=many, and the password pasted into it): both sides fail the start, name the key, and print neither the secrets nor the wrong value',
    async () => {
      for (const value of ['many', SECRET]) {
        const env = { ...STORE_ENV, STORE_POOL_SIZE: value };
        const [nest, leyyo] = await Promise.all([
          runOf('nest', 'env.main', { env }),
          runOf('leyyo', 'env.main', { env }),
        ]);
        assert.equal(nest.code, 1);
        assert.match(
          nest.output,
          /ERROR \[ExceptionHandler\] Error: An instance of EnvironmentVariables has failed the validation:\n - property STORE_POOL_SIZE has failed the following constraints: min, isInt/,
        );
        assert.equal(leyyo.code, 1);
        const error = lineOf(leyyo.output, 'application start failed')?.['error'] as {
          name: string;
          params: { fix: string };
          items: { params: { fix: string } }[];
        };
        assert.equal(error.name, 'leyyo.core.ConfigLoadError');
        assert.equal(
          error.params.fix,
          'Correct these keys (the environment, a .env file read with --env-file, or the config files); the fix of each says whether it may be left unset:\nSTORE_POOL_SIZE: must be a value of leyyo.core.Integer',
        );
        // The field has a default (5), and the fix of the key says so.
        assert.equal(
          error.items[0]?.params.fix,
          "Set STORE_POOL_SIZE to a value of leyyo.core.Integer, or leave it unset for the field's default.",
        );
        for (const run of [nest, leyyo]) {
          assert.equal(countIn(run.output), 0);
          assert.doesNotMatch(run.output, /many|STORE_DB_PASSWORD|STORE_API_KEY/);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t239] an error nobody catches, with the secrets in its params: Node.js ends the process with exit code 1 and prints the params in clear, on both sides; no line of either framework',
    async () => {
      const crash = { env: ENV, requests: [post('/probe/crash')], isEnding: true };
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'env.main', crash),
        runOf('leyyo', 'env.main', crash),
      ]);
      for (const run of [nest, leyyo]) {
        assert.equal(run.code, 1);
        const printed = stepOf(run, 0).log;
        assert.match(
          printed,
          /\nStoreDownError: The store is down\n {4}at Immediate\.<anonymous> [^]*\{\n {2}params: \{\n {4}password: 'Foobar123!!',\n {4}credential: 'Foobar123!!-key',\n/,
        );
        assert.match(
          printed,
          / {4}address: 'postgres:\/\/velo:Foobar123!!@db\.velo\.example\/shop'\n/,
        );
        assert.equal(countIn(printed), 5);
        assert.match(printed, /\nNode\.js v\d+/);
        // Neither framework has a line of its own for it.
        assert.equal(jsonLinesOf(printed).length, 0);
        assert.doesNotMatch(printed, /\[Nest\]/);
      }
      assert.match(stepOf(leyyo, 0).log, / {4}options: StoreConfig \{\n/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t240] the diagnostic report of that crash (node --report-uncaught-exception): its environmentVariables hold both secrets on NestJS and neither on Leyyo; the params of the error are in neither report',
    async () => {
      const reportOf = async (framework: Framework): Promise<{ text: string; keys: string[] }> => {
        const folder = mkdtempSync(join(tmpdir(), 'nvl-secrets-'));
        try {
          await runOf(framework, 'env.main', {
            env: ENV,
            nodeArgs: ['--report-uncaught-exception', `--report-dir=${folder}`],
            requests: [post('/probe/crash')],
            isEnding: true,
          });
          const files = readdirSync(folder).filter((f) => f.startsWith('report.'));
          assert.equal(files.length, 1);
          const text = readFileSync(join(folder, files[0] ?? ''), 'utf8');
          const report = JSON.parse(text) as {
            environmentVariables: Record<string, string>;
            javascriptStack: { message: string; errorProperties: Record<string, string> };
          };
          assert.equal(report.javascriptStack.message, 'StoreDownError: The store is down');
          assert.equal(report.javascriptStack.errorProperties['params'], '[object Object]');
          // Only the keys of the scenario count: the shell that runs the suite may hold the test
          // value under keys of its own (a test database), and the report lists them too.
          const own = Object.fromEntries(
            Object.entries(report.environmentVariables).filter(([k]) => k.startsWith('STORE_')),
          );
          return {
            text: JSON.stringify({ ...report, environmentVariables: own }),
            keys: Object.keys(own).sort(),
          };
        } finally {
          rmSync(folder, { recursive: true, force: true });
        }
      };
      const [nest, leyyo] = await Promise.all([reportOf('nest'), reportOf('leyyo')]);
      assert.deepEqual(nest.keys, ['STORE_API_KEY', 'STORE_DB_PASSWORD', 'STORE_POOL_SIZE']);
      assert.equal(countIn(nest.text), 2);
      assert.deepEqual(leyyo.keys, ['STORE_POOL_SIZE']);
      assert.equal(countIn(leyyo.text), 0);
    },
    TEST_TIMEOUT_MS,
  );

  test.skipIf(process.platform !== 'darwin' && process.platform !== 'linux')(
    '[nvl-t241] what the operating system lists as the environment of the running process (ps eww, /proc/<pid>/environ): both secrets on both sides, also after Leyyo removed them from process.env',
    async () => {
      const listed = async (framework: Framework): Promise<string[]> => {
        let entries: string[] = [];
        const run = await runOf(framework, 'env.main', {
          env: ENV,
          requests: [get('/probe/env')],
          during: (pid) => {
            entries = osEnvironOf(pid);
            return Promise.resolve();
          },
        });
        assert.equal(stepOf(run, 0).reply.status, 200);
        return entries;
      };
      const expected = [
        `STORE_API_KEY=${SECRET_KEY}`,
        `STORE_DB_PASSWORD=${SECRET}`,
        'STORE_POOL_SIZE=7',
      ];
      const [nest, leyyo] = await Promise.all([listed('nest'), listed('leyyo')]);
      assert.deepEqual(nest, expected);
      assert.deepEqual(leyyo, expected);
    },
    TEST_TIMEOUT_MS,
  );
});
