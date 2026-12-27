// A migration after a schema change (nvl-56), on a real PostgreSQL (`SQL_POSTGRES_*`; every test
// is skipped without it). Release 1 of the bike shop has a table `bikes` with rows; release 2
// adds a required column (`currency`), renames one (`price` to `priceCents`, `price_cents` on the
// Leyyo side) and drops one (`color`). NestJS goes the way of its documentation: TypeORM and its
// CLI; Leyyo the way of `@leyyo/sql-migrate`: SQL files run by the task `sql.migrate`. Every
// scenario starts from a schema of its own, `nvl_migration_{run}_{n}`.
import {
  appendFileSync,
  copyFileSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { appliedSteps, Journey, logLines, type BikeRow, type Ended } from './journey.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 120_000;
/** Long enough for two of the retries NestJS makes every three seconds. */
const SYNC_WAIT_MS = 12_000;

/** The migrations of the NestJS side and the steps of the Leyyo side, in a built application. */
const NEST_MIGRATIONS = 'migrations';
const LEYYO_STEPS = 'assets/migrations/postgres/main';
const RELEASE_2 = '1764800000000-PriceCentsCurrency.js';
const STEP_2 = 'V002__price_cents_currency.sql';

/** The bikes after a migration that kept their data. */
const KEPT_NEST = [
  { id: 1, name: 'Tern', priceCents: 129900, currency: 'EUR' },
  { id: 2, name: 'Brompton', priceCents: 159900, currency: 'EUR' },
];
const KEPT_LEYYO = [
  { id: 1, name: 'Tern', price_cents: 129900, currency: 'EUR' },
  { id: 2, name: 'Brompton', price_cents: 159900, currency: 'EUR' },
];
const RELEASE_1_BIKES = [
  { id: 1, name: 'Tern', price: 129900, color: 'red' },
  { id: 2, name: 'Brompton', price: 159900, color: null },
];

let journey: Journey;
/** The copies: release 1 (without the migration of release 2) and release 2 with a broken step. */
let nestR1: string;
let nestBroken: string;
let leyyoR1: string;
let leyyoBroken: string;

/** Runs the pending migrations of an application as a deploy job would. */
const migrate = (side: Framework, folder: string, schema: string): Promise<Ended> =>
  side === 'nest' ? journey.typeorm(folder, schema, 'migration:run') : journey.task(folder, schema);

/** A schema at release 1 with the two bikes of production. */
const releaseOne = async (side: Framework): Promise<string> => {
  const schema = await journey.schema();
  const ended = await migrate(side, side === 'nest' ? nestR1 : leyyoR1, schema);
  assert.equal(ended.code, 0, ended.output);
  await journey.fill(schema);
  return schema;
};

/** A schema at release 2, migrated from release 1 with its bikes. */
const releaseTwo = async (side: Framework): Promise<string> => {
  const schema = await releaseOne(side);
  const ended = await migrate(side, side, schema);
  assert.equal(ended.code, 0, ended.output);
  return schema;
};

/** The names of the applied TypeORM migrations of a schema. */
const applied = async (schema: string): Promise<readonly string[]> =>
  (await journey.query<{ name: string }>(schema, 'SELECT name FROM migrations ORDER BY id')).map(
    (r) => r.name,
  );

/** The versions in Leyyo's history of a schema. */
const history = async (schema: string): Promise<readonly number[]> =>
  (
    await journey.query<{ version: string }>(
      schema,
      'SELECT version FROM leyyo_migrations ORDER BY version',
    )
  ).map((r) => Number(r.version));

describe.skipIf(HOST === undefined)('migration', () => {
  beforeAll(() => {
    journey = new Journey();
    nestR1 = journey.copy('nest', 'r1', (dist) => {
      rmSync(`${dist}/${NEST_MIGRATIONS}/${RELEASE_2}`);
    });
    nestBroken = journey.copy('nest', 'broken', (dist) => {
      copyFileSync(
        `${dist}/broken/1764900000000-StockAndBroken.js`,
        `${dist}/${NEST_MIGRATIONS}/1764900000000-StockAndBroken.js`,
      );
    });
    leyyoR1 = journey.copy('leyyo', 'r1', (dist) => {
      rmSync(`${dist}/${LEYYO_STEPS}/${STEP_2}`);
    });
    leyyoBroken = journey.copy('leyyo', 'broken', (dist) => {
      copyFileSync(
        `${dist}/assets/broken/V003__stock_and_broken.sql`,
        `${dist}/${LEYYO_STEPS}/V003__stock_and_broken.sql`,
      );
    });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await journey.end();
  });

  test(
    '[nvl-t662] NestJS: migration:generate writes the rename as a drop and an add',
    async () => {
      const schema = await releaseOne('nest');
      const copy = journey.copy('nest', 'generated', () => undefined);
      const ended = await journey.typeorm(
        'nest',
        schema,
        'migration:generate',
        `${journey.folder(copy)}/PriceCentsCurrency`,
      );
      assert.equal(ended.code, 0, ended.output);
      const file = readdirSync(journey.folder(copy)).find((f) => f.endsWith('.ts'));
      assert.ok(file !== undefined, ended.output);
      const text = readFileSync(`${journey.folder(copy)}/${file}`, 'utf8');
      const up = text.slice(text.indexOf('async up'), text.indexOf('async down'));
      assert.deepEqual(
        [...up.matchAll(/query\(`([^`]+)`\)/g)].map((m) => m[1]),
        [
          'ALTER TABLE "bikes" DROP COLUMN "price"',
          'ALTER TABLE "bikes" DROP COLUMN "color"',
          'ALTER TABLE "bikes" ADD "priceCents" integer NOT NULL',
          'ALTER TABLE "bikes" ADD "currency" text NOT NULL',
        ],
      );
      assert.doesNotMatch(text, /RENAME/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t663] NestJS: the generated migration as it is fails on a table with rows and leaves it unchanged',
    async () => {
      const schema = await releaseOne('nest');
      const copy = journey.copy('nest', 'generated-run', (dist) => {
        rmSync(`${dist}/${NEST_MIGRATIONS}/${RELEASE_2}`);
      });
      const generated = await journey.typeorm(
        'nest',
        schema,
        'migration:generate',
        '-o',
        '--esm',
        '-t',
        '1764800000000',
        `${journey.folder(copy)}/dist/${NEST_MIGRATIONS}/PriceCentsCurrency`,
      );
      assert.equal(generated.code, 0, generated.output);
      const ended = await journey.typeorm(copy, schema, 'migration:run');
      assert.notEqual(ended.code, 0);
      assert.match(
        ended.output,
        /Migration "PriceCentsCurrency1764800000000" failed, error: column "priceCents" of relation "bikes" contains null values/,
      );
      assert.match(ended.output, /query: ROLLBACK/);
      assert.deepEqual(await journey.bikes(schema), RELEASE_1_BIKES);
      assert.deepEqual(await applied(schema), ['CreateBikes1764000000000']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t664] NestJS: the generated migration with defaults added so that it runs sets every price to 0',
    async () => {
      const schema = await releaseOne('nest');
      const copy = journey.copy('nest', 'generated-defaults', (dist) => {
        rmSync(`${dist}/${NEST_MIGRATIONS}/${RELEASE_2}`);
      });
      const file = `${journey.folder(copy)}/dist/${NEST_MIGRATIONS}/1764800000000-PriceCentsCurrency.js`;
      const generated = await journey.typeorm(
        'nest',
        schema,
        'migration:generate',
        '-o',
        '--esm',
        '-t',
        '1764800000000',
        file.replace('1764800000000-', '').replace('.js', ''),
      );
      assert.equal(generated.code, 0, generated.output);
      // The smallest change that answers "contains null values": a default for each new column.
      writeFileSync(
        file,
        readFileSync(file, 'utf8')
          .replace(
            'ADD "priceCents" integer NOT NULL',
            'ADD "priceCents" integer NOT NULL DEFAULT 0',
          )
          .replace('ADD "currency" text NOT NULL', `ADD "currency" text NOT NULL DEFAULT 'EUR'`),
      );
      const ended = await journey.typeorm(copy, schema, 'migration:run');
      assert.equal(ended.code, 0, ended.output);
      assert.match(
        ended.output,
        /Migration PriceCentsCurrency1764800000000 has been executed successfully/,
      );
      assert.deepEqual(await journey.bikes(schema), [
        { id: 1, name: 'Tern', priceCents: 0, currency: 'EUR' },
        { id: 2, name: 'Brompton', priceCents: 0, currency: 'EUR' },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t665] NestJS: the migration corrected by hand keeps the prices; a second run finds nothing pending',
    async () => {
      const schema = await releaseOne('nest');
      const first = await journey.typeorm('nest', schema, 'migration:run');
      assert.equal(first.code, 0, first.output);
      assert.match(
        first.output,
        /query: ALTER TABLE "bikes" RENAME COLUMN "price" TO "priceCents"/,
      );
      assert.match(
        first.output,
        /Migration PriceCentsCurrency1764800000000 has been executed successfully\./,
      );
      assert.deepEqual(await journey.bikes(schema), KEPT_NEST);
      const second = await journey.typeorm('nest', schema, 'migration:run');
      assert.equal(second.code, 0, second.output);
      assert.match(second.output, /No migrations are pending/);
      assert.deepEqual(await applied(schema), [
        'CreateBikes1764000000000',
        'PriceCentsCurrency1764800000000',
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t666] Leyyo: the step written by hand keeps the prices through `leyyo migrate`; a second run applies nothing',
    async () => {
      const schema = await releaseOne('leyyo');
      const bin = new URL('../../../../node_modules/.bin/leyyo', import.meta.url).pathname;
      const first = await journey.command('leyyo', schema, bin, [
        'migrate',
        '-w',
        '@leyyo/nest-vs-leyyo-migration-leyyo',
      ]);
      assert.equal(first.code, 0, first.output);
      assert.deepEqual(appliedSteps(first.output), [2]);
      const step = logLines(first.output).find((l) => l.message === 'Step applied');
      assert.equal(step?.level, 'info');
      assert.equal(step.fields?.['name'], 'price_cents_currency');
      assert.equal(typeof step.fields['durationMs'], 'number');
      assert.deepEqual(await journey.bikes(schema), KEPT_LEYYO);
      const second = await journey.task('leyyo', schema);
      assert.equal(second.code, 0, second.output);
      assert.deepEqual(appliedSteps(second.output), []);
      assert.deepEqual(await history(schema), [1, 2]);
      // `leyyo generate migration` (since `@leyyo/cli` of 2026-12-24) names the next file of a
      // connection; what the step does is still written by hand.
      const kinds = await journey.command('leyyo', schema, bin, ['generate', 'help']);
      assert.match(kinds.output, /controller/);
      assert.match(
        kinds.output,
        /migration {2}description="The next migration file of a connection \(src\/assets\/migrations\/\{tech\}\/\{connection\}\/V\{n\}__\{name\}\.sql\)/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t667] two deploy jobs at once: one TypeORM CLI fails on the column the other renamed, both Leyyo tasks end well and the step ran once',
    async () => {
      const nest = await releaseOne('nest');
      const heldNest = await journey.hold(nest, 2);
      const nestJobs = [
        journey.typeorm('nest', nest, 'migration:run'),
        journey.typeorm('nest', nest, 'migration:run'),
      ];
      await heldNest.release();
      const nestEnded = await Promise.all(nestJobs);
      assert.deepEqual(nestEnded.map((e) => e.code === 0).sort(), [false, true]);
      const failed = nestEnded.find((e) => e.code !== 0);
      assert.match(failed?.output ?? '', /column "price" does not exist/);
      assert.deepEqual(await journey.bikes(nest), KEPT_NEST);
      assert.deepEqual(await applied(nest), [
        'CreateBikes1764000000000',
        'PriceCentsCurrency1764800000000',
      ]);

      const leyyo = await releaseOne('leyyo');
      const heldLeyyo = await journey.hold(leyyo, 2);
      const leyyoJobs = [journey.task('leyyo', leyyo), journey.task('leyyo', leyyo)];
      await heldLeyyo.release();
      const leyyoEnded = await Promise.all(leyyoJobs);
      assert.deepEqual(
        leyyoEnded.map((e) => e.code),
        [0, 0],
      );
      assert.deepEqual(
        leyyoEnded.flatMap((e) => appliedSteps(e.output)),
        [2],
      );
      assert.deepEqual(await journey.bikes(leyyo), KEPT_LEYYO);
      assert.deepEqual(await history(leyyo), [1, 2]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t668] two pods that migrate at start: one NestJS pod fails its migration and connects again, both Leyyo pods start and the step ran once',
    async () => {
      const nest = await releaseOne('nest');
      const heldNest = await journey.hold(nest, 2);
      const nestPods = await Promise.all([
        journey.spawn('nest', nest, 'run.main'),
        journey.spawn('nest', nest, 'run.main'),
      ]);
      await heldNest.release();
      const nestUp = await Promise.all(nestPods.map((p) => journey.listening(p)));
      const nestReplies = await Promise.all(
        nestPods.map((p) => p.app.send({ method: 'GET', path: '/bikes' })),
      );
      await Promise.all(nestPods.map((p) => p.app.stop()));
      assert.deepEqual(nestUp, [true, true]);
      assert.deepEqual(
        nestReplies.map((r) => r.status),
        [200, 200],
      );
      // The pod that lost the race: its migration fails, the module calls it a connection problem
      // and tries again after three seconds, when nothing is pending any more.
      const lost = nestPods.filter((p) =>
        p.app.output.includes(
          'Migration "PriceCentsCurrency1764800000000" failed, error: column "price" does not exist',
        ),
      );
      assert.equal(lost.length, 1);
      assert.match(
        lost[0]?.app.output ?? '',
        /ERROR \[TypeOrmModule\] Unable to connect to the database\. Retrying \(1\)\.\.\./,
      );
      // The pod that won logs nothing about the migration it applied.
      const won = nestPods.find((p) => !lost.includes(p));
      assert.doesNotMatch(won?.app.output ?? '', /[Mm]igration/);
      assert.deepEqual(await journey.bikes(nest), KEPT_NEST);

      const leyyo = await releaseOne('leyyo');
      const heldLeyyo = await journey.hold(leyyo, 2);
      const env = { SQL_MIGRATE_ON_START: 'true' };
      const leyyoPods = await Promise.all([
        journey.spawn('leyyo', leyyo, 'main', env),
        journey.spawn('leyyo', leyyo, 'main', env),
      ]);
      await heldLeyyo.release();
      const leyyoUp = await Promise.all(leyyoPods.map((p) => journey.listening(p)));
      const leyyoReplies = await Promise.all(
        leyyoPods.map((p) => p.app.send({ method: 'GET', path: '/bikes' })),
      );
      await Promise.all(leyyoPods.map((p) => p.app.stop()));
      assert.deepEqual(leyyoUp, [true, true]);
      assert.deepEqual(
        leyyoReplies.map((r) => r.status),
        [200, 200],
      );
      assert.deepEqual(
        leyyoPods.flatMap((p) => appliedSteps(p.app.output)),
        [2],
      );
      assert.ok(leyyoPods.every((p) => !/"level":"(warn|error)".*migrat/i.test(p.app.output)));
      assert.deepEqual(await journey.bikes(leyyo), KEPT_LEYYO);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t669] a migration that fails at its second statement leaves nothing of its first on either side; both name the migration that failed and print the statement that failed',
    async () => {
      const nest = await releaseTwo('nest');
      const nestEnded = await journey.typeorm(nestBroken, nest, 'migration:run');
      assert.notEqual(nestEnded.code, 0);
      assert.match(
        nestEnded.output,
        /Migration "StockAndBroken1764900000000" failed, error: relation "bikes_missing" does not exist/,
      );
      // TypeORM prints the statement that failed; Leyyo too since @leyyo/sql-migrate 2.0.36.
      assert.match(
        nestEnded.output,
        /query failed: ALTER TABLE "bikes_missing" ADD "stock" integer/,
      );
      assert.match(nestEnded.output, /query: ROLLBACK/);
      assert.deepEqual(await journey.columns(nest), ['id', 'name', 'priceCents', 'currency']);
      assert.equal((await applied(nest)).length, 2);

      const leyyo = await releaseTwo('leyyo');
      const leyyoEnded = await journey.task(leyyoBroken, leyyo);
      assert.notEqual(leyyoEnded.code, 0);
      // The step is named on a line of its own, with its version, name and file and the full error.
      const step = logLines(leyyoEnded.output).filter((l) => l.message === 'Step failed');
      assert.equal(step.length, 1, leyyoEnded.output);
      assert.equal(step[0]?.level, 'error');
      assert.equal(step[0].logger, 'leyyo.migrate.MigrateEngine');
      const { origin, ...named } = step[0].fields ?? {};
      assert.deepEqual(named, {
        area: 'sql',
        tech: 'postgres',
        connection: 'main',
        kind: 'migration',
        version: 3,
        name: 'stock_and_broken',
      });
      assert.match(
        String(origin),
        /\/dist\/assets\/migrations\/postgres\/main\/V003__stock_and_broken\.sql$/,
      );
      assert.equal(step[0].error?.name, 'leyyo.sql.SqlQueryError');
      assert.equal(
        step[0].error.message,
        'SQL database main could not run the statement (transaction)',
      );
      assert.deepEqual(step[0].error.params, {
        connection: 'main',
        driver: 'postgres',
        op: 'transaction',
      });
      assert.equal(step[0].error.causes?.[0]?.message, 'relation "bikes_missing" does not exist');
      // The statement before it: its number, its line in the file and its text, literals masked.
      const statement = logLines(leyyoEnded.output).filter(
        (l) => l.message === 'a statement of a step failed',
      );
      assert.equal(statement.length, 1, leyyoEnded.output);
      const { origin: statementOrigin, ...where } = statement[0]?.fields ?? {};
      assert.equal(statementOrigin, origin);
      assert.deepEqual(where, {
        connection: 'main',
        driver: 'postgres',
        kind: 'migration',
        version: 3,
        name: 'stock_and_broken',
        statement: 2,
        statements: 2,
        line: 3,
        text: 'ALTER TABLE bikes_missing ADD COLUMN stock integer',
      });
      assert.equal(statement[0]?.level, 'error');
      // The task's own line follows and points back to it instead of repeating the error.
      const failed = logLines(leyyoEnded.output).find((l) => l.message === 'task failed');
      assert.equal(failed?.level, 'error');
      assert.deepEqual(failed.fields, { task: 'sql.migrate' });
      assert.equal(failed.error?.name, 'leyyo.sql.SqlQueryError');
      assert.equal(
        failed.error.message,
        'SQL database main could not run the statement (transaction)',
      );
      assert.equal(failed.error.params, undefined);
      assert.deepEqual(failed.error.alreadyLogged, {
        logger: 'leyyo.migrate.MigrateEngine',
        count: 2,
      });
      assert.deepEqual(await journey.columns(leyyo), ['id', 'name', 'price_cents', 'currency']);
      assert.deepEqual(await history(leyyo), [1, 2]);

      // The same step at start: the pod does not start.
      const pod = await journey.spawn(leyyoBroken, leyyo, 'main', { SQL_MIGRATE_ON_START: 'true' });
      assert.equal(await journey.listening(pod), false);
      assert.deepEqual(await pod.app.exited(), { code: 1, signal: null });
      const start = logLines(pod.app.output).find((l) => l.message === 'application start failed');
      assert.equal(start?.error?.message, 'bootstrap hook SqlMigrateHost.migrate failed');
      assert.match(pod.app.output, /relation \\"bikes_missing\\" does not exist/);
      const startStep = logLines(pod.app.output).filter((l) => l.message === 'Step failed');
      assert.equal(startStep.length, 1, pod.app.output);
      assert.equal(startStep[0]?.fields?.['version'], 3);
      assert.equal(startStep[0].fields['name'], 'stock_and_broken');
      assert.match(String(startStep[0].fields['origin']), /\/V003__stock_and_broken\.sql$/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t670] two pending migrations of which the second fails: TypeORM takes both back, Leyyo keeps the first',
    async () => {
      const nest = await releaseOne('nest');
      const nestEnded = await journey.typeorm(nestBroken, nest, 'migration:run');
      assert.notEqual(nestEnded.code, 0);
      assert.match(
        nestEnded.output,
        /Migration PriceCentsCurrency1764800000000 has been executed successfully\./,
      );
      assert.match(nestEnded.output, /Migration "StockAndBroken1764900000000" failed/);
      assert.deepEqual(await journey.columns(nest), ['id', 'name', 'price', 'color']);
      assert.deepEqual(await applied(nest), ['CreateBikes1764000000000']);

      const leyyo = await releaseOne('leyyo');
      const leyyoEnded = await journey.task(leyyoBroken, leyyo);
      assert.notEqual(leyyoEnded.code, 0);
      assert.deepEqual(appliedSteps(leyyoEnded.output), [2]);
      assert.deepEqual(await journey.columns(leyyo), ['id', 'name', 'price_cents', 'currency']);
      assert.deepEqual(await history(leyyo), [1, 2]);
      assert.deepEqual(await journey.bikes(leyyo), KEPT_LEYYO);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1146] the same with SQL_MIGRATE_IS_ALL_OR_NOTHING: Leyyo takes both back too, and a warning names the one it took back',
    async () => {
      const leyyo = await releaseOne('leyyo');
      const bin = process.execPath;
      const ended = await journey.command(leyyoBroken, leyyo, bin, ['dist/main.js'], {
        LEYYO_TASK: 'sql.migrate',
        SQL_MIGRATE_IS_ALL_OR_NOTHING: 'true',
      });
      assert.notEqual(ended.code, 0);
      const back = logLines(ended.output).find(
        (l) => l.message === 'Migrations taken back with the failed one',
      );
      assert.equal(back?.level, 'warn');
      assert.deepEqual(back.fields?.['versions'], [2]);
      assert.equal(back.fields['failed'], 3);
      assert.deepEqual(await journey.columns(leyyo), ['id', 'name', 'price', 'color']);
      assert.deepEqual(await history(leyyo), [1]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t671] going back: migration:revert runs the down of the last migration, the colours stay lost; Leyyo has no task for it',
    async () => {
      const nest = await releaseTwo('nest');
      const reverted = await journey.typeorm('nest', nest, 'migration:revert');
      assert.equal(reverted.code, 0, reverted.output);
      assert.match(
        reverted.output,
        /Migration PriceCentsCurrency1764800000000 has been reverted successfully\./,
      );
      assert.deepEqual(await journey.bikes(nest), [
        { id: 1, name: 'Tern', price: 129900, color: null },
        { id: 2, name: 'Brompton', price: 159900, color: null },
      ]);
      assert.deepEqual(await applied(nest), ['CreateBikes1764000000000']);

      const leyyo = await releaseTwo('leyyo');
      const ended = await journey.task('leyyo', leyyo, 'sql.rollback');
      assert.notEqual(ended.code, 0);
      const failed = logLines(ended.output).find((l) => l.message === 'task failed');
      assert.equal(failed?.error?.code, 'leyyo.core.task.unknown');
      assert.deepEqual(failed.error.params?.['known'], ['core.schema', 'sql.migrate', 'sql.seed']);
      assert.deepEqual(await journey.bikes(leyyo), KEPT_LEYYO);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t672] a migration edited after it was applied: TypeORM finds nothing pending, Leyyo stops with changed-checksum',
    async () => {
      const nest = await releaseTwo('nest');
      const nestEdited = journey.copy('nest', 'edited', (dist) => {
        const file = `${dist}/${NEST_MIGRATIONS}/${RELEASE_2}`;
        const text = readFileSync(file, 'utf8');
        const drop = 'await queryRunner.query(`ALTER TABLE "bikes" DROP COLUMN "color"`);';
        assert.ok(text.includes(drop));
        writeFileSync(
          file,
          text.replace(
            drop,
            `${drop}\n await queryRunner.query(\`ALTER TABLE "bikes" ADD "stock" integer NOT NULL DEFAULT 0\`);`,
          ),
        );
      });
      const nestEnded = await journey.typeorm(nestEdited, nest, 'migration:run');
      assert.equal(nestEnded.code, 0, nestEnded.output);
      assert.match(nestEnded.output, /No migrations are pending/);
      assert.deepEqual(await journey.columns(nest), ['id', 'name', 'priceCents', 'currency']);

      const leyyo = await releaseTwo('leyyo');
      const leyyoEdited = journey.copy('leyyo', 'edited', (dist) => {
        appendFileSync(
          `${dist}/${LEYYO_STEPS}/${STEP_2}`,
          'ALTER TABLE bikes ADD COLUMN stock integer NOT NULL DEFAULT 0;\n',
        );
      });
      const leyyoEnded = await journey.task(leyyoEdited, leyyo);
      assert.notEqual(leyyoEnded.code, 0);
      const failed = logLines(leyyoEnded.output).find((l) => l.message === 'task failed');
      assert.equal(failed?.error?.code, 'leyyo.migrate.changed-checksum');
      assert.equal(
        failed.error.message,
        'The migration 2 (price_cents_currency) of postgres/main changed after it was applied',
      );
      assert.equal(
        failed.error.params?.['fix'],
        'Put the file back as it was and write the change as a new step with the next version.',
      );
      assert.deepEqual(await journey.columns(leyyo), ['id', 'name', 'price_cents', 'currency']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t673] release 2 on the schema of release 1, nothing migrated: both start and the first request is a 500',
    async () => {
      const nest = await releaseOne('nest');
      const nestApp = await journey.start('nest', nest);
      const nestReply = await nestApp.send({ method: 'GET', path: '/bikes' });
      const nestLog = await nestApp.outputMatching(/priceCents/);
      await nestApp.stop();
      assert.equal(nestReply.status, 500);
      assert.deepEqual(nestReply.body, { statusCode: 500, message: 'Internal server error' });
      assert.match(nestLog, /Nest application successfully started/);
      assert.match(
        nestLog,
        /ERROR \[ExceptionsHandler\] QueryFailedError: column Bike\.priceCents does not exist/,
      );

      const leyyo = await releaseOne('leyyo');
      const leyyoApp = await journey.start('leyyo', leyyo);
      const leyyoReply = await leyyoApp.send({ method: 'GET', path: '/bikes' });
      const leyyoLog = await leyyoApp.outputMatching(/price_cents/);
      await leyyoApp.stop();
      assert.equal(leyyoReply.status, 500);
      assert.equal((leyyoReply.body as BikeRow)['name'], 'leyyo.core.InternalError');
      const lines = logLines(leyyoLog);
      assert.ok(lines.some((l) => l.message === 'application started'));
      const failed = lines.find((l) => l.message === 'handler failed');
      assert.equal(failed?.error?.name, 'leyyo.sql.SqlQueryError');
      assert.equal(failed.error.message, 'SQL database main could not run the statement (execute)');
      assert.equal(failed.error.causes?.[0]?.message, 'column "price_cents" does not exist');
      // Neither log has a word about a pending migration.
      assert.doesNotMatch(nestLog, /pending|Migration/);
      assert.doesNotMatch(leyyoLog, /pending|applied/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t674] release 2 that migrates at start, on the schema of release 1: both serve the bikes; only Leyyo logs the step',
    async () => {
      const nest = await releaseOne('nest');
      const nestApp = await journey.start('nest', nest, 'run.main');
      const nestReply = await nestApp.send({ method: 'GET', path: '/bikes' });
      await nestApp.stop();
      assert.equal(nestReply.status, 200);
      assert.deepEqual(nestReply.body, KEPT_NEST);
      assert.doesNotMatch(nestApp.output, /[Mm]igration|RENAME/);

      const leyyo = await releaseOne('leyyo');
      const leyyoApp = await journey.start('leyyo', leyyo, 'main', {
        SQL_MIGRATE_ON_START: 'true',
      });
      const leyyoReply = await leyyoApp.send({ method: 'GET', path: '/bikes' });
      await leyyoApp.stop();
      assert.equal(leyyoReply.status, 200);
      assert.deepEqual(leyyoReply.body, [
        { id: 1, name: 'Tern', priceCents: 129900, currency: 'EUR' },
        { id: 2, name: 'Brompton', priceCents: 159900, currency: 'EUR' },
      ]);
      const messages = logLines(leyyoApp.output).map((l) => l.message);
      assert.deepEqual(appliedSteps(leyyoApp.output), [2]);
      assert.ok(messages.indexOf('Step applied') < messages.indexOf('http server listening'));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t675] release 1 on the schema of release 2: both start and answer 500; Leyyo warns about the step it does not have, TypeORM says nothing is pending',
    async () => {
      const nest = await releaseTwo('nest');
      const nestApp = await journey.start('nest', nest, 'v1.main');
      const nestReply = await nestApp.send({ method: 'GET', path: '/bikes' });
      const nestLog = await nestApp.outputMatching(/Bike\.price/);
      await nestApp.stop();
      assert.equal(nestReply.status, 500);
      assert.match(nestLog, /QueryFailedError: column Bike\.price does not exist/);
      const nestRun = await journey.typeorm(nestR1, nest, 'migration:run');
      assert.equal(nestRun.code, 0, nestRun.output);
      assert.match(nestRun.output, /No migrations are pending/);
      assert.doesNotMatch(nestRun.output, /PriceCentsCurrency/);

      const leyyo = await releaseTwo('leyyo');
      const leyyoApp = await journey.start(leyyoR1, leyyo, 'v1.main', {
        SQL_MIGRATE_ON_START: 'true',
      });
      const leyyoReply = await leyyoApp.send({ method: 'GET', path: '/bikes' });
      const leyyoLog = await leyyoApp.outputMatching(/handler failed/);
      await leyyoApp.stop();
      assert.equal(leyyoReply.status, 500);
      const lines = logLines(leyyoLog);
      const warned = lines.find((l) => l.message === 'An applied step no longer exists');
      assert.equal(warned?.level, 'warn');
      assert.equal(warned.fields?.['version'], 2);
      assert.equal(warned.fields['name'], 'price_cents_currency');
      const failed = lines.find((l) => l.message === 'handler failed');
      assert.equal(failed?.error?.causes?.[0]?.message, 'column "price" does not exist');
      // Without the migrations at start nothing reads the history, so nothing warns.
      const plain = await journey.start(leyyoR1, leyyo, 'v1.main');
      await plain.stop();
      assert.doesNotMatch(plain.output, /An applied step no longer exists/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t676] NestJS: migration:generate --check fails while the entities and the schema differ, migration:show lists what is pending',
    async () => {
      const behind = await releaseOne('nest');
      const drift = await journey.typeorm(
        'nest',
        behind,
        'migration:generate',
        '--check',
        'unused',
      );
      assert.notEqual(drift.code, 0);
      assert.match(drift.output, /Unexpected changes in database schema were found in check mode/);
      const show = await journey.typeorm('nest', behind, 'migration:show');
      assert.match(show.output, /\[X\] 1 CreateBikes1764000000000/);
      assert.match(show.output, /\[ \] PriceCentsCurrency1764800000000/);
      const level = await releaseTwo('nest');
      const clean = await journey.typeorm('nest', level, 'migration:generate', '--check', 'unused');
      assert.equal(clean.code, 0, clean.output);
      assert.match(clean.output, /No changes in database schema were found/);
      assert.deepEqual(await journey.bikes(behind), RELEASE_1_BIKES);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1145] pending steps listed without applying: `leyyo migrate --dry-run` against migration:show',
    async () => {
      const schema = await releaseOne('leyyo');
      const bin = new URL('../../../../node_modules/.bin/leyyo', import.meta.url).pathname;
      const dry = await journey.command('leyyo', schema, bin, [
        'migrate',
        '-w',
        '@leyyo/nest-vs-leyyo-migration-leyyo',
        '--dry-run',
      ]);
      assert.equal(dry.code, 0, dry.output);
      const pending = logLines(dry.output).filter((l) => l.message === 'Step pending');
      assert.deepEqual(
        pending.map((l) => [l.level, l.fields?.['version'], l.fields?.['name']]),
        [['info', 2, 'price_cents_currency']],
      );
      assert.deepEqual(appliedSteps(dry.output), []);
      assert.deepEqual(await history(schema), [1]);
      // migration:show marks the applied and the pending migrations; neither ends with an error
      // code while one is pending.
      const behind = await releaseOne('nest');
      const show = await journey.typeorm('nest', behind, 'migration:show');
      assert.equal(show.code, 0, show.output);
      assert.match(show.output, /\[X\] 1 CreateBikes1764000000000/);
      assert.match(show.output, /\[ \] PriceCentsCurrency1764800000000/);
      assert.deepEqual(await journey.bikes(behind), RELEASE_1_BIKES);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t677] NestJS: synchronize: true on the table with rows does not start; the log calls it a connection problem and the table is unchanged',
    async () => {
      const schema = await releaseOne('nest');
      const pod = await journey.spawn('nest', schema, 'sync.main');
      const isUp = await journey.listening(pod, SYNC_WAIT_MS);
      const log = await pod.app.outputMatching(/Retrying \(2\)/, SYNC_WAIT_MS);
      await pod.app.stop();
      assert.equal(isUp, false);
      assert.match(
        log,
        /ERROR \[TypeOrmModule\] Unable to connect to the database\. Retrying \(1\)\.\.\.\nQueryFailedError: column "priceCents" of relation "bikes" contains null values/,
      );
      assert.match(log, /Retrying \(2\)/);
      assert.deepEqual(await journey.bikes(schema), RELEASE_1_BIKES);

      // On an empty table the same start changes the schema without a word.
      const empty = await journey.schema();
      const created = await journey.typeorm(nestR1, empty, 'migration:run');
      assert.equal(created.code, 0, created.output);
      const app = await journey.start('nest', empty, 'sync.main');
      await app.stop();
      assert.deepEqual(await journey.columns(empty), ['id', 'name', 'priceCents', 'currency']);
      assert.doesNotMatch(app.output, /DROP|ALTER|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t678] NestJS: synchronize: true with a default for each new column starts and every price is 0',
    async () => {
      const schema = await releaseOne('nest');
      const app = await journey.start('nest', schema, 'sync-defaults.main');
      const reply = await app.send({ method: 'GET', path: '/bikes' });
      await app.stop();
      assert.equal(reply.status, 200);
      assert.deepEqual(reply.body, [
        { id: 1, name: 'Tern', priceCents: 0, currency: 'EUR' },
        { id: 2, name: 'Brompton', priceCents: 0, currency: 'EUR' },
      ]);
      assert.deepEqual(await journey.columns(schema), ['id', 'name', 'priceCents', 'currency']);
      assert.doesNotMatch(app.output, /DROP|ALTER|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t679] Leyyo: `leyyo migrate` typed in the folder of the application asks for -w in this monorepo',
    async () => {
      const schema = await releaseOne('leyyo');
      const bin = new URL('../../../../node_modules/.bin/leyyo', import.meta.url).pathname;
      const ended = await journey.command('leyyo', schema, bin, ['migrate']);
      assert.notEqual(ended.code, 0);
      assert.match(ended.output, /leyyo\.cli\.start\.which-app/);
      assert.match(ended.output, /Several applications; pick one with -w: /);
      // The fix names a package of the monorepo, not the application of the folder it was typed in.
      assert.match(ended.output, /Name one with -w: leyyo run -w @leyyo\/nest-vs-leyyo-[a-z-]+\./);
      assert.doesNotMatch(
        ended.output,
        /Name one with -w: leyyo run -w @leyyo\/nest-vs-leyyo-migration-leyyo\./,
      );
      assert.deepEqual(await history(schema), [1]);
    },
    TEST_TIMEOUT_MS,
  );
});
