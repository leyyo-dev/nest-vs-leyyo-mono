// A unique conflict (nvl-23): a customer whose email, phone or card number of a shop is taken, on
// a real PostgreSQL (`NVL_CONFLICT_PG_*`; every test is skipped without it). Seven rows write to
// one table, `nvl_conflict.customers`, which the suite creates and drops: Leyyo with `@leyyo/sql`
// and no code for the conflict, with the catch its README tells a service to write, and with one
// `pipeline.mapError`; NestJS on TypeORM and on Prisma, each without and with an exception filter.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import pg from 'pg';
import type { Framework, ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

/** A row of the result tables: one built application. */
type Row = 'plain' | 'named' | 'mapped' | 'typeorm' | 'typeormFilter' | 'prisma' | 'prismaFilter';

const ENTRIES: Readonly<Record<Row, readonly [Framework, string]>> = {
  plain: ['leyyo', 'main'],
  named: ['leyyo', 'named.main'],
  mapped: ['leyyo', 'mapped.main'],
  typeorm: ['nest', 'main'],
  typeormFilter: ['nest', 'typeorm-filter.main'],
  prisma: ['nest', 'prisma.main'],
  prismaFilter: ['nest', 'prisma-filter.main'],
};
const ROWS = Object.keys(ENTRIES) as Row[];
/** The rows that answer with the field of the key. */
const NAMING: readonly Row[] = ['named', 'mapped', 'typeormFilter', 'prismaFilter'];
/** The rows of NestJS without a filter. */
const UNHANDLED: readonly Row[] = ['typeorm', 'prisma'];

const HOST = process.env['NVL_CONFLICT_PG_HOST'];
const DATABASE = {
  host: HOST ?? '',
  port: process.env['NVL_CONFLICT_PG_PORT'] ?? '5432',
  user: process.env['NVL_CONFLICT_PG_USER'] ?? '',
  password: process.env['NVL_CONFLICT_PG_PASSWORD'] ?? '',
  database: process.env['NVL_CONFLICT_PG_DATABASE'] ?? '',
};
/** The connection as each side reads it: `SQL_POSTGRES_*` (Leyyo), `DATABASE_*` (the NestJS rows). */
const APP_ENV: Readonly<Record<string, string>> = {
  SQL_POSTGRES_HOST: DATABASE.host,
  SQL_POSTGRES_PORT: DATABASE.port,
  SQL_POSTGRES_USER: DATABASE.user,
  SQL_POSTGRES_PASSWORD: DATABASE.password,
  SQL_POSTGRES_DATABASE: DATABASE.database,
  DATABASE_HOST: DATABASE.host,
  DATABASE_PORT: DATABASE.port,
  DATABASE_USER: DATABASE.user,
  DATABASE_PASSWORD: DATABASE.password,
  DATABASE_NAME: DATABASE.database,
};

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;
/** How many requests with one email go out at once. */
const AT_ONCE = 8;

const SCHEMA = `
  CREATE TABLE nvl_conflict.customers (
    id serial PRIMARY KEY,
    email text NOT NULL,
    phone text NOT NULL,
    shop text NOT NULL,
    card_no text NOT NULL,
    CONSTRAINT uq_customers_email UNIQUE (email),
    CONSTRAINT uq_customers_phone UNIQUE (phone),
    CONSTRAINT uq_customers_shop_card UNIQUE (shop, card_no)
  )`;

/** What a `POST /customers` carries. */
interface NewCustomer {
  readonly email: string;
  readonly phone: string;
  readonly shop: string;
  readonly cardNo: string;
}

let pool: pg.Pool;
let running = {} as Record<Row, ShopApp>;
let statements: ShopApp;
let sequence = 0;

/** A customer nobody stored yet: its email, phone and card number are new. */
const fresh = (row: Row): NewCustomer => {
  sequence += 1;
  const n = String(sequence).padStart(4, '0');
  return {
    email: `${row.toLowerCase()}.${n}@velo.example`,
    phone: `+90532555${n}`,
    shop: 'north',
    cardNo: `card-${n}`,
  };
};

const add = (app: ShopApp, body: NewCustomer): Promise<ShopReply> =>
  app.send({ method: 'POST', path: '/customers', body });

/** Stores a customer and gives its id; the write must answer 201. */
const stored = async (app: ShopApp, body: NewCustomer): Promise<number> => {
  const reply = await add(app, body);
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  return (reply.body as Json)['id'] as number;
};

/** A stored customer and a second request that takes over some of its values. */
const clash = async (
  row: Row,
  taken: (first: NewCustomer) => Partial<NewCustomer>,
  app: ShopApp = running[row],
): Promise<{ first: NewCustomer; second: NewCustomer; reply: ShopReply }> => {
  const first = fresh(row);
  await stored(app, first);
  const second = { ...fresh(row), ...taken(first) };
  return { first, second, reply: await add(app, second) };
};

/** The body of an answer without what differs per call (Leyyo's `time` and `correlation`). */
const stable = (reply: ShopReply): Json => {
  const body = { ...(reply.body as Json) };
  delete body['time'];
  delete body['correlation'];
  return body;
};

/** Which internals of the database an answer carries, read from its whole body. */
const leaksOf = (reply: ShopReply, value: string): string[] => {
  const text = JSON.stringify(reply.body);
  const found: string[] = [];
  if (text.includes('uq_customers')) found.push('constraint');
  if (/\bcustomers\b/.test(text.replaceAll(/uq_customers\w*/g, ''))) found.push('table');
  if (/INSERT|UPDATE/.test(text)) found.push('sql');
  if (/duplicate key|violates|already exists/i.test(text)) found.push('driver message');
  if (text.includes(value)) found.push('value');
  return found;
};

/** The field an answer names: `params.field` of Leyyo's error, `field` of the filters' body. */
const fieldOf = (reply: ShopReply): unknown => {
  const body = reply.body as Json;
  return (body['params'] as Json | undefined)?.['field'] ?? body['field'];
};

const NEST_500 = { statusCode: 500, message: 'Internal server error' };
const sqlDuplicate = (constraint: string, fields: readonly string[]): Json => ({
  name: 'leyyo.sql.SqlDuplicateError',
  message: 'SQL database main rejected the statement: the key is taken (execute)',
  params: { database: 'main', op: 'execute', constraint, table: 'customers', fields },
  status: 409,
  services: ['nest-vs-leyyo-conflict-leyyo'],
});
const fieldTaken = (field: string): Json => ({
  name: 'velo.shop.FieldTakenError',
  message: `The ${field} of the customer is taken`,
  params: { entity: 'customer', field },
  status: 409,
  services: ['nest-vs-leyyo-conflict-leyyo'],
});
const nestConflict = (field: string): Json => ({ statusCode: 409, error: 'Conflict', field });

/** What an application wrote since a point of its output, once it matches (a line may follow the answer). */
const logSince = async (app: ShopApp, from: number, pattern: RegExp): Promise<string> => {
  const deadline = Date.now() + 3_000;
  while (!pattern.test(app.output.slice(from)) && Date.now() < deadline) {
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
  return app.output.slice(from);
};

/** The rows of the table with an email. */
const countOf = async (email: string): Promise<number> => {
  const result = await pool.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM nvl_conflict.customers WHERE email = $1',
    [email],
  );
  return result.rows[0]?.n ?? -1;
};

describe.skipIf(HOST === undefined)('a unique conflict on PostgreSQL', () => {
  beforeAll(async () => {
    pool = new pg.Pool({ ...DATABASE, port: Number(DATABASE.port) });
    await pool.query('DROP SCHEMA IF EXISTS nvl_conflict CASCADE');
    await pool.query('CREATE SCHEMA nvl_conflict');
    await pool.query(SCHEMA);
    const start = (row: Row, env: Readonly<Record<string, string>> = {}): Promise<ShopApp> =>
      apps.start(ENTRIES[row][0], ENTRIES[row][1], { ...APP_ENV, ...env });
    // The plain Leyyo row once more, with the debug lines turned on, the statement log of
    // `@leyyo/sql` among them.
    const [started, debug] = await Promise.all([
      Promise.all(ROWS.map((r) => start(r).then((app) => [r, app] as const))),
      start('plain', { LOG_LEVEL: 'debug' }),
    ]);
    running = Object.fromEntries(started) as Record<Row, ShopApp>;
    statements = debug;
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([...Object.values(running), statements].map((a) => a.stop()));
    await pool.query('DROP SCHEMA IF EXISTS nvl_conflict CASCADE');
    await pool.end();
  });

  describe('a duplicate email on insert: the status and the body', () => {
    test(
      '[nvl-t302] Leyyo, no code for the conflict: 409 leyyo.sql.SqlDuplicateError whose params carry the constraint, the table and the columns of the key, without the value, the SQL or the message of pg',
      async () => {
        const { first, reply } = await clash('plain', (f) => ({ email: f.email }));
        assert.equal(reply.status, 409);
        assert.deepEqual(stable(reply), sqlDuplicate('uq_customers_email', ['email']));
        assert.deepEqual(leaksOf(reply, first.email), ['constraint', 'table']);
        assert.equal(fieldOf(reply), undefined);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t303] Leyyo, the README's catch in the service: 409 velo.shop.FieldTakenError with { entity, field: 'email' } and nothing of the database",
      async () => {
        const { first, reply } = await clash('named', (f) => ({ email: f.email }));
        assert.equal(reply.status, 409);
        assert.deepEqual(stable(reply), fieldTaken('email'));
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t304] Leyyo, one pipeline.mapError for every route: the same 409 velo.shop.FieldTakenError, from routes that have no catch',
      async () => {
        const { first, reply } = await clash('mapped', (f) => ({ email: f.email }));
        assert.equal(reply.status, 409);
        assert.deepEqual(stable(reply), fieldTaken('email'));
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t305] NestJS with TypeORM, no code for the conflict: 500 "Internal server error" and nothing of the database on the wire',
      async () => {
        const { first, reply } = await clash('typeorm', (f) => ({ email: f.email }));
        assert.equal(reply.status, 500);
        assert.deepEqual(reply.body, NEST_500);
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t306] NestJS with TypeORM and a filter for QueryFailedError: 409 with { field: 'email' }, read from the detail of pg's error",
      async () => {
        const { first, reply } = await clash('typeormFilter', (f) => ({ email: f.email }));
        assert.equal(reply.status, 409);
        assert.deepEqual(reply.body, nestConflict('email'));
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t307] NestJS with Prisma, no code for the conflict: 500 "Internal server error" and nothing of the database on the wire',
      async () => {
        const { first, reply } = await clash('prisma', (f) => ({ email: f.email }));
        assert.equal(reply.status, 500);
        assert.deepEqual(reply.body, NEST_500);
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t308] NestJS with Prisma and a filter for P2002: 409 with { field: 'email' }, looked up by the name of the constraint",
      async () => {
        const { first, reply } = await clash('prismaFilter', (f) => ({ email: f.email }));
        assert.equal(reply.status, 409);
        assert.deepEqual(reply.body, nestConflict('email'));
        assert.deepEqual(leaksOf(reply, first.email), []);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('what the process logs for the conflict', () => {
    test(
      '[nvl-t309] Leyyo and the NestJS rows with a filter write no line for the 409 at their default level',
      async () => {
        for (const row of ['plain', ...NAMING] as const) {
          const app = running[row];
          const first = fresh(row);
          await stored(app, first);
          const before = app.output.length;
          const reply = await add(app, { ...fresh(row), email: first.email });
          assert.equal(reply.status, 409, row);
          await new Promise((resolve) => {
            setTimeout(resolve, 300);
          });
          assert.equal(app.output.slice(before), '', row);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t310] NestJS with TypeORM, no filter: an ERROR line of ExceptionsHandler with the INSERT, its parameters (the email and the phone of the request), the constraint, the table and the detail of pg with the taken value',
      async () => {
        const app = running.typeorm;
        const before = app.output.length;
        const { first, second, reply } = await clash('typeorm', (f) => ({ email: f.email }));
        assert.equal(reply.status, 500);
        const log = await logSince(app, before, /_bt_check_unique[\s\S]*_bt_check_unique/);
        assert.match(
          log,
          /ERROR \[ExceptionsHandler\] QueryFailedError: duplicate key value violates unique constraint "uq_customers_email"/,
        );
        assert.match(log, /query: 'INSERT INTO "nvl_conflict"\."customers"\("email", "phone", /);
        assert.ok(log.includes(`detail: 'Key (email)=(${first.email}) already exists.'`), log);
        assert.ok(log.includes(`'${second.phone}'`), log);
        assert.match(log, /constraint: 'uq_customers_email'/);
        assert.match(log, /table: 'customers'/);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t311] NestJS with Prisma, no filter: an ERROR line of ExceptionsHandler with P2002, the constraint and the table, the message of pg, and neither the SQL nor a value of the request; the error names the index, not its fields',
      async () => {
        const app = running.prisma;
        const before = app.output.length;
        const { first, second, reply } = await clash('prisma', (f) => ({ email: f.email }));
        assert.equal(reply.status, 500);
        const log = await logSince(app, before, /clientVersion: '[\d.]+'\n\}/);
        assert.match(log, /ERROR \[ExceptionsHandler\] PrismaClientKnownRequestError/);
        assert.match(log, /Unique constraint failed on the constraint: `uq_customers_email`/);
        assert.match(log, /code: 'P2002'/);
        assert.match(
          log,
          /originalMessage: 'duplicate key value violates unique constraint "uq_customers_email"'/,
        );
        assert.match(
          log,
          /constraint: \{\s+index: 'uq_customers_email'\s+\},\s+table: 'customers'/,
        );
        assert.doesNotMatch(log, /fields|target/);
        assert.doesNotMatch(log, /INSERT/);
        assert.ok(!log.includes(first.email) && !log.includes(second.phone), log);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t312] Leyyo with the statement log turned on (LOG_LEVEL=debug): one debug line with the INSERT, the class of the error and the parameters, the email redacted and the phone masked to its last four digits; the debug line of the refused call carries the message of pg as its cause, and no line the taken email',
      async () => {
        const before = statements.output.length;
        const { first, second, reply } = await clash(
          'plain',
          (f) => ({ email: f.email }),
          statements,
        );
        assert.equal(reply.status, 409);
        const log = await logSince(statements, before, /"result":"error"/);
        const lines = log
          .split('\n')
          .filter(
            (l) =>
              l.includes('"logger":"leyyo.sql.SqlStatements"') && l.includes('"result":"error"'),
          )
          .map((l) => JSON.parse(l) as Json);
        assert.equal(lines.length, 1);
        const line = lines[0] ?? {};
        assert.equal(line['level'], 'debug');
        const fields = line['fields'] as Json;
        assert.equal(fields['error'], 'SqlDuplicateError');
        assert.match(String(fields['sql']), /^INSERT INTO nvl_conflict\.customers/);
        assert.deepEqual(fields['params'], [
          '[Redacted]',
          `*********${second.phone.slice(-4)}`,
          'north',
          second.cardNo,
        ]);
        assert.ok(!log.includes(second.phone), log);
        assert.ok(!log.includes(first.email), log);
        assert.match(log, /"message":"handler refused the call"/);
        assert.match(log, /Caused by: error: duplicate key value violates unique constraint/);
        assert.doesNotMatch(log, /already exists/);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('which key is named', () => {
    test(
      '[nvl-t313] a taken phone, the second unique column: the plain Leyyo row names uq_customers_phone and the column phone, the four rows with their own code answer the field phone, the two NestJS rows without a filter the same 500',
      async () => {
        for (const row of ROWS) {
          const { reply } = await clash(row, (f) => ({ phone: f.phone }));
          if (row === 'plain') {
            assert.deepEqual(stable(reply), sqlDuplicate('uq_customers_phone', ['phone']));
          } else if (UNHANDLED.includes(row)) {
            assert.deepEqual(reply.body, NEST_500, row);
          } else {
            assert.equal(reply.status, 409, row);
            assert.equal(fieldOf(reply), 'phone', row);
          }
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t314] an email and a phone taken in one request: PostgreSQL reports one key, and every row that names something names the email only',
      async () => {
        for (const row of ROWS) {
          const { reply } = await clash(row, (f) => ({ email: f.email, phone: f.phone }));
          if (row === 'plain') {
            assert.deepEqual(stable(reply), sqlDuplicate('uq_customers_email', ['email']));
          } else if (UNHANDLED.includes(row)) {
            assert.deepEqual(reply.body, NEST_500, row);
          } else {
            assert.equal(fieldOf(reply), 'email', row);
            assert.doesNotMatch(JSON.stringify(reply.body), /phone/, row);
          }
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t315] a composite key (shop, card_no): the plain Leyyo row lists both columns as the table writes them (card_no, not cardNo), the rows with their own code answer the property cardNo, and the same card number in another shop is stored',
      async () => {
        for (const row of ROWS) {
          const { first, reply } = await clash(row, (f) => ({ cardNo: f.cardNo }));
          if (row === 'plain') {
            assert.deepEqual(
              stable(reply),
              sqlDuplicate('uq_customers_shop_card', ['shop', 'card_no']),
            );
          } else if (UNHANDLED.includes(row)) {
            assert.deepEqual(reply.body, NEST_500, row);
          } else {
            assert.equal(reply.status, 409, row);
            assert.equal(fieldOf(reply), 'cardNo', row);
          }
          const elsewhere = await add(running[row], {
            ...fresh(row),
            shop: 'south',
            cardNo: first.cardNo,
          });
          assert.equal(elsewhere.status, 201, row);
        }
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('races and updates', () => {
    test(
      `[nvl-t316] ${String(AT_ONCE)} inserts of one email at once: every row stores one customer and answers 201 once; the others get 409 where the conflict is handled and 500 in the two NestJS rows without a filter`,
      async () => {
        for (const row of ROWS) {
          const email = fresh(row).email;
          const replies = await Promise.all(
            Array.from({ length: AT_ONCE }, () => add(running[row], { ...fresh(row), email })),
          );
          const statuses = replies.map((r) => r.status).sort((a, b) => a - b);
          const lost = UNHANDLED.includes(row) ? 500 : 409;
          assert.deepEqual(
            statuses,
            [201, ...Array.from({ length: AT_ONCE - 1 }, () => lost)],
            row,
          );
          assert.equal(await countOf(email), 1, row);
          if (NAMING.includes(row)) {
            const fields = replies.filter((r) => r.status === 409).map(fieldOf);
            assert.deepEqual([...new Set(fields)], ['email'], row);
          }
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t317] an update to a taken email: the same answer as the insert in every row (409 with the key or the field, 500 without a filter), the customer keeps its email, and a free email is then accepted',
      async () => {
        for (const row of ROWS) {
          const app = running[row];
          const first = fresh(row);
          const second = fresh(row);
          await stored(app, first);
          const id = await stored(app, second);
          const path = `/customers/${String(id)}`;
          const reply = await app.send({ method: 'PATCH', path, body: { email: first.email } });
          if (row === 'plain') {
            assert.deepEqual(stable(reply), sqlDuplicate('uq_customers_email', ['email']));
          } else if (UNHANDLED.includes(row)) {
            assert.deepEqual(reply.body, NEST_500, row);
          } else {
            assert.equal(reply.status, 409, row);
            assert.equal(fieldOf(reply), 'email', row);
          }
          assert.deepEqual(
            leaksOf(reply, first.email),
            row === 'plain' ? ['constraint', 'table'] : [],
          );
          assert.equal(await countOf(second.email), 1, row);
          const free = fresh(row).email;
          const changed = await app.send({ method: 'PATCH', path, body: { email: free } });
          assert.equal(changed.status, 200, row);
          assert.equal((changed.body as Json)['email'], free, row);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t318] after the conflicts every row still stores a new customer: no connection of a pool is left in a failed state',
      async () => {
        for (const row of ROWS) {
          for (let i = 0; i < 12; i += 1) {
            await clash(row, (f) => ({ email: f.email }));
          }
          assert.equal((await add(running[row], fresh(row))).status, 201, row);
        }
      },
      TEST_TIMEOUT_MS,
    );
  });
});
