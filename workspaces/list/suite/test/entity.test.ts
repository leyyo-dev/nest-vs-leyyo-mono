// A list of an entity (nvl-1072): the same 25 customers as an entity of `@leyyo/entity` on
// PostgreSQL (`leyyo/src/entity.main.ts`), `GET /customers` and `POST /customers/filter` from
// `@leyyo/entity-http`, so the filter, the sort and the count run in the database. The other rows
// of the topic filter an array in memory; this one is held to what the hand-written Leyyo row
// answers. It needs `ly-postgres` and its `SQL_POSTGRES_*` variables.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import pg from 'pg';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { filter, idsOf, objectOf, TEST_TIMEOUT_MS } from './rows.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const SCHEMA = 'nvl_list_leyyo';

/** One condition as the body of a filter. */
const where = (name: string, op: string, ...values: unknown[]): unknown => ({
  where: [{ name, op, values }],
});

describe.skipIf(HOST === undefined)('a list of an entity', () => {
  let pool: pg.Pool;
  let hand: ShopApp;
  let entity: ShopApp;

  /** The customers and the total of an answer, or its status and error name. */
  const answer = async (app: ShopApp, body: unknown, query = ''): Promise<string> => {
    const reply = await filter(app, body, query);
    const said = objectOf(reply.body);
    return reply.status === 200
      ? `200 ${idsOf(reply)} (${String(objectOf(said['pagination'])['total'])})`
      : `${String(reply.status)} ${String(said['name'])}`;
  };

  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await pool.query(`CREATE SCHEMA ${SCHEMA}`);
    [hand, entity] = await Promise.all([
      apps.start('leyyo', 'main'),
      apps.start('leyyo', 'entity.main', { DEPLOY_ENV: 'development' }),
    ]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([hand.stop(), entity.stop()]);
    await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await pool.end();
  });

  test(
    '[nvl-t1134] the entity row on PostgreSQL finds the same customers and totals as the hand-written Leyyo row for every filter of the topic, the OR group included, and refuses the same fields with 422',
    async () => {
      const cases: readonly (readonly [unknown, string])[] = [
        [where('points', 'gte', 200), ''],
        [where('points', 'between', 100, 120), ''],
        [where('points', 'in', 0, 10, 240), ''],
        [where('givenName', 'starts', 'Ad'), ''],
        [where('givenName', 'not-contains', 'e'), 'limit=3'],
        [where('isMember', 'true'), 'limit=4'],
        [where('joinedAt', 'gte', '2026-12-01'), ''],
        [
          {
            where: [
              { name: 'address.country', op: 'eq', values: ['TR'] },
              { name: 'isMember', op: 'false' },
              { name: 'points', op: 'lt', values: [100] },
            ],
            orderBy: [{ name: 'points', direction: 'desc' }],
          },
          'limit=2&offset=1',
        ],
        [
          {
            where: [
              {
                or: [
                  { name: 'address.city', op: 'eq', values: ['Berlin'] },
                  { name: 'points', op: 'gte', values: [200] },
                ],
              },
            ],
          },
          '',
        ],
        [{ orderBy: [{ name: 'givenName', direction: 'asc' }] }, 'limit=5&offset=20'],
      ];
      for (const [body, query] of cases) {
        const expected = await answer(hand, body, query);
        assert.match(expected, /^200 /, JSON.stringify(body));
        assert.equal(await answer(entity, body, query), expected, JSON.stringify(body));
      }
      for (const name of ['passwordHash', 'internalNote', 'email', 'nickname']) {
        const body = where(name, 'eq', 'x');
        assert.match(await answer(hand, body), /^422 /, name);
        assert.equal(await answer(entity, body), `422 leyyo.entity.FilterFieldError`, name);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
