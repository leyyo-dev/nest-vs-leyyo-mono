// A25, a cron job on two replicas (`ly-postgres`, `SQL_POSTGRES_*`; skipped without it). Two
// processes of each application run a job every two seconds that writes a row per run into the
// shared table `samples_cron_ticks`; after about ten seconds the rows of each tick are counted.
// Nest's `@nestjs/schedule` runs in each process on its own; Leyyo's scheduler claims each tick
// in its store on the same PostgreSQL.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import pg from 'pg';
import { runName } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 30_000;
const TEST_TIMEOUT_MS = 60_000;
const RUN_MS = 10_000;

const run = runName();
let pool: pg.Pool;

describe.skipIf(HOST === undefined)('cron', () => {
  beforeAll(async () => {
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await pool.query(
      `CREATE TABLE IF NOT EXISTS samples_cron_ticks (run text NOT NULL, framework text NOT NULL,
        pid integer NOT NULL, tick timestamptz NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
    );
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await pool.query('DELETE FROM samples_cron_ticks WHERE run = $1', [run]);
    await pool.end();
  });

  test(
    '[samples-t18] A25 a job every 2 s on two replicas: Nest runs each tick twice, Leyyo once',
    async () => {
      const env = { SAMPLE_RUN: run };
      const replicas = await Promise.all(
        (['leyyo', 'leyyo', 'nest', 'nest'] as const).map((f) => apps.start(f, 'main', env)),
      );
      await new Promise((resolve) => setTimeout(resolve, RUN_MS));
      await Promise.all(replicas.map((a) => a.stop()));
      const { rows } = await pool.query<{ framework: string; runs: number; pids: number }>(
        `SELECT framework, tick, count(*)::int AS runs, count(DISTINCT pid)::int AS pids
           FROM samples_cron_ticks WHERE run = $1 GROUP BY framework, tick ORDER BY tick`,
        [run],
      );
      const ticksOf = (framework: string): { runs: number; pids: number }[] =>
        rows.filter((r) => r.framework === framework);
      // Nest: every replica runs every tick (the first may find one replica still starting).
      const nest = ticksOf('nest');
      assert.ok(nest.length >= 4, JSON.stringify(rows));
      assert.ok(nest.filter((t) => t.runs === 2 && t.pids === 2).length >= nest.length - 1);
      // Leyyo: one run per tick, whichever replica claimed it.
      const leyyo = ticksOf('leyyo');
      assert.ok(leyyo.length >= 4, JSON.stringify(rows));
      assert.ok(
        leyyo.every((t) => t.runs === 1),
        JSON.stringify(leyyo),
      );
    },
    TEST_TIMEOUT_MS,
  );
});
