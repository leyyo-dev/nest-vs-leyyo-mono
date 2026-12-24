import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import pg from 'pg';
import { runName, type Framework, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps, official } from './apps.ts';

/** A row a run of the report wrote: who ran which night, and whether it ended. */
export interface ReportRow {
  readonly framework: Row;
  readonly pid: number;
  readonly night: Date;
  readonly trigger: string;
  readonly startedAt: Date;
  readonly endedAt: Date | null;
  /** The fencing token the run held; only the row on `@nestjs/locks` writes it. */
  readonly fence: string | null;
}

/** Who wrote a row: an application of the topic, or the NestJS row on `@nestjs/locks`. */
export type Row = Framework | 'nest-locks';

/** A run as the scheduler of Leyyo keeps it in its store. */
export interface RunRecord {
  readonly job: string;
  readonly pod: string;
  readonly status: string;
  readonly trigger: string;
  readonly scheduledAt: string;
  readonly skipReason?: string;
  readonly durationMs?: number;
  readonly error?: { readonly name?: string; readonly message?: string };
}

/** A time a few seconds ahead and the daily pattern that is due then, in Europe/Istanbul. */
export interface Night {
  readonly at: Date;
  readonly pattern: string;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The clock of the shop at a time: its hour, minute and second in Europe/Istanbul. */
const shopClock = (at: Date): { hour: number; minute: number; second: number } => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const of = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return { hour: of('hour'), minute: of('minute'), second: of('second') };
};

/**
 * The tables of one scenario in the shared PostgreSQL, all named `nightly_job_{run}_…`: the rows of
 * the report, the claims of Nest's lock by hand, the records of Leyyo's scheduler and the schema of
 * pg-boss. `drop()` removes them.
 */
export class Stage {
  private static readonly _RUN = runName();
  private static _count = 0;
  private readonly _prefix: string;
  private readonly _apps: ShopApp[] = [];

  constructor(private readonly _pool: pg.Pool) {
    Stage._count += 1;
    this._prefix = `nightly_job_${Stage._RUN}_${String(Stage._count)}_`;
  }

  /** The pool on `SQL_POSTGRES_*`. */
  static pool(): pg.Pool {
    return new pg.Pool({
      host: process.env['SQL_POSTGRES_HOST'],
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
  }

  /** Removes what the stages of this run left, also after a failed test. */
  static async dropAll(pool: pg.Pool): Promise<void> {
    const like = `nightly\\_job\\_${Stage._RUN}\\_%`;
    const tables = await pool.query<{ name: string }>(
      `SELECT table_name AS name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name LIKE $1`,
      [like],
    );
    for (const table of tables.rows) {
      await pool.query(`DROP TABLE IF EXISTS ${table.name}`);
    }
    const schemas = await pool.query<{ name: string }>(
      'SELECT schema_name AS name FROM information_schema.schemata WHERE schema_name LIKE $1',
      [like],
    );
    for (const schema of schemas.rows) {
      await pool.query(`DROP SCHEMA IF EXISTS ${schema.name} CASCADE`);
    }
  }

  /** Makes the table of the report and the table of the lock by hand (Nest's migration). */
  async create(): Promise<void> {
    await this._pool.query(
      `CREATE TABLE ${this._prefix}runs (framework text NOT NULL, pid integer NOT NULL,
        night timestamptz NOT NULL, trigger text NOT NULL,
        started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz, fence bigint)`,
    );
    // The table of the lock store of the row on @nestjs/locks (its migration).
    await this._pool.query(
      `CREATE TABLE ${this._prefix}locks (key text PRIMARY KEY, owner text NOT NULL,
        token bigint NOT NULL, expires_at timestamptz NOT NULL)`,
    );
    await this._pool.query(
      `CREATE TABLE ${this._prefix}claims (job text NOT NULL, night timestamptz NOT NULL,
        pid integer NOT NULL, PRIMARY KEY (job, night))`,
    );
  }

  /** The environment of an application of this stage. */
  env(pattern: string, extra: Readonly<Record<string, string>> = {}): Record<string, string> {
    return {
      SAMPLE_PATTERN: pattern,
      SAMPLE_TABLE: `${this._prefix}runs`,
      CLAIMS_TABLE: `${this._prefix}claims`,
      LOCKS_TABLE: `${this._prefix}locks`,
      BOSS_SCHEMA: `${this._prefix}boss`,
      RECORD_TABLE_PREFIX: this._prefix,
      ...extra,
    };
  }

  /** A night `aheadMs` from now, cut to the second, and its daily pattern with seconds. */
  static nightIn(aheadMs: number): Night {
    const at = new Date(Math.ceil((Date.now() + aheadMs) / 1_000) * 1_000);
    const clock = shopClock(at);
    return {
      at,
      pattern: `${String(clock.second)} ${String(clock.minute)} ${String(clock.hour)} * * *`,
    };
  }

  /** The next full minute at least `aheadMs` away and its daily pattern of five fields. */
  static minuteIn(aheadMs: number): Night {
    const at = new Date(Math.ceil((Date.now() + aheadMs) / 60_000) * 60_000);
    const clock = shopClock(at);
    return { at, pattern: `${String(clock.minute)} ${String(clock.hour)} * * *` };
  }

  /** Starts `count` pods of an entry; they are stopped by `stop()`. */
  async pods(
    framework: Framework,
    entry: string,
    count: number,
    env: Readonly<Record<string, string>>,
  ): Promise<ShopApp[]> {
    const started = await Promise.all(
      Array.from({ length: count }, () => apps.start(framework, entry, env)),
    );
    this._apps.push(...started);
    return started;
  }

  /** Starts `count` pods of an entry of the row on `@nestjs/locks`; they are stopped by `stop()`. */
  async officialPods(
    entry: string,
    count: number,
    env: Readonly<Record<string, string>>,
  ): Promise<ShopApp[]> {
    const started = await Promise.all(
      Array.from({ length: count }, () => official.start('nest', entry, env)),
    );
    this._apps.push(...started);
    return started;
  }

  /** Stops every pod of the stage that still runs. */
  async stop(): Promise<void> {
    await Promise.all(this._apps.map((a) => a.stop()));
    this._apps.length = 0;
  }

  /** Waits until the time has passed, and `afterMs` more. */
  static async until(at: Date, afterMs: number): Promise<void> {
    await sleep(Math.max(0, at.getTime() - Date.now()) + afterMs);
  }

  /** The rows of a framework, oldest first. */
  async rows(framework: Row): Promise<ReportRow[]> {
    const { rows } = await this._pool.query<ReportRow>(
      `SELECT framework, pid, night, trigger, started_at AS "startedAt", ended_at AS "endedAt",
              fence
         FROM ${this._prefix}runs WHERE framework = $1 ORDER BY started_at, pid`,
      [framework],
    );
    return rows;
  }

  /** Removes the rows of the report, between two halves of a scenario. */
  async clear(): Promise<void> {
    await this._pool.query(`DELETE FROM ${this._prefix}runs`);
  }

  /** The claims of Nest's lock by hand. */
  async claims(): Promise<{ job: string; night: Date; pid: number }[]> {
    const { rows } = await this._pool.query<{ job: string; night: Date; pid: number }>(
      `SELECT job, night, pid FROM ${this._prefix}claims ORDER BY night`,
    );
    return rows;
  }

  /** The runs the scheduler of Leyyo recorded in its store, oldest first. */
  async records(): Promise<RunRecord[]> {
    const { rows } = await this._pool.query<{ value: RunRecord }>(
      `SELECT value FROM ${this._prefix}scheduler_runs ORDER BY (value->>'startedMs')::bigint`,
    );
    return rows.map((r) => r.value);
  }

  /** The jobs pg-boss keeps for the report: their states, oldest first. */
  async bossJobs(): Promise<string[]> {
    const { rows } = await this._pool.query<{ state: string }>(
      `SELECT state FROM ${this._prefix}boss.job WHERE name = 'nightly-report' ORDER BY created_on`,
    );
    return rows.map((r) => r.state);
  }

  /** Whether two rows ran at the same time; a row that never ended runs until now. */
  static isOverlap(a: ReportRow, b: ReportRow): boolean {
    const end = (row: ReportRow): number => (row.endedAt ?? new Date()).getTime();
    return a.startedAt.getTime() < end(b) && b.startedAt.getTime() < end(a);
  }
}

/** A port nobody listens on now. */
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

/** Runs `dist/{entry}.js` of an application until it exits (at most 20 s); its code and output. */
export const exitOf = async (
  framework: Framework | 'official',
  entry: string,
  env: Readonly<Record<string, string>> = {},
  timeoutMs = 20_000,
): Promise<{ code: number | null; output: string }> => {
  const port = String(await freePort());
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [`dist/${entry}.js`], {
      cwd: framework === 'official' ? official.folderOf('nest') : apps.folderOf(framework),
      env: { ...process.env, ...env, PORT: port, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.once('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
};
