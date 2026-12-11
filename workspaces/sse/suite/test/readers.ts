// The helpers of the scenarios: a reader of an event stream that can stop reading, read again
// and leave, and what the applications tell about their producers and their memory.
import { get, type ClientRequest, type IncomingMessage } from 'node:http';
import { until, type Framework, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The length of the text of one event in the scenarios: 16 KiB. */
export const EVENT_BYTES = 16_384;
/** A mebibyte, the unit the scenarios compare memory in. */
export const MIB = 1_048_576;
/**
 * `SERVER_EVENT_STREAM_WRITE_STALL_MS` of the Leyyo application in the suite: 3 seconds instead
 * of the default of 5, so a reader that reads nothing is cut before the 4 seconds the NestJS
 * scenarios keep theirs. `streamWriteStallMs` (every other stream) stays at its default.
 */
export const LEYYO_STALL_MS = 3_000;
/** `eventStreamWriteStallMs` of `@leyyo/server` when nothing sets it. */
export const LEYYO_DEFAULT_STALL_MS = 5_000;
/**
 * `eventStreamMaxQueuedBytes` of `@leyyo/server` when nothing sets it: the bytes the server reads
 * ahead for a reader whose socket is full, 1 MiB, on a route that says `source: 'push'` (the
 * shared ticker here); a reader further behind is cut at once. A route that does not say so is
 * pulled: nothing is read ahead, its producer waits. `0` turns the queue of the push routes off.
 */
export const LEYYO_QUEUE_LIMIT = 1024 * 1024;
/**
 * The events of 16 KiB that pass `LEYYO_QUEUE_LIMIT`: an event is sent as 16431 bytes (`id:`,
 * `event:`, `data:` with the JSON of the tick), so 63 wait under 1 MiB and the 64th cuts.
 */
export const LEYYO_QUEUE_EVENTS = 64;
/** `maxPendingDataLength` of `@Sse()` when the route sets none: 4M characters. */
export const NEST_PENDING_LIMIT = 4 * MIB;

/** The warning of a reader cut because it took no byte for the stall limit. */
export const STALL_WARNING = /a stream was stopped, its client read nothing/;
/** The warning of a reader cut because more than the queue limit waited for it. */
export const BEHIND_WARNING = /a stream was stopped, its client fell behind/;

/**
 * The hint of the stall warning of a pulled event stream, as `@leyyo/server` writes it (since
 * 2.0.92): the server holds the producer and cannot see what a handler keeps of its own.
 */
const PULL_HINT =
  'A pull stream holds its producer while the client reads nothing; a handler that keeps events of its own meanwhile (a shared ticker, a subscription) grows unseen here: declare it @EventStream({ source: "push" }) so eventStreamMaxQueuedBytes bounds it.';
/**
 * The hint of the stall warning of a push stream whose queue is turned off
 * (`eventStreamMaxQueuedBytes` 0), as `@leyyo/server` writes it (since 2.0.92).
 */
const QUEUE_OFF_HINT =
  'eventStreamMaxQueuedBytes is 0: the events of this push stream wait in the handler without a bound until this cut; set SERVER_EVENT_STREAM_MAX_QUEUED_BYTES to cut a reader that falls behind sooner.';

/** A text as a pattern that matches it as a JSON string of a log line, quotes included. */
const jsonTextOf = (text: string): string =>
  JSON.stringify(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What every warning of a cut reader ends with: the context of its call, and its route. */
const inCallOf = (route: string): string =>
  `"bufferedBytes":\\d+\\},"context":\\{"kind":"http","contextId":\\d+,"correlationId":"[^"]+"\\}[^\\n]*"http\\.route":"${route}"`;

/** The start of the warning of a reader cut after `stallMs`: the limit that acted, by its name. */
const stallOf = (stallMs: number): string =>
  `"level":"warn","logger":"leyyo\\.http\\.ReplyStream","message":"a stream was stopped, its client read nothing","fields":\\{"eventStreamWriteStallMs":${String(stallMs)},`;

/**
 * The warning of a reader of a pulled route cut after `stallMs`, in the context of its call,
 * with its route. Its fields, in this order and no other: `eventStreamWriteStallMs`, the option
 * that acted; `eventSource` `pull`; the hint of a pulled stream, whole (`PULL_HINT`);
 * `bufferedBytes` of the socket. Nothing was queued for it, so no `queuedBytes`. The hint is on
 * the first such line of each route of a process only (since `@leyyo/server` 2.0.98; of the whole
 * process on 2.0.93 to 2.0.97): `isHinted` `false` is the line of every later one of the route,
 * the same fields without `hint`.
 */
export const stallLine = (stallMs: number, route: string, isHinted = true): RegExp =>
  new RegExp(
    `${stallOf(stallMs)}"eventSource":"pull",${isHinted ? `"hint":${jsonTextOf(PULL_HINT)},` : ''}${inCallOf(route)}`,
  );

/**
 * The same warning for a reader of a push route with the queue on: it says how many bytes were
 * read ahead for the reader and waited in the queue when it was cut (the first group), then
 * `eventSource` `push`, and no hint: the server counted what waited.
 */
export const pushStallLine = (stallMs: number, route: string): RegExp =>
  new RegExp(`${stallOf(stallMs)}"queuedBytes":(\\d+),"eventSource":"push",${inCallOf(route)}`);

/**
 * The same warning for a reader of a push route with the queue off: no `queuedBytes`, the
 * server had no queue to count; `eventSource` `push` and the hint that says where the events
 * waited and which variable bounds them, whole (`QUEUE_OFF_HINT`).
 */
export const queueOffStallLine = (stallMs: number, route: string): RegExp =>
  new RegExp(
    `${stallOf(stallMs)}"eventSource":"push","hint":${jsonTextOf(QUEUE_OFF_HINT)},${inCallOf(route)}`,
  );

/**
 * The warning of a reader cut because it fell behind, in the context of its call, with its
 * route: the limit that acted by its name, and the bytes that waited (the first group).
 */
export const behindLine = (route: string): RegExp =>
  new RegExp(
    `"level":"warn","logger":"leyyo\\.http\\.ReplyStream","message":"a stream was stopped, its client fell behind","fields":\\{"eventStreamMaxQueuedBytes":${String(LEYYO_QUEUE_LIMIT)},"queuedBytes":(\\d+),${inCallOf(route)}`,
  );

/** One event as the reader received it; the text itself is not kept, only its length. */
export interface Received {
  readonly id: string | undefined;
  readonly event: string | undefined;
  readonly seq: number;
  readonly noteLength: number;
}

/** How far the producer of a reader came inside an application. */
export interface Run {
  readonly produced: number;
  readonly isStopped: boolean;
}

/** What an application holds now, after a collection. */
export interface Memory {
  readonly held: number;
  readonly rss: number;
  readonly producers: number;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The field of an event block, e.g. `id` of `id: 7`. */
const fieldOf = (block: string, name: string): string | undefined => {
  const line = block.split('\n').find((l) => l.startsWith(`${name}:`));
  return line?.slice(name.length + 1).trim();
};

/** A client of an event stream on a connection of its own. */
export class Reader {
  private _rest = '';
  private _isClosed = false;
  /** The events received so far, in the order they came. */
  readonly events: Received[] = [];

  private constructor(
    private readonly _request: ClientRequest,
    private readonly _response: IncomingMessage,
  ) {
    _response.setEncoding('utf8');
    _response.on('data', (chunk: string) => {
      this._take(chunk);
    });
    _response.once('close', () => {
      this._isClosed = true;
    });
    // A connection the server destroyed ends with an error here; `isClosed` tells it.
    _response.on('error', () => undefined);
    _request.on('error', () => undefined);
  }

  /**
   * Asks for the stream and waits for the head of the answer. With `isReading: false` nothing
   * of the body is read until `read()`: the buffers of the connection fill and stay full.
   */
  static open(app: ShopApp, path: string, options: { isReading: boolean }): Promise<Reader> {
    return new Promise((resolve, reject) => {
      const request = get(
        `${app.url}${path}`,
        { agent: false, headers: { Accept: 'text/event-stream' } },
        (response) => {
          if (!options.isReading) {
            response.pause();
          }
          const reader = new Reader(request, response);
          if (!options.isReading) {
            // Attaching the `data` listener resumed the answer; pause it again before a chunk comes.
            response.pause();
          }
          resolve(reader);
        },
      );
      request.once('error', reject);
    });
  }

  /** The status of the answer. */
  get status(): number {
    return this._response.statusCode ?? 0;
  }

  /** The media type of the answer. */
  get contentType(): string {
    return this._response.headers['content-type'] ?? '';
  }

  /** Whether the connection is closed: the stream ended, or the server cut it. */
  get isClosed(): boolean {
    return this._isClosed;
  }

  /** Stops reading: the events stay in the buffers of the connection, then on the server. */
  stop(): void {
    this._response.pause();
  }

  /** Reads again. */
  read(): void {
    this._response.resume();
  }

  /** Leaves: closes the connection without reading the rest. */
  leave(): void {
    this._request.destroy();
  }

  /** Waits until the connection is closed; whether it is, when the time is up. */
  async closed(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (!this._isClosed && Date.now() < deadline) {
      await sleep(50);
    }
    return this._isClosed;
  }

  /** Waits until `count` events came; how many came, when the time is up. */
  async received(count: number, timeoutMs: number): Promise<number> {
    const deadline = Date.now() + timeoutMs;
    while (this.events.length < count && !this._isClosed && Date.now() < deadline) {
      await sleep(50);
    }
    return this.events.length;
  }

  /** Whether the events are `1..n` with nothing left out, each with its id and name. */
  get isWhole(): boolean {
    return this.events.every(
      (e, index) =>
        e.seq === index + 1 && e.id === String(e.seq) && e.event === 'tick' && e.noteLength >= 0,
    );
  }

  private _take(chunk: string): void {
    const blocks = (this._rest + chunk).split('\n\n');
    this._rest = blocks.pop() ?? '';
    for (const block of blocks) {
      const data = fieldOf(block, 'data');
      if (data === undefined) {
        continue; // a comment, `retry:` or the empty line NestJS starts with
      }
      const tick = JSON.parse(data) as { seq: number; note: string };
      this.events.push({
        id: fieldOf(block, 'id'),
        event: fieldOf(block, 'event'),
        seq: tick.seq,
        noteLength: tick.note.length,
      });
    }
  }
}

/** The path of a feed of the scenarios. */
export const feedPath = (
  route: string,
  feed: { run: string; count: number; bytes: number; everyMs: number },
): string =>
  `/feed/${route}?run=${feed.run}&count=${String(feed.count)}&bytes=${String(feed.bytes)}&everyMs=${String(feed.everyMs)}`;

/** What the Leyyo application of a scenario is started with. */
export interface StartOptions {
  /** Keeps the stall limits of `@leyyo/server` (5 seconds for an event stream). */
  readonly hasDefaultStall?: boolean;
  /** `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`: nothing is read ahead on a push route either. */
  readonly isQueueOff?: boolean;
}

/**
 * Starts an application as in production, with `--expose-gc` so its probe collects first. The
 * Leyyo application gets the stall limit of the suite unless `hasDefaultStall`, and keeps the
 * default queue of its push routes unless `isQueueOff`.
 */
export const startApp = (
  framework: Framework,
  entry = 'main',
  options: StartOptions = {},
): Promise<ShopApp> =>
  apps.start(framework, entry, {
    NODE_OPTIONS: '--expose-gc',
    NODE_ENV: 'production',
    ...(options.hasDefaultStall === true
      ? {}
      : { SERVER_EVENT_STREAM_WRITE_STALL_MS: String(LEYYO_STALL_MS) }),
    ...(options.isQueueOff === true ? { SERVER_EVENT_STREAM_MAX_QUEUED_BYTES: '0' } : {}),
  });

/** How far the producer of a run came, read once. */
export const runOf = async (app: ShopApp, run: string): Promise<Run> =>
  (await app.send({ method: 'GET', path: `/runs/${run}` })).body as Run;

/** What the application holds now. */
export const memoryOf = async (app: ShopApp): Promise<Memory> =>
  (await app.send({ method: 'GET', path: '/probe/memory' })).body as Memory;

/**
 * Waits until the producer of a run made no event for 400 ms (it waits for its reader, or it is
 * done); the record then.
 */
export const settled = async (app: ShopApp, run: string, timeoutMs: number): Promise<Run> => {
  const deadline = Date.now() + timeoutMs;
  let last = await runOf(app, run);
  for (;;) {
    await sleep(400);
    const now = await runOf(app, run);
    if ((now.produced === last.produced && now.produced > 0) || Date.now() > deadline) {
      return now;
    }
    last = now;
  }
};

/** Waits until a run is stopped; the record when the time is up. */
export const stopped = (app: ShopApp, run: string, timeoutMs: number): Promise<Run> =>
  until(
    () => runOf(app, run),
    (r) => r.isStopped,
    timeoutMs,
  );

/** Starts a burst of the shared ticker. */
export const burst = async (
  app: ShopApp,
  body: { count: number; bytes: number; everyMs: number },
): Promise<void> => {
  await app.send({ method: 'POST', path: '/ticker/bursts', body });
};

/** The events the shared ticker made since the application started. */
export const tickerOf = async (app: ShopApp): Promise<number> =>
  ((await app.send({ method: 'GET', path: '/ticker' })).body as { produced: number }).produced;

/** How often a pattern is in the output of an application. */
export const timesIn = (app: ShopApp, pattern: RegExp): number =>
  app.output.match(new RegExp(pattern.source, 'g'))?.length ?? 0;

export { sleep };
