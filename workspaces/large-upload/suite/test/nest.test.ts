// NestJS: a video of 64 MiB sent as one multipart form (multer) or in chunks (`@tus/server`);
// where its bytes are while it arrives, what a size limit, a cut connection and three uploads at
// once do, and whether the content is checked against the declared type.
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  buffersOf,
  CHUNK_BYTES,
  costOf,
  EXE_HEAD,
  filesOf,
  filesWhen,
  FormUpload,
  growthWhen,
  hashOfFile,
  MIB,
  peakGrowthDuring,
  postForm,
  TusUpload,
  Video,
  VIDEO_BYTES,
  Workdir,
  type Kept,
  stopWithin,
} from './uploads.ts';

const TEST_TIMEOUT_MS = 120_000;
const PNG = { filename: 'poster.png', type: 'image/png' };
const TUS_ID = /^[0-9a-f]{32}$/;

/** The answer to an uploaded video. */
interface Receipt {
  readonly storedName: string;
  readonly type: string;
  readonly size: number;
  readonly isOnDisk: boolean;
  readonly title: string;
}

/** The body of an HTTP exception of NestJS. */
interface Refusal {
  readonly statusCode: number;
  readonly message: string;
  readonly error?: string;
}

describe('NestJS: a large upload', () => {
  let dir: Workdir;
  let app: ShopApp;
  const video = new Video(VIDEO_BYTES);
  const hash = video.hash();
  const forms: FormUpload[] = [];
  const chunked: TusUpload[] = [];

  /** A form sent as a stream; its connection is gone when its test ends, however it ends. */
  const form = (path: string): FormUpload => {
    const upload = new FormUpload(app, path, video);
    forms.push(upload);
    return upload;
  };
  /** A chunked upload on `/videos/tus`. */
  const tus = (content = video, file = {}): TusUpload => {
    const upload = new TusUpload(app, '/videos/tus', content, file);
    chunked.push(upload);
    return upload;
  };
  /** The video folder once it is empty, or what it still holds after 5 s. */
  const videosLeft = (): Promise<Kept[]> => filesWhen(dir.videos, (files) => files.length === 0);
  /** The files of the tus store that are not the `.json` records of the uploads. */
  const tusFiles = async (): Promise<Kept[]> =>
    (await filesOf(dir.tus)).filter((f) => !f.name.endsWith('.json'));

  beforeAll(async () => {
    dir = await Workdir.make();
    // A start that fails leaves no folder behind.
    app = await dir.start('nest').catch(async (e: unknown) => {
      await dir.remove();
      throw e;
    });
  });

  afterEach(async () => {
    for (const upload of forms.splice(0)) {
      upload.leave();
    }
    for (const upload of chunked.splice(0)) {
      upload.leave();
    }
    await dir.empty();
  });

  afterAll(async () => {
    await app.stop();
    await dir.remove();
  });

  test(
    '[nvl-t879] NestJS: with the default memory storage a 64 MiB video is in memory while it arrives, and the handler writes it whole',
    async () => {
      const before = await buffersOf(app);
      const upload = form('/videos/memory');
      await upload.sendTo(56 * MIB);
      const grew = await growthWhen(app, before, (g) => g >= 48 * MIB);
      assert.ok(grew >= 48 * MIB, `buffers grew by ${String(grew)}`);
      assert.deepEqual(await filesOf(dir.videos), []);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.deepEqual(
        { size: receipt.size, isOnDisk: receipt.isOnDisk, type: receipt.type },
        { size: VIDEO_BYTES, isOnDisk: false, type: 'video/mp4' },
      );
      assert.equal(await hashOfFile(join(dir.videos, receipt.storedName)), hash);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t880] NestJS: with diskStorage the 64 MiB go into the video folder as they arrive and the buffers stay small',
    async () => {
      const before = await buffersOf(app);
      const upload = form('/videos/disk');
      await upload.sendTo(56 * MIB);
      const [partial] = await filesWhen(dir.videos, (files) => (files[0]?.size ?? 0) >= 48 * MIB);
      assert.ok(partial !== undefined && partial.size >= 48 * MIB, JSON.stringify(partial));
      const grew = await growthWhen(app, before, (g) => g < 16 * MIB);
      assert.ok(grew < 16 * MIB, `buffers grew by ${String(grew)}`);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.deepEqual(
        { size: receipt.size, isOnDisk: receipt.isOnDisk, storedName: receipt.storedName },
        { size: VIDEO_BYTES, isOnDisk: true, storedName: partial.name },
      );
      assert.equal(await hashOfFile(join(dir.videos, receipt.storedName)), hash);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t881] NestJS: a chunked upload (@tus/server) of 64 MiB goes into the file of its store as it arrives; the buffers, the processor time and the process stay small',
    async () => {
      const before = await buffersOf(app);
      const upload = tus();
      const created = await upload.create();
      assert.equal(created.status, 201);
      assert.equal(created.headers?.['tus-resumable'], '1.0.0');
      assert.match(created.headers.location ?? '', /^\/videos\/tus\/[0-9a-f]{32}$/);
      // Six chunks of 8 MiB: every one answers 204 with the offset.
      const chunks = await costOf(
        app,
        ...[1, 2, 3, 4, 5, 6].map((n) => () => upload.sendTo(n * CHUNK_BYTES)),
      );
      const sixth = upload.last;
      assert.equal(sixth.status, 204);
      assert.equal(sixth.headers?.['upload-offset'], String(6 * CHUNK_BYTES));
      const grew = await growthWhen(app, before, (g) => g < 24 * MIB);
      assert.ok(grew < 24 * MIB, `buffers grew by ${String(grew)} after 48 MiB`);
      // What was sent is in the file of the upload, next to its record.
      const [partial] = await tusFiles();
      assert.ok(partial !== undefined && TUS_ID.test(partial.name), JSON.stringify(partial));
      assert.equal(partial.size, 6 * CHUNK_BYTES);
      // The last chunk answers what `onUploadFinish` returns.
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      const receipt = last.body as Receipt;
      assert.deepEqual(receipt, {
        storedName: partial.name,
        type: 'video/mp4',
        size: VIDEO_BYTES,
        isOnDisk: true,
        title: 'Test ride',
      });
      assert.equal(await hashOfFile(join(dir.tus, partial.name)), hash);
      // The record of a finished upload stays next to its file.
      assert.deepEqual(
        (await filesOf(dir.tus)).map((f) => f.name),
        [partial.name, `${partial.name}.json`],
      );
      // The 48 MiB of the six chunks take less than ten times the processor time of a form of
      // 64 MiB on the disk storage and the process is never 128 MiB larger after one: the two
      // bounds Leyyo's chunks are held to as well (nvl-t873).
      const whole = await costOf(app, () => postForm(app, '/videos/disk', video));
      assert.ok(
        chunks.cpuMs < 10 * Math.max(whole.cpuMs, 20),
        `chunks ${String(chunks.cpuMs)} ms, form ${String(whole.cpuMs)} ms`,
      );
      assert.ok(chunks.rssBytes < 128 * MIB, `the process grew by ${String(chunks.rssBytes)}`);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t882] NestJS: 64 MiB against a limit of 16 MiB: a form is refused once the client sent all of it, a chunked upload before its first byte',
    async () => {
      for (const path of ['/videos/clip', '/videos/clip-memory']) {
        const upload = form(path);
        void upload.sendTo();
        const answer = await upload.answer();
        assert.equal(answer.status, 413, path);
        assert.deepEqual(answer.body, {
          message: 'File too large',
          error: 'Payload Too Large',
          statusCode: 413,
        });
        // multer reads the rest of the form to its end before the answer goes out.
        assert.equal(answer.sentWhenAnswered, VIDEO_BYTES, path);
        assert.deepEqual(await videosLeft(), []);
      }

      const clip = new TusUpload(app, '/videos/clip-tus', video);
      const created = await clip.create();
      assert.equal(created.status, 413);
      assert.equal(created.body, 'Maximum size exceeded\n');
      assert.deepEqual(await filesOf(dir.tus), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t883] NestJS: a form cut at 60 % leaves no file in the video folder, and nothing to go on with: the client sends the video again from its first byte',
    async () => {
      const upload = form('/videos/disk');
      await upload.sendTo(Math.floor(VIDEO_BYTES * 0.6));
      const [partial] = await filesWhen(dir.videos, (files) => (files[0]?.size ?? 0) >= 32 * MIB);
      assert.ok(partial !== undefined && partial.size >= 32 * MIB, JSON.stringify(partial));
      upload.leave();
      assert.deepEqual(await videosLeft(), []);
      assert.match(
        await app.outputMatching(/Request aborted/),
        /ERROR \[ExceptionsHandler\] Error: Request aborted/,
      );
      const again = await postForm(app, '/videos/disk', video);
      assert.equal(again.status, 201);
      assert.equal(await hashOfFile(join(dir.videos, (again.body as Receipt).storedName)), hash);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t884] NestJS: a chunked upload cut at 60 % goes on from the byte the server got last; one left alone keeps its file with no expiry, a terminated one leaves none behind',
    async () => {
      // The same 48 MiB as on the Leyyo side (nvl-t876): 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      // 24 MiB are in; the fourth chunk is cut after 4.8 MiB, at 60 % of the video.
      const cutAt = Math.floor(ride.size * 0.6);
      await upload.cutAfter(cutAt - 3 * CHUNK_BYTES);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      // What arrived of the cut chunk is kept: the upload stands past its last whole chunk.
      assert.ok(
        upload.offset > 3 * CHUNK_BYTES && upload.offset <= cutAt,
        `the upload stands at ${String(upload.offset)}`,
      );
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      const [kept] = await tusFiles();
      assert.equal(await hashOfFile(join(dir.tus, kept?.name ?? '')), ride.hash());

      const dropped = tus(ride);
      await dropped.create();
      await dropped.sendTo(CHUNK_BYTES);
      assert.equal((await tusFiles()).length, 2);
      // An upload the client leaves stays open with its 8 MiB, and the store as the sample sets
      // it up (`new FileStore({ directory })`) gives it no expiry.
      const standing = await dropped.resume();
      assert.equal(standing.status, 200);
      assert.equal(dropped.offset, CHUNK_BYTES);
      assert.equal(standing.headers?.['upload-expires'], undefined);
      assert.equal((await dropped.terminate()).status, 204);
      assert.deepEqual(
        (await filesOf(dir.tus)).map((f) => f.name),
        [kept?.name, `${kept?.name ?? ''}.json`],
      );
      assert.equal((await dropped.resume()).status, 404);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t885] NestJS: three videos at once are all kept whole, 64 MiB each on the disk storage and 16 MiB each in chunks, with buffers far below their sum; no chunk is answered 5xx',
    async () => {
      const before = await buffersOf(app);
      let answers: { status?: number; body?: unknown }[] = [];
      const formPeak = await peakGrowthDuring(app, before, async () => {
        answers = await Promise.all([1, 2, 3].map(() => postForm(app, '/videos/disk', video)));
      });
      assert.deepEqual(
        answers.map((a) => a.status),
        [201, 201, 201],
      );
      for (const answer of answers) {
        assert.equal(await hashOfFile(join(dir.videos, (answer.body as Receipt).storedName)), hash);
      }
      assert.ok(formPeak < 96 * MIB, `forms: buffers grew by ${String(formPeak)}`);

      // The same 16 MiB each as on the Leyyo side (nvl-t877).
      const clip = new Video(2 * CHUNK_BYTES);
      const uploads = [tus(clip), tus(clip), tus(clip)];
      await Promise.all(uploads.map((u) => u.create()));
      // The same client as on the Leyyo side, which goes on after a 5xx: here none comes, on a
      // busy machine either, since no time limit stands between a chunk and its file.
      await Promise.all(uploads.map((u) => u.finish()));
      assert.deepEqual(
        uploads.map((u) => u.retried.length),
        [0, 0, 0],
      );
      assert.deepEqual(
        uploads.map((u) => u.last.status),
        [200, 200, 200],
      );
      const kept = await tusFiles();
      assert.equal(kept.length, 3);
      for (const file of kept) {
        assert.equal(await hashOfFile(join(dir.tus, file.name)), clip.hash());
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t886] NestJS: a program sent as image/png is refused by FileTypeValidator on the memory storage, kept by the disk storage and by the chunked upload',
    async () => {
      const exe = new Video(2 * MIB, EXE_HEAD);
      // `FileTypeValidator` reads the magic numbers of the buffer.
      const probed = await postForm(app, '/videos/memory', exe, PNG);
      assert.equal(probed.status, 400);
      assert.equal(
        (probed.body as Refusal).message,
        'Validation failed (current file type is application/x-msdownload, expected type is /^(video\\/mp4|image\\/png)$/)',
      );
      assert.deepEqual(await filesOf(dir.videos), []);
      // An MP4 declared as a PNG passes it: the type its content shows is one of the list.
      const mislabeled = await postForm(app, '/videos/memory', new Video(2 * MIB), PNG);
      assert.equal(mislabeled.status, 201);
      assert.equal((mislabeled.body as Receipt).type, 'image/png');
      // The `fileFilter` of the disk storage reads the declared type (nvl-t817 of the upload topic).
      const kept = await postForm(app, '/videos/disk', exe, PNG);
      assert.equal(kept.status, 201);
      assert.equal((kept.body as Receipt).type, 'image/png');
      assert.equal((await filesOf(dir.videos)).length, 2);
      // tus knows what the client declared at the creation and nothing of the content.
      const upload = tus(exe, PNG);
      assert.equal((await upload.create()).status, 201);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).type, 'image/png');
      assert.equal((await tusFiles()).length, 1);
      // A type the route does not take is refused at the creation, by `onUploadCreate`.
      const text = tus(exe, { filename: 'notes.txt', type: 'text/plain' });
      const refused = await text.create();
      assert.equal(refused.status, 415);
      assert.equal(refused.body, 'Only MP4 videos and PNG posters are taken');
      assert.equal((await tusFiles()).length, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // The two scenarios below stop the application and start it again on the same folder: they are
  // the last ones, so every scenario above runs in the process `beforeAll` started.
  test(
    '[nvl-t985] NestJS: a chunked upload goes on after the process was stopped (SIGTERM) and started again on the same folder: HEAD answers the 24 MiB it had, the client sends the rest and the file is the video byte for byte',
    async () => {
      // The same 48 MiB as on the Leyyo side (nvl-t983).
      const ride = new Video(48 * MIB);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      const onDisk = [
        { name: id, size: 3 * CHUNK_BYTES },
        { name: `${id}.json`, size: 0 },
      ];
      const stateOf = async (): Promise<Kept[]> =>
        (await filesOf(dir.tus)).map((f) => (f.name.endsWith('.json') ? { ...f, size: 0 } : f));
      assert.deepEqual(await stateOf(), onDisk);
      // SIGTERM, as Kubernetes stops a pod: NestJS runs its shutdown hooks
      // (`enableShutdownHooks()`) and then sends itself the signal again, so the process ends by
      // the signal and not with an exit code.
      const stopping = app;
      stopping.signal('SIGTERM');
      assert.deepEqual(await stopping.exited(), { code: null, signal: 'SIGTERM' });
      assert.deepEqual(await stateOf(), onDisk);
      // A new process on the same folder, at another port: it knows the upload from its file and
      // its record.
      app = await dir.start('nest');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      assert.equal(upload.offset, 3 * CHUNK_BYTES);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      assert.deepEqual(await tusFiles(), [{ name: id, size: ride.size }]);
      assert.equal(await hashOfFile(join(dir.tus, id)), ride.hash());
      assert.doesNotMatch(app.output, /ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t986] NestJS: killed (SIGKILL) in the middle of a chunk, a chunked upload goes on after the restart from the byte its file got last, past its last whole chunk, and the file is the video byte for byte',
    async () => {
      // The same 48 MiB and the same byte as on the Leyyo side (nvl-t984): 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      // 24 MiB are in; the fourth chunk stands at 4.8 MiB with its connection open when the
      // process is killed.
      await upload.stallAfter(cutAt - 3 * CHUNK_BYTES);
      const killed = app;
      killed.signal('SIGKILL');
      assert.deepEqual(await killed.exited(), { code: null, signal: 'SIGKILL' });
      // The file store wrote the open chunk into the file of the upload as it arrived: what the
      // process had written is on disk (all 4.8 MiB in every run here), with no stop hook.
      const [file] = await tusFiles();
      assert.equal(file?.name, id);
      const written = file.size;
      assert.ok(written > 3 * CHUNK_BYTES && written <= cutAt, `the file holds ${String(written)}`);
      app = await dir.start('nest');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      // The offset is the size of the file: the client sends only what the file misses.
      assert.equal(upload.offset, written);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      assert.deepEqual(await tusFiles(), [{ name: id, size: ride.size }]);
      assert.equal(await hashOfFile(join(dir.tus, id)), ride.hash());
      assert.doesNotMatch(app.output, /ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t995] NestJS: stopped (SIGTERM) in the middle of a chunk, the process waits for the open request and is still running after 30 s, the default grace period of a Kubernetes pod; killed then, its file holds the 4.8 MiB and the upload goes on from that byte',
    async () => {
      // The same 48 MiB and the same byte as the kill of nvl-t986: 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      // 24 MiB are in; the fourth chunk stands at 4.8 MiB with its connection open when the
      // process is told to stop, and the client sends nothing more.
      await upload.stallAfter(cutAt - 3 * CHUNK_BYTES);
      const stopping = app;
      const stop = await stopWithin(stopping, 30_000);
      upload.leave();
      // `enableShutdownHooks()` closes the HTTP server, which waits for the open request.
      assert.equal(stop.ended, 'still running');
      assert.match(stopping.output, /Nest application successfully started/);
      assert.deepEqual(await tusFiles(), [{ name: id, size: cutAt }]);
      app = await dir.start('nest');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(upload.offset, cutAt);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      assert.deepEqual(await tusFiles(), [{ name: id, size: ride.size }]);
      assert.equal(await hashOfFile(join(dir.tus, id)), ride.hash());
      assert.doesNotMatch(app.output, /ERROR/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t996] NestJS with the documented `forceCloseConnections: true`: stopped (SIGTERM) in the middle of a chunk, the open connection is closed at once and the process ends by the signal within a second; its file holds the 4.8 MiB and the upload goes on from that byte',
    async () => {
      app = await dir.start('nest', { NEST_FORCE_CLOSE_CONNECTIONS: 'true' });
      // The same 48 MiB and the same byte as the kill of nvl-t986: 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      // 24 MiB are in; the fourth chunk stands at 4.8 MiB with its connection open when the
      // process is told to stop, and the client sends nothing more.
      await upload.stallAfter(cutAt - 3 * CHUNK_BYTES);
      const stopping = app;
      const stop = await stopWithin(stopping, 30_000);
      upload.leave();
      // The server destroys the open connection instead of waiting for it; the shutdown hooks run
      // and NestJS sends itself the signal again, as in nvl-t985.
      assert.deepEqual(stop.ended, { code: null, signal: 'SIGTERM' });
      assert.ok(stop.tookMs < 1_000, `stopped in ${String(stop.tookMs)} ms`);
      assert.deepEqual(await tusFiles(), [{ name: id, size: cutAt }]);
      app = await dir.start('nest');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(upload.offset, cutAt);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      assert.deepEqual(await tusFiles(), [{ name: id, size: ride.size }]);
      assert.equal(await hashOfFile(join(dir.tus, id)), ride.hash());
      assert.doesNotMatch(app.output, /ERROR/);
    },
    TEST_TIMEOUT_MS,
  );
});
