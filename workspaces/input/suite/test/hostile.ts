// What Part B sends and how it measures: the hostile bodies (made here, never kept in a file), a
// client that times one request, and a run that starts a fresh process per sample.
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Framework, ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** How often a cell is measured: a fresh process each time. */
const REPEATS = 5;

/** The default limit of a JSON body on each side, in bytes: `1 MiB` and body-parser's `100kb`. */
export const DEFAULT_BODY_LIMIT_BYTES: Readonly<Record<Framework, number>> = {
  leyyo: 1_048_576,
  nest: 102_400,
};

const HEAD = '{"bikeId":"gravel-one"';

/** The order every process is warmed up with, and asked for again after the hostile body. */
const NORMAL_ORDER = Buffer.from(`${HEAD},"tags":["fast"],"options":{"gift":true}}`);

/** A key nobody used before in the body: the shortest names, in base 36. */
const keysOf = (count: number): string =>
  Array.from({ length: count }, (_, i) => `"${i.toString(36)}":1`).join(',');

/** The hostile bodies. */
export const bodies = {
  /** `tags` with 1,000,000 one-letter texts. */
  array: (): Buffer =>
    Buffer.from(`${HEAD},"tags":[${Array.from({ length: 1_000_000 }, () => '"a"').join(',')}]}`),
  /** `options`, a free object, with `levels` objects one inside the other: 10,000 levels deep. */
  deepFree: (levels = 10_000): Buffer =>
    Buffer.from(`${HEAD},"options":${'{"a":'.repeat(levels)}1${'}'.repeat(levels)}}`),
  /**
   * `part`, a typed field whose type holds a `part` again, with `levels` parts one inside the
   * other: 10,000 levels deep. `innermost` is the JSON of the last part.
   */
  deepTyped: (levels = 10_000, innermost = '{}'): Buffer =>
    Buffer.from(
      `${HEAD},"part":${'{"part":'.repeat(levels - 1)}${innermost}${'}'.repeat(levels - 1)}}`,
    ),
  /** The order itself with 100,000 more keys. */
  keys: (): Buffer => Buffer.from(`${HEAD},${keysOf(100_000)}}`),
  /** A valid order padded with spaces to an exact size. */
  padded: (bytes: number): Buffer => Buffer.from(`${HEAD}${' '.repeat(bytes - HEAD.length - 1)}}`),
  /** The most one-letter tags that fit in the size. */
  arrayWithin: (bytes: number): Buffer => {
    const count = Math.floor((bytes - `${HEAD},"tags":[]}`.length + 1) / 4);
    return Buffer.from(`${HEAD},"tags":[${Array.from({ length: count }, () => '"a"').join(',')}]}`);
  },
  /** The most extra keys that fit in the size. */
  keysWithin: (bytes: number): Buffer => {
    let count = Math.floor(bytes / 8);
    let body = Buffer.from(`${HEAD},${keysOf(count)}}`);
    while (body.length > bytes) {
      count -= Math.ceil((body.length - bytes) / 9);
      body = Buffer.from(`${HEAD},${keysOf(count)}}`);
    }
    return body;
  },
};

/** What a request was answered. */
export interface Answer {
  /** The status; 0 when the connection broke before an answer. */
  readonly status: number;
  /** The whole body of the answer as text; the error of the connection when it broke. */
  readonly text: string;
  /** From the first byte sent to the last byte read, in milliseconds. */
  readonly ms: number;
}

/** Sends one request on a connection of its own and times it. */
export const send = (
  app: ShopApp,
  method: 'GET' | 'POST',
  path: string,
  body?: Buffer,
): Promise<Answer> =>
  new Promise((resolve) => {
    const started = performance.now();
    let isAnswered = false;
    const done = (status: number, text: string): void => {
      resolve({ status, text, ms: performance.now() - started });
    };
    const call = request(
      `${app.url}${path}`,
      {
        method,
        agent: false,
        headers:
          body === undefined
            ? {}
            : { 'Content-Type': 'application/json', 'Content-Length': body.length },
      },
      (response) => {
        isAnswered = true;
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.once('close', () => {
          done(response.statusCode ?? 0, Buffer.concat(chunks).toString('utf8'));
        });
      },
    );
    // A server may answer 413 and close while the body is still being sent; the answer counts.
    call.once('error', (error: NodeJS.ErrnoException) => {
      if (!isAnswered) {
        done(0, error.code ?? error.message);
      }
    });
    call.end(body);
  });

/** What `GET /test/usage` answers on both sides. */
interface Usage {
  readonly cpuMicros: number;
  readonly rssBytes: number;
  readonly peakRssBytes: number;
}

const usageOf = async (app: ShopApp): Promise<Usage | undefined> => {
  const answer = await send(app, 'GET', '/test/usage');
  return answer.status === 200 ? (JSON.parse(answer.text) as Usage) : undefined;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** How a side is set up for a cell. */
export interface Setup {
  /** The name of the row. */
  readonly name: string;
  /** Added to the environment of the process. */
  readonly env: Readonly<Record<string, string>>;
  /** The route the body goes to; `/orders` when left out. */
  readonly path?: string;
}

const TEN_MIB = String(10 * 1_048_576);

/** The rows of Leyyo: its defaults, the body limit raised, and its input limits set low. */
export const LEYYO = {
  defaults: { name: 'defaults', env: {} },
  raised: { name: 'body limit 10 MiB', env: { SHOP_BODY_LIMIT_BYTES: TEN_MIB } },
  tight: {
    name: 'body limit 10 MiB, INPUT_MAX_ITEMS=50, INPUT_MAX_KEYS=50, INPUT_MAX_DEPTH=8',
    env: {
      SHOP_BODY_LIMIT_BYTES: TEN_MIB,
      INPUT_MAX_ITEMS: '50',
      INPUT_MAX_KEYS: '50',
      INPUT_MAX_DEPTH: '8',
    },
  },
} as const satisfies Record<string, Setup>;

/**
 * The rows of NestJS: its defaults, the body limit raised, then the pipe with `whitelist` and with
 * `forbidNonWhitelisted`, and the DTO with the size decorators of class-validator.
 */
export const NEST = {
  defaults: { name: 'defaults', env: {} },
  raised: { name: 'body limit 10mb', env: { SHOP_BODY_LIMIT: '10mb' } },
  whitelist: {
    name: 'body limit 10mb, whitelist: true',
    env: { SHOP_BODY_LIMIT: '10mb', SHOP_PIPE: 'whitelist' },
  },
  forbid: {
    name: 'body limit 10mb, forbidNonWhitelisted: true',
    env: { SHOP_BODY_LIMIT: '10mb', SHOP_PIPE: 'forbid' },
  },
  limited: {
    name: 'body limit 10mb, whitelist: true, @ArrayMaxSize(50)',
    env: { SHOP_BODY_LIMIT: '10mb', SHOP_PIPE: 'whitelist' },
    path: '/limited/orders',
  },
} as const satisfies Record<string, Setup>;

/** One hostile request against a fresh process. */
interface Sample {
  /** The status of the answer to the hostile body. */
  readonly status: number;
  /** The start of its body, a long run of `.part` or `.a` shortened (`.part×64`, `.a×64`). */
  readonly body: string;
  /** The size of its body, in bytes. */
  readonly answerBytes: number;
  /** The time to answer, in milliseconds. */
  readonly ms: number;
  /** The slowest `GET /test/ping` sent while the hostile request was open, in milliseconds. */
  readonly maxPingMs: number;
  /** The CPU time the process used from before the hostile request to after it, in milliseconds. */
  readonly cpuMs: number | undefined;
  /** The highest RSS of the process, read after the hostile request, in MB. */
  readonly peakRssMb: number | undefined;
  /** The RSS of the process right before the hostile request, in MB. */
  readonly rssBeforeMb: number | undefined;
  /** Whether the process still ran after the hostile request. */
  readonly isAlive: boolean;
  /** The status of a normal order sent right after it. */
  readonly afterStatus: number;
  /** The time of that normal order, in milliseconds. */
  readonly afterMs: number;
  /** Lines of the process's output that tell of an error. */
  readonly errors: readonly string[];
}

const MB = 1_000_000;
const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Starts the `dos.main` entry of a side, warms it up with two normal orders and sends the body
 * once, while `GET /test/ping` is sent again and again on connections of its own. The CPU time is
 * the difference of two `GET /test/usage` around it, the peak RSS that of the second.
 */
const sampleOf = async (framework: Framework, setup: Setup, body: Buffer): Promise<Sample> => {
  const app = await apps.start(framework, 'dos.main', setup.env);
  const path = setup.path ?? '/orders';
  try {
    await send(app, 'POST', path, NORMAL_ORDER);
    await send(app, 'POST', path, NORMAL_ORDER);
    await send(app, 'GET', '/test/ping');
    const before = await usageOf(app);
    const hostile = { isOpen: true };
    let maxPingMs = 0;
    const pinger = (async (): Promise<void> => {
      while (hostile.isOpen) {
        const ping = await send(app, 'GET', '/test/ping');
        maxPingMs = Math.max(maxPingMs, ping.ms);
        await sleep(2);
      }
    })();
    const answer = await send(app, 'POST', path, body);
    hostile.isOpen = false;
    await pinger;
    await sleep(50);
    const isAlive = app.isRunning;
    const after = await send(app, 'POST', path, NORMAL_ORDER);
    const usage = isAlive ? await usageOf(app) : undefined;
    return {
      status: answer.status,
      body: answer.text
        .replace(/(\.part){5,}/g, (run) => `.part×${String(run.length / 5)}`)
        .replace(/(\.a){5,}/g, (run) => `.a×${String(run.length / 2)}`)
        .slice(0, 600),
      answerBytes: Buffer.byteLength(answer.text),
      ms: round(answer.ms),
      maxPingMs: round(maxPingMs),
      cpuMs:
        before === undefined || usage === undefined
          ? undefined
          : round((usage.cpuMicros - before.cpuMicros) / 1000),
      peakRssMb: usage === undefined ? undefined : round(usage.peakRssBytes / MB),
      rssBeforeMb: before === undefined ? undefined : round(before.rssBytes / MB),
      isAlive,
      afterStatus: after.status,
      afterMs: round(after.ms),
      errors: app.output
        .split('\n')
        .filter((line) => /ERROR|"level":"error"|RangeError|FATAL/.test(line))
        .map((line) => line.slice(0, 300)),
    };
  } finally {
    await app.stop();
  }
};

/** The middle, the lowest and the highest of the values. */
export interface Spread {
  readonly median: number;
  readonly min: number;
  readonly max: number;
}

/** The spread of a list of numbers. */
const spreadOf = (values: readonly number[]): Spread => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? (sorted[middle] ?? 0)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  return { median: round(median), min: sorted[0] ?? 0, max: sorted.at(-1) ?? 0 };
};

/** One cell of the tables: a body against a side in a setup, `REPEATS` times. */
export interface Cell {
  readonly body: string;
  readonly bodyBytes: number;
  readonly framework: Framework;
  readonly setup: string;
  readonly samples: readonly Sample[];
  readonly ms: Spread;
  readonly maxPingMs: Spread;
  readonly cpuMs: Spread;
  readonly peakRssMb: Spread;
  /** The statuses of the samples, each once. */
  readonly statuses: readonly number[];
  /** Whether every sample left the process running and answering the normal order with 201. */
  readonly survives: boolean;
}

const cells: Cell[] = [];

/** Measures a cell and keeps it for the results file. */
export const cellOf = async (
  name: string,
  framework: Framework,
  setup: Setup,
  body: Buffer,
): Promise<Cell> => {
  const samples: Sample[] = [];
  for (let i = 0; i < REPEATS; i += 1) {
    samples.push(await sampleOf(framework, setup, body));
  }
  const numbers = (pick: (sample: Sample) => number | undefined): Spread =>
    spreadOf(samples.map(pick).filter((value) => value !== undefined));
  const cell: Cell = {
    body: name,
    bodyBytes: body.length,
    framework,
    setup: setup.name,
    samples,
    ms: numbers((s) => s.ms),
    maxPingMs: numbers((s) => s.maxPingMs),
    cpuMs: numbers((s) => s.cpuMs),
    peakRssMb: numbers((s) => s.peakRssMb),
    statuses: [...new Set(samples.map((s) => s.status))],
    survives: samples.every((s) => s.isAlive && s.afterStatus === 201),
  };
  cells.push(cell);
  return cell;
};

/** Who is lower beyond the spread: the ranges must not overlap, else it is equal. */
const leadOf = (nest: Spread, leyyo: Spread): 'leyyo' | 'nest' | 'equal' => {
  if (leyyo.max < nest.min) {
    return 'leyyo';
  }
  return nest.max < leyyo.min ? 'nest' : 'equal';
};

/**
 * Asserts who is lower beyond the spread, in a measurement run: one with `NVL_INPUT_RESULTS` set,
 * which the protocol runs alone (nvl-1068), and whose results file the README figures come from.
 * In a plain `npm test` that may share the machine with other suites, a different lead is written
 * as a warning and does not fail the run: the timing of a loaded machine is not the claim.
 */
export const assertLead = (
  what: string,
  nest: Spread,
  leyyo: Spread,
  expected: 'leyyo' | 'nest' | 'equal',
): void => {
  const lead = leadOf(nest, leyyo);
  if (lead === expected) {
    return;
  }
  const text = `${what}: ${lead} ahead, ${expected} expected (nest ${JSON.stringify(nest)}, leyyo ${JSON.stringify(leyyo)})`;
  const name = process.env['NVL_INPUT_RESULTS'];
  if (name !== undefined && name !== '') {
    assert.fail(text);
  }
  console.warn(`timing not asserted outside a measurement run: ${text}`);
};

/**
 * Writes every cell measured so far to `results/input-{date}.json` of the topic when
 * `NVL_INPUT_RESULTS` is set; a plain `npm test` writes nothing.
 */
export const writeResults = (): void => {
  const name = process.env['NVL_INPUT_RESULTS'];
  if (name === undefined || name === '') {
    return;
  }
  const folder = fileURLToPath(new URL('../../results/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const file = `${folder}input-${new Date().toISOString().slice(0, 10)}${name === '1' ? '' : `-${name}`}.json`;
  const report = {
    date: new Date().toISOString(),
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    cpu: cpus()[0]?.model,
    repeats: REPEATS,
    method:
      'a fresh process per sample; two normal orders, then the hostile body once; time at the client; CPU from process.cpuUsage() and peak RSS from process.resourceUsage().maxRSS of GET /test/usage before and after; maxPingMs is the slowest GET /test/ping sent while the hostile request was open',
    cells,
  };
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
};
