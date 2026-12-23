// What the scenarios of the topic share: the folders of a run under the temp folder of the
// system, a video made block by block (never held whole by the client), a multipart form sent
// as a stream and a tus client of a few lines.
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, stat, statfs } from 'node:fs/promises';
import { request, type Agent, type ClientRequest, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Framework, ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

export const MIB = 1024 * 1024;
/** The video of the suite: 64 MiB. The 500 MB and 1 GB rows are the measurement command's. */
export const VIDEO_BYTES = 64 * MIB;
/** The largest PATCH of a chunked upload, as both applications are set up: 8 MiB. */
export const CHUNK_BYTES = 8 * MIB;
/** What a run needs free in the temp folder: the videos of a test file, twice over. */
const FREE_BYTES_NEEDED = 2 * 1024 * MIB;
const WRITE_BYTES = 64 * 1024;
/** How often a chunked upload asks where it stands and goes on before it gives up. */
const RESUME_TRIES = 8;
const BLOCK = randomBytes(MIB);

/** The first bytes of an MP4 file: an `ftyp` box of the brand `isom`. */
const MP4_HEAD = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypisom', 'latin1'),
  Buffer.from([0, 0, 2, 0]),
  Buffer.from('isomiso2', 'latin1'),
]);
/** The first bytes of a Windows program (`.exe`): the DOS header `MZ` and its stub. */
export const EXE_HEAD = Buffer.concat([
  Buffer.from('4d5a90000300000004000000ffff0000b800000000000000400000000000000000', 'hex'),
  Buffer.alloc(27),
  Buffer.from([0x80, 0, 0, 0]),
  Buffer.from('This program cannot be run in DOS mode.\r\r\n$', 'latin1'),
]);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * A file of a given size that is made as it is read: every mebibyte is the same random block
 * with its number written into it, the first one starting with `head`. Nothing of it is kept.
 */
export class Video {
  constructor(
    readonly size: number,
    private readonly _head: Buffer = MP4_HEAD,
  ) {}

  private _index = -1;
  private _block = BLOCK;

  /** The mebibyte of a number; the last one made is kept, since a client reads it in pieces. */
  private blockOf(index: number): Buffer {
    if (index !== this._index) {
      const block = Buffer.from(BLOCK);
      block.writeUInt32BE(index, 64);
      if (index === 0) {
        this._head.copy(block);
      }
      this._index = index;
      this._block = block;
    }
    return this._block;
  }

  /** The bytes from `offset` on, at most `length` of them. */
  read(offset: number, length: number): Buffer {
    const end = Math.min(this.size, offset + length);
    const out = Buffer.allocUnsafe(Math.max(0, end - offset));
    for (let at = offset; at < end;) {
      const index = Math.floor(at / MIB);
      const from = at - index * MIB;
      const count = Math.min(MIB - from, end - at);
      this.blockOf(index).copy(out, at - offset, from, from + count);
      at += count;
    }
    return out;
  }

  /** The SHA-256 of the whole file, read block by block. */
  hash(): string {
    const hash = createHash('sha256');
    for (let at = 0; at < this.size; at += MIB) {
      hash.update(this.read(at, MIB));
    }
    return hash.digest('hex');
  }
}

/** A file of a run's folders. */
export interface Kept {
  readonly name: string;
  readonly size: number;
}

/** The files below a folder, by their path in it, with their sizes now. */
export const filesOf = async (dir: string): Promise<Kept[]> => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  const kept: Kept[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const path = join(entry.parentPath, entry.name);
    // A file may go between the two calls: it is left out then.
    const info = await stat(path).catch(() => undefined);
    if (info !== undefined) {
      kept.push({ name: path.slice(dir.length + 1), size: info.size });
    }
  }
  return kept.sort((a, b) => a.name.localeCompare(b.name));
};

/** Reads a folder until it is as expected or the time is up; what it held last. */
export const filesWhen = async (
  dir: string,
  isDone: (files: Kept[]) => boolean,
  timeoutMs = 5_000,
): Promise<Kept[]> => {
  const deadline = Date.now() + timeoutMs;
  let files = await filesOf(dir);
  while (!isDone(files) && Date.now() < deadline) {
    await sleep(50);
    files = await filesOf(dir);
  }
  return files;
};

/** The SHA-256 of a file on disk, read as a stream. */
export const hashOfFile = async (path: string): Promise<string> => {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
};

/**
 * The folders one test file uploads into, in a folder `nvl-large-upload-*` of the temp folder of
 * the system: what each application keeps, and Leyyo's temp files.
 */
export class Workdir {
  private constructor(readonly root: string) {}

  /**
   * Makes the folders of a run; refuses to start when the temp folder has less than 2 GiB free,
   * so a run never fills a disk.
   */
  static async make(): Promise<Workdir> {
    const { bavail, bsize } = await statfs(tmpdir());
    const free = bavail * bsize;
    if (free < FREE_BYTES_NEEDED) {
      throw new Error(
        `large-upload needs ${String(FREE_BYTES_NEEDED / MIB)} MiB free in ${tmpdir()} and found ${String(Math.floor(free / MIB))} MiB: free some space, or point TMPDIR at a larger disk`,
      );
    }
    const workdir = new Workdir(await mkdtemp(join(tmpdir(), 'nvl-large-upload-')));
    await Promise.all(
      [workdir.videos, workdir.temp, workdir.buckets, workdir.chunks, workdir.tus].map((d) =>
        mkdir(d, { recursive: true }),
      ),
    );
    return workdir;
  }

  /** The folder of the videos a form brought (`SHOP_VIDEO_DIR`). */
  get videos(): string {
    return join(this.root, 'videos');
  }

  /** The folder of Leyyo's temp files (`SERVER_UPLOAD_TEMP_DIR`). */
  get temp(): string {
    return join(this.root, 'leyyo-temp');
  }

  /** The folder that holds Leyyo's bucket `videos` (`BUCKET_FS_VIDEOS_ROOT`). */
  get buckets(): string {
    return join(this.root, 'leyyo-buckets');
  }

  /** The folder of the objects of Leyyo's bucket: the finished chunked uploads. */
  get objects(): string {
    return join(this.buckets, 'videos');
  }

  /** The folder of the parts of the chunked uploads on their way into Leyyo's bucket. */
  get parts(): string {
    return join(this.buckets, '.leyyo-tmp');
  }

  /** The folder of the chunk stores of the Leyyo application (`FILE_CHUNKED_FILES_FOLDER`). */
  get chunkStores(): string {
    return join(this.root, 'leyyo-chunks');
  }

  /** The folder of its chunk store `main`: a folder per upload. */
  get chunks(): string {
    return join(this.chunkStores, 'main');
  }

  /** The folder of the tus file store of the NestJS application (`SHOP_TUS_DIR`). */
  get tus(): string {
    return join(this.root, 'nest-tus');
  }

  /**
   * Starts an application of the topic with its folders, and with `--expose-gc` so its memory
   * probe can collect first; `more` adds keys of the environment.
   */
  start(framework: Framework, more: Record<string, string> = {}): Promise<ShopApp> {
    const folders =
      framework === 'nest'
        ? { SHOP_TUS_DIR: this.tus }
        : {
            BUCKET_FS_VIDEOS_ROOT: this.buckets,
            BUCKET_FS_VIDEOS_NAME: 'videos',
            BUCKET_FS_VIDEOS_SHOULD_CREATE: 'true',
            SERVER_UPLOAD_TEMP_DIR: this.temp,
            FILE_CHUNKED_FILES_FOLDER: this.chunkStores,
          };
    return apps.start(framework, 'main', {
      NODE_OPTIONS: '--expose-gc',
      SHOP_VIDEO_DIR: this.videos,
      ...folders,
      ...more,
    });
  }

  /** Removes what the folders hold, so the next test starts with empty ones. */
  async empty(): Promise<void> {
    for (const dir of [this.videos, this.temp, this.tus]) {
      for (const name of await readdir(dir)) {
        await rm(join(dir, name), { recursive: true, force: true });
      }
    }
  }

  /** Removes the folders and everything in them. */
  async remove(): Promise<void> {
    await rm(this.root, { recursive: true, force: true });
  }
}

/** How a request ended. */
export interface Answer {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: IncomingHttpHeaders;
  /** The code of the socket error, when the request failed before an answer was read whole. */
  readonly error?: string;
  /** How many bytes of the body the client had written when the status line arrived. */
  readonly sentWhenAnswered?: number;
}

/** Reads the answer of a request, or the error of its socket. */
const answerOf = (req: ClientRequest, sent: () => number): Promise<Answer> =>
  new Promise((resolve) => {
    let sentWhenAnswered: number | undefined;
    req.once('error', (e: NodeJS.ErrnoException) => {
      resolve({
        error: e.code ?? e.message,
        ...(sentWhenAnswered === undefined ? {} : { sentWhenAnswered }),
      });
    });
    req.once('response', (response) => {
      sentWhenAnswered = sent();
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.once('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        const isJson = response.headers['content-type']?.includes('json') === true;
        resolve({
          status: response.statusCode ?? 0,
          body: isJson && text !== '' ? (JSON.parse(text) as unknown) : text,
          headers: response.headers,
          sentWhenAnswered: sentWhenAnswered ?? 0,
        });
      });
    });
  });

/** Writes bytes to a request once the socket took those before; `false` when it is over. */
const write = (req: ClientRequest, bytes: Buffer): Promise<boolean> =>
  new Promise((resolve) => {
    if (req.destroyed || req.writableEnded) {
      resolve(false);
      return;
    }
    req.write(bytes, (e) => {
      resolve(e === null || e === undefined);
    });
  });

/** What a form says of its file. */
export interface FormFile {
  readonly filename?: string;
  readonly type?: string;
  readonly title?: string;
}

/**
 * A multipart form with a `title` and the file `video`, sent as a stream: the client makes the
 * bytes of the file as it writes them, so a scenario can look around or leave meanwhile.
 */
export class FormUpload {
  private _sent = 0;
  private _localPort = 0;
  private readonly _request: ClientRequest;
  private readonly _answer: Promise<Answer>;
  private readonly _open: Buffer;
  private readonly _close: Buffer;

  constructor(
    app: ShopApp,
    path: string,
    private readonly _video: Video,
    file: FormFile = {},
    agent?: Agent,
  ) {
    const boundary = `----velo${randomBytes(12).toString('hex')}`;
    this._open = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\n${file.title ?? 'Test ride'}\r\n` +
        `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="${file.filename ?? 'ride.mp4'}"\r\n` +
        `Content-Type: ${file.type ?? 'video/mp4'}\r\n\r\n`,
    );
    this._close = Buffer.from(`\r\n--${boundary}--\r\n`);
    this._request = request(`${app.url}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': String(this._open.length + _video.size + this._close.length),
      },
      ...(agent === undefined ? {} : { agent }),
    });
    this._answer = answerOf(this._request, () => this._sent);
    this._request.once('socket', (socket) => {
      const note = (): void => {
        this._localPort = socket.localPort ?? 0;
      };
      if (socket.connecting) {
        socket.once('connect', note);
      } else {
        note();
      }
    });
    this._request.write(this._open);
  }

  /** The port of the client's end of the connection the form went over. */
  get localPort(): number {
    return this._localPort;
  }

  /** Whether an answer (or an error) came already. */
  get isOver(): boolean {
    return this._request.destroyed || this._request.writableEnded;
  }

  /**
   * Sends the file up to `end` bytes (all of it by default); ends the form after its last byte.
   * With `pauseMs` the client waits that long after every write, as one on a real network does:
   * on loopback a client without it can have written everything before it reads its answer.
   */
  async sendTo(end = this._video.size, pauseMs = 0): Promise<void> {
    while (this._sent < end) {
      const bytes = this._video.read(this._sent, Math.min(WRITE_BYTES, end - this._sent));
      this._sent += bytes.length;
      if (!(await write(this._request, bytes))) {
        return;
      }
      if (pauseMs > 0) {
        await sleep(pauseMs);
      }
    }
    if (this._sent >= this._video.size && !this.isOver) {
      this._request.end(this._close);
    }
  }

  /** How many bytes of the file the socket took so far. */
  get sent(): number {
    return this._sent;
  }

  /**
   * Goes on sending slowly, `bytes` every `everyMs`, as a client that does not read its answer and
   * keeps writing; resolves once the connection is gone (or the file is sent), with the time that
   * took.
   */
  async trickle(bytes: number, everyMs: number): Promise<number> {
    const started = Date.now();
    while (this._sent < this._video.size) {
      const next = this._video.read(this._sent, bytes);
      if (this._request.socket?.destroyed !== false || !(await write(this._request, next))) {
        break;
      }
      this._sent += next.length;
      await sleep(everyMs);
    }
    return Date.now() - started;
  }

  /** Closes the connection where the request stands, as a client that leaves does. */
  leave(): void {
    this._request.destroy();
  }

  /** How the request ended. */
  answer(): Promise<Answer> {
    return this._answer;
  }
}

/** A `GET` through an agent: its status, and the port of the client's end of its connection. */
export const getThrough = (
  agent: Agent,
  app: ShopApp,
  path: string,
): Promise<{ readonly status: number; readonly localPort: number }> =>
  new Promise((resolve, reject) => {
    const req = request(`${app.url}${path}`, { agent });
    req.once('error', reject);
    req.once('response', (response) => {
      const localPort = response.socket.localPort ?? 0;
      response.resume();
      response.once('end', () => {
        resolve({ status: response.statusCode ?? 0, localPort });
      });
    });
    req.end();
  });

/** Sends a form whole and reads its answer. */
export const postForm = async (
  app: ShopApp,
  path: string,
  video: Video,
  file: FormFile = {},
): Promise<Answer> => {
  const upload = new FormUpload(app, path, video, file);
  await upload.sendTo();
  return upload.answer();
};

/** A request of the tus protocol without a body, or with one sent whole. */
const tusCall = (
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: Buffer,
): Promise<Answer> => {
  const req = request(url, { method, headers: { 'Tus-Resumable': '1.0.0', ...headers } });
  const answer = answerOf(req, () => body?.length ?? 0);
  req.end(body);
  return answer;
};

/** A `PATCH` of a chunked upload that failed at the server, and where the upload stood afterwards. */
export interface Retried {
  /** The answer of the `PATCH`, a 5xx. */
  readonly answer: Answer;
  /** The offset the `HEAD` after it answered. */
  readonly stoodAt: number;
}

/**
 * A chunked upload by the tus protocol 1.0, as tus-js-client runs it with a `chunkSize`: a
 * creation, then a `PATCH` per chunk at the offset the server holds.
 */
export class TusUpload {
  /** The address of the upload, once it was created. */
  location = '';
  /** The answer of the creation. */
  created: Answer = {};
  /** The answer of the last `PATCH` sent whole. */
  last: Answer = {};
  /** The `PATCH`es `finish` went on after, in their order. */
  readonly retried: Retried[] = [];
  private _offset = 0;
  private _open: ClientRequest | undefined;

  constructor(
    private _app: ShopApp,
    private readonly _path: string,
    private readonly _video: Video,
    private readonly _file: FormFile = {},
  ) {}

  /**
   * Goes on at another process of the application, as after a restart: the same upload under
   * the same path, at the address of that process.
   */
  moveTo(app: ShopApp): void {
    this._app = app;
    this.location = new URL(new URL(this.location).pathname, app.url).href;
  }

  /** The offset the client stands at. */
  get offset(): number {
    return this._offset;
  }

  /** Creates the upload: its length and what the client declares, no byte of the file. */
  async create(): Promise<Answer> {
    const metadata = Object.entries({
      filename: this._file.filename ?? 'ride.mp4',
      filetype: this._file.type ?? 'video/mp4',
      title: this._file.title ?? 'Test ride',
    })
      .map(([key, value]) => `${key} ${Buffer.from(value).toString('base64')}`)
      .join(',');
    this.created = await tusCall(`${this._app.url}${this._path}`, 'POST', {
      'Upload-Length': String(this._video.size),
      'Upload-Metadata': metadata,
    });
    this.location = new URL(this.created.headers?.location ?? '', this._app.url).href;
    return this.created;
  }

  /** Sends chunks until the offset is `end` (the whole file by default) or a chunk is refused. */
  async sendTo(end = this._video.size): Promise<Answer> {
    while (this._offset < end) {
      const chunk = this._video.read(this._offset, Math.min(CHUNK_BYTES, end - this._offset));
      await this.patch(chunk);
      if (this.last.status !== 204 && this.last.status !== 200) {
        break;
      }
      this._offset += chunk.length;
    }
    return this.last;
  }

  /** Sends bytes at the offset the client stands at; an empty `PATCH` without any. */
  private async patch(bytes: Buffer): Promise<Answer> {
    this.last = await tusCall(
      this.location,
      'PATCH',
      {
        'Upload-Offset': String(this._offset),
        'Content-Type': 'application/offset+octet-stream',
        'Content-Length': String(bytes.length),
      },
      bytes,
    );
    return this.last;
  }

  /**
   * Sends the file to its end as a client that retries does: after a `PATCH` the server fails
   * (5xx) it asks where the upload stands (`HEAD`) and goes on from there, at most eight times;
   * every such `PATCH` is in `retried`. When the server holds every byte already and has not
   * answered the end of the upload yet, the next `PATCH` is an empty one at the length.
   */
  async finish(): Promise<Answer> {
    for (let tries = 0; ; tries += 1) {
      const answer =
        this._offset < this._video.size ? await this.sendTo() : await this.patch(Buffer.alloc(0));
      if ((answer.status ?? 500) < 500 || tries === RESUME_TRIES) {
        return answer;
      }
      const head = await this.resume();
      this.retried.push({ answer, stoodAt: this._offset });
      if (head.status !== 200) {
        return answer;
      }
    }
  }

  /** Starts the next chunk and writes `bytes` of it; the connection stays open. */
  private async begin(bytes: number): Promise<ClientRequest> {
    const chunk = this._video.read(this._offset, CHUNK_BYTES);
    const req = request(this.location, {
      method: 'PATCH',
      headers: {
        'Tus-Resumable': '1.0.0',
        'Upload-Offset': String(this._offset),
        'Content-Type': 'application/offset+octet-stream',
        'Content-Length': String(chunk.length),
      },
    });
    this._open = req;
    req.once('error', () => undefined);
    for (let at = 0; at < bytes; at += WRITE_BYTES) {
      await write(req, chunk.subarray(at, Math.min(bytes, at + WRITE_BYTES)));
    }
    // What was written is on its way: the server gets it before anything else happens.
    await sleep(200);
    return req;
  }

  /**
   * Starts the next chunk and closes the connection after `bytes` of it, as a network that
   * drops does.
   */
  async cutAfter(bytes: number): Promise<void> {
    const req = await this.begin(bytes);
    req.destroy();
  }

  /**
   * Starts the next chunk and stops after `bytes` of it with the connection open, as a client on
   * a slow line stands in the middle of a chunk; `leave` closes it.
   */
  async stallAfter(bytes: number): Promise<void> {
    await this.begin(bytes);
  }

  /** Asks the server where the upload stands (`HEAD`) and goes on from there. */
  async resume(): Promise<Answer> {
    const head = await tusCall(this.location, 'HEAD', {});
    this._offset = Number(head.headers?.['upload-offset'] ?? Number.NaN);
    return head;
  }

  /** Terminates the upload (`DELETE`). */
  terminate(): Promise<Answer> {
    return tusCall(this.location, 'DELETE', {});
  }

  /** Closes a connection a test left open. */
  leave(): void {
    this._open?.destroy();
  }
}

/** What the probe of an application answers. */
interface Probe {
  readonly rss: number;
  readonly arrayBuffers: number;
  readonly cpuMs: number;
}

/** The probe of the process of an application now, after a collection. */
const probeOf = async (app: ShopApp): Promise<Probe> => {
  const reply = await app.send({ method: 'GET', path: '/probe/memory' });
  return reply.body as Probe;
};

/** The bytes the process of an application holds in buffers now. */
export const buffersOf = async (app: ShopApp): Promise<number> => (await probeOf(app)).arrayBuffers;

/** What a piece of work cost the process of an application. */
export interface Cost {
  /** The processor time it used, in milliseconds: not the time on the clock. */
  readonly cpuMs: number;
  /** By how much its resident memory was larger after a step, at most, in bytes. */
  readonly rssBytes: number;
}

/**
 * What a piece of work costs the process of an application: its processor time, and its resident
 * memory read after every step of the work, of which the largest counts (the system may take
 * pages back from a process later, sooner on a busy machine).
 */
export const costOf = async (
  app: ShopApp,
  ...steps: readonly (() => Promise<unknown>)[]
): Promise<Cost> => {
  const before = await probeOf(app);
  let after = before;
  let rss = before.rss;
  for (const step of steps) {
    await step();
    after = await probeOf(app);
    rss = Math.max(rss, after.rss);
  }
  return { cpuMs: after.cpuMs - before.cpuMs, rssBytes: rss - before.rss };
};

/**
 * Reads the buffers of an application until their growth over `before` is as expected, at most
 * 5 s; the growth read last.
 */
export const growthWhen = async (
  app: ShopApp,
  before: number,
  isDone: (grew: number) => boolean,
): Promise<number> => {
  const deadline = Date.now() + 5_000;
  let grew = (await buffersOf(app)) - before;
  while (!isDone(grew) && Date.now() < deadline) {
    await sleep(50);
    grew = (await buffersOf(app)) - before;
  }
  return grew;
};

/** The largest growth of the buffers of an application over `before` while `work` runs. */
export const peakGrowthDuring = async (
  app: ShopApp,
  before: number,
  work: () => Promise<unknown>,
): Promise<number> => {
  let peak = 0;
  const state = { isRunning: true };
  const watch = (async (): Promise<void> => {
    while (state.isRunning) {
      peak = Math.max(peak, (await buffersOf(app)) - before);
      await sleep(20);
    }
  })();
  try {
    await work();
  } finally {
    state.isRunning = false;
    await watch;
  }
  return peak;
};

/** How a process ended after a `SIGTERM`, or `'still running'` when it had not after `waitMs`. */
export interface Stop {
  readonly ended:
    { readonly code: number | null; readonly signal: string | null } | 'still running';
  readonly tookMs: number;
}

/**
 * Sends `SIGTERM` and waits up to `waitMs` for the process to end; one that is still running then
 * is killed (`SIGKILL`), as Kubernetes does at the end of a pod's grace period.
 */
export const stopWithin = async (app: ShopApp, waitMs: number): Promise<Stop> => {
  const startedMs = Date.now();
  app.signal('SIGTERM');
  const ended = await Promise.race([
    app.exited(),
    new Promise<'still running'>((resolve) => {
      setTimeout(() => {
        resolve('still running');
      }, waitMs);
    }),
  ]);
  const tookMs = Date.now() - startedMs;
  if (ended === 'still running') {
    app.signal('SIGKILL');
    await app.exited();
  }
  return { ended, tookMs };
};

/** The JSON lines of a piece of Leyyo's log at a level. */
export const logLines = (output: string, level: string): string[] =>
  output.split('\n').filter((l) => l.includes(`"level":"${level}"`));
