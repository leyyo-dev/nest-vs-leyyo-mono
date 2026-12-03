import { execFile, spawn } from 'node:child_process';
import { createConnection, createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The packages of a side of the topic: the SDK the inventory publishes, the inventory, the orders. */
export type Package = 'inventory-sdk' | 'inventory' | 'orders';

/** The two sides of the topic, each a folder of three packages next to `suite/`. */
export type Side = 'leyyo' | 'nest';

const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const SHARED = fileURLToPath(new URL('../../../shared', import.meta.url));
const START_TIMEOUT_MS = 20_000;
const run = promisify(execFile);

/** The folder of a package of a side. */
export const folderOf = (side: Side, name: Package): string => `${TOPIC}${side}/${name}`;

const build = (folder: string): Promise<unknown> => run('npm', ['run', 'build'], { cwd: folder });

/**
 * Builds the shared workspace, then the packages of both sides with their own `npm run build`,
 * in the order a registry would force: the SDK, the inventory, the orders. The build of the
 * NestJS inventory generates the nestia SDK and packs it into the SDK package.
 */
export const buildAll = async (): Promise<void> => {
  await build(SHARED);
  await Promise.all(
    (['leyyo', 'nest'] as const).map(async (side) => {
      await build(folderOf(side, 'inventory-sdk'));
      await build(folderOf(side, 'inventory'));
      await build(folderOf(side, 'orders'));
    }),
  );
};

/** A port nobody listens on now. */
export const freePort = (): Promise<number> =>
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

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** One try of `start`: the application, or what it printed when it did not come up. */
const startOnce = async (
  folder: string,
  entry: string,
  env: Readonly<Record<string, string>>,
): Promise<ShopApp | string> => {
  const port = await freePort();
  const child = spawn(process.execPath, [`dist/${entry}.js`], {
    cwd: folder,
    // Leyyo reads PRJ_*, the Nest application PORT; NO_COLOR keeps Nest's log plain.
    env: { ...process.env, ...env, PRJ_PORT: String(port), PORT: String(port), NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const app = new ShopApp(child, `http://127.0.0.1:${String(port)}`);
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!(await isListening(port))) {
    if (child.exitCode !== null || Date.now() > deadline) {
      await app.stop();
      return app.output;
    }
    await sleep(50);
  }
  return app;
};

/**
 * Starts `dist/{entry}.js` of a package on a free port, in the folder of the package, and waits
 * until it listens; `env` adds to the environment of the suite. The rows start at the same time
 * and other suites run on this machine, so a port found free may be taken a moment later: a
 * start that fails because its address is in use is tried again on another port.
 */
export const start = async (
  side: Side,
  name: Package,
  entry: string,
  env: Readonly<Record<string, string>> = {},
): Promise<ShopApp> => {
  let output = '';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const started = await startOnce(folderOf(side, name), entry, env);
    if (typeof started !== 'string') {
      return started;
    }
    output = started;
    if (!output.includes('EADDRINUSE')) {
      break;
    }
  }
  throw new Error(`${side} ${name} ${entry} did not start:\n${output}`);
};
