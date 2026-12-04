// The request mix of the topic, sent by the suite as fast as the application answers, and what
// the suite reads of the process meanwhile.
import { Agent, request as httpRequest } from 'node:http';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The kinds of request in the mix. */
export type Kind = 'list' | 'read' | 'write' | 'unknown-bike' | 'no-route' | 'refused-write';

/** The mix of `commands/measure.cjs`: 20 requests that repeat. */
const MIX: readonly Kind[] = [
  ...Array.from({ length: 10 }, (): Kind => 'list'),
  ...Array.from({ length: 5 }, (): Kind => 'read'),
  'write',
  'write',
  'unknown-bike',
  'no-route',
  'refused-write',
];

/** How many answers each kind got, per status: `counts.list[200]`. */
export type Counts = Record<Kind, Record<number, number>>;

/** `process.memoryUsage()` of an application, in bytes. */
export interface Memory {
  readonly rss: number;
  readonly heapUsed: number;
  readonly heapTotal: number;
  readonly external: number;
  readonly arrayBuffers: number;
}

/** An answer: its status, its headers and its body as text. */
export interface Answer {
  readonly status: number;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: string;
}

const MIB = 1024 * 1024;
const CONCURRENCY = 32;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The request number `n` of a kind; every unknown bike, made-up path and written bike differs. */
const requestOf = (kind: Kind, n: number): { method: string; path: string; body?: string } => {
  switch (kind) {
    case 'list':
      return { method: 'GET', path: `/bikes?limit=20&offset=${String((n % 10) * 20)}` };
    case 'read':
      return { method: 'GET', path: `/bikes/${String((n % 200) + 1)}` };
    case 'write':
      return {
        method: 'POST',
        path: '/bikes',
        body: JSON.stringify({
          name: `Rondine ${String(n)}`,
          category: 'road',
          priceCents: 100_000,
        }),
      };
    case 'unknown-bike':
      return { method: 'GET', path: `/bikes/${String(1_000_000_000 + n)}` };
    case 'no-route':
      return { method: 'GET', path: `/nope/${String(n)}` };
    case 'refused-write':
      return {
        method: 'POST',
        path: '/bikes',
        body: JSON.stringify({ name: '', category: 'road', priceCents: `abc-${String(n)}` }),
      };
  }
};

/** A caller of the load: sends over kept-alive connections of its own. */
export class Load {
  private readonly _agent = new Agent({ keepAlive: true, maxSockets: CONCURRENCY });
  private readonly _port: number;
  private _next = 0;

  constructor(app: ShopApp) {
    this._port = Number(new URL(app.url).port);
  }

  /** Sends one request and reads its answer. */
  call(
    method: string,
    path: string,
    headers: Readonly<Record<string, string>> = {},
    body?: string,
  ): Promise<Answer> {
    return new Promise((resolve, reject) => {
      const request = httpRequest(
        {
          agent: this._agent,
          host: '127.0.0.1',
          port: this._port,
          method,
          path,
          headers: {
            ...headers,
            ...(body === undefined
              ? {}
              : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }),
          },
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => {
            resolve({
              status: response.statusCode ?? 0,
              headers: response.headers,
              body: Buffer.concat(chunks).toString('utf8'),
            });
          });
          response.on('error', reject);
        },
      );
      request.on('error', reject);
      request.end(body);
    });
  }

  /**
   * Sends `count` requests, 32 at a time: the mix, or only the kinds given. Each has a
   * `Correlation-Id` of its own and, with `callers`, the address of one of that many callers in
   * `X-Forwarded-For`.
   */
  async run(
    count: number,
    options: { readonly kinds?: readonly Kind[]; readonly callers?: number } = {},
  ): Promise<Counts> {
    const kinds = options.kinds ?? MIX;
    const counts: Counts = {
      list: {},
      read: {},
      write: {},
      'unknown-bike': {},
      'no-route': {},
      'refused-write': {},
    };
    const end = this._next + count;
    const worker = async (): Promise<void> => {
      while (this._next < end) {
        const n = this._next;
        this._next += 1;
        const kind = kinds[n % kinds.length] ?? 'list';
        const { method, path, body } = requestOf(kind, n);
        const caller = n % (options.callers ?? 1);
        const answer = await this.call(
          method,
          path,
          {
            'Correlation-Id': `nvl-soak-${String(n)}`,
            ...(options.callers === undefined
              ? {}
              : {
                  'X-Forwarded-For': `10.${String(caller >> 16)}.${String((caller >> 8) & 255)}.${String(caller & 255)}`,
                }),
          },
          body,
        );
        counts[kind][answer.status] = (counts[kind][answer.status] ?? 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    return counts;
  }

  /**
   * What the application holds: its memory after a collection it runs itself, which it can
   * because the suite starts it with `--expose-gc`. The second call lets finalizers free theirs.
   */
  async collected(): Promise<Memory> {
    await this.call('GET', '/probe/collected');
    await sleep(200);
    return JSON.parse((await this.call('GET', '/probe/collected')).body) as Memory;
  }

  /** The series of a scrape: its lines that are no comment. */
  async series(path: string, headers: Readonly<Record<string, string>> = {}): Promise<string[]> {
    const answer = await this.call('GET', path, headers);
    return answer.body.split('\n').filter((line) => line !== '' && !line.startsWith('#'));
  }

  /** Closes the connections. */
  close(): void {
    this._agent.destroy();
  }
}

/** Bytes as MiB with one decimal, for the messages of the assertions. */
export const mib = (bytes: number): string => `${(bytes / MIB).toFixed(1)} MiB`;

/** The lines an application wrote so far. */
const logLines = (app: ShopApp): string[] => app.output.split('\n').filter((line) => line !== '');

/** What a short soak of an application showed. */
export interface Soak {
  /** The answers of all 20,000 requests, per kind and status. */
  readonly counts: Counts;
  /** The memory after the first 2,000 requests and a collection. */
  readonly early: Memory;
  /** The memory after all 20,000 and a collection. */
  readonly late: Memory;
  /** The lines the application had written before the first request, and after the last. */
  readonly linesBefore: number;
  readonly linesAfter: number;
  /** `pagination.total` of the list at the end: the bikes on the shelf. */
  readonly bikes: number;
}

/** The environment of a row in the suite: production, and `gc()` for the probe's collection. */
export const PRODUCTION = { NODE_ENV: 'production', NODE_OPTIONS: '--expose-gc' };

/** Sends the mix 20,000 times and reads the memory after the first 2,000 and at the end. */
export const soak = async (app: ShopApp): Promise<Soak> => {
  const load = new Load(app);
  try {
    const linesBefore = logLines(app).length;
    const counts = await load.run(2_000);
    const early = await load.collected();
    const rest = await load.run(18_000);
    for (const kind of Object.keys(rest) as Kind[]) {
      for (const [status, count] of Object.entries(rest[kind])) {
        counts[kind][Number(status)] = (counts[kind][Number(status)] ?? 0) + count;
      }
    }
    const late = await load.collected();
    const list = JSON.parse((await load.call('GET', '/bikes?limit=1')).body) as {
      pagination: { total: number };
    };
    return {
      counts,
      early,
      late,
      linesBefore,
      linesAfter: logLines(app).length,
      bikes: list.pagination.total,
    };
  } finally {
    load.close();
  }
};

export { sleep };
