// The processes and the database states of the migration scenarios: fresh schemas, changed copies
// of the built applications (`.run-*`, a release without its newest migration, one with a broken
// step), the TypeORM CLI, the Leyyo task and the applications themselves.
import { execFile, spawn } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { runName, ShopApp, until, type Framework } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The folder of the topic, with `leyyo/`, `nest/` and the `.run-*` copies. */
const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const BIN = fileURLToPath(new URL('../../../../node_modules/.bin/', import.meta.url));
const COMMAND_TIMEOUT_MS = 60_000;
const START_TIMEOUT_MS = 20_000;
const WAITERS_TIMEOUT_MS = 20_000;

/** How a command that ends on its own ended. */
export interface Ended {
  readonly code: number | null;
  readonly output: string;
}

/** A row of `bikes` as the suite reads it, whatever release the schema is at. */
export type BikeRow = Readonly<Record<string, unknown>>;

/** A line of Leyyo's JSON log. */
export interface LogLine {
  readonly level: string;
  readonly logger: string;
  readonly message: string;
  readonly fields?: Readonly<Record<string, unknown>>;
  readonly error?: {
    readonly name: string;
    readonly code?: string;
    readonly message: string;
    readonly params?: Readonly<Record<string, unknown>>;
    readonly causes?: readonly { readonly name: string; readonly message: string }[];
    /** Set on a line whose error an earlier line already wrote in full. */
    readonly alreadyLogged?: unknown;
  };
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

const isListening = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });

/** The lines of Leyyo's log in an output; lines that are no JSON are left out. */
export const logLines = (output: string): readonly LogLine[] =>
  output.split('\n').flatMap((line) => {
    if (!line.startsWith('{')) {
      return [];
    }
    try {
      return [JSON.parse(line) as LogLine];
    } catch {
      return [];
    }
  });

/** The versions of the steps an output says were applied. */
export const appliedSteps = (output: string): readonly unknown[] =>
  logLines(output)
    .filter((l) => l.message === 'Step applied')
    .map((l) => l.fields?.['version']);

/** The database of a run: its schemas, the copies of the applications and what runs on them. */
export class Journey {
  private readonly _run = runName();
  private readonly _pool: pg.Pool;
  private readonly _schemas: string[] = [];
  private readonly _copies = new Set<string>();
  private _count = 0;

  constructor() {
    this._pool = new pg.Pool({
      host: process.env['SQL_POSTGRES_HOST'],
      port: Number(process.env['SQL_POSTGRES_PORT'] ?? 35432),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
  }

  /** A new, empty schema `nvl_migration_{run}_{n}`; dropped by `end`. */
  async schema(): Promise<string> {
    this._count += 1;
    const name = `nvl_migration_${this._run}_${String(this._count)}`;
    await this._pool.query(`CREATE SCHEMA ${name}`);
    this._schemas.push(name);
    return name;
  }

  /** Drops the schemas of the run and removes the copies. */
  async end(): Promise<void> {
    for (const name of this._schemas) {
      await this._pool.query(`DROP SCHEMA IF EXISTS ${name} CASCADE`);
    }
    await this._pool.end();
    for (const folder of this._copies) {
      rmSync(folder, { recursive: true, force: true });
    }
  }

  /** The folder of an application, or of a copy of it. */
  folder(name: string): string {
    return `${TOPIC}${name}`;
  }

  /**
   * A copy of a built application in `.run-{name}`, changed by `change` (which gets the copy's
   * `dist` folder): the release a team would have built from another commit.
   */
  copy(framework: Framework, name: string, change: (dist: string) => void): string {
    const folder = this.folder(`.run-${framework}-${name}`);
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    cpSync(`${this.folder(framework)}/dist`, `${folder}/dist`, { recursive: true });
    this._copies.add(folder);
    change(`${folder}/dist`);
    return `.run-${framework}-${name}`;
  }

  /** Runs a command in an application's folder until it ends. */
  command(
    folder: string,
    schema: string,
    file: string,
    args: readonly string[],
    env: Readonly<Record<string, string>> = {},
  ): Promise<Ended> {
    return new Promise((resolve) => {
      execFile(
        file,
        [...args],
        {
          cwd: this.folder(folder),
          env: { ...process.env, ...env, NVL_MIGRATION_SCHEMA: schema, NO_COLOR: '1' },
          timeout: COMMAND_TIMEOUT_MS,
          maxBuffer: 16 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          const code = error === null ? 0 : typeof error.code === 'number' ? error.code : null;
          resolve({ code, output: `${stdout}${stderr}` });
        },
      );
    });
  }

  /** `typeorm -d dist/data-source.js {args}` in a NestJS application's folder. */
  typeorm(folder: string, schema: string, ...args: readonly string[]): Promise<Ended> {
    const [command = '', ...rest] = args;
    return this.command(folder, schema, process.execPath, [
      `${BIN}typeorm`,
      command,
      '-d',
      'dist/data-source.js',
      ...rest,
    ]);
  }

  /** A task of a Leyyo application, as `leyyo run {task}` starts it: `LEYYO_TASK` and its entry. */
  task(folder: string, schema: string, task = 'sql.migrate', entry = 'main'): Promise<Ended> {
    return this.command(folder, schema, process.execPath, [`dist/${entry}.js`], {
      LEYYO_TASK: task,
    });
  }

  /** Starts `dist/{entry}.js` in a folder without waiting for it; `listening` waits. */
  async spawn(
    folder: string,
    schema: string,
    entry = 'main',
    env: Readonly<Record<string, string>> = {},
  ): Promise<{ readonly app: ShopApp; readonly port: number }> {
    const port = await freePort();
    const child = spawn(process.execPath, [`dist/${entry}.js`], {
      cwd: this.folder(folder),
      env: {
        ...process.env,
        ...env,
        NVL_MIGRATION_SCHEMA: schema,
        PRJ_PORT: String(port),
        PORT: String(port),
        NO_COLOR: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { app: new ShopApp(child, `http://127.0.0.1:${String(port)}`), port };
  }

  /** Whether a spawned application listens within the time; false too when it has exited. */
  async listening(
    started: { readonly app: ShopApp; readonly port: number },
    timeoutMs = START_TIMEOUT_MS,
  ): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await isListening(started.port)) {
        return true;
      }
      if (!started.app.isRunning) {
        return false;
      }
      await sleep(50);
    }
    return false;
  }

  /** Starts an application and waits until it listens; throws with its output when it does not. */
  async start(
    folder: string,
    schema: string,
    entry = 'main',
    env: Readonly<Record<string, string>> = {},
  ): Promise<ShopApp> {
    const started = await this.spawn(folder, schema, entry, env);
    if (!(await this.listening(started))) {
      await started.app.stop();
      throw new Error(`${folder} ${entry} did not start:\n${started.app.output}`);
    }
    return started.app;
  }

  /** Runs a statement in a schema. */
  async query<T extends pg.QueryResultRow = BikeRow>(
    schema: string,
    sql: string,
  ): Promise<readonly T[]> {
    const client = await this._pool.connect();
    try {
      await client.query(`SET search_path TO ${schema}`);
      return (await client.query<T>(sql)).rows;
    } finally {
      await client.query('RESET search_path');
      client.release();
    }
  }

  /** The columns of `bikes` in a schema, in their order. */
  async columns(schema: string): Promise<readonly string[]> {
    const rows = await this.query<{ column_name: string }>(
      schema,
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = '${schema}' AND table_name = 'bikes' ORDER BY ordinal_position`,
    );
    return rows.map((r) => r.column_name);
  }

  /** The bikes of a schema, by id. */
  bikes(schema: string): Promise<readonly BikeRow[]> {
    return this.query(schema, 'SELECT * FROM bikes ORDER BY id');
  }

  /** The two bikes production has when release 2 arrives: a price each, one with a colour. */
  async fill(schema: string): Promise<void> {
    await this.query(
      schema,
      `INSERT INTO bikes (name, price, color) VALUES ('Tern', 129900, 'red'), ('Brompton', 159900, NULL)`,
    );
  }

  /**
   * Holds `bikes` of a schema locked, so every process that wants to change it has read the
   * history before any of them changes anything; `release` lets them go once `waiters` wait.
   */
  async hold(schema: string, waiters: number): Promise<{ release(): Promise<void> }> {
    const client = await this._pool.connect();
    await client.query('BEGIN');
    await client.query(`LOCK TABLE ${schema}.bikes IN ACCESS EXCLUSIVE MODE`);
    return {
      release: async () => {
        await until(
          async () => {
            const { rows } = await this._pool.query<{ n: number }>(
              `SELECT count(*)::int AS n FROM pg_stat_activity
                WHERE wait_event_type = 'Lock' AND pid <> pg_backend_pid()
                  AND (query LIKE '%RENAME COLUMN%' OR query LIKE '%pg_advisory_xact_lock%leyyo_migrations%')`,
            );
            return rows[0]?.n ?? 0;
          },
          (n) => n >= waiters,
          WAITERS_TIMEOUT_MS,
        );
        await client.query('COMMIT');
        client.release();
      },
    };
  }
}
