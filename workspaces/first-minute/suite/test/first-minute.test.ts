// The first minute of a process, as a serverless function lives it: the twenty feature areas of
// `workspaces/lazy-curve`, built again in this topic, as plain `node dist` and bundled into one
// file with esbuild. A test asserts what does not depend on the clock: what the waking request
// answers and loads, what the first minute's traffic keeps loaded, what a bundle needs to work
// and what is logged. The times and the memory are measured by `../commands/measure.cjs`.
import { afterAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { homedir, hostname } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build, type BuildOptions } from 'esbuild';
import type { Framework } from '@leyyo/vs-nest-shared/testing';
import { apps } from './apps.ts';

const TEST_TIMEOUT_MS = 120_000;
const START_TIMEOUT_MS = 40_000;
const PRELOAD = fileURLToPath(new URL('../../../lazy/commands/measure.cjs', import.meta.url));
const MEASURE = fileURLToPath(new URL('../../commands/measure.cjs', import.meta.url));
const RESULTS = fileURLToPath(new URL('../../results/', import.meta.url));
const MB = 1024 * 1024;
const run = promisify(execFile);
/** `leyyo-build` of the repository, as the bundle scripts run it. */
const LEYYO_BUILD = fileURLToPath(
  new URL('../../../../node_modules/.bin/leyyo-build', import.meta.url),
);

/** `leyyo-build assets <folder>` of the Leyyo application: its exit code and what it printed. */
const assetsOf = (folder: string): Promise<{ code: number; stdout: string }> =>
  run(LEYYO_BUILD, ['assets', folder], { cwd: apps.folderOf('leyyo') }).then(
    (r) => ({ code: 0, stdout: r.stdout }),
    (e: unknown) => {
      const failed = e as { code?: number; stdout?: string };
      return { code: failed.code ?? -1, stdout: failed.stdout ?? '' };
    },
  );

/** The packages of the twenty areas, in the order of lazy-curve. */
const AREA_PACKAGES = [
  'luxon',
  'nanoid',
  'class-transformer',
  'libphonenumber-js',
  'stripe',
  'validator',
  'html-entities',
  'smol-toml',
  'pdfkit',
  'yaml',
  'ajv',
  'croner',
  'nodemailer',
  'fflate',
  'graphql',
  'kafkajs',
  'exceljs',
  'pg',
  'ws',
  'dataloader',
];

/** The first requests of a waking process: the area, its package and what it answers. */
const FIRSTS = [
  { area: 'rentals', pkg: 'luxon', answer: /due back on 2026-11-30/ },
  { area: 'billing', pkg: 'stripe', answer: /invoice of 12\.50 EUR/ },
  { area: 'admin', pkg: 'exceljs', answer: /\d{4} bytes of xlsx/ },
] as const;

/** The traffic of the minute after the waking request: the per-minute areas of lazy-curve. */
const MINUTE_AREAS = ['coupons', 'billing', 'rentals'] as const;
const MINUTE_PACKAGES = ['luxon', 'nanoid', 'stripe'];

/** A row of the topic: an entry of one side. */
interface Row {
  readonly name: string;
  readonly side: Framework;
  readonly entry: string;
  readonly prefix: string;
  readonly isLazy: boolean;
}

const LEYYO_EAGER: Row = {
  name: 'Leyyo eager',
  side: 'leyyo',
  entry: 'eager-main',
  prefix: '/eager',
  isLazy: false,
};
const LEYYO_LAZY: Row = {
  name: 'Leyyo @Lazy()',
  side: 'leyyo',
  entry: 'main',
  prefix: '',
  isLazy: true,
};
const LEYYO_UNITS: Row = {
  name: 'Leyyo units',
  side: 'leyyo',
  entry: 'units-main',
  prefix: '/units',
  isLazy: true,
};
const NEST_EAGER: Row = {
  name: 'NestJS eager',
  side: 'nest',
  entry: 'eager-main',
  prefix: '',
  isLazy: false,
};
const NEST_LAZY: Row = {
  name: 'NestJS LazyModuleLoader',
  side: 'nest',
  entry: 'lazy-main',
  prefix: '',
  isLazy: true,
};
const ROWS = [LEYYO_EAGER, LEYYO_LAZY, LEYYO_UNITS, NEST_EAGER, NEST_LAZY];
const LAZY_ROWS = ROWS.filter((r) => r.isLazy);
const EAGER_ROWS = ROWS.filter((r) => !r.isLazy);

const plain = (row: Row): string => `dist/${row.entry}.js`;
const bundled = (row: Row): string => `dist-bundle/${row.entry}.mjs`;
const split = (row: Row): string => `dist-split/${row.entry}.mjs`;

/** What the preload answers: the module URLs loaded so far and the heap after a collection. */
interface Sample {
  readonly urls: readonly string[];
  readonly heapUsed: number;
}

/** What an application answered. */
interface Reply {
  readonly status: number;
  readonly body: string;
}

/** A started process of a row. */
interface Started {
  readonly child: ChildProcess;
  readonly url: string;
  readonly route: (area: string) => string;
  readonly output: () => string;
}

/** How a process that stopped on its own ended. */
interface Exit {
  readonly code: number | null;
  readonly output: string;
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

/** Starts a file of a row as a function platform starts it; `isPreloaded` adds the module hooks. */
const start = async (row: Row, file: string, isPreloaded = false): Promise<Started> => {
  const port = await freePort();
  const child = spawn(process.execPath, isPreloaded ? ['--require', PRELOAD, file] : [file], {
    cwd: apps.folderOf(row.side),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      DEPLOY_ENV: 'production',
      NO_COLOR: '1',
    },
    stdio: isPreloaded ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  const collect = (chunk: Buffer): void => {
    output += chunk.toString('utf8');
  };
  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  return {
    child,
    url: `http://127.0.0.1:${String(port)}`,
    route: (area) => `${row.prefix}/${area}`,
    output: () => output,
  };
};

const ask = async (started: Started, route: string): Promise<Reply> => {
  const response = await fetch(`${started.url}${route}`);
  return { status: response.status, body: await response.text() };
};

/**
 * The waking request: asks `route` until the process answers it, whatever the status; the 503 of
 * `/ping`, while Leyyo's server warms up (the startup probe of lazy-curve), is asked again.
 */
const wake = async (started: Started, route: string): Promise<Reply> => {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    const reply = await ask(started, route).catch(() => undefined);
    if (reply !== undefined && !(route === '/ping' && reply.status === 503)) return reply;
    assert.ok(
      started.child.exitCode === null && Date.now() < deadline,
      `no answer on ${route}:\n${started.output()}`,
    );
    await sleep(10);
  }
};

/** Waits until a process that is expected to stop has stopped. */
const exited = (started: Started): Promise<Exit> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      started.child.kill('SIGKILL');
    }, START_TIMEOUT_MS);
    const done = (code: number | null): void => {
      clearTimeout(timer);
      resolve({ code, output: started.output() });
    };
    if (started.child.exitCode !== null) done(started.child.exitCode);
    else started.child.once('exit', done);
  });

/** The output once it matches, since a log line may follow the answer; the output so far when it never does. */
const outputMatching = async (started: Started, pattern: RegExp): Promise<string> => {
  const deadline = Date.now() + 5_000;
  while (!pattern.test(started.output()) && Date.now() < deadline) await sleep(20);
  return started.output();
};

const stop = (started: Started): void => {
  started.child.kill('SIGKILL');
};

/** The modules and the heap of a preloaded process now. */
const sample = (started: Started): Promise<Sample> =>
  new Promise((resolve) => {
    const onMessage = (m: unknown): void => {
      if (typeof m !== 'object' || m === null || !('urls' in m)) return;
      started.child.off('message', onMessage);
      resolve(m as Sample);
    };
    started.child.on('message', onMessage);
    started.child.send('measure');
  });

const filesOf = (urls: readonly string[]): string[] => urls.filter((u) => u.startsWith('file:'));

/** The area packages among the loaded modules, in the order of the areas. */
const areasOf = (urls: readonly string[]): string[] =>
  AREA_PACKAGES.filter((name) => urls.some((u) => u.includes(`/node_modules/${name}/`)));

/** The RSS of a process in MB, read from outside it. */
const rssOf = async (child: ChildProcess): Promise<number> => {
  const { stdout } = await run('ps', ['-o', 'rss=', '-p', String(child.pid)]);
  return Number(stdout) / 1024;
};

/** A fresh process woken by `area`: what it answered, and what it holds when preloaded. */
const firstRequest = async (
  row: Row,
  file: string,
  area: string,
  isPreloaded = false,
): Promise<{ reply: Reply; areas: string[] }> => {
  const started = await start(row, file, isPreloaded);
  try {
    const reply = await wake(started, started.route(area));
    return { reply, areas: isPreloaded ? areasOf((await sample(started)).urls) : [] };
  } finally {
    stop(started);
  }
};

/** Sends `count` requests of the minute's traffic, one at a time; the statuses that were not 200. */
const traffic = async (started: Started, count: number): Promise<number[]> => {
  const failed: number[] = [];
  for (let k = 0; k < count; k++) {
    const area = MINUTE_AREAS[k % MINUTE_AREAS.length] ?? 'rentals';
    const reply = await ask(started, started.route(area));
    if (reply.status !== 200) failed.push(reply.status);
  }
  return failed;
};

/** What a row holds after its waking request and after 6 and 300 requests of the minute. */
interface Life {
  readonly failed: readonly number[];
  readonly areas: readonly (readonly string[])[];
  readonly modules: readonly number[];
  readonly heapMb: readonly number[];
}

const lives = new Map<Row, Promise<Life>>();

const lifeOf = (row: Row): Promise<Life> => {
  const known = lives.get(row);
  if (known !== undefined) return known;
  const life = (async (): Promise<Life> => {
    const started = await start(row, plain(row), true);
    try {
      await wake(started, started.route('rentals'));
      const samples = [await sample(started)];
      const failed = await traffic(started, 6);
      samples.push(await sample(started));
      failed.push(...(await traffic(started, 294)));
      samples.push(await sample(started));
      return {
        failed,
        areas: samples.map((s) => areasOf(s.urls)),
        modules: samples.map((s) => filesOf(s.urls).length),
        heapMb: samples.map((s) => s.heapUsed / MB),
      };
    } finally {
      stop(started);
    }
  })();
  lives.set(row, life);
  return life;
};

/** The options of both sides' `commands/bundle.cjs`, without what a test leaves out. */
const BANNER: BuildOptions = {
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
};
const NEST_OPTIONAL = [
  '@nats-io/transport-node',
  '@nestjs/platform-socket.io',
  'amqp-connection-manager',
  'amqplib',
  'ioredis',
  'mqtt',
  '@grpc/grpc-js',
  '@grpc/proto-loader',
];

/** What a bundle without the data files of pdfkit writes when pdfkit is imported. */
const NO_DATA = /ENOENT: no such file or directory, open '[^']*data\.trie'/;

/** The folders of changed bundles made by the tests; removed at the end. */
const made = new Set<string>();

/**
 * Copies the `assets` folder of the Leyyo bundle into `folder`: the records of `leyyo extract`, which
 * the core reads beside its entry and without which it does not start in production
 * (`leyyo.core.di.records.missing`, since @leyyo/core 2.0.29x). NestJS has no such folder.
 */
const withAssets = async (row: Row, folder: string): Promise<void> => {
  if (row.side !== 'leyyo') return;
  await cp(`${apps.folderOf(row.side)}/dist-bundle/assets`, `${folder}/assets`, {
    recursive: true,
  });
};

/** Bundles a built entry of a row into `.run-{name}/` of its side, with the given options. */
const bundleAs = async (row: Row, name: string, options: BuildOptions): Promise<string> => {
  const folder = `${apps.folderOf(row.side)}/.run-${name}`;
  made.add(folder);
  await withAssets(row, folder);
  await build({
    entryPoints: [`${apps.folderOf(row.side)}/${plain(row)}`],
    outfile: `${folder}/${row.entry}.mjs`,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    logLevel: 'silent',
    ...options,
  });
  return `.run-${name}/${row.entry}.mjs`;
};

/** Copies the bundle of a row, without the data files of pdfkit beside it, into `.run-{name}/`. */
const copyBundle = async (row: Row, name: string): Promise<string> => {
  const folder = `${apps.folderOf(row.side)}/.run-${name}`;
  made.add(folder);
  await mkdir(folder, { recursive: true });
  await withAssets(row, folder);
  await cp(`${apps.folderOf(row.side)}/${bundled(row)}`, `${folder}/${row.entry}.mjs`);
  return `.run-${name}/${row.entry}.mjs`;
};

/** The log lines a framework wrote: JSON lines on Leyyo, `[Nest]` lines on NestJS. */
const logLines = (row: Row, output: string): string[] =>
  output.split('\n').filter((line) => line.startsWith(row.side === 'leyyo' ? '{' : '[Nest]'));

afterAll(async () => {
  await Promise.all([...made].map((folder) => rm(folder, { recursive: true, force: true })));
});

describe('first minute: the waking request', () => {
  test(
    '[nvl-t855] a fresh process of every row answers a light, a heavy and the heaviest first request, plain node dist',
    async () => {
      for (const first of FIRSTS) {
        const replies = await Promise.all(
          ROWS.map((row) => firstRequest(row, plain(row), first.area)),
        );
        for (const { reply } of replies) {
          assert.equal(reply.status, 200);
          assert.match(reply.body, first.answer);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t856] a fresh process of every row answers the same first requests from its one-file bundle',
    async () => {
      for (const first of FIRSTS) {
        const replies = await Promise.all(
          ROWS.map((row) => firstRequest(row, bundled(row), first.area)),
        );
        for (const { reply } of replies) {
          assert.equal(reply.status, 200);
          assert.match(reply.body, first.answer);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t857] the waking request of a lazy row loads the package of its own area and no other; an eager row holds all twenty',
    async () => {
      for (const first of FIRSTS) {
        const woken = await Promise.all(
          LAZY_ROWS.map((row) => firstRequest(row, plain(row), first.area, true)),
        );
        assert.deepEqual(
          woken.map((w) => w.areas),
          LAZY_ROWS.map(() => [first.pkg]),
        );
      }
      const eager = await Promise.all(
        EAGER_ROWS.map((row) => firstRequest(row, plain(row), 'rentals', true)),
      );
      assert.deepEqual(
        eager.map((w) => w.areas),
        EAGER_ROWS.map(() => AREA_PACKAGES),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t858] up to its first answer Leyyo writes 4 log lines on every row, NestJS 45 lazy and 65 eager, at the defaults of production',
    async () => {
      const counts: Record<string, number> = {};
      for (const row of [LEYYO_EAGER, LEYYO_LAZY, NEST_EAGER, NEST_LAZY]) {
        const started = await start(row, plain(row));
        try {
          await wake(started, '/ping');
          await sleep(300);
          // Without the line of each `/ping` asked before the server was warm.
          counts[row.name] = logLines(row, started.output()).filter(
            (line) => !line.includes('"status":503'),
          ).length;
        } finally {
          stop(started);
        }
      }
      assert.deepEqual(counts, {
        'Leyyo eager': 4,
        'Leyyo @Lazy()': 4,
        'NestJS eager': 65,
        'NestJS LazyModuleLoader': 45,
      });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('first minute: the traffic of the per-minute areas', () => {
  test(
    '[nvl-t859] a lazy row holds three area packages after the minute and loads nothing after the first call of each',
    async () => {
      for (const row of LAZY_ROWS) {
        const life = await lifeOf(row);
        assert.deepEqual(life.failed, [], row.name);
        assert.deepEqual(life.areas, [['luxon'], MINUTE_PACKAGES, MINUTE_PACKAGES], row.name);
        assert.equal(life.modules[2], life.modules[1], row.name);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t860] an eager row holds all twenty area packages from the waking request on and loads nothing in the minute',
    async () => {
      for (const row of EAGER_ROWS) {
        const life = await lifeOf(row);
        assert.deepEqual(life.failed, [], row.name);
        assert.deepEqual(life.areas, [AREA_PACKAGES, AREA_PACKAGES, AREA_PACKAGES], row.name);
        assert.equal(life.modules[2], life.modules[0], row.name);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t861] the heap after 300 requests stays under 1.5 times the heap after the first six, on every row',
    async () => {
      for (const row of ROWS) {
        const { heapMb } = await lifeOf(row);
        assert.ok(
          (heapMb[2] ?? Infinity) < (heapMb[1] ?? 0) * 1.5,
          `${row.name}: ${String(heapMb[1])} MB, then ${String(heapMb[2])} MB`,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t862] every row, plain and bundled, stays under 512 MB of RSS after the waking request and 300 requests',
    async () => {
      for (const file of [plain, bundled]) {
        const sizes = await Promise.all(
          ROWS.map(async (row) => {
            const started = await start(row, file(row));
            try {
              await wake(started, started.route('rentals'));
              assert.deepEqual(await traffic(started, 300), [], row.name);
              return await rssOf(started.child);
            } finally {
              stop(started);
            }
          }),
        );
        for (const size of sizes) assert.ok(size > 0 && size < 512, `${String(size)} MB`);
      }
    },
    TEST_TIMEOUT_MS,
  );
});

describe('first minute: what a bundle needs', () => {
  test(
    '[nvl-t863] a bundle is one file: after rentals and admin the process has loaded no file of node_modules, on both sides',
    async () => {
      for (const row of ROWS) {
        const entries = await readdir(`${apps.folderOf(row.side)}/dist-bundle`);
        assert.deepEqual(
          entries.filter((e) => e.endsWith('.mjs')).sort(),
          ROWS.filter((r) => r.side === row.side)
            .map((r) => `${r.entry}.mjs`)
            .sort(),
        );
        const started = await start(row, bundled(row), true);
        try {
          await wake(started, started.route('rentals'));
          assert.equal((await ask(started, started.route('admin'))).status, 200);
          const files = filesOf((await sample(started)).urls);
          assert.deepEqual(
            files.filter((u) => u.includes('/node_modules/')),
            [],
            row.name,
          );
          assert.equal(files.filter((u) => u.endsWith(bundled(row))).length, 1, row.name);
        } finally {
          stop(started);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t864] without the data files of pdfkit beside the bundle a lazy row answers /reports with 500 and an eager row does not start, on both sides',
    async () => {
      for (const row of LAZY_ROWS) {
        const whole = await start(row, bundled(row));
        const bare = await start(row, await copyBundle(row, 'bare'));
        try {
          assert.equal((await wake(whole, whole.route('reports'))).status, 200, row.name);
          assert.equal((await wake(bare, bare.route('rentals'))).status, 200, row.name);
          assert.equal((await ask(bare, bare.route('reports'))).status, 500, row.name);
          assert.match(await outputMatching(bare, NO_DATA), NO_DATA);
        } finally {
          stop(whole);
          stop(bare);
        }
      }
      for (const row of EAGER_ROWS) {
        const exit = await exited(await start(row, await copyBundle(row, 'bare')));
        assert.notEqual(exit.code, 0, row.name);
        assert.match(exit.output, NO_DATA);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1112] without its assets folder beside it the Leyyo bundle does not start in production, with leyyo.core.di.records.missing; NestJS has no such folder',
    async () => {
      for (const row of ROWS.filter((r) => r.side === 'leyyo')) {
        const folder = `${apps.folderOf(row.side)}/.run-assetless`;
        made.add(folder);
        await mkdir(folder, { recursive: true });
        const side = apps.folderOf(row.side);
        await cp(`${side}/${bundled(row)}`, `${folder}/${row.entry}.mjs`);
        // The data files of pdfkit, which the eager row reads at its start.
        await cp(`${side}/dist-bundle/data.trie`, `${folder}/data.trie`);
        await cp(`${side}/dist-bundle/data`, `${folder}/data`, { recursive: true });
        const exit = await exited(await start(row, `.run-assetless/${row.entry}.mjs`));
        assert.notEqual(exit.code, 0, row.name);
        assert.match(exit.output, /"code":"leyyo\.core\.di\.records\.missing"/, row.name);
      }
      for (const row of ROWS.filter((r) => r.side === 'nest')) {
        const entries = await readdir(`${apps.folderOf(row.side)}/dist-bundle`);
        assert.ok(!entries.includes('assets'), row.name);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t865] a Leyyo bundle without keepNames is refused by leyyo-build assets, naming the renamed classes and keepNames (@leyyo/build 2.0.76); started all the same it answers /ping, and every lazy area with 500 and unit.entry-missing, which names the renamed class and keepNames since core 2.0.304',
    async () => {
      for (const row of [LEYYO_LAZY, LEYYO_UNITS]) {
        const bundle = await bundleAs(row, 'renamed', BANNER);
        // Since @leyyo/build 2.0.76 the assets step refuses the bundle before it starts.
        const refused = await assetsOf('.run-renamed');
        assert.equal(refused.code, 1, row.name);
        assert.match(
          refused.stdout,
          /^assets not copied: the bundle in \.run-renamed renamed \d+ classe?s? of the application \(/,
        );
        assert.match(refused.stdout, /fix: give esbuild keepNames: true/);
        const started = await start(row, bundle);
        try {
          assert.equal((await wake(started, '/ping')).status, 200, row.name);
          const reply = await ask(started, started.route('rentals'));
          assert.equal(reply.status, 500, row.name);
          assert.match(reply.body, /"name":"leyyo\.core\.InternalError"/);
          const missing = /"code":"leyyo\.core\.unit\.entry-missing"/;
          const output = await outputMatching(started, missing);
          assert.match(output, missing);
          // Since @leyyo/core 2.0.304 (nvl-1055); before, "its module defines no target with that FQN".
          assert.match(
            output,
            /but its module defines [\w.]+2: a bundler renamed the class \(esbuild without keepNames\)/,
          );
          assert.match(output, /keepNames: true/);
        } finally {
          stop(started);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t866] the eager Leyyo bundle and both NestJS bundles answer without keepNames; the log of NestJS then names the classes as esbuild renamed them; leyyo-build assets refuses the eager Leyyo bundle, naming its 23 renamed classes',
    async () => {
      const eager = await bundleAs(LEYYO_EAGER, 'renamed', BANNER);
      // It answers, under FQNs esbuild renamed; the assets step refuses it as it refuses the lazy
      // rows, unless --allow-renamed-classes gives a reason (since @leyyo/build 2.0.77).
      const step = await assetsOf('.run-renamed');
      assert.equal(step.code, 1);
      assert.match(step.stdout, /renamed 23 classes of the application \(AdminController, /);
      assert.match(step.stdout, /an eager one runs under the new name/);
      // The bundle of the NestJS side is built without keepNames already.
      const files: [Row, string][] = [
        [LEYYO_EAGER, eager],
        [NEST_EAGER, bundled(NEST_EAGER)],
        [NEST_LAZY, bundled(NEST_LAZY)],
      ];
      for (const [row, file] of files) {
        // The data files of pdfkit, which the eager rows read at their start.
        if (file === eager) {
          const folder = apps.folderOf(row.side);
          await cp(`${folder}/dist-bundle/data.trie`, `${folder}/.run-renamed/data.trie`);
          await cp(`${folder}/dist-bundle/data`, `${folder}/.run-renamed/data`, {
            recursive: true,
          });
        }
        const started = await start(row, file);
        try {
          const reply = await wake(started, started.route('rentals'));
          assert.equal(reply.status, 200, `${row.name}:\n${started.output()}`);
          if (row.side === 'nest') {
            assert.match(started.output(), /LOG \[_RoutesResolver\] PingController2 \{\/ping\}/);
          }
        } finally {
          stop(started);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t867] the NestJS bundle does not build without the list of optional packages; the Leyyo bundle lists none',
    async () => {
      const failure = await bundleAs(NEST_LAZY, 'unlisted', BANNER).then(
        () => undefined,
        (e: unknown) => e,
      );
      assert.ok(failure instanceof Error);
      assert.match(failure.message, /Build failed with \d+ errors?:/);
      assert.match(failure.message, /ERROR: Could not resolve "/);
      const leyyo = await readFile(`${apps.folderOf('leyyo')}/commands/bundle.cjs`, 'utf8');
      const nest = await readFile(`${apps.folderOf('nest')}/commands/bundle.cjs`, 'utf8');
      assert.doesNotMatch(leyyo, /external/);
      assert.match(nest, /external: OPTIONAL/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t868] without the createRequire banner the NestJS bundle stops at its start; the Leyyo bundle is refused by its assets step (leyyo-build assets, since @leyyo/build 2.0.75, naming the banner), and run all the same it answers rentals and fails on admin',
    async () => {
      const nest = await bundleAs(NEST_LAZY, 'bannerless', { external: NEST_OPTIONAL });
      const exit = await exited(await start(NEST_LAZY, nest));
      assert.notEqual(exit.code, 0);
      assert.match(exit.output, /No driver \(HTTP\) has been selected/);

      const leyyo = await bundleAs(LEYYO_LAZY, 'bannerless', { keepNames: true });
      // The step the README of @leyyo/build gives every bundle fails before anything starts.
      const refused = await assetsOf('.run-bannerless');
      assert.equal(refused.code, 1);
      assert.match(
        refused.stdout,
        /^assets not copied: .+\.mjs of \.run-bannerless calls require of CommonJS packages/,
      );
      assert.match(refused.stdout, /fix: give esbuild the banner/);
      const started = await start(LEYYO_LAZY, leyyo);
      try {
        assert.equal((await wake(started, '/rentals')).status, 200);
        assert.equal((await ask(started, '/admin')).status, 500);
        const failed = /"code":"leyyo\.http\.lazy-load-failed"/;
        const output = await outputMatching(started, failed);
        assert.match(output, failed);
        assert.match(output, /Dynamic require of \\"[a-z:]+\\" is not supported/);
      } finally {
        stop(started);
      }
    },
    TEST_TIMEOUT_MS,
  );
});

describe('first minute: the measuring command', () => {
  test.skipIf(process.env['NVL_FIRST_MINUTE_FULL'] !== '1')(
    '[nvl-t869] measure.cjs --quick runs every row end to end and writes its runs without a host name or a home path',
    async () => {
      const { stdout } = await run(
        process.execPath,
        [MEASURE, '--quick', '--no-build', '--suffix', 'suite'],
        { maxBuffer: 16 * MB },
      );
      const date = new Date().toISOString().slice(0, 10);
      const file = `${RESULTS}first-minute-${date}-suite.json`;
      try {
        const text = await readFile(file, 'utf8');
        const result = JSON.parse(text) as { wake: unknown[]; minute: unknown[] };
        assert.equal(result.wake.length, 40);
        assert.equal(result.minute.length, 10);
        assert.ok(!text.includes(homedir()) && !text.includes(hostname()));
        assert.match(stdout, /#### The first minute, bundled, one file/);
      } finally {
        await rm(file, { force: true });
      }
    },
    10 * TEST_TIMEOUT_MS,
  );
});

describe('first minute: the split bundle', () => {
  test(
    '[nvl-t992] split into chunks (esbuild `splitting`), every row starts and answers rentals, billing, admin and /reports with 200, on both sides; NestJS needs `reflect-metadata` injected into every chunk',
    async () => {
      for (const row of ROWS) {
        const started = await start(row, split(row));
        try {
          assert.equal((await wake(started, started.route('rentals'))).status, 200, row.name);
          for (const area of ['billing', 'admin', 'reports']) {
            assert.equal(
              (await ask(started, started.route(area))).status,
              200,
              `${row.name} ${area}`,
            );
          }
        } finally {
          stop(started);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );
});
