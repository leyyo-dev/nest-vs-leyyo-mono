// The helpers of the scenarios: the warehouse process, the shops that call it, a burst of calls.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  until,
  type Framework,
  type ShopApps,
  type ShopApp,
  type ShopReply,
} from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** What reached the warehouse since its last reset. */
export interface Stats {
  readonly gets: number;
  readonly posts: number;
  readonly open: number;
  readonly peakOpen: number;
  readonly canceled: number;
  readonly answered: number;
  readonly arrivals: Readonly<Record<string, readonly number[]>>;
}

/** How long the warehouse of the suite holds a request; the measurement command holds it 30 s. */
export const HANG_MS = 3_000;
/** The time limit of one try in both shops. */
export const TIMEOUT_MS = 400;
/** How long an open circuit stays open in both shops. */
export const OPEN_MS = 3_000;
/** The tries of a call with retries: the first and two more. */
export const TRIES = 3;
/** Generous on a busy machine: every wait of the suite ends earlier when its condition holds. */
const SETTLE_MS = 15_000;
const run = promisify(execFile);

/** The warehouse service in a process of its own. */
export class Warehouse {
  private constructor(
    private readonly _child: ChildProcess,
    /** The address of the warehouse, `http://127.0.0.1:{port}`. */
    readonly url: string,
  ) {}

  /** Starts `warehouse.main.ts` with Node.js and waits for the port it prints. */
  static start(): Promise<Warehouse> {
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('warehouse.main.ts', import.meta.url))],
      { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, HANG_MS: String(HANG_MS) } },
    );
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code) => {
        reject(new Error(`the warehouse stopped with ${String(code)}`));
      });
      child.stdout.once('data', (chunk: Buffer) => {
        resolve(new Warehouse(child, `http://127.0.0.1:${chunk.toString('utf8').trim()}`));
      });
    });
  }

  /** What reached the warehouse, read once. */
  stats(): Promise<Stats> {
    return this._control('GET', 'stats');
  }

  /** What reached the warehouse once the condition holds, or after the wait. */
  statsWhen(isDone: (stats: Stats) => boolean): Promise<Stats> {
    return until(() => this.stats(), isDone, SETTLE_MS);
  }

  /** From now on a request is held for `HANG_MS`. */
  async hang(): Promise<void> {
    await this._control('POST', 'hang');
  }

  /** From now on a request is answered at once. */
  async answer(): Promise<void> {
    await this._control('POST', 'answer');
  }

  /** Waits until no request is held any more, then clears the counts. */
  async clear(): Promise<void> {
    await this.statsWhen((s) => s.open === 0);
    await this._control('POST', 'reset');
  }

  /** Stops the process. */
  stop(): Promise<void> {
    return new Promise((resolve) => {
      this._child.removeAllListeners('exit');
      this._child.once('exit', () => {
        resolve();
      });
      this._child.kill('SIGTERM');
    });
  }

  private async _control(method: 'GET' | 'POST', action: string): Promise<Stats> {
    const response = await fetch(`${this.url}/control/${action}`, { method });
    return (await response.json()) as Stats;
  }
}

/**
 * Starts an application of the topic that calls the given warehouse with a time limit of 400 ms
 * per try and a circuit that stays open for 3 seconds. One call is answered first, so no scenario
 * measures the first request of a cold process; then the warehouse hangs.
 */
export const startShop = async (
  framework: Framework,
  warehouse: Warehouse,
  entry = 'main',
  shops: ShopApps = apps,
): Promise<ShopApp> => {
  await warehouse.answer();
  const app = await shops.start(framework, entry, {
    WAREHOUSE_BASE_URL: warehouse.url,
    WAREHOUSE_TIMEOUT_MS: String(TIMEOUT_MS),
    WAREHOUSE_RETRY_DELAY_MS: '100',
    WAREHOUSE_OPEN_MS: String(OPEN_MS),
  });
  await app.send({ method: 'GET', path: '/quotes/timeout/warm-up' });
  await warehouse.hang();
  await warehouse.clear();
  return app;
};

/** A quote for an article through one of the clients. */
export const quote = (app: ShopApp, row: string, sku = 'bike'): Promise<ShopReply> =>
  app.send({ method: 'GET', path: `/quotes/${row}/${sku}` });

/** Many quotes at once, each for an article of its own (`{prefix}-{n}`). */
export const burst = (
  app: ShopApp,
  row: string,
  count: number,
  prefix: string,
): Promise<ShopReply[]> =>
  Promise.all(Array.from({ length: count }, (_, n) => quote(app, row, `${prefix}-${String(n)}`)));

/** How many of the answers have the status. */
export const countOf = (replies: readonly ShopReply[], status: number): number =>
  replies.filter((r) => r.status === status).length;

/** The resident memory of the process that listens on the application's port, in bytes. */
export const rssOf = async (app: ShopApp): Promise<number> => {
  const port = new URL(app.url).port;
  const { stdout: pid } = await run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t']);
  const { stdout: rss } = await run('ps', ['-o', 'rss=', '-p', pid.trim().split('\n')[0] ?? '']);
  return Number(rss.trim()) * 1024;
};

/** Waits. */
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
