import { spawn } from 'node:child_process';
import { createConnection, createServer } from 'node:net';
import { ShopApp, type Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** What a probe saw: an answer, or the code of the failed connection (`ECONNREFUSED`). */
export interface Probe {
  readonly status?: number;
  readonly body?: unknown;
  readonly error?: string;
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

/** Whether the application accepts connections on its port. */
const isListening = (app: ShopApp): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = createConnection({ port: Number(new URL(app.url).port), host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });

/**
 * Starts `dist/{entry}.js` of an application and returns at once, listening or not: with the
 * database down an application may never listen, which `ShopApps.start` takes for a failure.
 */
export const spawnApp = async (
  framework: Framework,
  entry: string,
  env: Readonly<Record<string, string>>,
): Promise<ShopApp> => {
  const port = await freePort();
  const child = spawn(process.execPath, [`dist/${entry}.js`], {
    cwd: apps.folderOf(framework),
    env: { ...process.env, ...env, PRJ_PORT: String(port), PORT: String(port), NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new ShopApp(child, `http://127.0.0.1:${String(port)}`);
};

/** Waits until the application listens; `false` when it does not in time or has exited. */
export const listensWithin = async (app: ShopApp, timeoutMs: number): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && app.isRunning) {
    if (await isListening(app)) {
      return true;
    }
    await sleep(50);
  }
  return false;
};

/** Sends a `GET` as a probe does: the answer, or the code of the connection that failed. */
export const probe = async (app: ShopApp, path: string): Promise<Probe> => {
  try {
    return await app.send({ method: 'GET', path });
  } catch (e) {
    const cause = (e as { cause?: { code?: unknown } }).cause;
    return { error: typeof cause?.code === 'string' ? cause.code : String(e) };
  }
};

/** How many times the output matches. */
export const countOf = (output: string, pattern: RegExp): number =>
  (output.match(pattern) ?? []).length;
