// An e-mail after sign-up (nvl-47), on a real PostgreSQL (`ly-postgres`, `SQL_POSTGRES_*`; skipped
// without it) and a fake SMTP server of the suite. `POST /customers` answers at once; a welcome
// e-mail is rendered from a template in the customer's language, kept in PostgreSQL and sent by a
// worker, tried again when the server fails and given up after the limit. Leyyo: `@leyyo/queue`
// on pg-boss, the job written in the transaction of the customer into `@leyyo/outbox` on
// `@leyyo/outbox-sql` (since `@leyyo/queue` 2.0.69), `@leyyo/template-mustache`,
// `@leyyo/common-i18n` and `@leyyo/email-smtp`, without and with `@leyyo/i18n-locale`. NestJS: `@nestjs/outbox`, `@nestjs/mail` and `@nestjs/i18n`, as
// its Mail chapter sets them up. Every test runs in schemas of its own.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { execFile } from 'node:child_process';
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
type Row = 'leyyo' | 'leyyoLocale' | 'leyyoSet' | 'leyyoDirect' | 'leyyoMemory' | 'nest';

const ENTRIES: Readonly<Record<Row, readonly [Framework, string]>> = {
  leyyo: ['leyyo', 'main'],
  leyyoLocale: ['leyyo', 'locale.main'],
  leyyoSet: ['leyyo', 'set.main'],
  leyyoDirect: ['leyyo', 'direct.main'],
  leyyoMemory: ['leyyo', 'memory.main'],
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
const DROPPED = 'a job whose event was finished or runs in another job is dropped';

const WORKER_OFF: Readonly<Record<Row, Readonly<Record<string, string>>>> = {
  leyyo: { QUEUE_LISTENERS: 'off' },
  leyyoLocale: { QUEUE_LISTENERS: 'off' },
  leyyoSet: { QUEUE_LISTENERS: 'off' },
  leyyoDirect: { QUEUE_LISTENERS: 'off' },
  leyyoMemory: { QUEUE_LISTENERS: 'off' },
  nest: { OUTBOX_RELAY: 'off' },
};

/** The rows that attach an outbox in the SQL database (`OutboxSql` of `@leyyo/outbox-sql`). */
const HAS_OUTBOX: Readonly<Record<Row, boolean>> = {
  leyyo: true,
  leyyoLocale: true,
  leyyoSet: true,
  leyyoDirect: false,
  leyyoMemory: false,
  nest: false,
};

const ZOFIA = { email: 'zofia.wojcik@example.com', name: 'Zofia', language: 'tr' };
const ADA = { email: 'ada.lovelace@example.com', name: 'Ada', language: 'en' };

/** A failed mail as `GET /mails/failed` of a row answers it. */
interface FailedMail {
  readonly id: string;
  readonly attempts: number;
  /** Leyyo: the name of the error's class, missing for a job an error ended at its first try. */
  readonly reason?: string;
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
        // The outbox is the table `leyyo_outbox` of the SQL connection, without a schema; pg reads
        // PGOPTIONS, so every row of every scenario has the table in its own.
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
 * Waits until a Leyyo row has made the outbox table. In `test` the start makes it, before the
 * server listens since `@leyyo/outbox` 2.0.6; up to 2.0.5 a sign-up in between failed with 500 (see
 * the README, finding 11), so the wait is kept for an older lock.
 */
const outboxTable = async (schema: string): Promise<void> => {
  await until(
    async () =>
      (
        await pool.query<{ name: string | null }>('SELECT to_regclass($1) AS name', [
          `${schema}.leyyo_outbox`,
        ])
      ).rows[0]?.name ?? null,
    (name) => name !== null,
    MAIL_TIMEOUT_MS,
  );
};

/** What a scenario holds for a row: how to start its application, and its SMTP server. */
interface Stage {
  readonly fake: FakeSmtp;
  /** The schema of the row in this scenario: the queue's, and the outbox table's. */
  readonly schema: string;
  /**
   * Starts a process of the row's application; `env` adds to the row's own. A row with an outbox
   * waits for its table, unless `hasTable` says the scenario runs without one.
   */
  start(env?: Readonly<Record<string, string>>, hasTable?: boolean): Promise<ShopApp>;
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
          schema,
          start: async (extra = {}, hasTable = true) => {
            const app = await apps.start(ENTRIES[row][0], ENTRIES[row][1], { ...env, ...extra });
            started.push(app);
            if (HAS_OUTBOX[row] && hasTable) {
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

/** What `@leyyo/template` 2.0.18 and later log for a `{{#t}}` text the call's language lacks. */
const TEXT_MISSING = 'a text is missing in the language of the call';
const WELCOME_ROOT = 'velo.shop.WelcomeMail';

/**
 * The lines at `warn` and above of a Leyyo process that name one of the words, each read on its
 * own (a word in another line never counts): the logger, the level, the message and the fields.
 */
const warningsNaming = (output: string, words: readonly string[]): unknown[] =>
  output
    .split('\n')
    .filter(
      (line) =>
        line.startsWith('{') &&
        /"level":"(warn|error|fatal)"/.test(line) &&
        words.some((w) => line.includes(w)),
    )
    .map((line) => {
      const l = JSON.parse(line) as Record<string, unknown>;
      return [l['logger'], l['level'], l['message'], l['fields']];
    });

/** The warning of the template for a text of the welcome mail that `language` lacks. */
const textMissing = (key: string, language: string, shownIn?: string): unknown[] => [
  'leyyo.common-i18n.Texts',
  'warn',
  TEXT_MISSING,
  {
    root: WELCOME_ROOT,
    key,
    language,
    ...(shownIn === undefined ? {} : { shownIn }),
    hint: shownIn === undefined ? 'The key itself is shown.' : `The ${shownIn} text is shown.`,
    fix: `Add "${key}" under "${WELCOME_ROOT}" to src/assets/i18n/${language}.json (or to the text server).`,
  },
];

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
    const [leyyo, leyyoLocale, leyyoSet, leyyoDirect, leyyoMemory, nest] = await Promise.all([
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
      FakeSmtp.start(),
    ]);
    fakes = { leyyo, leyyoLocale, leyyoSet, leyyoDirect, leyyoMemory, nest };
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
    '[nvl-t605] a text the Turkish file lacks: every row mails the English text (plain Leyyo since @leyyo/common-i18n 2.0.63, the key before), warns once and names the text and the language',
    async () => {
      const seen = await onRows(ROWS, (stage) => mailOf(stage, ZOFIA));
      // Since `@leyyo/common-i18n` 2.0.63 `texts.show` gives the default language's text before
      // the key (nvl-1043); up to 2.0.62 the plain row mailed `<p>footer</p>`.
      for (const row of ['leyyo', 'leyyoLocale', 'nest'] as const) {
        assert.match(seen[row].mail.html, /<p>Ride safe\.<\/p>$/, row);
      }
      // Since `@leyyo/template` 2.0.18; up to 2.0.17 neither Leyyo row logged a line.
      assert.deepEqual(warningsNaming(seen.leyyo.output, ['footer', '"tr"']), [
        textMissing('footer', 'tr', 'en'),
      ]);
      assert.deepEqual(warningsNaming(seen.leyyoLocale.output, ['footer', '"tr"']), [
        textMissing('footer', 'tr', 'en'),
      ]);
      assert.match(
        seen.nest.output,
        /WARN \[I18nService\] Missing translation "mail\.footer" for locale "tr"; using "en"/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t606] a German customer, a language without texts: every row mails the English mail (plain Leyyo since @leyyo/common-i18n 2.0.63, the keys before); plain Leyyo warns once for each of the four texts, the two other rows log nothing',
    async () => {
      const hans = { email: 'hans.meier@example.com', name: 'Hans', language: 'de' };
      const seen = await onRows(ROWS, (stage) => mailOf(stage, hans));
      // Since `@leyyo/common-i18n` 2.0.63 (nvl-1043) the plain row mails the default language too;
      // up to 2.0.62 it mailed the keys (`<h1>greeting</h1>`) and the worker's own subject.
      for (const row of ['leyyo', 'leyyoLocale', 'nest'] as const) {
        assert.equal(seen[row].mail.subject, 'Welcome to Velo, Hans', row);
        assert.match(seen[row].mail.html, /^<h1>Hello Hans!<\/h1>/, row);
      }
      // The plain row warns once per text, the subject included (`texts.show` in the worker since
      // 2026-12-26, `texts.find` with a subject of its own before).
      const words = ['subject', 'greeting', 'body', 'footer', '"de"'];
      assert.deepEqual(
        warningsNaming(seen.leyyo.output, words),
        ['greeting', 'body', 'footer', 'subject'].map((key) => textMissing(key, 'de', 'en')),
      );
      assert.deepEqual(warningsNaming(seen.leyyoLocale.output, words), []);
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
    '[nvl-t610] the SMTP server refuses the address with 550: one try on every row, then the mail is in the list of failed mails; Leyyo by the client status of its error class (since @leyyo/queue 2.0.72) and with the class as the reason in its list (since @leyyo/queue-pgboss 2.0.45), NestJS by the handler of its documentation, which rethrows a permanent error',
    async () => {
      const seen = await onRows(ROWS, async (stage) => {
        const first = await failing(stage, 'refuse', -1, (_, failed) => failed.length > 0);
        // A second try would follow a second later, on both sides.
        await sleep(QUIET_MS);
        return { ...first, state: await stage.fake.state() };
      });
      for (const row of LEYYO_ROWS) {
        assert.equal(seen[row].state.attempts, 1, row);
        assert.deepEqual(
          seen[row].failed.map((f) => [f.attempts, f.reason]),
          [[1, 'leyyo.email.EmailRejectedError']],
          `${row} ${JSON.stringify(seen[row].failed)}`,
        );
        // The list of the queue keeps the reason of a job that an error ended at once, as after
        // four tries (nvl-t609), since `@leyyo/queue-pgboss` 2.0.45; 2.0.44 kept none.
        assert.match(seen[row].output, /550 5\.1\.1 No such user here/, row);
        // The first try is the last: up to `@leyyo/queue` 2.0.71 the error was tried four times.
        assert.deepEqual(
          jobFailures(seen[row].output).map((f) => [f.message, f.attempt, f.isFinal, f.name]),
          [[JOB_GIVEN_UP, 1, true, 'leyyo.email.EmailRejectedError']],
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
    '[nvl-t617] the mail cannot be added at sign-up. The port of the queue is closed: Leyyo with the outbox answers 201, keeps the job with the customer in leyyo_outbox and mails once a process reaches the queue; Leyyo adding the job directly answers 503 leyyo.core.ServiceUnavailableError, has saved the customer and never mails. The outbox table is gone: Leyyo and NestJS answer 500 and have saved nothing',
    async () => {
      const schemaOf = (row: Row): string =>
        `signup_email_${run}_${String(scenario)}_${row.toLowerCase()}`;
      const isSaved = async (email: string): Promise<number> =>
        (await pool.query('SELECT 1 FROM signup_email_customers WHERE email = $1', [email])).rows
          .length;
      const outboxOf = async (row: Row): Promise<unknown[]> =>
        (
          await pool.query<Record<string, unknown>>(
            `SELECT outbox, target, connection, destination, attempts, parked_at FROM "${schemaOf(row)}".leyyo_outbox`,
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
          [
            {
              outbox: 'main',
              target: 'queue',
              connection: 'main',
              destination: 'customers.send-welcome',
              attempts: 0,
              parked_at: null,
            },
          ],
          row,
        );
        assert.equal(quiet.attempts, 0, row);
        const lines = logLines(output);
        const rounds = lines.filter((l) => l['logger'] === 'leyyo.outbox.OutboxRelay');
        assert.ok(rounds.length > 0, row);
        for (const line of rounds) {
          assert.equal(line['level'], 'warn', row);
          // The wording of @leyyo/outbox since the relay tells an unavailable target apart: its
          // messages wait uncounted (before: `outbox round failed`).
          assert.equal(
            line['message'],
            'an outbox target is unavailable; its messages wait uncounted',
            row,
          );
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
          await pool.query(`DROP TABLE "${schemaOf(row)}".leyyo_outbox`);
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

  test(
    '[nvl-t618] how long after the 201 the mail reaches the SMTP server: every row within a quarter of a second for nine of ten sign-ups, Leyyo with the outbox too, whose relay the commit wakes (since @leyyo/outbox 2.0.7; before, up to its interval of one second); the job of the Leyyo outbox carries its outbox id as the event-id header',
    async () => {
      const rows: readonly Row[] = ['leyyo', 'leyyoDirect', 'nest'];
      const SIGN_UPS = 10;
      const seen = await onRows(rows, async (stage, row) => {
        const app = await stage.start();
        const waits: number[] = [];
        for (let n = 0; n < SIGN_UPS; n++) {
          // Not in step with the relay's interval of one second, the fallback of its wake.
          await sleep(137 * (n + 1));
          const before = (await stage.fake.state()).attempts;
          const email = `relay${String(n)}.${row.toLowerCase()}@example.com`;
          const reply = await signUp(app, { email, name: 'Ada', language: 'en' });
          assert.equal(reply.status, 201, row);
          const answeredAt = performance.now();
          while ((await stage.fake.state()).attempts === before) {
            await sleep(5);
          }
          waits.push(Math.round(performance.now() - answeredAt));
        }
        const eventIds =
          row === 'nest'
            ? []
            : (
                await pool.query<{ id: string | null }>(
                  `SELECT data->'h'->>'event-id' AS id FROM "${stage.schema}".job`,
                )
              ).rows.map((r) => r.id);
        return { waits: waits.toSorted((a, b) => a - b), eventIds };
      });
      const said = JSON.stringify(Object.fromEntries(rows.map((row) => [row, seen[row].waits])));
      // The relay is woken by the commit (since `@leyyo/outbox` 2.0.7), so no row waits for an
      // interval: a relay that only polled every second would keep half of ten sign-ups above
      // 500 ms. Nine of ten on every row within a quarter of a second; the tenth (the first sign-up
      // of a process, or a busy machine) has the loose bound it had.
      for (const row of rows) {
        assert.ok((seen[row].waits[SIGN_UPS - 2] ?? Infinity) < 250, said);
        assert.ok((seen[row].waits.at(-1) ?? Infinity) < 3_000, said);
      }
      assert.equal(seen.leyyo.eventIds.length, SIGN_UPS);
      assert.equal(new Set(seen.leyyo.eventIds).size, SIGN_UPS);
      for (const id of seen.leyyo.eventIds) {
        assert.match(id ?? '', /^[0-9a-f-]{36}$/);
      }
      assert.deepEqual(
        seen.leyyoDirect.eventIds,
        Array.from({ length: SIGN_UPS }, () => null),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t619] Leyyo, the relay dies after it added the job and before it deleted the outbox row: the next relay adds the job again when the lease of 60 seconds ends; both jobs carry one event-id, and the worker drops the second by it (since @leyyo/queue 2.0.73): one mail, the copy logged at info as dropped and never run',
    async () => {
      const seen = await onRows(['leyyo'], async (stage) => {
        const table = `"${stage.schema}".leyyo_outbox`;
        const first = await stage.start();
        // The delete after the add fails, as if the database were gone at that moment.
        await pool.query(
          `CREATE FUNCTION "${stage.schema}".hold() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'held by the suite'; END $$`,
        );
        await pool.query(
          `CREATE TRIGGER hold BEFORE DELETE ON ${table} FOR EACH ROW EXECUTE FUNCTION "${stage.schema}".hold()`,
        );
        const reply = await signUp(first, ADA);
        await smtpState(stage.fake, (s) => s.messages.length > 0);
        await until(
          () => Promise.resolve(first.output),
          (o) => o.includes('outbox round failed'),
          MAIL_TIMEOUT_MS,
        );
        const held = (
          await pool.query<{ id: string; claimed_by: string | null }>(
            `SELECT id, claimed_by FROM ${table}`,
          )
        ).rows;
        const firstOutput = first.output;
        first.signal('SIGKILL');
        await first.exited();
        await pool.query(`DROP TRIGGER hold ON ${table}`);
        const killedAt = performance.now();
        const second = await stage.start();
        // The second relay takes the row when the claim of the dead one ends, adds the job again
        // and deletes the row; the worker takes the copy and drops it.
        const left = await until(
          async () => (await pool.query<{ id: string }>(`SELECT id FROM ${table}`)).rows,
          (r) => r.length === 0,
          150_000,
        );
        const waitedMs = performance.now() - killedAt;
        await until(
          () => Promise.resolve(second.output),
          (o) => o.includes(DROPPED),
          MAIL_TIMEOUT_MS,
        );
        await sleep(QUIET_MS);
        const state = await stage.fake.state();
        const jobs = (
          await pool.query<{ id: string; event: string | null; state: string }>(
            `SELECT id, data->'h'->>'event-id' AS event, state FROM "${stage.schema}".job ORDER BY created_on`,
          )
        ).rows;
        const events = (
          await pool.query<{
            queue: string;
            event_id: string;
            holder: string | null;
            expires_at: Date;
          }>(`SELECT queue, event_id, holder, expires_at FROM "${stage.schema}".leyyo_event`)
        ).rows;
        return {
          reply,
          held,
          firstOutput,
          secondOutput: second.output,
          state,
          waitedMs,
          left,
          jobs,
          events,
        };
      });
      const { reply, held, firstOutput, secondOutput, state, waitedMs, left, jobs, events } =
        seen.leyyo;
      assert.equal(reply.status, 201);
      assert.equal(held.length, 1);
      assert.notEqual(held[0]?.claimed_by, null);
      const failedRounds = logLines(firstOutput).filter(
        (l) => l['logger'] === 'leyyo.outbox.OutboxRelay',
      );
      assert.ok(failedRounds.length > 0);
      assert.equal(failedRounds[0]?.['level'], 'warn');
      assert.equal(failedRounds[0]['message'], 'outbox round failed');
      // The second add: after the lease of the dead relay (`leaseMs`, 60 seconds), not before.
      assert.ok(waitedMs > 30_000, String(waitedMs));
      assert.deepEqual(left, []);
      // Two jobs of one event reached the queue, and both ended as completed.
      assert.equal(jobs.length, 2);
      assert.notEqual(jobs[0]?.id, jobs[1]?.id);
      assert.deepEqual(
        jobs.map((j) => [j.event, j.state]),
        [
          [held[0]?.id, 'completed'],
          [held[0]?.id, 'completed'],
        ],
      );
      // The worker ran the first only: one mail, one SMTP conversation.
      assert.equal(state.messages.length, 1);
      assert.equal(state.attempts, 1);
      // The copy is one line at `info` that names the second job and the event; no try, no warning.
      const second = logLines(secondOutput);
      const dropped = second.filter((l) => l['message'] === DROPPED);
      assert.deepEqual(
        dropped.map((l) => [l['level'], l['logger'], l['fields']]),
        [
          [
            'info',
            'leyyo.queue.QueueBase',
            {
              driver: 'pgboss',
              queue: 'customers.send-welcome',
              jobId: jobs[1]?.id,
              eventId: held[0]?.id,
            },
          ],
        ],
      );
      // Besides the advice of a plain-array list at the start (`leyyo.server.route.output.list`,
      // since `@leyyo/server` of 2026-12-24), the second process logs nothing above info.
      assert.deepEqual(
        second
          .filter((l) => l['level'] !== 'info')
          .filter(
            (l) =>
              (l['error'] as { code?: string } | undefined)?.code !==
              'leyyo.server.route.output.list',
          )
          .map((l) => l['message']),
        [],
        secondOutput,
      );
      // What it is dropped by: the event's row in the table `leyyo_event` of the queue's schema,
      // finished (no holder) and kept for the window of 24 hours (`eventWindowMs`).
      assert.equal(events.length, 1);
      assert.equal(events[0]?.queue, 'customers.send-welcome');
      assert.equal(events[0].event_id, held[0]?.id);
      assert.equal(events[0].holder, null);
      const keptMs = events[0].expires_at.getTime() - Date.now();
      assert.ok(keptMs > 23 * 3_600_000 && keptMs < 24 * 3_600_000, String(keptMs));
    },
    KILL_TIMEOUT_MS,
  );

  test(
    '[nvl-t620] production and no outbox table yet: no row starts and each names its command. Leyyo (since @leyyo/outbox 2.0.5) logs `application start failed` with the developer error leyyo.outbox.missing-table and starts after `leyyo run core.schema` made the table, then 201 and the mail; NestJS names its migrate command',
    async () => {
      const PRODUCTION = { DEPLOY_ENV: 'production', NODE_ENV: 'production' };
      const leyyo = await onRows(['leyyo'], async (stage, row) => {
        const email = 'leyyo.production@example.com';
        // Up to `@leyyo/outbox` 2.0.5 the server listened a few milliseconds before the start
        // failed, so the suite could see the port open; either way the process is gone and its
        // output is what is read.
        let output: string;
        let exit: { code: number | null; signal: string | null } | undefined;
        try {
          const app = await stage.start(PRODUCTION, false);
          exit = await Promise.race([app.exited(), sleep(QUIET_MS).then(() => undefined)]);
          output = app.output;
        } catch (e) {
          output = String(e);
        }
        // The deploy step of the README of `@leyyo/core`, with the environment of the application.
        const task = await new Promise<{ code: number; stdout: string }>((resolve) => {
          execFile(
            'npx',
            ['leyyo', 'run', 'core.schema', '-w', '@leyyo/nest-vs-leyyo-signup-email-leyyo'],
            {
              cwd: apps.folderOf('leyyo'),
              env: { ...process.env, ...envOf(row, stage.schema, stage.fake.port), ...PRODUCTION },
            },
            (error, stdout) => {
              resolve({ code: typeof error?.code === 'number' ? error.code : 0, stdout });
            },
          );
        });
        await outboxTable(stage.schema);
        const app = await stage.start(PRODUCTION);
        const again = await signUp(app, { email, name: 'Ada', language: 'en' });
        const state = await smtpState(stage.fake, (s) => s.messages.length > 0);
        return { output, exit, task, again, state, started: app.output };
      });
      {
        const { output, exit, task, again, state, started } = leyyo.leyyo;
        // Seen as a process that never listened, or as one that listened and then left with 1.
        assert.ok(
          output.startsWith('Error: leyyo main did not start:') || exit?.code === 1,
          output,
        );
        const lines = logLines(output);
        const messages = lines.map((l) => l['message']);
        assert.ok(!messages.includes('outbox started'), output);
        assert.ok(!messages.includes('application started'), output);
        const failures = lines.filter((l) => l['level'] === 'error' || l['level'] === 'fatal');
        assert.deepEqual(
          failures.map((l) => [l['level'], l['logger'], l['message']]),
          [['error', 'leyyo.core.Lifecycle', 'application start failed']],
          output,
        );
        const error = failures[0]?.['error'] as {
          name: string;
          code: string;
          message: string;
          params: Record<string, string>;
        };
        assert.equal(error.name, 'leyyo.core.DeveloperError');
        assert.equal(error.code, 'leyyo.outbox.missing-table');
        assert.equal(
          error.message,
          'The table of the outbox main is missing or outdated in its store sql:main',
        );
        assert.deepEqual(error.params, {
          outbox: 'main',
          store: 'sql:main',
          hint: 'The outbox table is made by the schema command, never on connect; without it every write of the outbox fails and the relay fails every round.',
          fix: 'Run leyyo run core.schema (its step outbox) against this database before starting the service, or set SCHEMA_ON_START=true (development and tests make it by default).',
        });
        // The outbox is asked for its table before the port opens, since `@leyyo/outbox` 2.0.6.
        assert.ok(!messages.includes('http server listening'), output);
        assert.equal(task.code, 0, task.stdout);
        assert.match(task.stdout, /outbox: ensured/);
        const startedMessages = logLines(started).map((l) => l['message']);
        assert.ok(startedMessages.includes('outbox started'), started);
        assert.ok(startedMessages.includes('application started'), started);
        assert.equal(again.status, 201, started);
        assert.equal(state.messages.length, 1);
      }

      const nest = await onRows(['nest'], async (stage) => {
        try {
          await stage.start(PRODUCTION);
          return 'started';
        } catch (e) {
          return String(e);
        }
      });
      assert.match(nest.nest, /nest main did not start/);
      assert.match(
        nest.nest,
        /OutboxSchemaError: PostgresOutboxStore: schema "signup_email_\w+_nest" is at version 0, and this version of @nestjs\/outbox needs version 1\. Apply its migrations: set `migrate: true` to apply them at startup, run `npx @nestjs\/outbox migrate --url <database url> --schema signup_email_\w+_nest`/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t621] Leyyo with the line of the outbox forgotten and the job still added with { tx }: in test 201 and the mail, the job kept in memory with the developer warning leyyo.outbox.memory; in production the process starts and every sign-up answers 500 (leyyo.outbox.memory-refused in the log), nothing saved',
    async () => {
      const seen = await onRows(['leyyoMemory'], async (stage) => {
        const app = await stage.start();
        const reply = await signUp(app, ADA);
        const state = await smtpState(stage.fake, (s) => s.messages.length > 0);
        const output = app.output;
        await app.stop();
        const table = (
          await pool.query<{ name: string | null }>('SELECT to_regclass($1) AS name', [
            `${stage.schema}.leyyo_outbox`,
          ])
        ).rows[0]?.name;
        const email = 'memory.production@example.com';
        const production = await stage.start({ DEPLOY_ENV: 'production' });
        const refused = await signUp(production, { email, name: 'Ada', language: 'en' });
        const saved = (
          await pool.query('SELECT 1 FROM signup_email_customers WHERE email = $1', [email])
        ).rows.length;
        await sleep(QUIET_MS);
        return {
          reply,
          state,
          output,
          table,
          refused,
          saved,
          productionOutput: production.output,
          productionState: await stage.fake.state(),
        };
      });
      const d = seen.leyyoMemory;
      assert.equal(d.reply.status, 201, d.output);
      assert.equal(d.state.messages.length, 1);
      assert.equal(d.table, null);
      const warnings = logLines(d.output)
        .filter((l) => l['logger'] === 'leyyo.core.DeveloperWarning')
        .map((l) => l['error'] as { code: string; message: string; params: { fix: string } })
        .filter((e) => e.code === 'leyyo.outbox.memory');
      assert.equal(warnings.length, 1, d.output);
      assert.equal(warnings[0]?.message, 'The outbox main keeps its messages in memory');
      assert.equal(
        warnings[0].params.fix,
        "Attach a store: OutboxSql.create('main').configure({ sql: 'main' }).attach() of @leyyo/outbox-sql.",
      );
      assert.ok(
        logLines(d.productionOutput).some((l) => l['message'] === 'application started'),
        d.productionOutput,
      );
      assert.equal(d.refused.status, 500, d.productionOutput);
      assert.equal((d.refused.body as { name: string }).name, 'leyyo.core.InternalError');
      assert.match(
        d.productionOutput,
        /"target":"CustomersController\.add","status":500\},"error":\{"name":"leyyo\.core\.DeveloperError","code":"leyyo\.outbox\.memory-refused"/,
      );
      assert.equal(d.saved, 0);
      assert.equal(d.productionState.attempts, 1);
    },
    TEST_TIMEOUT_MS,
  );
});
