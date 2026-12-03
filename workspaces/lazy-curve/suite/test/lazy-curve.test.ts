// Where lazy loading pays: twenty feature areas and four scheduled jobs, each importing a real
// package. Which of those packages a process holds after its start, after a day's calls and after
// a weekly call, read by the module hooks of nvl-9 (`../../lazy/commands/measure.cjs`). The curves,
// the simulated week and the heap are measured by `../commands/curve.cjs`, not here: a test asserts
// what is loaded and kept, not how fast or how much.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { apps } from './apps.ts';

const TEST_TIMEOUT_MS = 40_000;
const START_TIMEOUT_MS = 20_000;
const MEASURE = fileURLToPath(new URL('../../../lazy/commands/measure.cjs', import.meta.url));

/** The areas called in a day (per minute, hourly, daily), the weekly one and the unused ones. */
const DAILY_AREAS: Readonly<Record<string, string>> = {
  rentals: 'luxon',
  coupons: 'nanoid',
  billing: 'stripe',
  contacts: 'libphonenumber-js',
  signup: 'validator',
  reviews: 'html-entities',
  settings: 'smol-toml',
  profiles: 'class-transformer',
  reports: 'pdfkit',
  config: 'yaml',
  notifications: 'nodemailer',
};
const WEEKLY_PACKAGE = 'exceljs';
const NEVER_PACKAGES = ['ajv', 'croner', 'fflate', 'graphql', 'kafkajs', 'pg', 'ws', 'dataloader'];
const AREA_PACKAGES = [...Object.values(DAILY_AREAS), WEEKLY_PACKAGE, ...NEVER_PACKAGES];
const JOB_PACKAGES = ['nodemailer', 'stripe', 'pdfkit', 'exceljs'];

/** What `measure.cjs` answers: the module URLs loaded so far. */
interface Sample {
  readonly urls: readonly string[];
}

/** An answer of the job clock. */
interface Ran {
  readonly due: string;
  readonly status: string;
}

/** A started application with the hooks and an IPC channel. */
interface Started {
  readonly child: ChildProcess;
  readonly url: string;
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

/** Sends `message` and resolves with the first answer `isAnswer` accepts. */
const call = <T>(child: ChildProcess, message: unknown, isAnswer: (m: unknown) => boolean) =>
  new Promise<T>((resolve) => {
    const onMessage = (m: unknown): void => {
      if (!isAnswer(m)) return;
      child.off('message', onMessage);
      resolve(m as T);
    };
    child.on('message', onMessage);
    child.send(message as object);
  });

/** The watched packages the process holds now, in the order of `watched`. */
const held = async (child: ChildProcess, watched: readonly string[]): Promise<string[]> => {
  const sample = await call<Sample>(
    child,
    'measure',
    (m) => typeof m === 'object' && m !== null && 'urls' in m,
  );
  return watched.filter((name) => sample.urls.some((u) => u.includes(`/node_modules/${name}/`)));
};

/** Starts `dist/{entry}.js` with the hooks and waits for `/ping`. */
const startApp = async (folder: string, entry: string): Promise<Started> => {
  const port = await freePort();
  const url = `http://127.0.0.1:${String(port)}`;
  const child = spawn(process.execPath, ['--require', MEASURE, `dist/${entry}.js`], {
    cwd: folder,
    env: { ...process.env, PORT: String(port), DEPLOY_ENV: 'production', NO_COLOR: '1' },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    const status = await fetch(`${url}/ping`).then(
      (r) => r.status,
      () => 0,
    );
    if (status === 200) return { child, url };
    assert.ok(Date.now() < deadline && child.exitCode === null, `${entry} did not start`);
    await sleep(20);
  }
};

const get = async (url: string): Promise<void> => {
  const response = await fetch(url);
  assert.equal(response.status, 200);
  await response.text();
};

/** Runs a job through the clock of the application. */
const runJob = async (child: ChildProcess, due: string): Promise<void> => {
  const ran = await call<Ran>(
    child,
    { due, at: '2026-11-30T03:00:00.000Z' },
    (m) => typeof m === 'object' && m !== null && 'due' in m && m.due === due,
  );
  assert.notEqual(ran.status, 'failed');
};

/** Where a row serves an area: `/{area}` unless a prefix or a route of its own is given. */
interface Routes {
  readonly prefix?: string;
  readonly reports?: string;
  readonly admin?: string;
}

const routeOf = (routes: Routes, area: string): string =>
  (routes as Record<string, string | undefined>)[area] ?? `${routes.prefix ?? ''}/${area}`;

/**
 * The areas' packages held at start, after the areas of a day, after the weekly call and after
 * more of the day's traffic.
 */
const areasLife = async (
  folder: string,
  entry: string,
  routes: Routes = {},
): Promise<string[][]> => {
  const { child, url } = await startApp(folder, entry);
  try {
    const atStart = await held(child, AREA_PACKAGES);
    for (const area of Object.keys(DAILY_AREAS)) await get(`${url}${routeOf(routes, area)}`);
    const afterDay = await held(child, AREA_PACKAGES);
    await get(`${url}${routeOf(routes, 'admin')}`);
    const afterWeekly = await held(child, AREA_PACKAGES);
    for (const area of ['rentals', 'coupons', 'billing']) {
      await get(`${url}${routeOf(routes, area)}`);
    }
    return [atStart, afterDay, afterWeekly, await held(child, AREA_PACKAGES)];
  } finally {
    child.kill('SIGKILL');
  }
};

/** The jobs' packages held at start, after the weekly job and after the ten-minute job again. */
const jobsLife = async (folder: string, entry: string): Promise<string[][]> => {
  const { child } = await startApp(folder, entry);
  try {
    const atStart = await held(child, JOB_PACKAGES);
    await runJob(child, 'weekly-export');
    const afterWeekly = await held(child, JOB_PACKAGES);
    await runJob(child, 'reminders');
    return [atStart, afterWeekly, await held(child, JOB_PACKAGES)];
  } finally {
    child.kill('SIGKILL');
  }
};

const DAY = Object.values(DAILY_AREAS);
const DAY_AND_WEEKLY = AREA_PACKAGES.filter((p) => !NEVER_PACKAGES.includes(p));
/** The day's packages without PDFKit: the reports area runs in a worker on the isolated rows. */
const DAY_ON_MAIN = DAY.filter((p) => p !== 'pdfkit');
const ISOLATED_ROUTES: Routes = { reports: '/isolated/reports', admin: '/isolated/admin' };

describe('lazy curve: the packages a process holds over its life', () => {
  test(
    '[nvl-t69] Leyyo units (lazyEntry) load an area package on its first call, keep it, and never load the unused ones',
    async () => {
      const life = await areasLife(apps.folderOf('leyyo'), 'units-main', { prefix: '/units' });
      assert.deepEqual(life, [[], DAY, DAY_AND_WEEKLY, DAY_AND_WEEKLY]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t81] Leyyo @Lazy() controllers load an area package on its first call, keep it, and never load the unused ones',
    async () => {
      const life = await areasLife(apps.folderOf('leyyo'), 'main');
      assert.deepEqual(life, [[], DAY, DAY_AND_WEEKLY, DAY_AND_WEEKLY]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t82] Leyyo with eager controllers holds all twenty area packages from the start',
    async () => {
      const life = await areasLife(apps.folderOf('leyyo'), 'eager-main', { prefix: '/eager' });
      assert.deepEqual(life, [AREA_PACKAGES, AREA_PACKAGES, AREA_PACKAGES, AREA_PACKAGES]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t83] Leyyo with reports and admin @Isolated() never holds PDFKit or ExcelJS on the main thread',
    async () => {
      const life = await areasLife(apps.folderOf('leyyo'), 'main', ISOLATED_ROUTES);
      assert.deepEqual(life, [[], DAY_ON_MAIN, DAY_ON_MAIN, DAY_ON_MAIN]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t70] NestJS with eager modules holds all twenty area packages from the start',
    async () => {
      const life = await areasLife(apps.folderOf('nest'), 'eager-main');
      assert.deepEqual(life, [AREA_PACKAGES, AREA_PACKAGES, AREA_PACKAGES, AREA_PACKAGES]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t71] NestJS with LazyModuleLoader loads an area package on its first call, keeps it, and never loads the unused ones',
    async () => {
      const life = await areasLife(apps.folderOf('nest'), 'lazy-main');
      assert.deepEqual(life, [[], DAY, DAY_AND_WEEKLY, DAY_AND_WEEKLY]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t84] NestJS with reports and admin in worker_threads or Piscina never holds PDFKit or ExcelJS on the main thread',
    async () => {
      const worker = await areasLife(apps.folderOf('nest'), 'worker-main');
      assert.deepEqual(worker, [[], DAY_ON_MAIN, DAY_ON_MAIN, DAY_ON_MAIN]);
      const piscina = await areasLife(apps.folderOf('nest'), 'piscina-main');
      assert.deepEqual(piscina, [[], DAY_ON_MAIN, DAY_ON_MAIN, DAY_ON_MAIN]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t72] a Leyyo job that takes a unit through lazyEntry loads its package on its first run and keeps it; a plain job loads it at start',
    async () => {
      const units = await jobsLife(apps.folderOf('leyyo'), 'jobs-main');
      assert.deepEqual(units, [[], ['exceljs'], ['nodemailer', 'exceljs']]);
      const plain = await jobsLife(apps.folderOf('leyyo'), 'jobs-plain-main');
      assert.deepEqual(plain, [JOB_PACKAGES, JOB_PACKAGES, JOB_PACKAGES]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t73] a NestJS @Cron job loads its package at start; through LazyModuleLoader on its first run, and keeps it',
    async () => {
      const eager = await jobsLife(apps.folderOf('nest'), 'jobs-eager-main');
      assert.deepEqual(eager, [JOB_PACKAGES, JOB_PACKAGES, JOB_PACKAGES]);
      const lazy = await jobsLife(apps.folderOf('nest'), 'jobs-lazy-main');
      assert.deepEqual(lazy, [[], ['exceljs'], ['nodemailer', 'exceljs']]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t74] a lazy job of the Leyyo scheduler (scheduler.lazy) loads its file and package on its first run and keeps them',
    async () => {
      const lazy = await jobsLife(apps.folderOf('leyyo'), 'jobs-lazy-main');
      assert.deepEqual(lazy, [[], ['exceljs'], ['nodemailer', 'exceljs']]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t85] a Leyyo job marked @Lazy() loads its file and package on its first run and keeps them',
    async () => {
      const lazy = await jobsLife(apps.folderOf('leyyo'), 'jobs-records-main');
      assert.deepEqual(lazy, [[], ['exceljs'], ['nodemailer', 'exceljs']]);
      // The fifth job, the isolated weekly export, is mounted from its record and never imported.
      const { child } = await startApp(apps.folderOf('leyyo'), 'jobs-records-main');
      try {
        await runJob(child, 'weekly-export');
        await runJob(child, 'reminders');
        const sample = await call<Sample>(
          child,
          'measure',
          (m) => typeof m === 'object' && m !== null && 'urls' in m,
        );
        const imported = sample.urls.filter((u) => u.includes('/jobs-records/'));
        assert.ok(
          imported.some((u) => u.includes('/weekly-export.scheduler.')),
          String(imported),
        );
        assert.ok(!imported.some((u) => u.includes('/isolated-weekly-export.')), String(imported));
      } finally {
        child.kill('SIGKILL');
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t86] a Leyyo job marked @Lazy() @Isolated() never loads its package on the main thread',
    async () => {
      const isolated = await jobsLife(apps.folderOf('leyyo'), 'jobs-isolated-main');
      assert.deepEqual(isolated, [[], [], ['nodemailer']]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t87] a NestJS @Cron job that runs in worker_threads or Piscina never loads its package on the main thread',
    async () => {
      const worker = await jobsLife(apps.folderOf('nest'), 'jobs-worker-main');
      assert.deepEqual(worker, [[], [], ['nodemailer']]);
      const piscina = await jobsLife(apps.folderOf('nest'), 'jobs-piscina-main');
      assert.deepEqual(piscina, [[], [], ['nodemailer']]);
    },
    TEST_TIMEOUT_MS,
  );
});
