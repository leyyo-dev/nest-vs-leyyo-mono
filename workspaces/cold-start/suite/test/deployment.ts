import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

/** The three applications of the topic. */
export type Kind = 'leyyo' | 'nest-express' | 'nest-fastify';
/** As `tsc` builds it, or bundled with esbuild. */
export type Build = 'tsc' | 'bundle';
/** The number of resource routes: ten or forty resources of five routes. */
export type Size = 50 | 200;

/** What an application answered. */
interface Reply {
  readonly status: number;
  readonly body: unknown;
}

/** What the preload of `workspaces/lazy` answers, reduced to the files and the heap. */
interface Sample {
  /** The `file:` URLs of the modules loaded so far. */
  readonly files: readonly string[];
  /** Those of them under a `node_modules`. */
  readonly packageFiles: readonly string[];
  /** `heapUsed` after a full collection. */
  readonly heapUsed: number;
}

/** One start of a row: what it loaded, wrote and answered. */
export interface Observed {
  readonly atStart: Sample;
  readonly afterRoutes: Sample;
  /** What the process wrote to stdout and stderr until it said that it had started. */
  readonly startOutput: string;
  /** The answers of the five routes of every resource, by `METHOD /path`. */
  readonly replies: ReadonlyMap<string, Reply>;
  /** The answer of `GET /tools/tool-1`, a route of the fortieth resource. */
  readonly fortieth: Reply;
}

/** A started process with the preload and an IPC channel. */
export interface Started {
  readonly url: string;
  /** What the process wrote so far. */
  readonly output: () => string;
  readonly sample: () => Promise<Sample>;
  readonly send: (method: string, path: string, body?: unknown) => Promise<Reply>;
  readonly stop: () => Promise<void>;
}

const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const PRELOAD = fileURLToPath(new URL('../../../lazy/commands/measure.cjs', import.meta.url));
const DEPLOY = fileURLToPath(new URL('../../commands/deploy.cjs', import.meta.url));
const START_TIMEOUT_MS = 30_000;
const STARTED = /application started|successfully started/;
const ENTRIES: Readonly<Record<Kind, (size: Size) => string>> = {
  leyyo: (size) => `main-${String(size)}`,
  'nest-express': (size) => `express-${String(size)}.main`,
  'nest-fastify': (size) => `fastify-${String(size)}.main`,
};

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

/**
 * The copies of both applications outside the repository, as `commands/deploy.cjs` makes them:
 * the `tsc` output with the production packages of the application alone, and the bundle with
 * only what its side deploys beside it. Rows are started from there, one process per row, each once.
 */
export class Deployment {
  private readonly _observed = new Map<string, Promise<Observed>>();

  private constructor(private readonly _target: string) {}

  /** Copies both applications into a new folder under the temp folder of the system. */
  static async create(): Promise<Deployment> {
    const target = await mkdtemp(join(tmpdir(), 'nvl-cold-start-'));
    await promisify(execFile)(process.execPath, [DEPLOY, target]);
    return new Deployment(target);
  }

  /** The [singular, plural] names of the resources of a size, in the order of the entry point. */
  static resourcesOf(size: Size): (readonly [string, string])[] {
    const main = readFileSync(join(TOPIC, 'leyyo', 'src', `main-${String(size)}.ts`), 'utf8');
    return [...main.matchAll(/resources\/([a-z]+)\/([a-z]+)\.controller/g)].map(
      (match) => [match[2] ?? '', match[1] ?? ''] as const,
    );
  }

  /** The folder of the NestJS bundle with every package inside and nothing beside it. */
  get naiveFolder(): string {
    return join(this._target, 'nest-bundle-naive');
  }

  /** Removes the copies. */
  async remove(): Promise<void> {
    await rm(this._target, { recursive: true, force: true });
  }

  /** The folder a row is started in and its entry file. */
  placeOf(kind: Kind, build: Build, size: Size): { readonly cwd: string; readonly entry: string } {
    const side = kind === 'leyyo' ? 'leyyo' : 'nest';
    return build === 'tsc'
      ? { cwd: join(this._target, side), entry: `dist/${ENTRIES[kind](size)}.js` }
      : { cwd: join(this._target, `${side}-bundle`), entry: `${ENTRIES[kind](size)}.mjs` };
  }

  /** Starts `entry` in `cwd` with the preload, in production, and waits for the first 200 of `/ping`. */
  async start(cwd: string, entry: string): Promise<Started> {
    const port = await freePort();
    const child: ChildProcess = spawn(process.execPath, ['--require', PRELOAD, entry], {
      cwd,
      env: {
        PATH: process.env['PATH'],
        NODE_ENV: 'production',
        PORT: String(port),
        PRJ_PORT: String(port),
        NO_COLOR: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    let output = '';
    const collect = (chunk: Buffer): void => {
      output += chunk.toString('utf8');
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    const url = `http://127.0.0.1:${String(port)}`;
    const stop = (): Promise<void> =>
      new Promise((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) {
          resolve();
          return;
        }
        child.once('exit', () => {
          resolve();
        });
        child.kill('SIGKILL');
      });
    const deadline = Date.now() + START_TIMEOUT_MS;
    for (;;) {
      const status = await fetch(`${url}/ping`).then(
        (response) => response.status,
        () => 0,
      );
      if (status === 200) break;
      if (child.exitCode !== null || Date.now() > deadline) {
        await stop();
        throw new Error(`${entry} did not answer /ping:\n${output}`);
      }
      await sleep(10);
    }
    return {
      url,
      output: () => output,
      stop,
      sample: () =>
        new Promise((resolve) => {
          child.once('message', (message) => {
            const answer = message as {
              readonly urls: readonly string[];
              readonly heapUsed: number;
            };
            const files = answer.urls.filter((u) => u.startsWith('file:'));
            resolve({
              files,
              packageFiles: files.filter((u) => u.includes('/node_modules/')),
              heapUsed: answer.heapUsed,
            });
          });
          child.send('measure');
        }),
      send: async (method, path, body) => {
        const response = await fetch(`${url}${path}`, {
          method,
          ...(body === undefined
            ? {}
            : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        });
        const text = await response.text();
        const isJson = response.headers.get('content-type')?.includes('json') === true;
        return { status: response.status, body: isJson ? (JSON.parse(text) as unknown) : text };
      },
    };
  }

  /**
   * What a row loads, writes and answers: started once however many tests ask, sampled after its
   * first answer, then every route of every resource is called once and it is sampled again.
   */
  observe(kind: Kind, build: Build, size: Size): Promise<Observed> {
    const key = `${kind} ${build} ${String(size)}`;
    let observed = this._observed.get(key);
    if (observed === undefined) {
      observed = this._observe(kind, build, size);
      this._observed.set(key, observed);
    }
    return observed;
  }

  private async _observe(kind: Kind, build: Build, size: Size): Promise<Observed> {
    const { cwd, entry } = this.placeOf(kind, build, size);
    const app = await this.start(cwd, entry);
    try {
      const atStart = await app.sample();
      const deadline = Date.now() + 5_000;
      while (!STARTED.test(app.output()) && Date.now() < deadline) {
        await sleep(20);
      }
      const startOutput = app.output();
      const replies = new Map<string, Reply>();
      const call = async (method: string, path: string, body?: unknown): Promise<void> => {
        replies.set(`${method} ${path}`, await app.send(method, path, body));
      };
      for (const [singular, plural] of Deployment.resourcesOf(size)) {
        await call('GET', `/${plural}`);
        await call('GET', `/${plural}/${singular}-1`);
        await call('POST', `/${plural}`, { name: 'City', price: 100, stock: 2 });
        await call('PATCH', `/${plural}/${singular}-1`, { price: 7 });
        await call('DELETE', `/${plural}/${singular}-2`);
      }
      const afterRoutes = await app.sample();
      const fortieth = await app.send('GET', '/tools/tool-1');
      return { atStart, afterRoutes, startOutput, replies, fortieth };
    } finally {
      await app.stop();
    }
  }
}
