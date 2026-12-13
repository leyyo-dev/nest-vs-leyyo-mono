'use strict';
/*
 * Large uploads, NestJS next to Leyyo: 500 MB and 1 GB sent as one multipart form or in chunks
 * (tus), measured from outside the server process.
 *
 *   node workspaces/large-upload/commands/measure.cjs [--quick] [--sizes 500,1000] [--runs 3]
 *        [--rows nest-memory,leyyo-temp] [--only upload,limit,cut,three,content] [--no-build]
 *
 * `--quick` proves the command end to end in about a minute (48 MB, one run, 24 MB three at
 * once); its numbers mean nothing. The default is the real run: sizes in MB (10^6 bytes), three
 * runs per row and size.
 *
 * Every measurement starts ONE application from its build (`node dist/main.js`, NODE_ENV and
 * DEPLOY_ENV production, the log each framework writes by default), never both sides at once,
 * and a fresh process per run, so a peak is that upload's alone. The client makes the file as it
 * sends it (a mebibyte at a time) and never holds it. While an upload runs the command reads the
 * RSS of the server with `ps` every 50 ms, asks the application's `GET /probe/memory`
 * (`process.memoryUsage()` and `process.cpuUsage()`, no forced collection) every 250 ms, and
 * times that small request: how long it waits is how long other requests wait.
 *
 * Parts:
 *   upload   every row, every size, `--runs` times: success (status, size and SHA-256 of what
 *            was kept), time, peak RSS, peak heap, peak buffers, processor time, longest wait of
 *            the small request.
 *   limit    the largest size against the routes limited to 16 MiB: the answer, how much the
 *            client had sent when it came, what is left on disk.
 *   cut      the smallest size, the connection closed at 60 %: what is left on disk; the chunked
 *            rows ask where the upload stands, go on and finish.
 *   three    three uploads of the smallest size at once: success, time, peak RSS, longest wait.
 *   content  a program (`MZ` header) of 2 MiB sent as image/png to every route.
 *
 * The files are under `os.tmpdir()` in a folder `nvl-large-upload-*`, removed at the end, also
 * after a failure; the command stops before it starts when the disk has not the room. The run is
 * written to `workspaces/large-upload/results/large-upload-<date>.json` and the tables of the
 * README are printed as Markdown.
 */
const { execFile, execFileSync, spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const MIB = 1024 * 1024;
const MB = 1000 * 1000;
const CHUNK_BYTES = 8 * MIB;
const LIMIT_BYTES = 16 * MIB;
const START_TIMEOUT_MS = 30000;
const BLOCK = crypto.randomBytes(MIB);
const MP4_HEAD = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypisom', 'latin1'),
  Buffer.from([0, 0, 2, 0]),
  Buffer.from('isomiso2', 'latin1'),
]);
const EXE_HEAD = Buffer.concat([
  Buffer.from('4d5a90000300000004000000ffff0000b800000000000000400000000000000000', 'hex'),
  Buffer.alloc(27),
  Buffer.from([0x80, 0, 0, 0]),
  Buffer.from('This program cannot be run in DOS mode.\r\r\n$', 'latin1'),
]);

/** The rows: the application, how the file is sent, the route, and the route limited to 16 MiB. */
const ROWS = [
  { id: 'nest-memory', app: 'nest', kind: 'form', route: '/videos/memory', limited: '/videos/clip-memory', label: 'NestJS `FileInterceptor`, memory storage (the default)' },
  { id: 'nest-disk', app: 'nest', kind: 'form', route: '/videos/disk', limited: '/videos/clip', label: 'NestJS `FileInterceptor`, `diskStorage`' },
  { id: 'nest-tus', app: 'nest', kind: 'tus', route: '/videos/tus', limited: '/videos/clip-tus', label: 'NestJS with `@tus/server` and `@tus/file-store`' },
  { id: 'leyyo-memory', app: 'leyyo', kind: 'form', route: '/videos/memory', label: 'Leyyo form, memory storage (the default)' },
  { id: 'leyyo-temp', app: 'leyyo', kind: 'form', route: '/videos/temp', limited: '/videos/clip', label: "Leyyo form, `@UploadStorage('temp')`" },
  { id: 'leyyo-spill', app: 'leyyo', kind: 'form', route: '/videos/spill', label: 'Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`' },
  { id: 'leyyo-chunked', app: 'leyyo', kind: 'tus', route: '/videos/chunked', limited: '/videos/clip-chunked', label: 'Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket' },
];
/**
 * The routes the program is sent to, beyond the rows: none since `@leyyo/server` 2.0.79, whose form
 * reader checks the content on every route (the sample had a handler that probed it before).
 */
const CONTENT_EXTRA = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

function parseArgs(argv) {
  const args = { quick: false, sizes: [500, 1000], runs: 3, rows: undefined, only: undefined, build: true };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--quick') args.quick = true;
    else if (arg === '--no-build') args.build = false;
    else if (arg === '--sizes') args.sizes = argv[++i].split(',').map(Number);
    else if (arg === '--runs') args.runs = Number(argv[++i]);
    else if (arg === '--rows') args.rows = argv[++i].split(',');
    else if (arg === '--only') args.only = argv[++i].split(',');
    else throw new Error(`unknown argument ${arg}`);
  }
  if (args.quick) {
    args.sizes = [48];
    args.runs = 1;
  }
  return args;
}

/** A file made as it is read: every mebibyte the same random block with its number in it. */
class Video {
  constructor(size, head = MP4_HEAD) {
    this.size = size;
    this._head = head;
    this._index = -1;
    this._block = BLOCK;
    this._hash = undefined;
  }

  _blockOf(index) {
    if (index !== this._index) {
      const block = Buffer.from(BLOCK);
      block.writeUInt32BE(index, 64);
      if (index === 0) this._head.copy(block);
      this._index = index;
      this._block = block;
    }
    return this._block;
  }

  read(offset, length) {
    const end = Math.min(this.size, offset + length);
    const out = Buffer.allocUnsafe(Math.max(0, end - offset));
    for (let at = offset; at < end; ) {
      const index = Math.floor(at / MIB);
      const from = at - index * MIB;
      const count = Math.min(MIB - from, end - at);
      this._blockOf(index).copy(out, at - offset, from, from + count);
      at += count;
    }
    return out;
  }

  hash() {
    if (this._hash === undefined) {
      const hash = crypto.createHash('sha256');
      for (let at = 0; at < this.size; at += MIB) hash.update(this.read(at, MIB));
      this._hash = hash.digest('hex');
    }
    return this._hash;
  }
}

const hashOfFile = (file) =>
  new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    fs.createReadStream(file)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject);
  });

/** The files below a folder with their sizes. */
function filesOf(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    try {
      out.push({ name: file.slice(dir.length + 1), file, size: fs.statSync(file).size });
    } catch {
      // gone between the two calls
    }
  }
  return out;
}

/** The folders of one process, in the run's folder under the temp folder of the system. */
class Workdir {
  constructor(root) {
    this.root = root;
    this.videos = path.join(root, 'videos');
    this.temp = path.join(root, 'leyyo-temp');
    this.buckets = path.join(root, 'leyyo-buckets');
    this.chunkStores = path.join(root, 'leyyo-chunks');
    this.chunks = path.join(this.chunkStores, 'main');
    this.tus = path.join(root, 'nest-tus');
  }

  make() {
    for (const dir of [this.videos, this.temp, this.buckets, this.chunks, this.tus]) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  /** The files a row keeps or leaves: finished videos, temp files, parts. */
  kept(row) {
    if (row.app === 'nest') {
      return row.kind === 'tus'
        ? filesOf(this.tus).filter((f) => !f.name.endsWith('.json'))
        : filesOf(this.videos);
    }
    if (row.kind === 'tus') {
      return [
        ...filesOf(path.join(this.buckets, 'videos')),
        ...filesOf(path.join(this.buckets, '.leyyo-tmp')).filter((f) => f.name.startsWith('mp-') && !f.name.endsWith('.json')),
        // The chunks that wait for a whole part, in the chunk store `main` of `@leyyo/file-chunked-files`.
        ...filesOf(this.chunks).filter((f) => /\.(chunk|open)$/.test(f.name)),
      ];
    }
    return [...filesOf(this.videos), ...filesOf(this.temp)];
  }

  env(app) {
    return app === 'nest'
      ? { SHOP_VIDEO_DIR: this.videos, SHOP_TUS_DIR: this.tus }
      : {
          SHOP_VIDEO_DIR: this.videos,
          SERVER_UPLOAD_TEMP_DIR: this.temp,
          BUCKET_FS_VIDEOS_ROOT: this.buckets,
          BUCKET_FS_VIDEOS_NAME: 'videos',
          BUCKET_FS_VIDEOS_SHOULD_CREATE: 'true',
          FILE_CHUNKED_FILES_FOLDER: this.chunkStores,
        };
  }
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const isListening = (port) =>
  new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

/** The processes this command started and has not stopped yet, to stop them on any exit. */
const running = new Set();
/** The folder of the run and the most bytes it held at once, read once a second while an upload runs. */
const disk = { root: '', peakBytes: 0 };
const readDisk = () => {
  const bytes = filesOf(disk.root).reduce((sum, f) => sum + f.size, 0);
  disk.peakBytes = Math.max(disk.peakBytes, bytes);
};

/** Starts one application from its build and waits until it listens. */
async function startApp(app, workdir) {
  workdir.make();
  const port = await freePort();
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.join(TOPIC, app),
    env: {
      ...process.env,
      ...workdir.env(app),
      NODE_ENV: 'production',
      DEPLOY_ENV: 'production',
      NO_COLOR: '1',
      PRJ_PORT: String(port),
      PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  running.add(child);
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const exit = new Promise((resolve) =>
    child.once('exit', (code, signal) => {
      running.delete(child);
      resolve({ code, signal });
    }),
  );
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!(await isListening(port))) {
    if (child.exitCode !== null || Date.now() > deadline) {
      child.kill('SIGKILL');
      throw new Error(`${app} did not start:\n${output}`);
    }
    await sleep(50);
  }
  return {
    app,
    pid: child.pid,
    port,
    exit,
    output: () => output,
    isRunning: () => child.exitCode === null && child.signalCode === null,
    async stop() {
      if (child.exitCode === null && child.signalCode === null) {
        const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
        child.kill('SIGTERM');
        await exit;
        clearTimeout(timer);
      }
    },
  };
}

/** A request without a body or with one sent whole; never rejects. */
function call(server, method, route, headers = {}, body) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: server.port, path: route, method, headers });
    req.once('error', (e) => resolve({ error: e.code ?? e.message }));
    req.once('response', (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.once('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
      res.once('error', (e) => resolve({ error: e.code ?? e.message }));
    });
    req.end(body);
  });
}

const jsonOf = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Sends a multipart form with a `title` and the file `video`, a mebibyte at a time. `stopAt`
 * closes the connection after that many bytes of the file.
 */
function sendForm(server, route, video, file = {}, stopAt) {
  return new Promise((resolve) => {
    const boundary = `----velo${crypto.randomBytes(12).toString('hex')}`;
    const open = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nTest ride\r\n` +
        `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="${file.filename ?? 'ride.mp4'}"\r\n` +
        `Content-Type: ${file.type ?? 'video/mp4'}\r\n\r\n`,
    );
    const close = Buffer.from(`\r\n--${boundary}--\r\n`);
    const started = Date.now();
    let sent = 0;
    let isDone = false;
    const done = (value) => {
      if (!isDone) {
        isDone = true;
        resolve({ ...value, ms: Date.now() - started });
      }
    };
    const req = http.request({
      host: '127.0.0.1',
      port: server.port,
      path: route,
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': String(open.length + video.size + close.length),
      },
    });
    let sentWhenAnswered;
    req.once('error', (e) => done({ error: e.code ?? e.message, sent, sentWhenAnswered }));
    req.once('response', (res) => {
      sentWhenAnswered = sent;
      const answeredMs = Date.now() - started;
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.once('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        done({ status: res.statusCode, text, body: jsonOf(text), sent, sentWhenAnswered, answeredMs });
        // A refusal may come while the client still sends: it stops then.
        if (sent < video.size) req.destroy();
      });
    });
    const pump = () => {
      if (req.destroyed || isDone) return;
      if (stopAt !== undefined && sent >= stopAt) {
        req.destroy();
        done({ cut: true, sent });
        return;
      }
      if (sent >= video.size) {
        req.end(close);
        return;
      }
      const end = stopAt === undefined ? video.size : Math.min(video.size, stopAt);
      const bytes = video.read(sent, Math.min(MIB, end - sent));
      sent += bytes.length;
      req.write(bytes, pump);
    };
    req.write(open, pump);
  });
}

const b64 = (text) => Buffer.from(text).toString('base64');

/** A chunked upload by the tus protocol 1.0: a creation, then a PATCH of 8 MiB per chunk. */
class Tus {
  constructor(server, route, video, file = {}) {
    this.server = server;
    this.route = route;
    this.video = video;
    this.file = file;
    this.offset = 0;
    this.location = '';
  }

  async create() {
    const answer = await call(this.server, 'POST', this.route, {
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(this.video.size),
      'Upload-Metadata': `filename ${b64(this.file.filename ?? 'ride.mp4')},filetype ${b64(this.file.type ?? 'video/mp4')},title ${b64('Test ride')}`,
    });
    this.location = answer.headers?.location ?? '';
    return answer;
  }

  /** Sends chunks up to `end`; the answer of the last one sent. */
  async sendTo(end = this.video.size) {
    let last = { status: 0 };
    while (this.offset < end) {
      const chunk = this.video.read(this.offset, Math.min(CHUNK_BYTES, end - this.offset));
      last = await call(
        this.server,
        'PATCH',
        this.location,
        {
          'Tus-Resumable': '1.0.0',
          'Upload-Offset': String(this.offset),
          'Content-Type': 'application/offset+octet-stream',
          'Content-Length': String(chunk.length),
        },
        chunk,
      );
      if (last.status !== 204 && last.status !== 200) return last;
      this.offset += chunk.length;
    }
    return last;
  }

  /** Starts the next chunk and closes the connection after `bytes` of it. */
  async cutAfter(bytes) {
    const chunk = this.video.read(this.offset, CHUNK_BYTES);
    const req = http.request({
      host: '127.0.0.1',
      port: this.server.port,
      path: this.location,
      method: 'PATCH',
      headers: {
        'Tus-Resumable': '1.0.0',
        'Upload-Offset': String(this.offset),
        'Content-Type': 'application/offset+octet-stream',
        'Content-Length': String(chunk.length),
      },
    });
    req.once('error', () => undefined);
    await new Promise((resolve) => req.write(chunk.subarray(0, bytes), resolve));
    await sleep(300);
    req.destroy();
    await sleep(300);
  }

  async resume() {
    const head = await call(this.server, 'HEAD', this.location, { 'Tus-Resumable': '1.0.0' });
    this.offset = Number(head.headers?.['upload-offset'] ?? Number.NaN);
    return head;
  }
}

/** Sends a video whole on a row; `{ status, body, ms, error }`. */
async function upload(server, row, video, file, route = row.route) {
  if (row.kind === 'form') return sendForm(server, route, video, file);
  const started = Date.now();
  const tus = new Tus(server, route, video, file);
  const created = await tus.create();
  if (created.status !== 201) {
    return { status: created.status, text: created.text, body: jsonOf(created.text ?? ''), error: created.error, ms: Date.now() - started, sentWhenAnswered: 0, answeredMs: Date.now() - started, step: 'creation' };
  }
  const last = await tus.sendTo();
  return { status: last.status, text: last.text, body: jsonOf(last.text ?? ''), error: last.error, ms: Date.now() - started, step: 'chunks' };
}

/** Whether a video was kept whole: the size and the SHA-256 of a file the row kept. */
async function isKeptWhole(workdir, row, video, known = []) {
  const kept = workdir.kept(row).filter((f) => f.size === video.size && !known.includes(f.file));
  for (const file of kept) {
    if ((await hashOfFile(file.file)) === video.hash()) return file.file;
  }
  return undefined;
}

/** Reads the server from outside while `work` runs: RSS by `ps`, the probe, the wait of a small request. */
async function watch(server, work) {
  const peak = { rssKb: 0, heapUsed: 0, arrayBuffers: 0, stallMs: 0, samples: 0 };
  let isOver = false;
  let isAsking = false;
  const rssOnce = () =>
    new Promise((resolve) => {
      execFile('ps', ['-o', 'rss=', '-p', String(server.pid)], (error, stdout) => {
        const kb = Number(String(stdout).trim());
        if (!error && Number.isFinite(kb)) {
          peak.rssKb = Math.max(peak.rssKb, kb);
          peak.samples += 1;
        }
        resolve(kb);
      });
    });
  const probe = async () => {
    const started = Date.now();
    const answer = await call(server, 'GET', '/probe/memory');
    const body = jsonOf(answer.text ?? '');
    if (body !== undefined) {
      peak.stallMs = Math.max(peak.stallMs, Date.now() - started);
      peak.heapUsed = Math.max(peak.heapUsed, body.heapUsed);
      peak.arrayBuffers = Math.max(peak.arrayBuffers, body.arrayBuffers);
    }
    return body;
  };
  const before = await probe();
  const beforeRssKb = await rssOnce();
  peak.stallMs = 0;
  const rssLoop = (async () => {
    for (let tick = 0; !isOver; tick++) {
      await rssOnce();
      if (tick % 20 === 0) readDisk();
      await sleep(50);
    }
  })();
  const probeLoop = (async () => {
    while (!isOver) {
      if (!isAsking) {
        isAsking = true;
        await probe();
        isAsking = false;
      }
      await sleep(250);
    }
  })();
  let result;
  try {
    result = await work();
  } finally {
    isOver = true;
    await Promise.all([rssLoop, probeLoop]);
  }
  // Once more at the end, so an upload shorter than the time between two readings has one.
  readDisk();
  if (server.isRunning()) await rssOnce();
  const after = server.isRunning() ? await probe() : undefined;
  return {
    result,
    beforeRssMiB: round(beforeRssKb / 1024),
    peakRssMiB: round(peak.rssKb / 1024),
    peakHeapUsedMiB: round(peak.heapUsed / MIB),
    peakBuffersMiB: round(peak.arrayBuffers / MIB),
    cpuMs: before !== undefined && after !== undefined ? after.cpuMs - before.cpuMs : undefined,
    longestWaitMs: peak.stallMs,
    rssSamples: peak.samples,
  };
}

const round = (value) => Math.round(value * 10) / 10;

/** How a process that died ended, or `undefined` while it runs. */
async function deathOf(server) {
  if (server.isRunning()) return undefined;
  const { code, signal } = await server.exit;
  return signal !== null ? `killed by ${signal}` : `exit code ${String(code)}`;
}

/** One upload in a fresh process. */
async function uploadRun(root, row, video) {
  const workdir = new Workdir(root);
  const server = await startApp(row.app, workdir);
  try {
    // A small upload first, so the code of the route is loaded and compiled.
    await upload(server, row, new Video(MIB));
    const known = workdir.kept(row).map((f) => f.file);
    const watched = await watch(server, () => upload(server, row, video));
    const answer = watched.result;
    const keptFile = server.isRunning() ? await isKeptWhole(workdir, row, video, known) : undefined;
    const isOk = (answer.status === 201 || answer.status === 200) && keptFile !== undefined;
    return {
      ok: isOk,
      status: answer.status,
      error: answer.error,
      died: await deathOf(server),
      ms: answer.ms,
      ...watched,
      result: undefined,
    };
  } finally {
    await server.stop();
  }
}

/** The largest size against the route limited to 16 MiB. */
async function limitRun(root, row, video) {
  const workdir = new Workdir(root);
  const server = await startApp(row.app, workdir);
  try {
    const answer = await upload(server, row, video, {}, row.limited);
    await sleep(1000);
    const left = workdir.kept(row);
    return {
      status: answer.status,
      error: answer.error,
      message: answer.body?.message ?? String(answer.text ?? '').trim(),
      name: answer.body?.name,
      step: answer.step ?? 'form',
      sentWhenAnsweredBytes: answer.sentWhenAnswered,
      answeredMs: answer.answeredMs,
      leftFiles: left.length,
      leftBytes: left.reduce((sum, f) => sum + f.size, 0),
    };
  } finally {
    await server.stop();
  }
}

/** The connection closed at 60 %. */
async function cutRun(root, row, video) {
  const workdir = new Workdir(root);
  const server = await startApp(row.app, workdir);
  const cutAt = Math.floor(video.size * 0.6);
  try {
    if (row.kind === 'form') {
      await sendForm(server, row.route, video, {}, cutAt);
      await sleep(1500);
      const left = workdir.kept(row);
      const again = await sendForm(server, row.route, video);
      return {
        cutAtBytes: cutAt,
        leftFiles: left.length,
        leftBytes: left.reduce((sum, f) => sum + f.size, 0),
        canResume: false,
        standsAtBytes: 0,
        sentAgainBytes: cutAt,
        finished: again.status === 201 && (await isKeptWhole(workdir, row, video)) !== undefined,
        died: await deathOf(server),
      };
    }
    const tus = new Tus(server, row.route, video);
    await tus.create();
    const whole = Math.floor(cutAt / CHUNK_BYTES) * CHUNK_BYTES;
    await tus.sendTo(whole);
    await tus.cutAfter(cutAt - whole);
    // As for a form: the server has seen the cut and written what arrived of the chunk.
    await sleep(1500);
    const left = workdir.kept(row);
    const head = await tus.resume();
    const last = await tus.sendTo();
    return {
      cutAtBytes: cutAt,
      leftFiles: left.length,
      leftBytes: left.reduce((sum, f) => sum + f.size, 0),
      canResume: head.status === 200,
      standsAtBytes: Number(head.headers?.['upload-offset'] ?? Number.NaN),
      sentAgainBytes: cutAt - Number(head.headers?.['upload-offset'] ?? Number.NaN),
      finished: last.status === 200 && (await isKeptWhole(workdir, row, video)) !== undefined,
      died: await deathOf(server),
    };
  } finally {
    await server.stop();
  }
}

/** Three uploads at once in one fresh process. */
async function threeRun(root, row, video) {
  const workdir = new Workdir(root);
  const server = await startApp(row.app, workdir);
  try {
    await upload(server, row, new Video(MIB));
    const started = Date.now();
    const watched = await watch(server, () => Promise.all([1, 2, 3].map(() => upload(server, row, video))));
    const totalMs = Date.now() - started;
    const answers = watched.result;
    const whole = server.isRunning()
      ? workdir.kept(row).filter((f) => f.size === video.size)
      : [];
    let keptWhole = 0;
    for (const file of whole) {
      if ((await hashOfFile(file.file)) === video.hash()) keptWhole += 1;
    }
    return {
      ok: answers.filter((a) => a.status === 201 || a.status === 200).length,
      keptWhole,
      statuses: answers.map((a) => a.status ?? a.error),
      died: await deathOf(server),
      totalMs,
      eachMs: answers.map((a) => a.ms),
      ...watched,
      result: undefined,
    };
  } finally {
    await server.stop();
  }
}

/** A program of 2 MiB sent as image/png. */
async function contentRun(root, row) {
  const workdir = new Workdir(root);
  const server = await startApp(row.app, workdir);
  try {
    const exe = new Video(2 * MIB, EXE_HEAD);
    const answer = await upload(server, row, exe, { filename: 'poster.png', type: 'image/png' });
    await sleep(300);
    const left = workdir.kept(row).filter((f) => f.size === exe.size);
    return {
      status: answer.status,
      name: answer.body?.name,
      message: answer.body?.items?.[0]?.message ?? answer.body?.message ?? String(answer.text ?? '').trim(),
      kept: left.length > 0,
    };
  } finally {
    await server.stop();
  }
}

function versionsOf() {
  const names = [
    '@nestjs/core', '@nestjs/common', '@nestjs/platform-express', 'express', 'multer', 'busboy', 'file-type',
    '@tus/server', '@tus/file-store',
    '@leyyo/core', '@leyyo/server', '@leyyo/server-node', '@leyyo/common-http',
    '@leyyo/file-chunked', '@leyyo/file-probe', '@leyyo/file-upload', '@leyyo/bucket', '@leyyo/bucket-fs',
  ];
  return Object.fromEntries(
    names.map((name) => {
      try {
        const file = path.join(REPO, 'node_modules', name, 'package.json');
        return [name, JSON.parse(fs.readFileSync(file, 'utf8')).version];
      } catch {
        return [name, 'not found'];
      }
    }),
  );
}

const mb = (bytes) => `${String(Math.round(bytes / MB))} MB`;
const mibOf = (bytes) => `${String(round(bytes / MIB))} MiB`;
const seconds = (ms) => (ms < 1000 ? `${String(Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`);
const spreadOf = (values, format) => {
  const present = values.filter((v) => v !== undefined && Number.isFinite(v));
  if (present.length === 0) return '–';
  const low = Math.min(...present);
  const high = Math.max(...present);
  return present.length === 1 ? format(low) : `${format(median(present))} (${format(low)} to ${format(high)})`;
};
const cell = (text) => String(text).replaceAll('|', '\\|');
const table = (head, rows) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
const labelOf = (id) => [...ROWS, ...CONTENT_EXTRA].find((r) => r.id === id).label;

/** The tables of the README, from the results. */
function report(results) {
  const out = [];
  if (results.upload.length > 0) {
    out.push('### One upload\n');
    out.push(
      table(
        ['Row', 'Size', 'Kept whole', 'Time', 'Peak RSS', 'RSS before', 'Peak heap used', 'Peak buffers', 'Processor time', 'Longest wait of a small request', 'Peak RSS under 512 MiB'],
        results.upload.map((u) => {
          const runs = u.runs;
          const oks = runs.filter((r) => r.ok).length;
          const failed = runs.filter((r) => !r.ok).map((r) => r.died ?? r.error ?? `status ${String(r.status)}`);
          const peaks = runs.map((r) => r.peakRssMiB);
          return [
            labelOf(u.row),
            mb(u.sizeBytes),
            `${String(oks)} of ${String(runs.length)}${failed.length > 0 ? ` (${[...new Set(failed)].join(', ')})` : ''}`,
            spreadOf(runs.filter((r) => r.ok).map((r) => r.ms), seconds),
            spreadOf(peaks, (v) => `${String(Math.round(v))} MiB`),
            spreadOf(runs.map((r) => r.beforeRssMiB), (v) => `${String(Math.round(v))} MiB`),
            spreadOf(runs.map((r) => r.peakHeapUsedMiB), (v) => `${String(Math.round(v))} MiB`),
            spreadOf(runs.map((r) => r.peakBuffersMiB), (v) => `${String(Math.round(v))} MiB`),
            spreadOf(runs.map((r) => r.cpuMs), seconds),
            spreadOf(runs.map((r) => r.longestWaitMs), (v) => `${String(Math.round(v))} ms`),
            Math.max(...peaks) < 512 ? 'yes' : 'no',
          ];
        }),
      ),
    );
    out.push('');
  }
  if (results.limit.length > 0) {
    out.push(`### ${mb(results.limit[0].sizeBytes)} against a limit of 16 MiB\n`);
    out.push(
      table(
        ['Row', 'Answer', 'Refused', 'The client had sent', 'Time to the answer', 'Left on disk 1 s later'],
        results.limit.map((l) => [
          labelOf(l.row),
          l.status === undefined ? `no answer (${String(l.error)})` : `${String(l.status)} ${l.name ?? ''} \`${l.message}\``.replace('  ', ' '),
          l.step === 'creation' ? 'at the creation, before a byte of the file' : l.sentWhenAnsweredBytes >= l.sizeBytes ? 'after all was received' : 'while the client still sends',
          l.sentWhenAnsweredBytes === undefined ? '–' : mibOf(l.sentWhenAnsweredBytes),
          l.answeredMs === undefined ? '–' : seconds(l.answeredMs),
          l.leftFiles === 0 ? 'nothing' : `${String(l.leftFiles)} file(s), ${mibOf(l.leftBytes)}`,
        ]),
      ),
    );
    out.push('');
  }
  if (results.cut.length > 0) {
    out.push(`### ${mb(results.cut[0].sizeBytes)}, the connection cut at 60 %\n`);
    out.push(
      table(
        ['Row', 'On disk after the cut', 'Can go on', 'Stands at', 'Sent again', 'Finished whole afterwards'],
        results.cut.map((c) => [
          labelOf(c.row),
          c.leftFiles === 0 ? 'nothing' : `${String(c.leftFiles)} file(s), ${mibOf(c.leftBytes)}`,
          c.canResume ? 'yes (`HEAD`)' : 'no',
          mibOf(c.standsAtBytes),
          mibOf(c.sentAgainBytes),
          c.finished ? 'yes' : `no${c.died === undefined ? '' : ` (${c.died})`}`,
        ]),
      ),
    );
    out.push('');
  }
  if (results.three.length > 0) {
    out.push(`### Three uploads of ${mb(results.three[0].sizeBytes)} at once\n`);
    out.push(
      table(
        ['Row', 'Kept whole', 'Time for all three', 'Each', 'Peak RSS', 'Peak buffers', 'Processor time', 'Longest wait of a small request'],
        results.three.map((t) => [
          labelOf(t.row),
          t.skipped !== undefined ? `not run: ${t.skipped}` : `${String(t.keptWhole)} of 3${t.died === undefined ? '' : ` (${t.died})`}`,
          t.skipped !== undefined ? '–' : seconds(t.totalMs),
          t.skipped !== undefined ? '–' : spreadOf(t.eachMs, seconds),
          t.skipped !== undefined ? '–' : `${String(Math.round(t.peakRssMiB))} MiB`,
          t.skipped !== undefined ? '–' : `${String(Math.round(t.peakBuffersMiB))} MiB`,
          t.skipped !== undefined || t.cpuMs === undefined ? '–' : seconds(t.cpuMs),
          t.skipped !== undefined ? '–' : `${String(Math.round(t.longestWaitMs))} ms`,
        ]),
      ),
    );
    out.push('');
  }
  if (results.content.length > 0) {
    out.push('### A program of 2 MiB sent as `image/png`\n');
    out.push(
      table(
        ['Row', 'Answer', 'Kept'],
        results.content.map((c) => [
          labelOf(c.row),
          c.status === 201 || c.status === 200 ? String(c.status) : `${String(c.status)} ${c.name ?? ''} \`${c.message}\``.replace('  ', ' '),
          c.kept ? 'yes' : 'no',
        ]),
      ),
    );
    out.push('');
  }
  return out.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const nvmrc = fs.readFileSync(path.join(REPO, '.nvmrc'), 'utf8').trim().replace(/^v/, '');
  if (process.versions.node.split('.')[0] !== nvmrc.split('.')[0]) {
    throw new Error(`run on Node.js ${nvmrc} (.nvmrc), not ${process.versions.node}`);
  }
  const rows = ROWS.filter((r) => args.rows === undefined || args.rows.includes(r.id));
  const contentRows = [...ROWS, ...CONTENT_EXTRA].filter((r) => args.rows === undefined || args.rows.includes(r.id));
  const has = (part) => args.only === undefined || args.only.includes(part);
  const sizes = args.sizes.map((s) => s * MB).sort((a, b) => a - b);
  const largest = sizes[sizes.length - 1];
  const threeBytes = args.quick ? 24 * MB : sizes[0];

  // The disk: a chunked upload holds its parts and its object for a moment, three at once three times that.
  const needed = Math.ceil(Math.max(2.2 * largest, 3 * 2.2 * threeBytes)) + 1024 * MIB;
  const { bavail, bsize } = fs.statfsSync(os.tmpdir());
  if (bavail * bsize < needed) {
    throw new Error(
      `large-upload needs ${mibOf(needed)} free in ${os.tmpdir()} and found ${mibOf(bavail * bsize)}: free some space, or point TMPDIR at a larger disk`,
    );
  }
  // The memory: three files at once on a memory storage are held several times over for a moment.
  const memoryNeeded = 3 * 4.5 * threeBytes + 2048 * MIB;
  const canThreeInMemory = os.totalmem() >= memoryNeeded;

  if (args.build) {
    for (const folder of ['../shared', 'leyyo', 'nest']) {
      execFileSync('npm', ['run', 'build'], { cwd: path.join(TOPIC, folder), stdio: 'ignore' });
    }
  }

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nvl-large-upload-'));
  disk.root = root;
  const cleanUp = () => {
    for (const child of running) child.kill('SIGKILL');
    fs.rmSync(root, { recursive: true, force: true });
  };
  process.once('SIGINT', () => {
    cleanUp();
    process.exit(130);
  });
  process.once('SIGTERM', () => {
    cleanUp();
    process.exit(143);
  });

  const started = Date.now();
  const results = { upload: [], limit: [], cut: [], three: [], content: [] };
  const say = (text) => process.stderr.write(`${text}\n`);
  try {
    if (has('upload')) {
      for (const size of sizes) {
        const video = new Video(size);
        video.hash();
        const entries = rows.map((row) => ({ row: row.id, sizeBytes: size, runs: [] }));
        // The rows alternate, run by run, so a change of the machine meets them all.
        for (let run = 0; run < args.runs; run++) {
          for (const [index, row] of rows.entries()) {
            say(`upload ${row.id} ${mb(size)} run ${String(run + 1)} of ${String(args.runs)}`);
            entries[index].runs.push(await uploadRun(root, row, video));
          }
        }
        results.upload.push(...entries);
      }
    }
    if (has('limit')) {
      const video = new Video(largest);
      for (const row of rows.filter((r) => r.limited !== undefined)) {
        say(`limit ${row.id}`);
        results.limit.push({ row: row.id, sizeBytes: largest, limitBytes: LIMIT_BYTES, ...(await limitRun(root, row, video)) });
      }
    }
    if (has('cut')) {
      const video = new Video(sizes[0]);
      for (const row of rows) {
        say(`cut ${row.id}`);
        results.cut.push({ row: row.id, sizeBytes: sizes[0], ...(await cutRun(root, row, video)) });
      }
    }
    if (has('three')) {
      const video = new Video(threeBytes);
      for (const row of rows) {
        if (row.route === '/videos/memory' && !canThreeInMemory) {
          results.three.push({ row: row.id, sizeBytes: threeBytes, skipped: `the machine has ${mibOf(os.totalmem())} of memory, the row may need ${mibOf(memoryNeeded)}` });
          continue;
        }
        say(`three ${row.id}`);
        results.three.push({ row: row.id, sizeBytes: threeBytes, ...(await threeRun(root, row, video)) });
      }
    }
    if (has('content')) {
      for (const row of contentRows) {
        say(`content ${row.id}`);
        results.content.push({ row: row.id, ...(await contentRun(root, row)) });
      }
    }
  } finally {
    cleanUp();
  }

  const date = new Date().toISOString().slice(0, 10);
  const meta = {
    topic: 'large-upload',
    date,
    quick: args.quick,
    node: process.versions.node,
    platform: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: os.cpus()[0].model,
    cpus: os.cpus().length,
    memoryGiB: round(os.totalmem() / (1024 * MIB)),
    versions: versionsOf(),
    parameters: {
      sizesBytes: sizes,
      runs: args.runs,
      rows: rows.map((r) => r.id),
      chunkBytes: CHUNK_BYTES,
      limitBytes: LIMIT_BYTES,
      threeBytes,
      env: { NODE_ENV: 'production', DEPLOY_ENV: 'production' },
      rssEveryMs: 50,
      probeEveryMs: 250,
    },
    durationSeconds: Math.round((Date.now() - started) / 1000),
    peakDiskBytes: disk.peakBytes,
  };
  const file = path.join(TOPIC, 'results', `large-upload-${date}${args.quick ? '-quick' : ''}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ ...meta, ...results }, null, 1)}\n`);

  process.stdout.write(
    [
      '### The run',
      '',
      `Measured ${date} on Node.js ${meta.node}, ${meta.platform}, ${meta.cpu} (${String(meta.cpus)} cores, ${String(meta.memoryGiB)} GiB), in ${String(meta.durationSeconds)} s${args.quick ? ' (`--quick`: these numbers prove the command, nothing else)' : ''}. ${String(args.runs)} run(s) per row and size: the median, with the lowest and the highest in brackets. The folder of the run under the temp folder of the system held at most ${mibOf(disk.peakBytes)} at once (read about once a second).`,
      '',
      report(results),
      `Written to ${path.relative(REPO, file)}`,
      '',
    ].join('\n'),
  );
}

main().catch((e) => {
  for (const child of running) child.kill('SIGKILL');
  process.stderr.write(`${e.stack ?? String(e)}\n`);
  process.exit(1);
});
