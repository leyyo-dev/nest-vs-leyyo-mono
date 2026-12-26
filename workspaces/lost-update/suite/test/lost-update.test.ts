// A lost update (nvl-62): two writers of one bike on a real PostgreSQL (`SQL_POSTGRES_*`; every
// test is skipped without it). One application per side serves every row under its own path. The
// rows on statements and on TypeORM share the table `nvl_lost_update.bikes`, which the suite
// creates; the entity row of Leyyo keeps its bikes in the entity store of the same schema. The
// suite drops the schema at its end.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import pg from 'pg';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

/** What an application answered: the status, the body and the `ETag` header. */
interface Reply {
  readonly status: number;
  readonly body: unknown;
  readonly etag: string | null;
}

/** A row of `nvl_lost_update.bikes`. */
interface BikeRow {
  readonly id: number;
  readonly model: string;
  readonly stock: number;
  readonly price: number;
  readonly version: number;
}

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 60_000;
/** How many writers go out at once. */
const AT_ONCE = 20;
/** More writers at once than the entity repository tries a write again for. */
const MANY_AT_ONCE = 100;
/** How often the entity repository tries a conflicting write again (`RevisionSettings.conflictRetries`). */
const CONFLICT_RETRIES = 5;
/**
 * The writers at once whose unconditional writes of one entity record always land: a write has
 * `CONFLICT_RETRIES` + 1 tries, a try fails only when another writer's write landed since its
 * read, and each of the others lands once, so with 5 others the sixth try has nobody left to meet.
 */
const SURE_AT_ONCE = CONFLICT_RETRIES + 1;
/** The stock a bike has before the sales at once. */
const FULL_STOCK = 100;
/** How long the suite holds a row lock before it looks at who answered. */
const LOCK_HOLD_MS = 1_500;
/** The statement timeout of the two applications started for it. */
const STATEMENT_TIMEOUT_MS = '1000';
/** How long a sale of the entity row takes between its read and its write (`SALE_PAUSE_MS`). */
const SALE_PAUSE_MS = 400;

const SCHEMA = `
  CREATE TABLE nvl_lost_update.bikes (
    id serial PRIMARY KEY,
    model text NOT NULL,
    stock integer NOT NULL,
    price integer NOT NULL,
    version integer NOT NULL DEFAULT 1
  )`;

const NEST_500 = { statusCode: 500, message: 'Internal server error' };

let pool: pg.Pool;
let leyyo: ShopApp;
let nest: ShopApp;
let leyyoTimed: ShopApp;
let nestTimed: ShopApp;

/** Sends a request and reads the answer with its `ETag`. */
const call = async (
  app: ShopApp,
  method: string,
  path: string,
  body?: unknown,
  headers: Readonly<Record<string, string>> = {},
): Promise<Reply> => {
  const response = await fetch(`${app.url}${path}`, {
    method,
    headers: { ...headers, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return {
    status: response.status,
    body: isJson && text !== '' ? (JSON.parse(text) as unknown) : text,
    etag: response.headers.get('etag'),
  };
};

/** `count` calls sent in one tick. */
const atOnce = (count: number, send: (index: number) => Promise<Reply>): Promise<Reply[]> =>
  Promise.all(Array.from({ length: count }, (_, index) => send(index)));

/** How many answers have each status, e.g. `{ 200: 1, 409: 19 }`. */
const statusesOf = (replies: readonly Reply[]): Record<number, number> => {
  const counts: Record<number, number> = {};
  for (const reply of replies) {
    counts[reply.status] = (counts[reply.status] ?? 0) + 1;
  }
  return counts;
};

/** The first answer with a status; the scenario fails when none has it. */
const withStatus = (replies: readonly Reply[], status: number): Reply => {
  const reply = replies.find((r) => r.status === status);
  assert.ok(reply !== undefined, `no answer with ${String(status)}`);
  return reply;
};

/**
 * The body of a Leyyo error without what differs per call. Since `@leyyo/core` 2.0.165 it has no
 * `services` for a plain HTTP caller, so every comparison below also says the field is absent.
 */
const stable = (reply: Reply): Json => {
  const body = { ...(reply.body as Json) };
  delete body['time'];
  delete body['correlation'];
  return body;
};

/** A new bike in the shared table: `Corvelli`, stock 5, price 900, version 1. */
const seed = async (stock = 5): Promise<number> => {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO nvl_lost_update.bikes (model, stock, price) VALUES ('Corvelli', $1, 900) RETURNING id`,
    [stock],
  );
  return rows[0]?.id ?? -1;
};

/** The bike as the table has it. */
const rowOf = async (id: number): Promise<BikeRow | undefined> => {
  const { rows } = await pool.query<BikeRow>(
    'SELECT id, model, stock, price, version FROM nvl_lost_update.bikes WHERE id = $1',
    [id],
  );
  return rows[0];
};

/** A new bike of the entity row, through its `POST`: its id and its first `ETag`. */
const seedEntity = async (
  stock = 5,
  app: ShopApp = leyyo,
): Promise<{ id: string; etag: string }> => {
  const reply = await call(app, 'POST', '/entity/bikes', { model: 'Corvelli', stock, price: 900 });
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  return { id: (reply.body as Json)['id'] as string, etag: reply.etag ?? '' };
};

/** The bike of the entity row as its `GET` answers it. */
const entityOf = async (id: string): Promise<Reply> => call(leyyo, 'GET', `/entity/bikes/${id}`);

/** The fields of an entity answer the scenarios compare. */
const fieldsOf = (reply: Reply): Json => {
  const body = reply.body as Json;
  return { stock: body['stock'], price: body['price'], revision: body['_revision'] };
};

/** Client A sold a bike (stock 4); client B, who read stock 5, changed the price. */
const A_PUT = { model: 'Corvelli', stock: 4, price: 900 };
const B_PUT = { model: 'Corvelli', stock: 5, price: 950 };

/** `revision` is the one the record is at (in the params since `@leyyo/entity` of 2026-12-24). */
const revisionPrecondition = (id: string, revision: number): Json => ({
  name: 'leyyo.entity.http.RevisionPreconditionError',
  message: `velo.shop.Bike ${id} is not at the revision If-Match names`,
  params: { entity: 'velo.shop.Bike', id, revision },
  status: 412,
});
/** `revision` is left out where the write named none (a conflict of the store's own retry). */
const revisionConflict = (id: string, revision?: number): Json => ({
  name: 'leyyo.entity.RevisionConflictError',
  message: `velo.shop.Bike ${id} changed since it was read`,
  params: { entity: 'velo.shop.Bike', id, ...(revision === undefined ? {} : { revision }) },
  status: 409,
});
const revisionRequired = (id: string): Json => ({
  name: 'leyyo.entity.RevisionRequiredError',
  message: `A write of velo.shop.Bike ${id} must name the revision it read`,
  params: { entity: 'velo.shop.Bike', id },
  status: 428,
});
const staleBike = (id: number, version: number, current: number | null): Json => ({
  name: 'velo.shop.StaleBikeError',
  message: `The bike ${String(id)} is at version ${String(current)}, not ${String(version)}`,
  params: { id, version, current },
  status: 409,
});
const nestStale = (id: number, version: number, current: number | null): Json => ({
  statusCode: 409,
  error: 'Conflict',
  message: `The bike ${String(id)} is at version ${String(current)}, not ${String(version)}`,
  current,
});

describe.skipIf(HOST === undefined)('a lost update on PostgreSQL', () => {
  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await pool.query('DROP SCHEMA IF EXISTS nvl_lost_update CASCADE');
    await pool.query('CREATE SCHEMA nvl_lost_update');
    await pool.query(SCHEMA);
    // `development` lets the entity layer make its tables at the start, as its README says.
    const leyyoEnv = { DEPLOY_ENV: 'development', SALE_PAUSE_MS: String(SALE_PAUSE_MS) };
    const timed = { SQL_POSTGRES_STATEMENT_TIMEOUT_MS: STATEMENT_TIMEOUT_MS };
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'main', leyyoEnv),
      apps.start('nest', 'main'),
    ]);
    [leyyoTimed, nestTimed] = await Promise.all([
      apps.start('leyyo', 'main', { ...leyyoEnv, ...timed }),
      apps.start('nest', 'main', timed),
    ]);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    // A start that failed leaves its application undefined.
    const started = [leyyo, nest, leyyoTimed, nestTimed] as (ShopApp | undefined)[];
    await Promise.all(started.filter((a) => a !== undefined).map((a) => a.stop()));
    await pool.query('DROP SCHEMA IF EXISTS nvl_lost_update CASCADE');
    await pool.end();
  });

  describe('two clients read one bike and each saves the whole record (PUT)', () => {
    test(
      '[nvl-t702] no code against it: Leyyo on statements and NestJS on repository.save both answer 200 twice, also to an If-Match that names another revision, and the stock the first client wrote is gone',
      async () => {
        for (const [app, base] of [
          [leyyo, '/plain/bikes'],
          [nest, '/saved/bikes'],
        ] as const) {
          const id = await seed();
          const first = await call(app, 'PUT', `${base}/${String(id)}`, A_PUT);
          // The second client even names a revision the bike never had: no row reads the header.
          const second = await call(app, 'PUT', `${base}/${String(id)}`, B_PUT, {
            'If-Match': '"rev-0"',
          });
          assert.deepEqual([first.status, second.status], [200, 200], base);
          // Leyyo sends no ETag of its own here; Express adds a weak hash of the body.
          assert.match(String(first.etag), app === leyyo ? /^null$/ : /^W\/"/);
          assert.equal((first.body as Json)['stock'], 4);
          // The second answer shows the stock of the stale read, and the table has it.
          assert.equal((second.body as Json)['stock'], 5);
          const row = await rowOf(id);
          assert.deepEqual([row?.stock, row?.price], [5, 950], base);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t703] NestJS with @VersionColumn and save(): the stale version of the second client is accepted with 200, the first change is gone and the stored version is the client's 1 again",
      async () => {
        const id = await seed();
        const path = `/versioned/bikes/${String(id)}`;
        const first = await call(nest, 'PUT', path, { ...A_PUT, version: 1 });
        assert.equal(first.status, 200);
        assert.equal((first.body as Json)['version'], 2);
        const second = await call(nest, 'PUT', path, { ...B_PUT, version: 1 });
        assert.equal(second.status, 200);
        assert.deepEqual(await rowOf(id), { id, ...B_PUT, version: 1 });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t704] NestJS with @VersionColumn and update(): the version moves on with every write (1, 2, 3) and is compared with nothing; the stale write answers 200 and the first change is gone',
      async () => {
        const id = await seed();
        const path = `/versioned/bikes/${String(id)}/by-update`;
        const first = await call(nest, 'PUT', path, { ...A_PUT, version: 1 });
        const second = await call(nest, 'PUT', path, { ...B_PUT, version: 1 });
        assert.deepEqual([first.status, second.status], [200, 200]);
        assert.equal((first.body as Json)['version'], 2);
        assert.deepEqual(await rowOf(id), { id, ...B_PUT, version: 3 });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t705] NestJS with TypeORM's optimistic lock on the read (lock: { mode: 'optimistic', version }): the stale write is refused and the first change stays, but the answer is 500 and OptimisticLockVersionMismatchError goes to the log",
      async () => {
        const id = await seed();
        const path = `/versioned/bikes/${String(id)}/by-lock`;
        const first = await call(nest, 'PUT', path, { ...A_PUT, version: 1 });
        assert.equal(first.status, 200);
        const from = nest.output.length;
        const second = await call(nest, 'PUT', path, { ...B_PUT, version: 1 });
        assert.equal(second.status, 500);
        assert.deepEqual(second.body, NEST_500);
        assert.deepEqual(await rowOf(id), { id, ...A_PUT, version: 2 });
        await nest.outputMatching(/OptimisticLockVersionMismatchError/);
        assert.match(
          nest.output.slice(from),
          /ERROR \[ExceptionsHandler\] OptimisticLockVersionMismatchError: The optimistic lock on entity VersionedBike failed, version 1 was expected, but is actually 2\./,
        );
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t706] Leyyo entity routes without If-Match and without ?revision: both PUTs answer 200 and the first change is gone; a stale _revision in the body is a 409 RevisionConflictError since `@leyyo/entity-http` of 2026-12-24 (it was dropped, not compared, before) and the current one passes. On routes of EntityApi(Bike, { requireRevision: true }) the same PUT, a PATCH, a DELETE and an If-Match: * are 428 RevisionRequiredError and write nothing; a stale revision is 409 or 412 and the one that was read passes',
      async () => {
        const { id } = await seedEntity();
        const path = `/entity/bikes/${id}`;
        const first = await call(leyyo, 'PUT', path, A_PUT);
        const second = await call(leyyo, 'PUT', path, B_PUT);
        assert.deepEqual([first.status, second.status], [200, 200]);
        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 5, price: 950, revision: 3 });
        // The client sends back the record it read at revision 1: refused, the bike stays at 3.
        const stale = await call(leyyo, 'PUT', path, { ...A_PUT, _revision: 1 });
        assert.deepEqual(stable(stale), revisionConflict(id, 3));
        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 5, price: 950, revision: 3 });
        // With the revision it is at, the same body is written at revision 4.
        const third = await call(leyyo, 'PUT', path, { ...A_PUT, _revision: 3 });
        assert.equal(third.status, 200);
        assert.deepEqual(fieldsOf(third), { stock: 4, price: 900, revision: 4 });

        // The same bikes under `/strict/bikes`, whose API sets `requireRevision`.
        const strict = `/strict/bikes/${id}`;
        for (const [method, body, headers] of [
          ['PUT', B_PUT, {}],
          ['PATCH', { price: 950 }, {}],
          ['PATCH', { price: 950 }, { 'If-Match': '*' }],
          ['DELETE', undefined, {}],
        ] as const) {
          const refused = await call(leyyo, method, strict, body, headers);
          assert.equal(refused.status, 428, `${method} ${JSON.stringify(headers)}`);
          assert.deepEqual(stable(refused), revisionRequired(id));
          assert.equal(refused.etag, null);
        }
        const staleQuery = await call(leyyo, 'PATCH', `${strict}?revision=1`, { price: 950 });
        assert.deepEqual(stable(staleQuery), revisionConflict(id, 4));
        const staleTag = await call(leyyo, 'PUT', strict, B_PUT, { 'If-Match': '"rev-1"' });
        assert.deepEqual(stable(staleTag), revisionPrecondition(id, 4));
        // A stale `_revision` in the body is a condition like `?revision` (it was taken for no
        // revision, a 428, before `@leyyo/entity-http` of 2026-12-24).
        const staleBody = await call(leyyo, 'PUT', strict, { ...B_PUT, _revision: 1 });
        assert.deepEqual(stable(staleBody), revisionConflict(id, 4));
        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 4, price: 900, revision: 4 });
        const named = await call(leyyo, 'PATCH', `${strict}?revision=4`, { price: 950 });
        assert.equal(named.status, 200);
        assert.deepEqual(fieldsOf(named), { stock: 4, price: 950, revision: 5 });
        const tagged = await call(leyyo, 'DELETE', strict, undefined, { 'If-Match': '"rev-5"' });
        assert.equal(tagged.status, 204);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t707] Leyyo entity routes with the revision of the client: a stale If-Match is 412 RevisionPreconditionError, a stale ?revision is 409 RevisionConflictError (PUT and PATCH), nothing is written, and both answers name the current revision (in the params, the 412 also as its ETag; neither did before `@leyyo/entity-http` of 2026-12-24)',
      async () => {
        const { id, etag } = await seedEntity();
        const path = `/entity/bikes/${id}`;
        assert.equal(etag, '"rev-1"');
        const first = await call(leyyo, 'PUT', path, A_PUT, { 'If-Match': etag });
        assert.equal(first.status, 200);
        assert.equal(first.etag, '"rev-2"');
        const unchanged = await call(leyyo, 'GET', path, undefined, { 'If-None-Match': '"rev-2"' });
        assert.equal(unchanged.status, 304);

        const stale = await call(leyyo, 'PUT', path, B_PUT, { 'If-Match': etag });
        assert.equal(stale.status, 412);
        assert.deepEqual(stable(stale), revisionPrecondition(id, 2));
        // The answer names the revision the record is at, in its params and as its ETag.
        assert.equal(stale.etag, '"rev-2"');

        const byQuery = await call(leyyo, 'PUT', `${path}?revision=1`, B_PUT);
        assert.equal(byQuery.status, 409);
        assert.deepEqual(stable(byQuery), revisionConflict(id, 2));
        const patch = await call(leyyo, 'PATCH', `${path}?revision=1`, { price: 950 });
        assert.equal(patch.status, 409);
        assert.deepEqual(stable(patch), revisionConflict(id, 2));
        // A weak tag of the current revision is refused too: If-Match compares strongly.
        const weak = await call(leyyo, 'PUT', path, B_PUT, { 'If-Match': 'W/"rev-2"' });
        assert.equal(weak.status, 412);

        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 4, price: 900, revision: 2 });
        // With the revision read again the write of the second client passes.
        const again = await call(
          leyyo,
          'PUT',
          path,
          { ...B_PUT, stock: 4 },
          { 'If-Match': '"rev-2"' },
        );
        assert.equal(again.status, 200);
        assert.deepEqual(fieldsOf(again), { stock: 4, price: 950, revision: 3 });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t708] an optimistic check written by hand (UPDATE ... WHERE version = the one read) on both sides: the stale write is 409 with the current version in the body and writes nothing; a write without a version is refused by the validation (Leyyo 422, NestJS 400)',
      async () => {
        for (const [app, isLeyyo] of [
          [leyyo, true],
          [nest, false],
        ] as const) {
          const id = await seed();
          const path = `/checked/bikes/${String(id)}`;
          const first = await call(app, 'PUT', path, { ...A_PUT, version: 1 });
          assert.equal(first.status, 200);
          assert.equal((first.body as Json)['version'], 2);
          const stale = await call(app, 'PUT', path, { ...B_PUT, version: 1 });
          assert.equal(stale.status, 409);
          if (isLeyyo) {
            assert.deepEqual(stable(stale), staleBike(id, 1, 2));
          } else {
            assert.deepEqual(stale.body, nestStale(id, 1, 2));
          }
          const missing = await call(app, 'PUT', path, B_PUT);
          assert.equal(missing.status, isLeyyo ? 422 : 400);
          assert.deepEqual(await rowOf(id), { id, ...A_PUT, version: 2 });
        }
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('each client sends only the field it changed (PATCH)', () => {
    test(
      '[nvl-t709] a PATCH of the stock and a PATCH of the price, one after the other and both at once: no row loses either, with no code for it (Leyyo statements, NestJS update(), Leyyo entity)',
      async () => {
        for (const [app, base] of [
          [leyyo, '/plain/bikes'],
          [nest, '/saved/bikes'],
        ] as const) {
          const id = await seed();
          const path = `${base}/${String(id)}`;
          const first = await call(app, 'PATCH', path, { stock: 4 });
          const second = await call(app, 'PATCH', path, { price: 950 });
          assert.deepEqual([first.status, second.status], [200, 200], base);
          const both = await atOnce(2, (i) =>
            call(app, 'PATCH', path, i === 0 ? { stock: 3 } : { price: 990 }),
          );
          assert.deepEqual(statusesOf(both), { 200: 2 }, base);
          const row = await rowOf(id);
          assert.deepEqual([row?.stock, row?.price], [3, 990], base);
        }
        const { id } = await seedEntity();
        const first = await call(leyyo, 'PATCH', `/entity/bikes/${id}`, { stock: 4 });
        const second = await call(leyyo, 'PATCH', `/entity/bikes/${id}`, { price: 950 });
        assert.deepEqual([first.status, second.status], [200, 200]);
        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 4, price: 950, revision: 3 });
      },
      TEST_TIMEOUT_MS,
    );
  });

  test(
    '[nvl-t1140] what a PATCH of one field writes: TypeORM sets that column; the Leyyo entity writes its whole record under a CAS',
    async () => {
      const [leyyoLogged, nestLogged] = await Promise.all([
        apps.start('leyyo', 'main', {
          DEPLOY_ENV: 'development',
          SALE_PAUSE_MS: '0',
          LOG_LEVEL: 'debug',
          NO_COLOR: '1',
        }),
        apps.start('nest', 'main', { NVL_SQL_LOG: 'on', NO_COLOR: '1' }),
      ]);
      try {
        const id = await seed();
        const before = nestLogged.output.length;
        assert.equal(
          (await call(nestLogged, 'PATCH', `/saved/bikes/${String(id)}`, { stock: 4 })).status,
          200,
        );
        const nestOut = nestLogged.output.slice(before);
        const entity = await seedEntity();
        const from = leyyoLogged.output.length;
        assert.equal(
          (await call(leyyoLogged, 'PATCH', `/entity/bikes/${entity.id}`, { stock: 4 })).status,
          200,
        );
        const leyyoOut = leyyoLogged.output.slice(from);
        // TypeORM: the given column only, then the read of the answer.
        const nestStatements = nestOut
          .split('\n')
          .filter((l) => l.startsWith('query: '))
          .map((l) => l.slice('query: '.length).split(' -- ')[0]);
        assert.equal(nestStatements.length, 2, nestOut);
        assert.equal(
          nestStatements[0],
          'UPDATE "nvl_lost_update"."bikes" SET "stock" = $1 WHERE "id" = $2',
        );
        assert.match(String(nestStatements[1]), /^SELECT .* FROM "nvl_lost_update"\."bikes"/);
        // Leyyo: the record is read, then written whole (every field of the bike and the
        // revision) where its CAS is still the one that was read; a CAS that moved is tried again.
        const leyyoStatements = leyyoOut
          .split('\n')
          .filter((l) => l.startsWith('{'))
          .map((l) => JSON.parse(l) as { message?: string; fields?: Record<string, unknown> })
          .filter((l) => l.message === 'sql statement')
          .map((l) => l.fields ?? {});
        assert.equal(leyyoStatements.length, 2, leyyoOut);
        assert.match(
          String(leyyoStatements[0]?.['sql']),
          /^SELECT .* FROM "nvl_lost_update"\."entity_bikes" d WHERE d\."key" = \$1$/,
        );
        assert.equal(
          leyyoStatements[1]?.['sql'],
          'UPDATE "nvl_lost_update"."entity_bikes" SET "value" = $1::jsonb, "cas" = $2 WHERE "cas" = $3 AND "key" = $4',
        );
        const written = JSON.parse(
          String((leyyoStatements[1]?.['params'] as unknown[])[0]),
        ) as Record<string, unknown>;
        assert.deepEqual(
          [written['model'], written['price'], written['stock'], written['_revision']],
          ['Corvelli', 900, 4, 2],
        );
      } finally {
        await Promise.all([leyyoLogged.stop(), nestLogged.stop()]);
      }
    },
    TEST_TIMEOUT_MS,
  );

  describe('a delete', () => {
    test(
      '[nvl-t710] a delete against a stale revision: 412 on the Leyyo entity route with If-Match, 409 on both hand-written rows, and the bike stays; the rows without a check delete it with 204',
      async () => {
        const entity = await seedEntity();
        await call(leyyo, 'PATCH', `/entity/bikes/${entity.id}`, { price: 950 });
        const refused = await call(leyyo, 'DELETE', `/entity/bikes/${entity.id}`, undefined, {
          'If-Match': entity.etag,
        });
        assert.equal(refused.status, 412);
        assert.deepEqual(stable(refused), revisionPrecondition(entity.id, 2));
        assert.equal((await entityOf(entity.id)).status, 200);
        const removed = await call(leyyo, 'DELETE', `/entity/bikes/${entity.id}`, undefined, {
          'If-Match': '"rev-2"',
        });
        assert.equal(removed.status, 204);
        assert.equal((await entityOf(entity.id)).status, 404);

        for (const [app, isLeyyo] of [
          [leyyo, true],
          [nest, false],
        ] as const) {
          const id = await seed();
          const path = `/checked/bikes/${String(id)}`;
          await call(app, 'PUT', path, { ...A_PUT, version: 1 });
          const stale = await call(app, 'DELETE', `${path}?version=1`);
          assert.equal(stale.status, 409);
          if (isLeyyo) {
            assert.deepEqual(stable(stale), staleBike(id, 1, 2));
          } else {
            assert.deepEqual(stale.body, nestStale(id, 1, 2));
          }
          assert.equal((await rowOf(id))?.version, 2);
          assert.equal((await call(app, 'DELETE', `${path}?version=2`)).status, 204);
          assert.equal(await rowOf(id), undefined);
        }

        for (const [app, base] of [
          [leyyo, '/plain/bikes'],
          [nest, '/saved/bikes'],
        ] as const) {
          const id = await seed();
          await call(app, 'PATCH', `${base}/${String(id)}`, { price: 950 });
          const reply = await call(app, 'DELETE', `${base}/${String(id)}`, undefined, {
            'If-Match': '"rev-1"',
          });
          assert.equal(reply.status, 204, base);
          assert.equal(await rowOf(id), undefined);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t711] Leyyo entity DELETE with a stale ?revision and no If-Match: 409 RevisionConflictError as on PUT and PATCH, the bike stays and the parameter is not dropped; with the current revision 204 and the bike is gone',
      async () => {
        const { id } = await seedEntity();
        await call(leyyo, 'PATCH', `/entity/bikes/${id}`, { price: 950 });
        const from = leyyo.output.length;
        const stale = await call(leyyo, 'DELETE', `/entity/bikes/${id}?revision=1`);
        assert.equal(stale.status, 409);
        assert.deepEqual(stable(stale), revisionConflict(id, 2));
        assert.deepEqual(fieldsOf(await entityOf(id)), { stock: 5, price: 950, revision: 2 });
        assert.doesNotMatch(leyyo.output.slice(from), /undeclared input fields were dropped/);

        const current = await call(leyyo, 'DELETE', `/entity/bikes/${id}?revision=2`);
        assert.equal(current.status, 204);
        assert.equal((await entityOf(id)).status, 404);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t712] a PUT of a client whose bike another client deleted: Leyyo entity 404, both hand-written rows 409 with current null, Leyyo on statements 204 with nothing written, and repository.save of NestJS answers 200 and stores the bike again under a new id',
      async () => {
        const entity = await seedEntity();
        await call(leyyo, 'DELETE', `/entity/bikes/${entity.id}`);
        const gone = await call(leyyo, 'PUT', `/entity/bikes/${entity.id}`, B_PUT);
        assert.equal(gone.status, 404);
        assert.equal((gone.body as Json)['name'], 'leyyo.entity.RecordNotFoundError');

        const checkedLeyyo = await seed();
        await pool.query('DELETE FROM nvl_lost_update.bikes WHERE id = $1', [checkedLeyyo]);
        const leyyoReply = await call(leyyo, 'PUT', `/checked/bikes/${String(checkedLeyyo)}`, {
          ...B_PUT,
          version: 1,
        });
        assert.deepEqual(stable(leyyoReply), staleBike(checkedLeyyo, 1, null));
        const nestReply = await call(nest, 'PUT', `/checked/bikes/${String(checkedLeyyo)}`, {
          ...B_PUT,
          version: 1,
        });
        assert.deepEqual(nestReply.body, nestStale(checkedLeyyo, 1, null));

        const plain = await seed();
        await call(leyyo, 'DELETE', `/plain/bikes/${String(plain)}`);
        const silent = await call(leyyo, 'PUT', `/plain/bikes/${String(plain)}`, B_PUT);
        assert.equal(silent.status, 204);
        assert.equal(await rowOf(plain), undefined);

        const saved = await seed();
        await call(nest, 'DELETE', `/saved/bikes/${String(saved)}`);
        const reborn = await call(nest, 'PUT', `/saved/bikes/${String(saved)}`, B_PUT);
        assert.equal(reborn.status, 200);
        const newId = (reborn.body as Json)['id'] as number;
        assert.notEqual(newId, saved);
        assert.equal(await rowOf(saved), undefined);
        assert.deepEqual(await rowOf(newId), { id: newId, ...B_PUT, version: 1 });
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('20 sales of one bike at once', () => {
    test(
      '[nvl-t713] the handler reads the stock, takes one off and writes it back, with no code against the race: every sale answers a success on both sides and sales are lost (the stock ends above 80)',
      async () => {
        for (const [app, base, ok] of [
          [leyyo, '/plain/bikes', 201],
          [nest, '/saved/bikes', 200],
          [nest, '/versioned/bikes', 200],
        ] as const) {
          const id = await seed(FULL_STOCK);
          const replies = await atOnce(AT_ONCE, () =>
            call(app, 'POST', `${base}/${String(id)}/sell`),
          );
          assert.deepEqual(statusesOf(replies), { [ok]: AT_ONCE }, base);
          const stock = (await rowOf(id))?.stock ?? 0;
          assert.ok(
            stock > FULL_STOCK - AT_ONCE && stock < FULL_STOCK,
            `${base}: ${String(stock)}`,
          );
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t714] the sale as one statement (stock = stock - 1; repository.decrement of TypeORM): 20 successes and the stock is exactly 80 on both sides',
      async () => {
        for (const [app, base, ok] of [
          [leyyo, '/plain/bikes', 201],
          [nest, '/saved/bikes', 200],
        ] as const) {
          const id = await seed(FULL_STOCK);
          const replies = await atOnce(AT_ONCE, () =>
            call(app, 'POST', `${base}/${String(id)}/sell-atomic`),
          );
          assert.deepEqual(statusesOf(replies), { [ok]: AT_ONCE }, base);
          assert.equal((await rowOf(id))?.stock, FULL_STOCK - AT_ONCE, base);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t715] the read and the write under a row lock in one transaction (Leyyo @Transactional with FOR UPDATE, TypeORM's pessimistic_write): 20 successes, the stock is exactly 80 and no answer is an error",
      async () => {
        for (const [app, ok] of [
          [leyyo, 201],
          [nest, 200],
        ] as const) {
          const id = await seed(FULL_STOCK);
          const replies = await atOnce(AT_ONCE, () =>
            call(app, 'POST', `/locked/bikes/${String(id)}/sell`),
          );
          assert.deepEqual(statusesOf(replies), { [ok]: AT_ONCE });
          assert.equal((await rowOf(id))?.stock, FULL_STOCK - AT_ONCE);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t716] the Leyyo entity repository, read then update, with two sales that overlap: with the revision that was read the second sale is 409 RevisionConflictError and the stock is right; without it both answer 201 and one sale is lost. With 20 at once: with the revision one sale is 201, 19 are 409 and the stock is 99; without it all 20 answer 201 and the stock is 99, 19 sales lost with no error. With `change` the two that overlap both land (stock 98), six at once all land, and of 20 at once every sale that answers 201 is in the stock and the rest are 409',
      async () => {
        /** Two sales, the second sent while the first is between its read and its write. */
        const overlap = async (route: string): Promise<{ statuses: number[]; stock: unknown }> => {
          const { id } = await seedEntity(FULL_STOCK);
          const first = call(leyyo, 'POST', `/entity/bikes/${id}/${route}`);
          await new Promise((resolve) => {
            setTimeout(resolve, SALE_PAUSE_MS / 2);
          });
          const second = call(leyyo, 'POST', `/entity/bikes/${id}/${route}`);
          const replies = await Promise.all([first, second]);
          if (replies[1].status === 409) {
            assert.deepEqual(stable(replies[1]), revisionConflict(id, 2));
          }
          return {
            statuses: replies.map((r) => r.status),
            stock: fieldsOf(await entityOf(id))['stock'],
          };
        };
        assert.deepEqual(await overlap('sell-checked'), { statuses: [201, 409], stock: 99 });
        assert.deepEqual(await overlap('sell'), { statuses: [201, 201], stock: 99 });

        // 20 at once, all read stock 100 before the first write (the sale pauses 400 ms).
        const checked = await seedEntity(FULL_STOCK);
        const refusals = await atOnce(AT_ONCE, () =>
          call(leyyo, 'POST', `/entity/bikes/${checked.id}/sell-checked`),
        );
        assert.deepEqual(statusesOf(refusals), { 201: 1, 409: AT_ONCE - 1 });
        assert.deepEqual(stable(withStatus(refusals, 409)), revisionConflict(checked.id));
        assert.deepEqual(fieldsOf(await entityOf(checked.id)), {
          stock: FULL_STOCK - 1,
          price: 900,
          revision: 2,
        });

        // Without the revision the repository takes every write, since `@leyyo/entity` 2.0.73
        // trying again after a conflict: each writes the 99 it computed from its own read.
        const unchecked = await seedEntity(FULL_STOCK);
        const sales = await atOnce(AT_ONCE, () =>
          call(leyyo, 'POST', `/entity/bikes/${unchecked.id}/sell`),
        );
        assert.deepEqual(statusesOf(sales), { 201: AT_ONCE });
        const after = fieldsOf(await entityOf(unchecked.id));
        assert.equal(after['stock'], FULL_STOCK - 1);
        // A write that changes nothing moves no revision, so the 19 that lost the race leave no trace.
        assert.equal(after['revision'], 2);

        // `change` (`@leyyo/entity` 2.0.98) works the sale out from the record as the store holds
        // it, and on a conflict reads it again and works it out again: the two that overlap both
        // land, and no sale is lost.
        assert.deepEqual(await overlap('sell-changed'), { statuses: [201, 201], stock: 98 });
        // As many at once as the repository has tries for: every sale lands.
        const sure = await seedEntity(FULL_STOCK);
        const sureSales = await atOnce(SURE_AT_ONCE, () =>
          call(leyyo, 'POST', `/entity/bikes/${sure.id}/sell-changed`),
        );
        assert.deepEqual(statusesOf(sureSales), { 201: SURE_AT_ONCE });
        assert.equal(fieldsOf(await entityOf(sure.id))['stock'], FULL_STOCK - SURE_AT_ONCE);
        // 20 at once: the tries run out for some, which answer 409 instead of losing their sale;
        // the stock is right for every 201.
        const many = await seedEntity(FULL_STOCK);
        const manySales = await atOnce(AT_ONCE, () =>
          call(leyyo, 'POST', `/entity/bikes/${many.id}/sell-changed`),
        );
        const counted = statusesOf(manySales);
        const sold = counted[201] ?? 0;
        assert.equal(sold + (counted[409] ?? 0), AT_ONCE, JSON.stringify(counted));
        assert.ok(sold >= SURE_AT_ONCE, JSON.stringify(counted));
        assert.equal(fieldsOf(await entityOf(many.id))['stock'], FULL_STOCK - sold);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('20 writers of one bike at once', () => {
    test(
      '[nvl-t717] every writer names the revision it read: one write passes and 19 are refused, with no 500, on the Leyyo entity routes (If-Match 412, ?revision 409) and on both hand-written rows (409)',
      async () => {
        const byHeader = await seedEntity();
        const headers = { 'If-Match': byHeader.etag };
        const tagged = await atOnce(AT_ONCE, (i) =>
          call(
            leyyo,
            'PUT',
            `/entity/bikes/${byHeader.id}`,
            { ...B_PUT, price: 1000 + i },
            headers,
          ),
        );
        assert.deepEqual(statusesOf(tagged), { 200: 1, 412: AT_ONCE - 1 });
        assert.deepEqual(fieldsOf(await entityOf(byHeader.id)), fieldsOf(withStatus(tagged, 200)));

        const byQuery = await seedEntity();
        const queried = await atOnce(AT_ONCE, (i) =>
          call(leyyo, 'PATCH', `/entity/bikes/${byQuery.id}?revision=1`, { price: 1000 + i }),
        );
        assert.deepEqual(statusesOf(queried), { 200: 1, 409: AT_ONCE - 1 });
        assert.equal(fieldsOf(await entityOf(byQuery.id))['revision'], 2);

        for (const app of [leyyo, nest]) {
          const id = await seed();
          const replies = await atOnce(AT_ONCE, (i) =>
            call(app, 'PUT', `/checked/bikes/${String(id)}`, {
              ...B_PUT,
              price: 1000 + i,
              version: 1,
            }),
          );
          assert.deepEqual(statusesOf(replies), { 200: 1, 409: AT_ONCE - 1 });
          const row = await rowOf(id);
          const written = (withStatus(replies, 200).body as Json)['price'];
          assert.deepEqual([row?.version, row?.price], [2, written]);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      "[nvl-t718] NestJS with TypeORM's optimistic lock on the read: the version is compared at the read and not at the write, so writers at once pass together; in a round of 20 more than one is answered 200, every other answer is a 500, and the stored version is not 1 plus the writes",
      async () => {
        const path = (id: number): string => `/versioned/bikes/${String(id)}/by-lock`;
        let passed = 0;
        let version = 0;
        // The race is not the same every time: up to five rounds, until one shows it.
        for (let round = 0; round < 5 && (passed < 2 || version >= 1 + passed); round += 1) {
          const id = await seed();
          const replies = await atOnce(AT_ONCE, (i) =>
            call(nest, 'PUT', path(id), { ...B_PUT, price: 1000 + i, version: 1 }),
          );
          const counts = statusesOf(replies);
          passed = counts[200] ?? 0;
          assert.equal(passed + (counts[500] ?? 0), AT_ONCE, JSON.stringify(counts));
          version = (await rowOf(id))?.version ?? 0;
        }
        assert.ok(passed > 1, `passed: ${String(passed)}`);
        assert.ok(
          version < 1 + passed,
          `version ${String(version)} after ${String(passed)} writes`,
        );
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t719] no writer names a revision: Leyyo on statements and NestJS update() answer 200 to 20 and to 100 PATCHes at once; the Leyyo entity route (PATCH and PUT) tries a write again 5 times, so 6 at once always land (revision 7), while of 20 and of 100 at once each is a 200 with a revision of its own or a 409 "changed since it was read", the stored revision is 1 plus the 200s and the stored price is the last 200\'s; of 100 some are 409',
      async () => {
        for (const [app, base] of [
          [leyyo, '/plain/bikes'],
          [nest, '/saved/bikes'],
        ] as const) {
          for (const writers of [AT_ONCE, MANY_AT_ONCE]) {
            const id = await seed();
            const replies = await atOnce(writers, (i) =>
              call(app, 'PATCH', `${base}/${String(id)}`, { price: 1000 + i }),
            );
            assert.deepEqual(statusesOf(replies), { 200: writers }, base);
          }
        }

        /**
         * `writers` unconditional writes of one new entity bike at once, and what holds whatever the
         * timing: every answer is a 200 or the documented 409, every 200 is a revision of its own
         * (2, 3, ... with no gap), the record is at the last of them with its price, and at least
         * `SURE_AT_ONCE` land (all of them when there are no more). Returns how many landed.
         */
        const writeAtOnce = async (method: 'PATCH' | 'PUT', writers: number): Promise<number> => {
          const label = `${method} x ${String(writers)}`;
          const { id } = await seedEntity();
          const replies = await atOnce(writers, (i) =>
            call(
              leyyo,
              method,
              `/entity/bikes/${id}`,
              method === 'PUT' ? { ...B_PUT, price: 1000 + i } : { price: 1000 + i },
            ),
          );
          const landed = replies.filter((r) => r.status === 200);
          const refused = replies.filter((r) => r.status === 409);
          assert.equal(
            landed.length + refused.length,
            writers,
            `${label}: ${JSON.stringify(statusesOf(replies))}`,
          );
          // A refused caller is told so: the error by its name, the entity and the id, nothing vague.
          for (const reply of refused) {
            assert.deepEqual(stable(reply), revisionConflict(id), label);
          }
          // Each write that was answered 200 is one revision, and says which: none was overwritten
          // unseen, none was answered 200 without being stored.
          const revisions = landed.map((r) => (r.body as Json)['_revision'] as number);
          assert.deepEqual(
            revisions.toSorted((a, b) => a - b),
            landed.map((_, index) => index + 2),
            label,
          );
          assert.deepEqual(
            landed.map((r) => r.etag),
            revisions.map((r) => `"rev-${String(r)}"`),
            label,
          );
          const last = landed.find((r) => (r.body as Json)['_revision'] === 1 + landed.length);
          const stored = fieldsOf(await entityOf(id));
          assert.deepEqual(
            [stored['revision'], stored['price']],
            [1 + landed.length, (last?.body as Json | undefined)?.['price']],
            label,
          );
          // A try fails only when another writer's write landed since its read, and every writer
          // lands once: a refused writer saw 6 others land.
          assert.ok(
            landed.length >= Math.min(writers, SURE_AT_ONCE),
            `${label}: ${String(landed.length)}`,
          );
          return landed.length;
        };

        for (const method of ['PATCH', 'PUT'] as const) {
          // No more writers than the tries of one write: nobody can run out of tries.
          assert.equal(await writeAtOnce(method, SURE_AT_ONCE), SURE_AT_ONCE, method);
          // 20 at once: all land when the timing is kind, some are 409 when it is not (4 and 5 of
          // 20 on a busy machine, 2026-12-07 and 2026-12-10); what holds either way is in writeAtOnce.
          await writeAtOnce(method, AT_ONCE);
        }

        // Far past the tries of the repository: of 100 at once some are refused. How many land
        // is timing again (most of them on a quiet machine, 11 to 15 beside twelve busy processes);
        // writeAtOnce holds the floor of 6.
        const written = await writeAtOnce('PATCH', MANY_AT_ONCE);
        assert.ok(written < MANY_AT_ONCE, `written: ${String(written)}`);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('the row is locked by another transaction', () => {
    test(
      '[nvl-t720] every write of every row waits for the lock with no answer (1.5 s here), a read answers at once, and every write answers a success once the lock is gone',
      async () => {
        const id = await seed();
        const entity = await seedEntity();
        const client = await pool.connect();
        const answered = new Set<string>();
        try {
          await client.query('BEGIN');
          await client.query('SELECT 1 FROM nvl_lost_update.bikes WHERE id = $1 FOR UPDATE', [id]);
          await client.query(
            'SELECT 1 FROM nvl_lost_update.entity_bikes WHERE key = $1 FOR UPDATE',
            [entity.id],
          );
          const writes: Record<string, Promise<Reply>> = {
            leyyoPlain: call(leyyo, 'PATCH', `/plain/bikes/${String(id)}`, { price: 901 }),
            leyyoLocked: call(leyyo, 'POST', `/locked/bikes/${String(id)}/sell`),
            leyyoEntity: call(leyyo, 'PATCH', `/entity/bikes/${entity.id}`, { price: 901 }),
            nestSaved: call(nest, 'PATCH', `/saved/bikes/${String(id)}`, { price: 902 }),
            nestLocked: call(nest, 'POST', `/locked/bikes/${String(id)}/sell`),
          };
          for (const [name, write] of Object.entries(writes)) {
            void write.then(() => answered.add(name));
          }
          const reads = await Promise.all([
            call(leyyo, 'GET', `/plain/bikes/${String(id)}`),
            call(nest, 'GET', `/saved/bikes/${String(id)}`),
            call(leyyo, 'GET', `/entity/bikes/${entity.id}`),
          ]);
          assert.deepEqual(statusesOf(reads), { 200: 3 });
          await new Promise((resolve) => {
            setTimeout(resolve, LOCK_HOLD_MS);
          });
          assert.deepEqual([...answered], []);
          await client.query('COMMIT');
          const replies = await Promise.all(Object.values(writes));
          assert.deepEqual(statusesOf(replies), { 200: 4, 201: 1 });
          assert.equal((await rowOf(id))?.stock, 3);
        } finally {
          await client.query('ROLLBACK');
          client.release();
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t721] with a statement timeout of 1 s on both sides (SQL_POSTGRES_STATEMENT_TIMEOUT_MS; statement_timeout in extra of TypeORM): Leyyo answers 504 with the name leyyo.core.GatewayTimeoutError, NestJS 500, nothing is written, and the next write after the lock passes',
      async () => {
        const id = await seed();
        const entity = await seedEntity(5, leyyoTimed);
        const client = await pool.connect();
        const leyyoFrom = leyyoTimed.output.length;
        const nestFrom = nestTimed.output.length;
        try {
          await client.query('BEGIN');
          await client.query('SELECT 1 FROM nvl_lost_update.bikes WHERE id = $1 FOR UPDATE', [id]);
          await client.query(
            'SELECT 1 FROM nvl_lost_update.entity_bikes WHERE key = $1 FOR UPDATE',
            [entity.id],
          );
          const [plain, viaEntity, saved] = await Promise.all([
            call(leyyoTimed, 'PATCH', `/plain/bikes/${String(id)}`, { price: 901 }),
            call(leyyoTimed, 'PATCH', `/entity/bikes/${entity.id}`, { price: 901 }),
            call(nestTimed, 'PATCH', `/saved/bikes/${String(id)}`, { price: 902 }),
          ]);
          for (const reply of [plain, viaEntity]) {
            assert.equal(reply.status, 504);
            // The application runs in development: since @leyyo/core 2.0.305 the hidden 504 says
            // what it hides (`chain`), the SQL timeout and the driver's cancel (nvl-1020).
            assert.deepEqual(stable(reply), {
              name: 'leyyo.core.GatewayTimeoutError',
              message: 'Gateway timeout',
              params: {},
              status: 504,
              chain: [
                {
                  name: 'leyyo.sql.SqlTimeoutError',
                  message: 'SQL database main did not finish the statement in time (execute)',
                },
                { name: 'error', message: 'canceling statement due to statement timeout' },
              ],
            });
          }
          assert.equal(saved.status, 500);
          assert.deepEqual(saved.body, NEST_500);
          await client.query('COMMIT');
        } finally {
          await client.query('ROLLBACK');
          client.release();
        }
        assert.equal((await rowOf(id))?.price, 900);
        await leyyoTimed.outputMatching(/SqlTimeoutError/);
        assert.match(leyyoTimed.output.slice(leyyoFrom), /leyyo\.sql\.SqlTimeoutError/);
        await nestTimed.outputMatching(/statement timeout/);
        assert.match(
          nestTimed.output.slice(nestFrom),
          /ERROR \[ExceptionsHandler\] QueryFailedError: canceling statement due to statement timeout/,
        );
        const after = await Promise.all([
          call(leyyoTimed, 'PATCH', `/plain/bikes/${String(id)}`, { price: 901 }),
          call(leyyoTimed, 'PATCH', `/entity/bikes/${entity.id}`, { price: 901 }),
          call(nestTimed, 'PATCH', `/saved/bikes/${String(id)}`, { stock: 4 }),
        ]);
        assert.deepEqual(statusesOf(after), { 200: 3 });
      },
      TEST_TIMEOUT_MS,
    );
  });
});
