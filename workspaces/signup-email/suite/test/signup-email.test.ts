// An e-mail after sign-up (nvl-47), on a real PostgreSQL (`ly-postgres`, `SQL_POSTGRES_*`; skipped
// without it) and a fake SMTP server of the suite. `POST /customers` answers at once; a welcome
// e-mail is rendered from a template in the customer's language, kept in PostgreSQL and sent by a
// worker, tried again when the server fails and given up after the limit. Leyyo: `@leyyo/queue`
// on pg-boss with its outbox (the job is written in the transaction of the customer),
// `@leyyo/template-mustache`, `@leyyo/common-i18n` and `@leyyo/email-smtp`, without
// and with `@leyyo/i18n-locale`. NestJS: `@nestjs/outbox`, `@nestjs/mail` and `@nestjs/i18n`, as
// its Mail chapter sets them up. Every test runs in schemas of its own.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { createServer } from 'node:net';
import pg from 'pg';
import {
  runName,
  until,
  type Framework,
  type ShopApp,
  type ShopReply,
} from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  FakeSmtp,
  readMail,
  type FakeSmtpMode,
  type FakeSmtpState,
  type ReadMail,
} from './fake-smtp.ts';

/** A row of the result tables: one built application. */
type Row = 'leyyo' | 'leyyoLocale' | 'leyyoSet' | 'leyyoDirect' | 'nest';

const ENTRIES: Readonly<Record<Row, readonly [Framework, string]>> = {
  leyyo: ['leyyo', 'main'],
  leyyoLocale: ['leyyo', 'locale.main'],
  leyyoSet: ['leyyo', 'set.main'],
  leyyoDirect: ['leyyo', 'direct.main'],
  nest: ['nest', 'main'],
};
/** The rows every scenario runs on. */
const ROWS: readonly Row[] = ['leyyo', 'leyyoLocale', 'nest'];
const LEYYO_ROWS: readonly Row[] = ['leyyo', 'leyyoLocale'];

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 90_000;
/** The worker killed while it sends: pg-boss finds it by its heartbeat, the outbox by its lease. */
const KILL_TIMEOUT_MS = 240_000;
/** How long a mail may take to arrive, retries included. */
const MAIL_TIMEOUT_MS = 40_000;
/** A web pod without a worker is given this long to send nothing. */
const QUIET_MS = 3_000;

const WORKER_OFF: Readonly<Record<Row, Readonly<Record<string, string>>>> = {
  leyyo: { QUEUE_LISTENERS: 'off' },
  leyyoLocale: { QUEUE_LISTENERS: 'off' },
  leyyoSet: { QUEUE_LISTENERS: 'off' },
  leyyoDirect: { QUEUE_LISTENERS: 'off' },
  nest: { OUTBOX_RELAY: 'off' },
};

/** The rows whose queue has an outbox in the SQL database. */
const HAS_OUTBOX: Readonly<Record<Row, boolean>> = {
  leyyo: true,
  leyyoLocale: true,
  leyyoSet: true,
  leyyoDirect: false,
  nest: false,
};

const ZOFIA = { email: 'zofia.wojcik@example.com', name: 'Zofia', language: 'tr' };
const ADA = { email: 'ada.lovelace@example.com', name: 'Ada', language: 'en' };

/** A failed mail as `GET /mails/failed` of a row answers it. */
interface FailedMail {
  readonly id: string;
  readonly attempts: number;
  readonly reason: string;
  readonly lastError?: string | null;
}

const run = runName();
let pool: pg.Pool;
let fakes: Record<Row, FakeSmtp>;
let scenario = 0;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The environment of a row for one scenario: its fake SMTP server and its own schema. */
const envOf = (row: Row, schema: string, smtpPort: number): Record<string, string> =>
  ENTRIES[row][0] === 'leyyo'
    ? {
        QUEUE_PGBOSS_SCHEMA: schema,
        // The outbox of the queue is the table `leyyo_queue_outbox` of the SQL connection, without
        // a schema; pg reads PGOPTIONS, so every row of every scenario has the table in its own.
        PGOPTIONS: `-c search_path=${schema},public`,
        EMAIL_SMTP_HOST: '127.0.0.1',
        EMAIL_SMTP_PORT: String(smtpPort),
        EMAIL_SMTP_FROM: 'Velo <hello@velo.example>',
      }
    : {
        OUTBOX_SCHEMA: schema,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: String(smtpPort),
        SMTP_FROM: 'Velo <hello@velo.example>',
      };

/**
 * Waits until the relay of a Leyyo row has created the outbox table on its first round. A sign-up
 * that writes the first job of an empty database during that round fails (409
 * `leyyo.sql.SqlDuplicateError` or 500, see the README), so no scenario signs up before it.
 */
const outboxTable = async (schema: string): Promise<void> => {
  await until(
    async () =>
      (
        await pool.query<{ name: string | null }>('SELECT to_regclass($1) AS name', [
          `${schema}.leyyo_queue_outbox`,
        ])
      ).rows[0]?.name ?? null,
    (name) => name !== null,
    MAIL_TIMEOUT_MS,
  );
};

/** What a scenario holds for a row: how to start its application, and its SMTP server. */
interface Stage {
  readonly fake: FakeSmtp;
  /** Starts a process of the row's application; `env` adds to the row's own. */
  start(env?: Readonly<Record<string, string>>): Promise<ShopApp>;
}

/**
 * Runs a scenario on rows at once, each with a fresh fake SMTP state and schemas of its own, and
 * stops every process it started.
 */
const onRows = async <T>(
  rows: readonly Row[],
  work: (stage: Stage, row: Row) => Promise<T>,
  smtpPort?: number,
): Promise<Record<Row, T>> => {
  scenario++;
  const started: ShopApp[] = [];
  try {
    const results = await Promise.all(
      rows.map(async (row) => {
        const fake = fakes[row];
        await fake.reset();
        const schema = `signup_email_${run}_${String(scenario)}_${row.toLowerCase()}`;
        const env = envOf(row, schema, smtpPort ?? fake.port);
        if (ENTRIES[row][0] === 'leyyo') {
          await pool.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
        }
        const stage: Stage = {
          fake,
          start: async (extra = {}) => {
            const app = await apps.start(ENTRIES[row][0], ENTRIES[row][1], { ...env, ...extra });
            started.push(app);
            if (HAS_OUTBOX[row]) {
              await outboxTable(schema);
            }
            return app;
          },
        };
        return [row, await work(stage, row)] as const;
      }),
    );
    return Object.fromEntries(results) as Record<Row, T>;
  } finally {
    await Promise.all(started.map((a) => a.stop()));
  }
};

const signUp = (app: ShopApp, body: unknown): Promise<ShopReply> =>
  app.send({ method: 'POST', path: '/customers', body });

/** Waits until the SMTP server saw what the scenario expects; the last state either way. */
const smtpState = (
  fake: FakeSmtp,
  isDone: (state: FakeSmtpState) => boolean,
  timeoutMs = MAIL_TIMEOUT_MS,
): Promise<FakeSmtpState> => until(() => fake.state(), isDone, timeoutMs);

/** Signs a customer up on a running worker and reads the one mail that arrives. */
const mailOf = async (stage: Stage, body: unknown): Promise<{ mail: ReadMail; output: string }> => {
  const app = await stage.start();
  const reply = await signUp(app, body);
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  const state = await smtpState(stage.fake, (s) => s.messages.length > 0);
  const [message] = state.messages;
  assert.ok(message !== undefined, app.output);
  return { mail: readMail(message), output: app.output };
};

/** Signs a customer up while the SMTP server answers in a mode, and waits for the tries to end. */
const failing = async (
  stage: Stage,
  mode: FakeSmtpMode,
  times: number,
  isDone: (state: FakeSmtpState, failed: readonly FailedMail[]) => boolean,
): Promise<{ state: FakeSmtpState; failed: readonly FailedMail[]; output: string }> => {
  await stage.fake.plan(mode, times);
  const app = await stage.start();
  const reply = await signUp(app, ADA);
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  // The list first: a mail that is in it has made its tries, so the state read after it has them.
  const read = async (): Promise<{ state: FakeSmtpState; failed: readonly FailedMail[] }> => {
    const failed = (await app.send({ method: 'GET', path: '/mails/failed' })).body as FailedMail[];
    return { state: await stage.fake.state(), failed };
  };
  const seen = await until(read, (s) => isDone(s.state, s.failed), MAIL_TIMEOUT_MS);
  return { ...seen, output: app.output };
};

/** The log lines of a Leyyo process that are JSON. */
const logLines = (output: string): Record<string, unknown>[] =>
  output
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** What the queue's line of a try that is tried again says, and of the last one. */
const JOB_FAILED = 'a job failed';
const JOB_GIVEN_UP = 'a job failed and is not tried again';

/** A line the queue wrote about a failed try. */
interface JobFailure {
  readonly message: unknown;
  readonly attempt: unknown;
  readonly isFinal: unknown;
  readonly name: unknown;
}

/** The lines the queue wrote about failed tries: the message, `attempt`, `isFinal`, the error's name. */
const jobFailures = (output: string): JobFailure[] =>
  logLines(output)
    .filter((l) => l['logger'] === 'leyyo.queue.QueueBase' && l['level'] === 'error')
    .map((l) => {
      const fields = l['fields'] as Record<string, unknown>;
      const error = l['error'] as Record<string, unknown>;
      return {
        message: l['message'],
        attempt: fields['attempt'],
        isFinal: fields['isFinal'],
        name: error['name'],
      };
    });

/** A port nothing listens on. */
const closedPort = (): Promise<number> =>
  new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

describe.skipIf(HOST === undefined)('signup-email', () => {
  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await pool.query(
      `CREATE TABLE IF NOT EXISTS signup_email_customers (id uuid PRIMARY KEY, email text NOT NULL,
        name text NOT NULL, language text NOT NULL)`,
    );
    const [leyyo, leyyoLocale, leyyoSet, leyyoDirect, nest] = await Promise.all([
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
    ]);
    fakes = { leyyo, leyyoLocale, leyyoSet, leyyoDirect, nest };
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    for (const fake of Object.values(fakes)) {
      fake.stop();
    }
    const { rows } = await pool.query<{ schema_name: string }>(
      'SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE $1',
      [`signup\\_email\\_${run}\\_%`],
    );
    for (const { schema_name: schema } of rows) {
      await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
    await pool.query('DROP TABLE IF EXISTS signup_email_customers');
    await pool.end();
  }, SETUP_TIMEOUT_MS);

  test(
    '[nvl-t602] POST /customers answers 201 on every row while the SMTP server never answers the mail',
    async () => {
      const seen = await onRows(ROWS, async (stage) => {
        await stage.fake.plan('hang', -1);
        const app = await stage.start();
        const reply = await signUp(app, ADA);
        const state = await smtpState(stage.fake, (s) => s.attempts > 0);
        const { rows } = await pool.query('SELECT 1 FROM signup_email_customers WHERE id = $1', [
          (reply.body as { id: string }).id,
        ]);
        return { reply, state, saved: rows.length };
      });
      for (const row of ROWS) {
        const { reply, state, saved } = seen[row];
        assert.equal(reply.status, 201, row);
        assert.match((reply.body as { id: string }).id, /^[0-9a-f-]{36}$/, row);
        assert.equal(saved, 1, row);
        // The worker did reach the server, and the server took no mail: the answer did not wait.
        assert.equal(state.attempts, 1, row);
        assert.equal(state.messages.length, 0, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t603] an English customer gets the same subject and HTML on every row; NestJS adds a text part, nothing is logged for a sent mail',
    async () => {
      const seen = await onRows(ROWS, (stage) => mailOf(stage, ADA));
      for (const row of ROWS) {
        const { mail } = seen[row];
        assert.deepEqual(mail.to, ['ada.lovelace@example.com'], row);
        assert.equal(mail.subject, 'Welcome to Velo, Ada', row);
        assert.equal(
          mail.html.replaceAll('\r\n', '\n'),
          '<h1>Hello Ada!</h1>\n<p>Your account is ready. Your first rental is 10% off.</p>\n<p>Ride safe.</p>',
          row,
        );
      }
      assert.equal(seen.leyyo.mail.text, undefined);
      assert.equal(seen.leyyoLocale.mail.text, undefined);
      assert.equal(
        seen.nest.mail.text?.replaceAll('\r\n', '\n'),
        'Hello Ada!\n\nYour account is ready. Your first rental is 10% off.\n\nRide safe.',
      );
      // No row writes a line about the job or the mail that went well.
      for (const row of LEYYO_ROWS) {
        const lines = logLines(seen[row].output).filter(
          (l) => String(l['logger']).includes('queue') || l['logger'] === 'WelcomeMailWorker',
        );
        assert.deepEqual(lines, [], row);
        assert.doesNotMatch(seen[row].output, /ada\.lovelace/, row);
      }
      assert.doesNotMatch(seen.nest.output, /WARN|ERROR|ada\.lovelace|customer\.signed-up/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t604] a Turkish customer gets the Turkish subject, greeting and body on every row',
    async () => {
      const seen = await onRows(ROWS, (stage) => mailOf(stage, ZOFIA));
      for (const row of ROWS) {
        const { mail } = seen[row];
        assert.equal(mail.subject, "Velo'ya hoş geldin, Zofia", row);
        assert.match(mail.html, /<h1>Merhaba Zofia!<\/h1>/, row);
        assert.match(mail.html, /<p>Hesabın hazır\. İlk kiralaman %10 indirimli\.<\/p>/, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t605] a text the Turkish file lacks: plain Leyyo mails the key "footer", Leyyo with i18n-locale and NestJS the English text; only NestJS logs it',
    async () => {
      const seen = await onRows(ROWS, (stage) => mailOf(stage, ZOFIA));
      assert.match(seen.leyyo.mail.html, /<p>footer<\/p>$/);
      assert.match(seen.leyyoLocale.mail.html, /<p>Ride safe\.<\/p>$/);
      assert.match(seen.nest.mail.html, /<p>Ride safe\.<\/p>$/);
      for (const row of LEYYO_ROWS) {
        assert.doesNotMatch(seen[row].output, /"level":"(warn|error)".*footer/, row);
      }
      assert.match(
        seen.nest.output,
        /WARN \[I18nService\] Missing translation "mail\.footer" for locale "tr"; using "en"/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t606] a German customer, a language without texts: plain Leyyo mails the keys, Leyyo with i18n-locale and NestJS the English mail; no row logs it',
    async () => {
      const hans = { email: 'hans.meier@example.com', name: 'Hans', language: 'de' };
      const seen = await onRows(ROWS, (stage) => mailOf(stage, hans));
      // The subject of the plain row is the text the worker falls back to itself (`?? '…'`).
      assert.equal(seen.leyyo.mail.subject, 'Welcome to Velo');
      assert.equal(
        seen.leyyo.mail.html.replaceAll('\r\n', '\n'),
        '<h1>greeting</h1>\n<p>body</p>\n<p>footer</p>',
      );
      for (const row of ['leyyoLocale', 'nest'] as const) {
        assert.equal(seen[row].mail.subject, 'Welcome to Velo, Hans', row);
        assert.match(seen[row].mail.html, /^<h1>Hello Hans!<\/h1>/, row);
      }
      for (const row of LEYYO_ROWS) {
        assert.doesNotMatch(seen[row].output, /"level":"(warn|error)".*(greeting|"de")/, row);
      }
      assert.doesNotMatch(seen.nest.output, /WARN|ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t607] HTML in the name is escaped in the body and left as it is in the subject, on every row',
    async () => {
      const bold = { email: 'zofia.wojcik@example.com', name: '<b>Zofia</b>', language: 'en' };
      const seen = await onRows(ROWS, (stage) => mailOf(stage, bold));
      for (const row of ROWS) {
        assert.equal(seen[row].mail.subject, 'Welcome to Velo, <b>Zofia</b>', row);
        assert.doesNotMatch(seen[row].mail.html, /<b>/, row);
      }
      assert.match(seen.leyyo.mail.html, /<h1>Hello &lt;b&gt;Zofia&lt;&#x2F;b&gt;!<\/h1>/);
      assert.match(seen.nest.mail.html, /<h1>Hello &lt;b&gt;Zofia&lt;\/b&gt;!<\/h1>/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t608] the SMTP server answers 451 twice: one mail on the third try on every row, each failed try logged with its number',
    async () => {
      const seen = await onRows(ROWS, (stage) =>
        failing(stage, 'temporary', 2, (s) => s.messages.length > 0),
      );
      for (const row of ROWS) {
        assert.equal(seen[row].state.messages.length, 1, row);
        assert.equal(seen[row].state.attempts, 3, row);
        assert.deepEqual(seen[row].failed, [], row);
      }
      for (const row of LEYYO_ROWS) {
        assert.deepEqual(
          jobFailures(seen[row].output),
          [
            {
              message: JOB_FAILED,
              attempt: 1,
              isFinal: false,
              name: 'leyyo.email.EmailUnavailableError',
            },
            {
              message: JOB_FAILED,
              attempt: 2,
              isFinal: false,
              name: 'leyyo.email.EmailUnavailableError',
            },
          ],
          row,
        );
        assert.match(seen[row].output, /Message failed: 451 4\.3\.0 Try again later/, row);
      }
      assert.match(
        seen.nest.output,
        /WARN \[OutboxRelay\] Retrying customer\.signed-up \S+ in \d+ms \(attempt 1 of 4 failed\): MailSmtpError: SMTP DATA failed with 451 4\.3\.0: Try again later/,
      );
      assert.match(seen.nest.output, /\(attempt 2 of 4 failed\)/);
      assert.doesNotMatch(seen.nest.output, /attempt 3 of 4 failed|Dead-lettered/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t609] the SMTP server answers 451 for good: four tries on every row, then the mail is in the list of failed mails; both sides log that the mail is given up',
    async () => {
      const seen = await onRows(ROWS, (stage) =>
        failing(stage, 'temporary', -1, (_, failed) => failed.length > 0),
      );
      for (const row of ROWS) {
        assert.equal(seen[row].state.messages.length, 0, row);
        assert.equal(seen[row].state.attempts, 4, row);
        assert.equal(seen[row].failed.length, 1, row);
        assert.equal(seen[row].failed[0]?.attempts, 4, row);
      }
      for (const row of LEYYO_ROWS) {
        assert.equal(seen[row].failed[0]?.reason, 'leyyo.email.EmailUnavailableError', row);
        // The line of the last try has a message of its own and `isFinal: true`.
        assert.deepEqual(
          jobFailures(seen[row].output),
          [1, 2, 3, 4].map((attempt) => ({
            message: attempt === 4 ? JOB_GIVEN_UP : JOB_FAILED,
            attempt,
            isFinal: attempt === 4,
            name: 'leyyo.email.EmailUnavailableError',
          })),
          row,
        );
      }
      assert.equal(seen.nest.failed[0]?.reason, 'exhausted');
      assert.equal(
        seen.nest.failed[0].lastError,
        'MailSmtpError: SMTP DATA failed with 451 4.3.0: Try again later (the message was refused after it was transmitted)',
      );
      assert.match(
        seen.nest.output,
        /WARN \[OutboxRelay\] Dead-lettered customer\.signed-up \S+ after 4 attempt\(s\) \(exhausted\)/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t610] the SMTP server refuses the address with 550: Leyyo tries four times, NestJS once (the handler of its documentation rethrows a permanent error)',
    async () => {
      const seen = await onRows(ROWS, (stage) =>
        failing(stage, 'refuse', -1, (_, failed) => failed.length > 0),
      );
      for (const row of LEYYO_ROWS) {
        assert.equal(seen[row].state.attempts, 4, row);
        assert.deepEqual(
          seen[row].failed.map((f) => [f.attempts, f.reason]),
          [[4, 'leyyo.email.EmailRejectedError']],
          row,
        );
        assert.match(seen[row].output, /550 5\.1\.1 No such user here/, row);
        assert.deepEqual(
          jobFailures(seen[row].output).map((f) => [f.message, f.attempt, f.isFinal, f.name]),
          [1, 2, 3, 4].map((n) => [
            n === 4 ? JOB_GIVEN_UP : JOB_FAILED,
            n,
            n === 4,
            'leyyo.email.EmailRejectedError',
          ]),
          row,
        );
      }
      assert.equal(seen.nest.state.attempts, 1);
      assert.deepEqual(
        seen.nest.failed.map((f) => [f.attempts, f.reason, f.lastError]),
        [
          [
            1,
            'rejected',
            'NonRetryableMessageError: SMTP RCPT TO failed with 550 5.1.1: No such user here (1 recipient(s) refused: ada.lovelace@example.com)',
          ],
        ],
      );
      assert.match(seen.nest.output, /Dead-lettered customer\.signed-up \S+ after 1 attempt/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t611] the web process is killed after its 201, before any worker ran: the mail is sent once by a worker started later, on every row',
    async () => {
      const seen = await onRows(ROWS, async (stage, row) => {
        const web = await stage.start(WORKER_OFF[row]);
        const reply = await signUp(web, ADA);
        await sleep(QUIET_MS);
        const quiet = await stage.fake.state();
        const webOutput = web.output;
        web.signal('SIGKILL');
        await web.exited();
        await stage.start();
        const state = await smtpState(stage.fake, (s) => s.messages.length > 0);
        return { reply, quiet, state, webOutput };
      });
      for (const row of ROWS) {
        assert.equal(seen[row].reply.status, 201, row);
        // The pod without a worker sent nothing and wrote no warning about the waiting mail.
        assert.equal(seen[row].quiet.attempts, 0, row);
        if (row !== 'nest') {
          assert.match(seen[row].webOutput, /workers held back until workers\.start/, row);
        }
        assert.doesNotMatch(seen[row].webOutput, /"level":"(warn|error)".*queue|WARN|ERROR/, row);
        assert.equal(seen[row].state.messages.length, 1, row);
        assert.equal(seen[row].state.attempts, 1, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t612] the worker is killed while it sends: another worker sends the mail, NestJS on its defaults, Leyyo with QUEUE_PGBOSS_HEARTBEAT_SECONDS=10',
    async () => {
      const seen = await onRows(['leyyo', 'nest'], async (stage, row) => {
        const env: Record<string, string> =
          row === 'leyyo' ? { QUEUE_PGBOSS_HEARTBEAT_SECONDS: '10' } : {};
        await stage.fake.plan('hang', 1);
        const first = await stage.start(env);
        await signUp(first, ADA);
        await smtpState(stage.fake, (s) => s.attempts > 0);
        first.signal('SIGKILL');
        await first.exited();
        const second = await stage.start(env);
        const state = await smtpState(stage.fake, (s) => s.messages.length > 0, 200_000);
        return { state, output: second.output };
      });
      for (const row of ['leyyo', 'nest'] as const) {
        assert.equal(seen[row].state.messages.length, 1, row);
        assert.equal(seen[row].state.attempts, 2, row);
      }
      // Neither process says that it took over a mail of a dead worker.
      assert.doesNotMatch(seen.leyyo.output, /"level":"(warn|error)".*queue/);
      assert.doesNotMatch(seen.nest.output, /WARN|ERROR/);
    },
    KILL_TIMEOUT_MS,
  );

  test(
    '[nvl-t613] the server takes the mail and drops the connection before its answer: two mails on every row; with one Message-ID on NestJS, with two on Leyyo',
    async () => {
      const seen = await onRows(ROWS, (stage) =>
        failing(stage, 'drop', 1, (s) => s.messages.length > 1),
      );
      for (const row of ROWS) {
        assert.equal(seen[row].state.messages.length, 2, row);
        assert.equal(seen[row].state.attempts, 2, row);
        assert.deepEqual(seen[row].failed, [], row);
      }
      const ids = (row: Row): string[] =>
        seen[row].state.messages.map((m) => readMail(m).messageId);
      for (const row of LEYYO_ROWS) {
        assert.notEqual(ids(row)[0], ids(row)[1], row);
      }
      assert.equal(ids('nest')[0], ids('nest')[1]);
      assert.match(ids('nest')[0] ?? '', /^<.+@velo\.example>$/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t614] a body whose email is no address is refused on every row before anything is saved or queued',
    async () => {
      const seen = await onRows(ROWS, async (stage) => {
        const app = await stage.start();
        const reply = await signUp(app, { email: 'nobody', name: 'Nobody', language: 'en' });
        await sleep(QUIET_MS);
        return { reply, state: await stage.fake.state() };
      });
      for (const row of LEYYO_ROWS) {
        assert.equal(seen[row].reply.status, 422, row);
        const body = seen[row].reply.body as { name: string; items: { message: string }[] };
        assert.equal(body.name, 'leyyo.core.ValidationError', row);
        assert.equal(body.items[0]?.message, 'Must be an email address', row);
      }
      assert.equal(seen.nest.reply.status, 400);
      assert.deepEqual((seen.nest.reply.body as { message: string[] }).message, [
        'email must be an email',
      ]);
      for (const row of ROWS) {
        assert.equal(seen[row].state.attempts, 0, row);
      }
      const { rows } = await pool.query('SELECT 1 FROM signup_email_customers WHERE name = $1', [
        'Nobody',
      ]);
      assert.equal(rows.length, 0);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t615] a wrong SMTP port: every row starts and answers 201; the mail ends in the list of failed mails after four tries',
    async () => {
      const port = await closedPort();
      const seen = await onRows(
        ROWS,
        async (stage) => {
          const app = await stage.start();
          const reply = await signUp(app, ADA);
          const failed = await until(
            async () =>
              (await app.send({ method: 'GET', path: '/mails/failed' })).body as FailedMail[],
            (f) => f.length > 0,
            MAIL_TIMEOUT_MS,
          );
          return { reply, failed, output: app.output };
        },
        port,
      );
      for (const row of ROWS) {
        assert.equal(seen[row].reply.status, 201, row);
        assert.equal(seen[row].failed[0]?.attempts, 4, `${row}\n${seen[row].output}`);
      }
      for (const row of LEYYO_ROWS) {
        assert.equal(seen[row].failed[0]?.reason, 'leyyo.email.EmailUnavailableError', row);
      }
      assert.equal(seen.nest.failed[0]?.reason, 'exhausted');
      assert.match(seen.nest.failed[0].lastError ?? '', /^MailConnectionError: /);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t616] Leyyo with i18n-locale and a worker that sets the stored language without asking the policy: the German customer gets no mail, a developer error is tried four times and then given up',
    async () => {
      const hans = { email: 'hans.meier@example.com', name: 'Hans', language: 'de' };
      const seen = await onRows(['leyyoSet'], async (stage) => {
        const app = await stage.start();
        const reply = await signUp(app, hans);
        const failed = await until(
          async () =>
            (await app.send({ method: 'GET', path: '/mails/failed' })).body as FailedMail[],
          (f) => f.length > 0,
          MAIL_TIMEOUT_MS,
        );
        return { reply, failed, state: await stage.fake.state(), output: app.output };
      });
      const { reply, failed, state, output } = seen.leyyoSet;
      assert.equal(reply.status, 201);
      assert.equal(state.attempts, 0);
      assert.deepEqual(
        failed.map((f) => [f.attempts, f.reason]),
        [[4, 'leyyo.core.DeveloperError']],
      );
      assert.deepEqual(
        jobFailures(output).map((f) => [f.message, f.attempt, f.isFinal, f.name]),
        [1, 2, 3, 4].map((n) => [
          n === 4 ? JOB_GIVEN_UP : JOB_FAILED,
          n,
          n === 4,
          'leyyo.core.DeveloperError',
        ]),
      );
      assert.match(output, /"code":"leyyo\.core\.language\.invalid"/);
      assert.match(output, /Not a language the service accepts: de/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t617] the mail cannot be added at sign-up. The port of the queue is closed: Leyyo with the outbox answers 201, keeps the job with the customer and mails once a process reaches the queue; Leyyo adding the job directly answers 503 leyyo.core.ServiceUnavailableError, has saved the customer and never mails. The outbox table is gone: Leyyo and NestJS answer 500 and have saved nothing',
    async () => {
      const schemaOf = (row: Row): string =>
        `signup_email_${run}_${String(scenario)}_${row.toLowerCase()}`;
      const isSaved = async (email: string): Promise<number> =>
        (await pool.query('SELECT 1 FROM signup_email_customers WHERE email = $1', [email])).rows
          .length;
      const outboxOf = async (row: Row): Promise<unknown[]> =>
        (
          await pool.query<Record<string, unknown>>(
            `SELECT queue, attempts, parked_at FROM "${schemaOf(row)}".leyyo_queue_outbox`,
          )
        ).rows;

      // The queue cannot be reached; the SQL database of the customers can.
      const down = await onRows(['leyyo', 'leyyoLocale', 'leyyoDirect'], async (stage, row) => {
        const hasOutbox = row !== 'leyyoDirect';
        const web = await stage.start({ QUEUE_LISTENERS: 'off', QUEUE_PGBOSS_PORT: '1' });
        const email = `${row.toLowerCase()}.unqueued@example.com`;
        const reply = await signUp(web, { email, name: 'Ada', language: 'en' });
        const saved = await isSaved(email);
        await sleep(QUIET_MS);
        const waiting = hasOutbox ? await outboxOf(row) : [];
        const quiet = await stage.fake.state();
        const output = web.output;
        // A process of the same application that reaches the queue.
        await stage.start();
        if (!hasOutbox) {
          await sleep(2 * QUIET_MS);
        }
        const state = hasOutbox
          ? await smtpState(stage.fake, (s) => s.messages.length > 0)
          : await stage.fake.state();
        const left = hasOutbox ? await outboxOf(row) : [];
        return { reply, saved, waiting, quiet, output, state, left };
      });
      for (const row of LEYYO_ROWS) {
        const { reply, saved, waiting, quiet, output, state, left } = down[row];
        assert.equal(reply.status, 201, `${row}\n${output}`);
        assert.equal(saved, 1, row);
        assert.deepEqual(
          waiting,
          [{ queue: 'customers.send-welcome', attempts: 0, parked_at: null }],
          row,
        );
        assert.equal(quiet.attempts, 0, row);
        const lines = logLines(output);
        const rounds = lines.filter((l) => l['logger'] === 'leyyo.queue.QueueOutbox');
        assert.ok(rounds.length > 0, row);
        for (const line of rounds) {
          assert.equal(line['level'], 'warn', row);
          assert.equal(line['message'], 'outbox round failed', row);
          assert.equal(
            (line['error'] as { name: string }).name,
            'leyyo.queue.QueueUnavailableError',
            row,
          );
        }
        assert.equal(lines.filter((l) => l['level'] === 'error').length, 0, `${row}\n${output}`);
        assert.equal(state.messages.length, 1, row);
        assert.equal(state.attempts, 1, row);
        assert.deepEqual(left, [], row);
      }
      {
        const { reply, saved, quiet, output, state } = down.leyyoDirect;
        assert.equal(reply.status, 503, output);
        assert.equal((reply.body as { name: string }).name, 'leyyo.core.ServiceUnavailableError');
        assert.equal(saved, 1);
        // The log names the queue, with the SQL error of its PostgreSQL connection as the cause.
        assert.match(
          output,
          /"message":"handler failed","fields":\{"context":"http","target":"DirectCustomersController\.add","status":503\},"error":\{"name":"leyyo\.queue\.QueueUnavailableError","group":"connection","message":"Queue connection main is unavailable \(connect\)"/,
        );
        assert.match(
          output,
          /"causes":\[\{"name":"leyyo\.sql\.SqlUnavailableError","message":"SQL database main is unavailable \(connect\)"/,
        );
        assert.equal(quiet.attempts, 0);
        assert.equal(state.attempts, 0);
      }

      // The table the job is written to with the customer is dropped after the start.
      const gone = await onRows(ROWS, async (stage, row) => {
        const app = await stage.start();
        if (row === 'nest') {
          await pool.query(`DROP TABLE "${schemaOf(row)}".messages CASCADE`);
        } else {
          await pool.query(`DROP TABLE "${schemaOf(row)}".leyyo_queue_outbox`);
        }
        const email = `${row.toLowerCase()}.unwritten@example.com`;
        const reply = await signUp(app, { email, name: 'Ada', language: 'en' });
        const saved = await isSaved(email);
        await sleep(QUIET_MS);
        return { reply, saved, state: await stage.fake.state(), output: app.output };
      });
      for (const row of LEYYO_ROWS) {
        assert.equal(gone[row].reply.status, 500, `${row}\n${gone[row].output}`);
        assert.equal(
          (gone[row].reply.body as { name: string }).name,
          'leyyo.core.InternalError',
          row,
        );
        assert.match(
          gone[row].output,
          /"target":"CustomersController\.add","status":500\},"error":\{"name":"leyyo\.sql\.SqlQueryError"/,
          row,
        );
      }
      assert.equal(gone.nest.reply.status, 500, gone.nest.output);
      for (const row of ROWS) {
        assert.equal(gone[row].saved, 0, row);
        assert.equal(gone[row].state.attempts, 0, row);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
