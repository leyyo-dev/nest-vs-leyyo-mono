// The helpers of the scenarios: the warehouse process, and a client that leaves mid-request.
import { spawn, type ChildProcess } from 'node:child_process';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { until, type Framework, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** What the warehouse saw of the request of a run. */
export interface Seen {
  readonly isStarted: boolean;
  readonly isCanceled: boolean;
  readonly isFinished: boolean;
  readonly steps: number;
  readonly requestTimeout?: string;
}

/** How far the step work of a run came inside an application. */
export interface Run {
  readonly steps: number;
  readonly isDone: boolean;
}

/** The steps of a whole count, in the applications and in the warehouse. */
export const ALL_STEPS = 12;
/** When the client of the scenarios leaves. */
const LEAVE_AFTER_MS = 100;
/** Longer than any work of a scenario (1.2 seconds), so what still runs has ended. */
const SETTLE_MS = 2_500;
/** Longer than a whole count (12 steps of 100 ms). */
const WHOLE_COUNT_MS = 1_600;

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
      { stdio: ['ignore', 'pipe', 'inherit'] },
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

  /** What the warehouse saw of a run, read once. */
  async seen(run: string): Promise<Seen> {
    const response = await fetch(`${this.url}/runs/${run}`);
    return (await response.json()) as Seen;
  }

  /** What the warehouse saw of a run once its work ended or was canceled, or after the wait. */
  settled(run: string): Promise<Seen> {
    return until(
      () => this.seen(run),
      (s) => s.isFinished || s.isCanceled,
      SETTLE_MS,
    );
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
}

/** A request of the scenarios. */
export interface Call {
  readonly method?: 'GET' | 'POST';
  readonly path: string;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Sends a request and closes the connection after 100 ms, as a browser tab that is closed does;
 * `left` when nothing was answered by then, else the status that came first.
 */
export const leave = (app: ShopApp, call: Call): Promise<'left' | number> =>
  new Promise((resolve, reject) => {
    const body = call.body === undefined ? undefined : JSON.stringify(call.body);
    const req = request(`${app.url}${call.path}`, {
      method: call.method ?? 'GET',
      headers: {
        ...call.headers,
        ...(body === undefined
          ? {}
          : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }),
      },
    });
    let answered: number | undefined;
    req.once('response', (res) => {
      answered = res.statusCode;
      res.resume();
    });
    req.once('error', (e) => {
      if (answered === undefined && !req.destroyed) {
        reject(e);
      }
    });
    setTimeout(() => {
      req.destroy();
      resolve(answered ?? 'left');
    }, LEAVE_AFTER_MS);
    req.end(body);
  });

/** How far the step work of a run came in an application, read once. */
const runOf = async (app: ShopApp, run: string): Promise<Run> => {
  const reply = await app.send({ method: 'GET', path: `/runs/${run}` });
  return reply.body as Run;
};

/** The step work of a run once it is done, or after the wait. */
export const settledRun = (app: ShopApp, run: string): Promise<Run> =>
  until(
    () => runOf(app, run),
    (r) => r.isDone,
    SETTLE_MS,
  );

/**
 * The step work of a run after the time a whole count takes: what a stopped count reached, and
 * that it did not go on.
 */
export const stoppedRun = async (app: ShopApp, run: string): Promise<Run> => {
  await new Promise((resolve) => {
    setTimeout(resolve, WHOLE_COUNT_MS);
  });
  return runOf(app, run);
};

/**
 * Starts an application of the topic that calls the given warehouse. One whole call to the
 * warehouse is answered first, so no scenario measures the first request of a cold process: on a
 * busy machine that one can take longer than the 100 ms after which the client leaves. `env` adds
 * variables of the process, `LOG_LEVEL` for one.
 */
export const startShop = async (
  framework: Framework,
  warehouse: Warehouse,
  entry = 'main',
  env: Readonly<Record<string, string>> = {},
): Promise<ShopApp> => {
  const app = await apps.start(framework, entry, { ...env, WAREHOUSE_BASE_URL: warehouse.url });
  await app.send({ method: 'GET', path: '/quotes/warm-up/warehouse' });
  return app;
};
