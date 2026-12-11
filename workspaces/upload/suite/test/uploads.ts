// What the scenarios of the topic share: the folders of a run, multipart forms written by hand
// (so a file name is sent exactly as given) and a client that sends a form in parts.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { request, type Agent, type ClientRequest } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  runName,
  type Framework,
  type ShopApp,
  type ShopReply,
} from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

export const MIB = 1024 * 1024;
const CHUNK_BYTES = 64 * 1024;
const TOPIC = fileURLToPath(new URL('../..', import.meta.url));

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** A file of a run's folders. */
export interface Kept {
  readonly name: string;
  readonly size: number;
  /** The permission bits, e.g. `0o600`. */
  readonly mode: number;
}

/**
 * The folders one test file uploads into, in a `.run-*` folder of the topic (ignored by git):
 * the photo folder of each application and the folder of Leyyo's temp files.
 */
export class Workdir {
  private constructor(private readonly _root: string) {}

  /** Makes the folders of a run. */
  static async make(): Promise<Workdir> {
    const workdir = new Workdir(join(TOPIC, `.run-${runName()}`));
    await Promise.all(
      [workdir.photos('leyyo'), workdir.photos('nest'), workdir.temp].map((d) =>
        mkdir(d, { recursive: true }),
      ),
    );
    return workdir;
  }

  /** The folder itself; a file that escaped a photo folder would be here or above. */
  get root(): string {
    return this._root;
  }

  /** The photo folder of an application (`SHOP_PHOTO_DIR`). */
  photos(framework: Framework): string {
    return join(this._root, `${framework}-photos`);
  }

  /** The folder of Leyyo's temp files (`SERVER_UPLOAD_TEMP_DIR`). */
  get temp(): string {
    return join(this._root, 'leyyo-temp');
  }

  /**
   * Starts an application of the topic with its folders, and with `--expose-gc` so its memory
   * probe can collect first.
   */
  start(framework: Framework): Promise<ShopApp> {
    return apps.start(framework, 'main', {
      NODE_OPTIONS: '--expose-gc',
      SHOP_PHOTO_DIR: this.photos(framework),
      SERVER_UPLOAD_TEMP_DIR: this.temp,
    });
  }

  /** Removes the folders and everything in them. */
  async remove(): Promise<void> {
    await rm(this._root, { recursive: true, force: true });
  }
}

/** The files of a folder, by name, with their sizes now. */
export const filesOf = async (dir: string): Promise<Kept[]> => {
  const names = (await readdir(dir)).sort();
  const kept: Kept[] = [];
  for (const name of names) {
    // A file may go between the two calls: it is left out then.
    const info = await stat(join(dir, name)).catch(() => undefined);
    if (info !== undefined) {
      kept.push({ name, size: info.size, mode: info.mode & 0o777 });
    }
  }
  return kept;
};

/** The permission bits of a file a process writes into a folder without naming a mode. */
export const defaultModeIn = async (dir: string): Promise<number> => {
  const path = join(dir, `mode-${runName()}`);
  await writeFile(path, '');
  const { mode } = await stat(path);
  await rm(path);
  return mode & 0o777;
};

/** Reads a folder until it is as expected or the time is up; what it held last. */
export const filesWhen = async (
  dir: string,
  isDone: (files: Kept[]) => boolean,
  timeoutMs = 3_000,
): Promise<Kept[]> => {
  const deadline = Date.now() + timeoutMs;
  let files = await filesOf(dir);
  while (!isDone(files) && Date.now() < deadline) {
    await sleep(50);
    files = await filesOf(dir);
  }
  return files;
};

/** The SHA-256 of some bytes, to compare what was sent with what was kept. */
export const hashOf = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

/** A chunk of a PNG file: its length, its type, its data and four bytes for the checksum. */
const chunkOf = (type: string, data: Buffer): Buffer => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, data, Buffer.alloc(4)]);
};

/**
 * Bytes of the given size that are a PNG file to a reader of magic numbers: the signature, a
 * header chunk, one data chunk of random bytes and the end chunk.
 */
export const pngOf = (size: number): Buffer => {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = chunkOf('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]));
  const end = chunkOf('IEND', Buffer.alloc(0));
  const dataBytes = size - signature.length - header.length - end.length - 12;
  return Buffer.concat([signature, header, chunkOf('IDAT', randomBytes(dataBytes)), end]);
};

/** A part of a multipart form: a text field, or a file with the name and type the client claims. */
export type Part =
  | { readonly name: string; readonly value: string }
  | {
      readonly name: string;
      readonly filename: string;
      readonly type: string;
      readonly content: Buffer;
    };

/** A multipart form as it goes over the wire. */
export interface Form {
  readonly contentType: string;
  readonly body: Buffer;
  /** Where the content of the first file starts in `body`. */
  readonly fileStart: number;
}

/** Writes a multipart form; a file name goes into its header as it is, only `"` escaped. */
export const formOf = (parts: readonly Part[]): Form => {
  const boundary = `----velo${randomBytes(12).toString('hex')}`;
  const pieces: Buffer[] = [];
  let length = 0;
  let fileStart = -1;
  const push = (piece: Buffer): void => {
    pieces.push(piece);
    length += piece.length;
  };
  for (const part of parts) {
    if ('value' in part) {
      push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"\r\n\r\n${part.value}\r\n`,
        ),
      );
      continue;
    }
    const filename = part.filename.replaceAll('"', '%22');
    push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"; filename="${filename}"\r\nContent-Type: ${part.type}\r\n\r\n`,
      ),
    );
    if (fileStart < 0) {
      fileStart = length;
    }
    push(part.content);
    push(Buffer.from('\r\n'));
  }
  push(Buffer.from(`--${boundary}--\r\n`));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(pieces),
    fileStart,
  };
};

/** The form of a photo with a valid caption and position; the text fields come first. */
export const photoForm = (
  content: Buffer,
  file: { readonly filename?: string; readonly type?: string } = {},
  fields: Readonly<Record<string, string>> = { caption: 'Blue gravel bike', position: '3' },
): Form =>
  formOf([
    ...Object.entries(fields).map(([name, value]) => ({ name, value })),
    {
      name: 'photo',
      filename: file.filename ?? 'bike.png',
      type: file.type ?? 'image/png',
      content,
    },
  ]);

/** Sends a form whole with `fetch`, as a browser or a service would. */
export const post = async (app: ShopApp, path: string, form: Form): Promise<ShopReply> => {
  const response = await fetch(`${app.url}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': form.contentType },
    body: form.body,
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return { status: response.status, body: isJson ? (JSON.parse(text) as unknown) : text };
};

/** How a request sent in parts ended. */
export interface Answer {
  readonly status?: number;
  readonly body?: unknown;
  /** The code of the socket error, when the request failed before an answer was read whole. */
  readonly error?: string;
  /** How many bytes of the body the client had written when the status line arrived. */
  readonly sentWhenAnswered?: number;
  /** The `Connection` header of the answer. */
  readonly connection?: string;
}

/** A client that sends a form part by part, so a scenario can look around or leave meanwhile. */
export class SlowUpload {
  private _sent = 0;
  private _sentWhenAnswered: number | undefined;
  private _localPort = 0;
  private readonly _request: ClientRequest;
  private readonly _answer: Promise<Answer>;

  constructor(
    app: ShopApp,
    path: string,
    private readonly _form: Form,
    agent?: Agent,
  ) {
    this._request = request(`${app.url}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': _form.contentType,
        'Content-Length': String(_form.body.length),
      },
      ...(agent === undefined ? {} : { agent }),
    });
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
    this._answer = new Promise((resolve) => {
      this._request.once('error', (e: NodeJS.ErrnoException) => {
        resolve({
          error: e.code ?? e.message,
          ...(this._sentWhenAnswered === undefined
            ? {}
            : { sentWhenAnswered: this._sentWhenAnswered }),
        });
      });
      this._request.once('response', (response) => {
        const sentWhenAnswered = this._sent;
        this._sentWhenAnswered = sentWhenAnswered;
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.once('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          const isJson = response.headers['content-type']?.includes('json') === true;
          resolve({
            status: response.statusCode ?? 0,
            body: isJson ? (JSON.parse(text) as unknown) : text,
            sentWhenAnswered,
            ...(response.headers.connection === undefined
              ? {}
              : { connection: response.headers.connection }),
          });
        });
      });
    });
  }

  /** Whether an answer (or an error) came already. */
  get isAnswered(): boolean {
    return this._sentWhenAnswered !== undefined || this._request.destroyed;
  }

  /** The port of the client's end of the connection, to tell whether a later request reuses it. */
  get localPort(): number {
    return this._localPort;
  }

  /** How many bytes of the body the client has written so far. */
  get sent(): number {
    return this._sent;
  }

  /**
   * Writes the body up to `end` bytes (all of it by default) in chunks of 64 KiB, each once the
   * socket took the one before, with a pause of `pauseMs` after each; stops when the request is
   * over or its connection is closed.
   */
  async sendTo(end = this._form.body.length, pauseMs = 0): Promise<void> {
    while (
      this._sent < end &&
      !this._request.destroyed &&
      !this._request.writableEnded &&
      this._request.socket?.destroyed !== true
    ) {
      const next = Math.min(end, this._sent + CHUNK_BYTES);
      const chunk = this._form.body.subarray(this._sent, next);
      this._sent = next;
      await new Promise<void>((resolve) => {
        this._request.write(chunk, () => {
          resolve();
        });
      });
      if (pauseMs > 0) {
        await sleep(pauseMs);
      }
    }
    if (this._sent >= this._form.body.length && !this._request.destroyed) {
      this._request.end();
    }
  }

  /** Whether the connection of the request is closed within the time, by either side. */
  closedWithin(timeoutMs: number): Promise<boolean> {
    if (this._request.socket?.destroyed === true) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve(false);
      }, timeoutMs);
      this._request.socket?.once('close', () => {
        clearTimeout(timer);
        resolve(true);
      });
    });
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

/** The bytes the process of an application holds in buffers now. */
export const buffersOf = async (app: ShopApp): Promise<number> => {
  const reply = await app.send({ method: 'GET', path: '/probe/memory' });
  return (reply.body as { arrayBuffers: number }).arrayBuffers;
};

/** Waits until the buffers of an application grew by `bytes` over `before`, at most 5 s; the growth. */
export const growthOf = async (app: ShopApp, before: number, bytes: number): Promise<number> => {
  const deadline = Date.now() + 5_000;
  let grew = (await buffersOf(app)) - before;
  while (grew < bytes && Date.now() < deadline) {
    await sleep(50);
    grew = (await buffersOf(app)) - before;
  }
  return grew;
};

/**
 * Waits until the buffers of an application are less than `bytes` over `before` (what was on its
 * way to a file is written), at most 5 s; the growth.
 */
export const settledGrowthOf = async (
  app: ShopApp,
  before: number,
  bytes: number,
): Promise<number> => {
  const deadline = Date.now() + 5_000;
  let grew = (await buffersOf(app)) - before;
  while (grew >= bytes && Date.now() < deadline) {
    await sleep(50);
    grew = (await buffersOf(app)) - before;
  }
  return grew;
};

/** The JSON lines of a piece of Leyyo's log at a level. */
export const logLines = (output: string, level: string): string[] =>
  output.split('\n').filter((l) => l.includes(`"level":"${level}"`));

export { sleep };
