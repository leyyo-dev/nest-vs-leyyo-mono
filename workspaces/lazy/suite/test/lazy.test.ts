// Lazy loading: one application of five feature areas, each with a service and a package of its
// own (Luxon, Stripe, PDFKit, Nodemailer, ExcelJS). Which of those packages a process has loaded
// after its start and after the first request to the reports area, read by the same module hooks
// on every side (`../commands/measure.cjs`). The timings and the heap are measured by
// `../commands/lazy.cjs`, not here: a test asserts what is loaded, not how fast.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { apps } from './apps.ts';

const TEST_TIMEOUT_MS = 40_000;
const START_TIMEOUT_MS = 20_000;
const MEASURE = fileURLToPath(new URL('../../commands/measure.cjs', import.meta.url));
const AREA_PACKAGES = ['luxon', 'stripe', 'pdfkit', 'nodemailer', 'exceljs'];

/** What `measure.cjs` answers: the module URLs loaded so far. */
interface Sample {
  readonly urls: readonly string[];
}

/** The area packages loaded after the start and after the first `GET /reports`. */
interface Loaded {
  readonly atStart: readonly string[];
  readonly afterReports: readonly string[];
}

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

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const ask = (child: ChildProcess): Promise<Sample> =>
  new Promise((resolve) => {
    child.once('message', (message) => {
      resolve(message as Sample);
    });
    child.send('measure');
  });

/** The area packages among the loaded modules. */
const areaPackagesOf = (sample: Sample): string[] =>
  AREA_PACKAGES.filter((name) => sample.urls.some((u) => u.includes(`/node_modules/${name}/`)));

/** Starts `dist/{entry}.js` with the hooks, waits for `/ping`, then asks `{prefix}/reports`. */
const loadedBy = async (folder: string, entry: string, prefix = ''): Promise<Loaded> => {
  const port = await freePort();
  const url = `http://127.0.0.1:${String(port)}`;
  const child = spawn(process.execPath, ['--require', MEASURE, `dist/${entry}.js`], {
    cwd: folder,
    env: { ...process.env, PORT: String(port), DEPLOY_ENV: 'production', NO_COLOR: '1' },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    for (;;) {
      const status = await fetch(`${url}/ping`).then(
        (r) => r.status,
        () => 0,
      );
      if (status === 200) break;
      assert.ok(Date.now() < deadline && child.exitCode === null, `${entry} did not start`);
      await sleep(20);
    }
    const atStart = areaPackagesOf(await ask(child));
    const reports = await fetch(`${url}${prefix}/reports`);
    assert.equal(reports.status, 200);
    const afterReports = areaPackagesOf(await ask(child));
    return { atStart, afterReports };
  } finally {
    child.kill('SIGKILL');
  }
};

describe('lazy loading: what is loaded after the start and after the first report', () => {
  test(
    '[nvl-t10] Leyyo with catalog units (lazyEntry) loads no area package at start, only PDFKit for /reports',
    async () => {
      const loaded = await loadedBy(apps.folderOf('leyyo'), 'units-main', '/units');
      assert.deepEqual(loaded, { atStart: [], afterReports: ['pdfkit'] });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t79] Leyyo with @Lazy() controllers loads no area package at start, only PDFKit for /reports',
    async () => {
      const loaded = await loadedBy(apps.folderOf('leyyo'), 'main');
      assert.deepEqual(loaded, { atStart: [], afterReports: ['pdfkit'] });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t80] Leyyo with eager controllers loads every area package at start',
    async () => {
      const loaded = await loadedBy(apps.folderOf('leyyo'), 'eager-main', '/eager');
      assert.deepEqual(loaded, { atStart: AREA_PACKAGES, afterReports: AREA_PACKAGES });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t11] NestJS with eager modules loads every area package at start',
    async () => {
      const loaded = await loadedBy(apps.folderOf('nest'), 'eager-main');
      assert.deepEqual(loaded, { atStart: AREA_PACKAGES, afterReports: AREA_PACKAGES });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t12] NestJS with LazyModuleLoader loads no area package at start, only PDFKit for /reports',
    async () => {
      const loaded = await loadedBy(apps.folderOf('nest'), 'lazy-main');
      assert.deepEqual(loaded, { atStart: [], afterReports: ['pdfkit'] });
    },
    TEST_TIMEOUT_MS,
  );
});
