// Soft delete and restore (nvl-54) on a real PostgreSQL (`ly-postgres`, `SQL_POSTGRES_*`; every
// test is skipped without it). Three rows, each a built application in a process of its own:
// Leyyo with the standard routes of `@leyyo/entity-http` over the entity store (and the same
// application once more with a security provider, for the trash list), NestJS with
// TypeORM's `@DeleteDateColumn`, `softDelete` and `restore` written into a service, and NestJS on
// `@dataui/crud` with `query.softDelete`. The suite creates the schemas `nvl_soft_delete_leyyo`
// and `nvl_soft_delete_nest` and drops them; each application makes its own tables at its start.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import pg from 'pg';
import type { ShopApp, ShopExit, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  itemsOf,
  linesMatching,
  logSince,
  sizeOf,
  stable,
  startRow,
  type Json,
  type NewBike,
  type Row,
  type RowName,
} from './rows.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;
const LAZY_EXIT_TIMEOUT_MS = 20_000;
const LEYYO_SCHEMA = 'nvl_soft_delete_leyyo';
const NEST_SCHEMA = 'nvl_soft_delete_nest';
const NEST_500 = { statusCode: 500, message: 'Internal server error' };
/** How far the clock of the database may be from the clock of the suite. */
const CLOCK_SLACK_MS = 120_000;

let pool: pg.Pool;
let rows = {} as Record<RowName, Row>;
/** The Leyyo application with a security provider (`staff.main.ts`), on the schema of the Leyyo row. */
let staffApp: ShopApp;
let sequence = 0;
/** The entry point with a repository that is `@Injectable()` without `eager` (nvl-t641). */
let lazyTask: ShopExit = { code: null, output: '' };
let lazyTables: string[] = [];
let lazyProduction = { output: '', status: 0 };
let lazyDevelopment = { output: '', status: 0 };

/**
 * Runs `dist/lazy.main.js` of the Leyyo application with `env` until it stops on its own, as
 * `apps.exit` does, which takes no environment.
 */
const lazyExit = (env: Readonly<Record<string, string>>): Promise<ShopExit> =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['dist/lazy.main.js'], {
      cwd: apps.folderOf('leyyo'),
      env: { ...process.env, ...env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, LAZY_EXIT_TIMEOUT_MS);
    child.once('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });

/** Starts `dist/lazy.main.js` in an environment, asks for the bikes and stops it. */
const lazyServed = async (deployEnv: string): Promise<{ output: string; status: number }> => {
  const app = await apps.start('leyyo', 'lazy.main', { DEPLOY_ENV: deployEnv });
  try {
    const reply = await app.send({ method: 'GET', path: '/bikes' });
    return { output: app.output, status: reply.status };
  } finally {
    await app.stop();
  }
};

/** A bike nobody stored yet: its SKU and its model are new. */
const fresh = (price = 900): NewBike => {
  sequence += 1;
  const n = String(sequence).padStart(3, '0');
  return { sku: `VL-${n}`, model: `Corvelli ${n}`, price };
};

/** Stores a bike and gives its id as the paths take it; the write must answer 201. */
const stored = async (row: Row, bike: NewBike): Promise<string> => {
  const reply = await row.create(bike);
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  return String((reply.body as Json)['id']);
};

/** A stored bike that was deleted; the delete must answer as the row answers a delete. */
const deleted = async (row: Row, bike: NewBike = fresh()): Promise<string> => {
  const id = await stored(row, bike);
  const reply = await row.remove(id);
  assert.ok(reply.status === 200 || reply.status === 204, JSON.stringify(reply.body));
  return id;
};

const skusOf = (items: readonly Json[]): unknown[] => items.map((i) => i['sku']);
const get = (row: Row, path: string): Promise<ShopReply> => row.app.send({ method: 'GET', path });
/** `GET /bikes/trash` of `@leyyo/entity-http`, as the caller the `User-Id` header names. */
const trashOf = (app: ShopApp, user?: string, query = ''): Promise<ShopReply> =>
  app.send({
    method: 'GET',
    path: `/bikes/trash${query}`,
    headers: user === undefined ? {} : { 'User-Id': user },
  });
/** Leyyo's answer to a caller without the permission of the trash list. */
const TRASH_DENIED: Json = {
  name: 'leyyo.entity.TrashDeniedError',
  message: 'Listing the trash of velo.shop.Bike needs the permission velo.shop.Bike:trash',
  params: { entity: 'velo.shop.Bike', permission: 'velo.shop.Bike:trash' },
  status: 403,
};

/**
 * Leyyo's answer for a bike that is not there, in the trash or never stored. Since `@leyyo/core`
 * 2.0.165 an error body has no `services` for a plain HTTP caller; the deep comparisons say so.
 */
const notFound = (id: string): Json => ({
  name: 'leyyo.entity.RecordNotFoundError',
  message: `velo.shop.Bike ${id} was not found`,
  params: { entity: 'velo.shop.Bike', id },
  status: 404,
});
const nestNotFound = (id: string): Json => ({
  message: `Bike ${id} not found`,
  error: 'Not Found',
  statusCode: 404,
});
const DATAUI_NOT_FOUND = { message: 'Bike not found', error: 'Not Found', statusCode: 404 };

/** The row of a bike in the table of the NestJS side, as PostgreSQL holds it. */
const nestStored = async (
  id: string,
): Promise<{ price: number; deleted: string | null } | undefined> => {
  const result = await pool.query<{ price: number; deleted: string | null }>(
    `SELECT price, deleted_at::text AS deleted FROM ${NEST_SCHEMA}.bikes WHERE id = $1`,
    [Number(id)],
  );
  return result.rows[0];
};

/** The record of a bike in the table of the Leyyo side, as PostgreSQL holds it. */
const leyyoStored = async (id: string): Promise<Json | undefined> => {
  const result = await pool.query<{ value: Json }>(
    `SELECT value FROM ${LEYYO_SCHEMA}.bikes WHERE value->>'id' = $1`,
    [id],
  );
  return result.rows[0]?.value;
};

describe.skipIf(HOST === undefined)('soft delete and restore on PostgreSQL', () => {
  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    for (const schema of [LEYYO_SCHEMA, NEST_SCHEMA]) {
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await pool.query(`CREATE SCHEMA ${schema}`);
    }
    // The lazy entry first, on the empty schema (nvl-t641): its deploy step, then its start as
    // production and as development.
    lazyTask = await lazyExit({ DEPLOY_ENV: 'production', LEYYO_TASK: 'entity.schema' });
    const tables = await pool.query<{ name: string }>(
      `SELECT table_name AS name FROM information_schema.tables
        WHERE table_schema = $1 ORDER BY table_name`,
      [LEYYO_SCHEMA],
    );
    lazyTables = tables.rows.map((r) => r.name);
    lazyProduction = await lazyServed('production');
    lazyDevelopment = await lazyServed('development');
    // One after the other: the two NestJS rows synchronize the same tables.
    const leyyo = await startRow('leyyo');
    const nest = await startRow('nest');
    const dataui = await startRow('dataui');
    rows = { leyyo, nest, dataui };
    staffApp = await apps.start('leyyo', 'staff.main', { DEPLOY_ENV: 'development' });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([...Object.values(rows).map((r) => r.app), staffApp].map((a) => a.stop()));
    for (const schema of [LEYYO_SCHEMA, NEST_SCHEMA]) {
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    }
    await pool.end();
  });

  describe('delete and read', () => {
    test(
      '[nvl-t622] DELETE /bikes/:id then GET: 204 and 404 on Leyyo, 200 and 404 on both NestJS rows; the row stays in the table on all three',
      async () => {
        const leyyo = await stored(rows.leyyo, fresh());
        assert.deepEqual(await rows.leyyo.remove(leyyo), { status: 204, body: '' });
        const gone = await rows.leyyo.one(leyyo);
        assert.equal(gone.status, 404);
        assert.deepEqual(stable(gone), notFound(leyyo));
        assert.equal(typeof (await leyyoStored(leyyo))?.['_trashId'], 'string');

        const nest = await stored(rows.nest, fresh());
        assert.deepEqual(await rows.nest.remove(nest), { status: 200, body: '' });
        assert.deepEqual(await rows.nest.one(nest), { status: 404, body: nestNotFound(nest) });
        assert.notEqual((await nestStored(nest))?.deleted, null);

        const dataui = await stored(rows.dataui, fresh());
        assert.deepEqual(await rows.dataui.remove(dataui), { status: 200, body: '' });
        assert.deepEqual(await rows.dataui.one(dataui), { status: 404, body: DATAUI_NOT_FOUND });
        assert.notEqual((await nestStored(dataui))?.deleted, null);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t623] the list and the count leave the deleted bike out on all three rows',
      async () => {
        const totalOf = async (): Promise<unknown> =>
          ((await get(rows.leyyo, '/bikes?limit=1')).body as { pagination: Json }).pagination[
            'total'
          ];
        const kept = fresh();
        const gone = fresh();
        await stored(rows.leyyo, kept);
        const before = (await totalOf()) as number;
        await deleted(rows.leyyo, gone);
        const listed = skusOf(await rows.leyyo.list());
        assert.ok(listed.includes(kept.sku) && !listed.includes(gone.sku), JSON.stringify(listed));
        assert.equal(await totalOf(), before);

        for (const name of ['nest', 'dataui'] as const) {
          const row = rows[name];
          const keptHere = fresh();
          const goneHere = fresh();
          await stored(row, keptHere);
          // Both NestJS rows write to one table; the documented row serves its count.
          const count = (await get(rows.nest, '/bikes/count')).body;
          await deleted(row, goneHere);
          const skus = skusOf(await row.list());
          assert.ok(skus.includes(keptHere.sku) && !skus.includes(goneHere.sku), name);
          assert.deepEqual((await get(rows.nest, '/bikes/count')).body, count, name);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t624] a filter by price does not find the deleted bike on any row',
      async () => {
        for (const name of ['leyyo', 'nest', 'dataui'] as const) {
          const row = rows[name];
          const kept = fresh(400);
          const gone = fresh(450);
          await stored(row, kept);
          await deleted(row, gone);
          const skus = skusOf(await row.cheaper(500));
          assert.ok(skus.includes(kept.sku), name);
          assert.ok(!skus.includes(gone.sku), name);
        }
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('a relation to a deleted bike', () => {
    test(
      '[nvl-t625] the rentals of a deleted bike: Leyyo names the bike `?{id}`, as a gone one; TypeORM answers `bike: null`, with `relations` and with a query builder join',
      async () => {
        const bike = fresh();
        const leyyo = await stored(rows.leyyo, bike);
        const rental = await rows.leyyo.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'mia', bike: { id: leyyo } },
        });
        assert.equal(rental.status, 201, JSON.stringify(rental.body));
        const rentalId = String((rental.body as Json)['id']);
        const bikeOf = async (): Promise<unknown> =>
          ((await get(rows.leyyo, `/rentals/${rentalId}`)).body as Json)['bike'];
        assert.deepEqual(await bikeOf(), { id: leyyo, name: bike.model });
        await rows.leyyo.remove(leyyo);
        assert.deepEqual(await bikeOf(), { id: leyyo, name: `?${leyyo}` });

        const nest = await stored(rows.nest, bike);
        const made = await rows.nest.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'mia', bikeId: Number(nest) },
        });
        assert.equal(made.status, 201, JSON.stringify(made.body));
        const madeId = (made.body as Json)['id'];
        const nestBikeOf = async (path: string): Promise<unknown> =>
          itemsOf((await get(rows.nest, path)).body).find((r) => r['id'] === madeId)?.['bike'];
        const whole = { id: Number(nest), ...bike, deletedAt: null };
        assert.deepEqual(await nestBikeOf('/rentals'), whole);
        assert.deepEqual(await nestBikeOf('/later/rentals'), whole);
        await rows.nest.remove(nest);
        assert.equal(await nestBikeOf('/rentals'), null);
        assert.equal(await nestBikeOf('/later/rentals'), null);
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t626] a new rental of a deleted bike: 422 leyyo.entity.RelationNotFoundError on Leyyo; 201 on NestJS, the foreign key is satisfied by the deleted row',
      async () => {
        const leyyo = await deleted(rows.leyyo);
        const refused = await rows.leyyo.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'zed', bike: { id: leyyo } },
        });
        assert.equal(refused.status, 422);
        assert.deepEqual(stable(refused), {
          name: 'leyyo.entity.RelationNotFoundError',
          message: `velo.shop.Rental.bike refers to a missing record ${leyyo}`,
          params: { entity: 'velo.shop.Rental', field: 'bike', id: leyyo },
          status: 422,
        });

        const nest = await deleted(rows.nest);
        const taken = await rows.nest.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'zed', bikeId: Number(nest) },
        });
        assert.equal(taken.status, 201);
        assert.deepEqual((taken.body as Json)['bike'], { id: Number(nest) });
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('restore', () => {
    test(
      '[nvl-t627] restore brings the bike back to the read and the list: POST /bikes/:id/recover 204 on Leyyo, POST /bikes/:id/restore 201 on NestJS, PATCH /bikes/:id/recover 200 with the bike on @dataui/crud',
      async () => {
        const expected = { leyyo: { status: 204, body: '' }, nest: { status: 201, body: '' } };
        for (const name of ['leyyo', 'nest', 'dataui'] as const) {
          const row = rows[name];
          const bike = fresh();
          const id = await deleted(row, bike);
          const reply = await row.restore(id);
          assert.deepEqual(
            reply,
            name === 'dataui'
              ? { status: 200, body: { id: Number(id), ...bike, deletedAt: null } }
              : expected[name],
            name,
          );
          const read = await row.one(id);
          assert.equal(read.status, 200, name);
          assert.equal((read.body as Json)['sku'], bike.sku, name);
          assert.ok(skusOf(await row.list()).includes(bike.sku), name);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t628] deleting twice: 404 on Leyyo and on @dataui/crud; 200 again on NestJS, and `deleted_at` keeps the time of the first delete',
      async () => {
        const leyyo = await deleted(rows.leyyo);
        const again = await rows.leyyo.remove(leyyo);
        assert.equal(again.status, 404);
        assert.deepEqual(stable(again), notFound(leyyo));

        const nest = await deleted(rows.nest);
        const first = (await nestStored(nest))?.deleted;
        assert.deepEqual(await rows.nest.remove(nest), { status: 200, body: '' });
        assert.equal((await nestStored(nest))?.deleted, first);

        const dataui = await deleted(rows.dataui);
        assert.deepEqual(await rows.dataui.remove(dataui), { status: 404, body: DATAUI_NOT_FOUND });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t629] restoring a bike that is not deleted, and one that never was: 404 both on Leyyo; 201 both on NestJS, as its delete of a missing id is 200; 200 with the bike and 404 on @dataui/crud',
      async () => {
        const leyyo = await stored(rows.leyyo, fresh());
        for (const id of [leyyo, '00000000-0000-7000-8000-000000000000']) {
          const reply = await rows.leyyo.restore(id);
          assert.equal(reply.status, 404);
          assert.deepEqual(stable(reply), notFound(id));
        }
        const missing = await rows.leyyo.remove('00000000-0000-7000-8000-000000000000');
        assert.equal(missing.status, 404);

        const nest = await stored(rows.nest, fresh());
        assert.deepEqual(await rows.nest.restore(nest), { status: 201, body: '' });
        assert.deepEqual(await rows.nest.restore('999999'), { status: 201, body: '' });
        assert.deepEqual(await rows.nest.remove('999999'), { status: 200, body: '' });

        const bike = fresh();
        const dataui = await stored(rows.dataui, bike);
        assert.deepEqual(await rows.dataui.restore(dataui), {
          status: 200,
          body: { id: Number(dataui), ...bike, deletedAt: null },
        });
        assert.deepEqual(await rows.dataui.restore('999999'), {
          status: 404,
          body: DATAUI_NOT_FOUND,
        });
        assert.deepEqual(await rows.dataui.remove('999999'), {
          status: 404,
          body: DATAUI_NOT_FOUND,
        });
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('a unique value of a deleted bike', () => {
    test(
      '[nvl-t630] a new bike with the SKU of a deleted one: 201 on Leyyo, its unique index covers live records only; 500 on both NestJS rows, `unique: true` covers deleted rows too',
      async () => {
        const bike = fresh();
        await deleted(rows.leyyo, bike);
        const second = await rows.leyyo.create({ ...bike, model: 'Corvelli II' });
        assert.equal(second.status, 201, JSON.stringify(second.body));
        const index = await pool.query<{ indexdef: string }>(
          `SELECT indexdef FROM pg_indexes WHERE schemaname = $1 AND indexname = 'ux_bikes_sku'`,
          [LEYYO_SCHEMA],
        );
        assert.match(
          index.rows[0]?.indexdef ?? '',
          /CREATE UNIQUE INDEX .* WHERE .*_trashId.* IS NULL/,
        );

        for (const name of ['nest', 'dataui'] as const) {
          const row = rows[name];
          const taken = fresh();
          await deleted(row, taken);
          const from = row.app.output.length;
          const reply = await row.create({ ...taken, model: 'Corvelli II' });
          assert.deepEqual(reply, { status: 500, body: NEST_500 }, name);
          const log = await logSince(row.app, from, /duplicate key/);
          assert.match(
            log,
            /QueryFailedError: duplicate key value violates unique constraint "UQ_/,
          );
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t631] restoring a bike whose SKU was taken meanwhile, Leyyo: 409 leyyo.entity.UniqueConflictError naming `sku`, nothing comes back and the newer bike stays',
      async () => {
        const bike = fresh();
        const first = await deleted(rows.leyyo, bike);
        const second = await stored(rows.leyyo, { ...bike, model: 'Corvelli II' });
        const reply = await rows.leyyo.restore(first);
        assert.equal(reply.status, 409);
        assert.deepEqual(stable(reply), {
          name: 'leyyo.entity.UniqueConflictError',
          message: 'Another velo.shop.Bike has the same sku',
          params: { entity: 'velo.shop.Bike', field: 'sku' },
          status: 409,
        });
        assert.equal((await rows.leyyo.one(first)).status, 404);
        assert.equal((await rows.leyyo.one(second)).status, 200);
        // Once the SKU is free again, the same call brings the first bike back.
        await rows.leyyo.remove(second);
        assert.equal((await rows.leyyo.restore(first)).status, 204);
        assert.equal((await rows.leyyo.one(first)).status, 200);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('the trash', () => {
    test(
      '[nvl-t632] listing the deleted bikes: `GET /bikes/trash` of `@leyyo/entity-http` 2.0.46 lists them, the last deleted first, paged and cut by `fields`, without the live ones, to a caller with the permission `velo.shop.Bike:trash`; it is 403 TrashDeniedError without a security provider, without a caller and for a caller without the permission, and a filter on `_trashId` is still 422; TypeORM lists them with `withDeleted` and `Not(IsNull())`; @dataui/crud with `include_deleted=1`, live ones included',
      async () => {
        const bike = fresh();
        const kept = fresh();
        await stored(rows.leyyo, kept);
        const leyyo = await deleted(rows.leyyo, bike);
        const later = fresh();
        const leyyoLater = await deleted(rows.leyyo, later);

        // The row without a security provider: nobody holds the permission, whatever the header.
        for (const user of [undefined, 'staff']) {
          const denied = await trashOf(rows.leyyo.app, user);
          assert.equal(denied.status, 403);
          assert.deepEqual(stable(denied), TRASH_DENIED);
        }
        // With the provider of `staff.main.ts`: no caller and a caller without the permission are 403.
        for (const user of [undefined, 'bob']) {
          const denied = await trashOf(staffApp, user);
          assert.equal(denied.status, 403);
          assert.deepEqual(stable(denied), TRASH_DENIED);
        }
        const page = await trashOf(staffApp, 'staff', '?limit=100');
        assert.equal(page.status, 200);
        const items = itemsOf(page.body);
        const records = items.map((i) => i['record'] as Json);
        const ids = records.map((r) => r['id']);
        // The last deleted first, and no live bike.
        assert.ok(ids.includes(leyyo) && ids.indexOf(leyyoLater) < ids.indexOf(leyyo));
        assert.ok(!skusOf(records).includes(kept.sku));
        const item = items[ids.indexOf(leyyo)];
        assert.deepEqual(Object.keys(item ?? {}).sort(), [
          'deletedAt',
          'deletedBy',
          'isCascaded',
          'record',
          'trashId',
        ]);
        assert.equal(item?.['isCascaded'], false);
        assert.equal(item['trashId'], (await leyyoStored(leyyo))?.['_trashId']);
        const record = item['record'] as Json;
        assert.deepEqual([record['sku'], record['_revision']], [bike.sku, 2]);
        const pagination = (page.body as Json)['pagination'] as Json;
        assert.deepEqual([pagination['limit'], pagination['offset']], [100, 0]);
        assert.equal(pagination['total'], items.length);
        // A page of one, cut to the SKU: the newest of the trash, `id` and `sku` only.
        const cut = await trashOf(staffApp, 'staff', '?limit=1&offset=0&fields=sku');
        assert.deepEqual(
          itemsOf(cut.body).map((i) => i['record']),
          [{ id: leyyoLater, sku: later.sku }],
        );
        assert.deepEqual((cut.body as Json)['pagination'], {
          limit: 1,
          offset: 0,
          total: items.length,
        });
        // A recovered bike leaves the list.
        assert.equal((await rows.leyyo.restore(leyyoLater)).status, 204);
        const after = itemsOf((await trashOf(staffApp, 'staff', '?limit=100')).body);
        assert.ok(!after.some((i) => (i['record'] as Json)['id'] === leyyoLater));

        // The filter of the live list still refuses the field of the trash.
        const refused = await rows.leyyo.app.send({
          method: 'POST',
          path: '/bikes/filter',
          body: { where: [{ name: '_trashId', op: 'not-undefined' }] },
        });
        assert.equal(refused.status, 422);
        assert.deepEqual(stable(refused), {
          name: 'leyyo.entity.FilterFieldError',
          message: 'velo.shop.Bike cannot filter by _trashId',
          params: { entity: 'velo.shop.Bike', field: '_trashId', use: 'filter' },
          status: 422,
        });

        const live = fresh();
        await stored(rows.nest, live);
        const nest = await deleted(rows.nest, bike);
        const trash = itemsOf((await get(rows.nest, '/bikes/trash')).body);
        assert.ok(
          trash.some((i) => i['id'] === Number(nest) && typeof i['deletedAt'] === 'string'),
        );
        assert.ok(!skusOf(trash).includes(live.sku));

        const dataui = await deleted(rows.dataui);
        const all = itemsOf((await get(rows.dataui, '/bikes?include_deleted=1')).body);
        assert.ok(all.some((i) => i['id'] === Number(dataui) && i['deletedAt'] !== null));
        assert.ok(skusOf(all).includes(live.sku));
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t633] who deleted and when: an item of `GET /bikes/trash` of Leyyo names the user, the route and the time; TypeORM holds the time only, and its default column reads it back shifted by the offset of the machine from UTC',
      async () => {
        const leyyo = await stored(rows.leyyo, fresh());
        const at = Date.now();
        await rows.leyyo.remove(leyyo, 'bob');
        const item = itemsOf((await trashOf(staffApp, 'staff', '?limit=100')).body).find(
          (i) => (i['record'] as Json)['id'] === leyyo,
        );
        assert.deepEqual(item?.['deletedBy'], {
          kind: 'http',
          user: { id: 'bob', name: 'bob' },
          source: 'DELETE /bikes/:id',
        });
        assert.ok(Math.abs(Date.parse(String(item['deletedAt'])) - at) < CLOCK_SLACK_MS);
        // The record itself says who brought it back, as its last change.
        await rows.leyyo.restore(leyyo, 'cy');
        const back = (await rows.leyyo.one(leyyo)).body as Json;
        assert.deepEqual((back['updatedBy'] as Json)['user'], { id: 'cy', name: 'cy' });
        assert.equal((back['updatedBy'] as Json)['source'], 'POST /bikes/:id/recover');

        const nest = await stored(rows.nest, fresh());
        const nestAt = Date.now();
        await rows.nest.remove(nest);
        const row = itemsOf((await get(rows.nest, '/bikes/trash')).body).find(
          (i) => i['id'] === Number(nest),
        );
        assert.deepEqual(Object.keys(row ?? {}).sort(), [
          'deletedAt',
          'id',
          'model',
          'price',
          'sku',
        ]);
        // `timestamp without time zone`, written by the database in UTC, read as local time.
        const shiftMs = new Date().getTimezoneOffset() * 60_000;
        assert.ok(
          Math.abs(Date.parse(String(row?.['deletedAt'])) - nestAt - shiftMs) < CLOCK_SLACK_MS,
          `${String(row?.['deletedAt'])} at ${new Date(nestAt).toISOString()}`,
        );
        const column = await pool.query<{ type: string }>(
          `SELECT data_type AS type FROM information_schema.columns
            WHERE table_schema = $1 AND table_name = 'bikes' AND column_name = 'deleted_at'`,
          [NEST_SCHEMA],
        );
        assert.equal(column.rows[0]?.type, 'timestamp without time zone');
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t634] a permanent delete: `repo.remove` on Leyyo and `repository.delete` on NestJS take the row out of the table; with a rental on the bike PostgreSQL refuses it on NestJS (500), Leyyo deletes it and the rental names `?{id}`',
      async () => {
        const leyyo = await deleted(rows.leyyo);
        const purged = await rows.leyyo.app.send({
          method: 'DELETE',
          path: `/later/bikes/${leyyo}`,
        });
        assert.deepEqual(purged, { status: 204, body: '' });
        assert.equal(await leyyoStored(leyyo), undefined);
        assert.equal((await rows.leyyo.restore(leyyo)).status, 404);

        const nest = await deleted(rows.nest);
        const gone = await rows.nest.app.send({ method: 'DELETE', path: `/bikes/${nest}/purge` });
        assert.deepEqual(gone, { status: 200, body: '' });
        assert.equal(await nestStored(nest), undefined);

        // A bike with a rental.
        const rented = await stored(rows.leyyo, fresh());
        const rental = await rows.leyyo.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'mia', bike: { id: rented } },
        });
        const removed = await rows.leyyo.app.send({
          method: 'DELETE',
          path: `/later/bikes/${rented}`,
        });
        assert.equal(removed.status, 204);
        const left = await get(rows.leyyo, `/rentals/${String((rental.body as Json)['id'])}`);
        assert.deepEqual((left.body as Json)['bike'], { id: rented, name: `?${rented}` });

        const nestRented = await stored(rows.nest, fresh());
        await rows.nest.app.send({
          method: 'POST',
          path: '/rentals',
          body: { customer: 'mia', bikeId: Number(nestRented) },
        });
        const from = rows.nest.app.output.length;
        const kept = await rows.nest.app.send({
          method: 'DELETE',
          path: `/bikes/${nestRented}/purge`,
        });
        assert.deepEqual(kept, { status: 500, body: NEST_500 });
        assert.match(
          await logSince(rows.nest.app, from, /foreign key/),
          /update or delete on table "bikes" violates foreign key constraint/,
        );
        assert.notEqual(await nestStored(nestRented), undefined);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('a step forgotten', () => {
    test(
      '[nvl-t635] SQL written by hand shows the deleted bike on both sides: `dataSource.query` on NestJS, `@leyyo/sql` on the table of the entity store on Leyyo',
      async () => {
        for (const name of ['leyyo', 'nest'] as const) {
          const bike = fresh();
          await deleted(rows[name], bike);
          const skus = (await get(rows[name], '/later/skus')).body as string[];
          assert.ok(skus.includes(bike.sku), name);
        }
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t636] reads written later without a thought of deleted rows still hide them: a repository list and `findBy` on Leyyo; a query builder select, `findOneBy` and a query builder sum on TypeORM',
      async () => {
        const bike = fresh(700);
        await deleted(rows.leyyo, bike);
        assert.ok(
          !skusOf(itemsOf((await get(rows.leyyo, '/later/cheap')).body)).includes(bike.sku),
        );
        assert.deepEqual(await get(rows.leyyo, `/later/prices/${bike.sku}`), {
          status: 204,
          body: '',
        });

        const valueOf = async (): Promise<number> =>
          Number((await get(rows.nest, '/later/stock-value')).body);
        const before = await valueOf();
        const nest = await stored(rows.nest, bike);
        assert.equal(await valueOf(), before + bike.price);
        await rows.nest.remove(nest);
        assert.equal(await valueOf(), before);
        assert.ok(!skusOf(itemsOf((await get(rows.nest, '/later/cheap')).body)).includes(bike.sku));
        assert.deepEqual(await get(rows.nest, `/later/prices/${bike.sku}`), {
          status: 200,
          body: '',
        });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t637] a write to a deleted bike: PATCH is 404 on all three rows, but on NestJS `repository.update` has changed the deleted row first; a query builder update changes it too; Leyyo and @dataui/crud leave it as it was',
      async () => {
        const leyyo = await deleted(rows.leyyo, fresh(900));
        const refused = await rows.leyyo.patch(leyyo, { price: 1 });
        assert.equal(refused.status, 404);
        assert.deepEqual(stable(refused), notFound(leyyo));
        assert.equal((await leyyoStored(leyyo))?.['price'], 900);

        const bike = fresh(900);
        const nest = await deleted(rows.nest, bike);
        assert.deepEqual(await rows.nest.patch(nest, { price: 1 }), {
          status: 404,
          body: nestNotFound(nest),
        });
        assert.equal((await nestStored(nest))?.price, 1);
        const repriced = await rows.nest.app.send({
          method: 'POST',
          path: `/later/reprice?model=${encodeURIComponent(bike.model)}&price=5`,
        });
        assert.deepEqual(repriced, { status: 201, body: '1' });
        assert.equal((await nestStored(nest))?.price, 5);

        const dataui = await deleted(rows.dataui, fresh(900));
        assert.deepEqual(await rows.dataui.patch(dataui, { price: 1 }), {
          status: 404,
          body: DATAUI_NOT_FOUND,
        });
        assert.equal((await nestStored(dataui))?.price, 900);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('NestJS with a partial unique index', () => {
    test(
      '[nvl-t638] after the migration to a unique index `WHERE deleted_at IS NULL`: a new bike with the SKU of a deleted one is 201, a second live one still 500, and restoring the deleted one is 500 with the duplicate key in the log; it stays deleted',
      async () => {
        const constraint = await pool.query<{ name: string }>(
          `SELECT c.conname AS name FROM pg_constraint c
             JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
            WHERE n.nspname = $1 AND t.relname = 'bikes' AND c.contype = 'u'`,
          [NEST_SCHEMA],
        );
        const name = constraint.rows[0]?.name ?? '';
        assert.match(name, /^UQ_/);
        // What a team writes as a migration; in the entity it is
        // `@Index(['sku'], { unique: true, where: '"deleted_at" IS NULL' })` instead of `unique: true`.
        await pool.query(`ALTER TABLE ${NEST_SCHEMA}.bikes DROP CONSTRAINT "${name}"`);
        await pool.query(
          `CREATE UNIQUE INDEX uq_bikes_sku_live ON ${NEST_SCHEMA}.bikes (sku) WHERE deleted_at IS NULL`,
        );

        const bike = fresh();
        const first = await deleted(rows.nest, bike);
        const second = await rows.nest.create({ ...bike, model: 'Corvelli II' });
        assert.equal(second.status, 201, JSON.stringify(second.body));
        assert.deepEqual(await rows.nest.create({ ...bike, model: 'Corvelli III' }), {
          status: 500,
          body: NEST_500,
        });
        const from = rows.nest.app.output.length;
        assert.deepEqual(await rows.nest.restore(first), { status: 500, body: NEST_500 });
        assert.match(
          await logSince(rows.nest.app, from, /duplicate key/),
          /QueryFailedError: duplicate key value violates unique constraint "uq_bikes_sku_live"/,
        );
        assert.notEqual((await nestStored(first))?.deleted, null);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('the start of the Leyyo row', () => {
    test(
      '[nvl-t640] an entity controller whose routes are all `@Public()` and that serves no ref route starts without a security provider: the row attaches none, the start names no security error, and its routes answer a call without credentials',
      async () => {
        const output = await rows.leyyo.app.outputMatching(/"message":"application started"/);
        // The providers the application attached: the server, and no security provider.
        assert.match(output, /"message":"providers","fields":\{"http-server":"node"\}/);
        assert.doesNotMatch(output, /leyyo\.security\./);
        assert.doesNotMatch(output, /uses security, but no security provider is attached/);
        for (const file of ['main.ts', 'shop/store.ts', 'bikes/bike.controller.ts']) {
          assert.equal(linesMatching('leyyo', file, /SecurityProvider|Authenticate/), 0, file);
        }

        const id = await stored(rows.leyyo, fresh());
        assert.equal((await rows.leyyo.one(id)).status, 200);
        assert.deepEqual(await rows.leyyo.remove(id), { status: 204, body: '' });
        assert.deepEqual(await rows.leyyo.restore(id), { status: 204, body: '' });
      },
      TEST_TIMEOUT_MS,
    );

    test(
      '[nvl-t641] a repository that is `@Injectable()` without `eager` is made by every start and by the deploy step: `leyyo run entity.schema` as production makes its table, a start as production and a start as development serve its routes, and no start says leyyo.entity.no-repository; the repositories of the row carry no `eager`',
      () => {
        // The deploy step as production, on the empty schema: the table of the bikes is made.
        assert.equal(lazyTask.code, 0, lazyTask.output);
        assert.match(lazyTask.output, /entity\.schema: ensured/);
        assert.deepEqual(lazyTables, ['bikes', 'outbox', 'trashes']);
        assert.doesNotMatch(lazyTask.output, /leyyo\.entity\.no-repository/);

        // The start as production plans no table, and still makes the declared repository before
        // the check of the entity controller: it starts and serves, on the tables of the task.
        assert.match(lazyProduction.output, /"message":"application started"/);
        assert.doesNotMatch(lazyProduction.output, /"message":"application start failed"/);
        assert.doesNotMatch(lazyProduction.output, /"message":"collection ensured"/);
        assert.doesNotMatch(lazyProduction.output, /leyyo\.entity\.no-repository/);
        assert.doesNotMatch(lazyProduction.output, /has no repository/);
        assert.equal(lazyProduction.status, 200);

        // The start as development plans the tables itself, and serves too.
        assert.match(lazyDevelopment.output, /"message":"application started"/);
        assert.match(
          lazyDevelopment.output,
          /"message":"collection ensured","fields":\{"store":"main","collection":"bikes"/,
        );
        assert.doesNotMatch(lazyDevelopment.output, /leyyo\.entity\.no-repository/);
        assert.equal(lazyDevelopment.status, 200);

        // No repository of the sample is `eager`: the lazy entry's and the two of the row.
        for (const file of ['lazy/bike.repo.ts', 'bikes/bike.repo.ts', 'rentals/rental.repo.ts']) {
          assert.equal(linesMatching('leyyo', file, /^@Injectable\(\)$/), 1, file);
          assert.equal(linesMatching('leyyo', file, /eager/), 0, file);
        }
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('what each row writes', () => {
    test('[nvl-t639] files and lines without blanks and comments, per row and per part', () => {
      // Leyyo: the entities, their repositories and the standard routes.
      assert.deepEqual(sizeOf('leyyo', ['bikes']), { files: 4, lines: 41 });
      assert.deepEqual(sizeOf('leyyo', ['rentals']), { files: 4, lines: 36 });
      // The start: the store, the server and the caller's user; no security provider.
      assert.deepEqual(sizeOf('leyyo', ['main.ts', 'shop']), { files: 9, lines: 67 });
      // The routes added later: the permanent delete, the reads, the SQL by hand.
      assert.deepEqual(sizeOf('leyyo', ['later']), { files: 3, lines: 63 });
      // The entry point with a security provider, for the permission of the trash list.
      assert.deepEqual(sizeOf('leyyo', ['staff', 'staff.main.ts']), { files: 2, lines: 27 });
      // The lines that are there for the soft delete: the three route names of `bike.api.ts`.
      assert.equal(linesMatching('leyyo', 'bikes/bike.api.ts', /'trash'.*'remove', 'recover'/), 1);

      assert.deepEqual(sizeOf('nest', ['bikes']), { files: 6, lines: 150 });
      assert.deepEqual(sizeOf('nest', ['rentals']), { files: 5, lines: 67 });
      assert.deepEqual(sizeOf('nest', ['main.ts', 'shop']), { files: 3, lines: 25 });
      assert.deepEqual(sizeOf('nest', ['later']), { files: 3, lines: 102 });
      // The community row: its two classes, its module and its entry, over the same entity and DTOs.
      assert.deepEqual(sizeOf('nest', ['dataui', 'dataui.main.ts']), { files: 4, lines: 41 });
      assert.deepEqual(
        sizeOf('nest', [
          'bikes/bike.entity.ts',
          'bikes/create-bike.dto.ts',
          'bikes/update-bike.dto.ts',
          'shop/database.ts',
        ]),
        { files: 4, lines: 40 },
      );
    });
  });
});
