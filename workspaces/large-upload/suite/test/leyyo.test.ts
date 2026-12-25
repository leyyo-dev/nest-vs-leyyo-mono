// Leyyo: a video of 64 MiB sent as one multipart form or in chunks (tus); where its bytes are
// while it arrives, what a size limit, a cut connection and three uploads at once do, and whether
// the content is checked against the declared type.
import { strict as assert } from 'node:assert';
import { Agent } from 'node:http';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  buffersOf,
  CHUNK_BYTES,
  costOf,
  EXE_HEAD,
  filesOf,
  filesWhen,
  FormUpload,
  getThrough,
  growthWhen,
  hashOfFile,
  logLines,
  MIB,
  peakGrowthDuring,
  postForm,
  TusUpload,
  Video,
  VIDEO_BYTES,
  Workdir,
  type Answer,
  type Kept,
  stopWithin,
} from './uploads.ts';

const TEST_TIMEOUT_MS = 120_000;
const DAY_MS = 24 * 3_600_000;
const PNG = { filename: 'poster.png', type: 'image/png' };

/** The answer to an uploaded video. */
interface Receipt {
  readonly storedName: string;
  readonly type: string;
  readonly size: number;
  readonly isOnDisk: boolean;
  readonly title: string;
}

/** The public form of an error of Leyyo, the parts the scenarios read. */
interface Refusal {
  readonly name: string;
  readonly message: string;
  readonly params?: object;
  readonly items?: { readonly name: string; readonly message: string }[];
}

describe('Leyyo: a large upload', () => {
  let dir: Workdir;
  let app: ShopApp;
  const video = new Video(VIDEO_BYTES);
  const hash = video.hash();
  const forms: FormUpload[] = [];
  const chunked: TusUpload[] = [];
  /** The parts in the bucket's folder when a test starts: an earlier test's, never this one's. */
  let partsBefore: readonly Kept[] = [];

  /** A form sent as a stream; its connection is gone when its test ends, however it ends. */
  const form = (path: string, content = video, agent?: Agent): FormUpload => {
    const upload = new FormUpload(app, path, content, {}, agent);
    forms.push(upload);
    return upload;
  };
  /** A chunked upload of the video on `/videos/chunked`. */
  const tus = (content = video, file = {}): TusUpload => {
    const upload = new TusUpload(app, '/videos/chunked', content, file);
    chunked.push(upload);
    return upload;
  };
  /** The temp folder once it is empty, or what it still holds after 5 s. */
  const tempLeft = (): Promise<Kept[]> => filesWhen(dir.temp, (files) => files.length === 0);
  /** The parts and records of all chunked uploads on their way into the bucket. */
  const partsOnDisk = async (): Promise<Kept[]> =>
    (await filesOf(dir.parts)).filter((f) => f.name.startsWith('mp-'));
  /**
   * The parts of the chunked uploads of the test that runs. What a test leaves in the bucket's
   * folder is asserted by that test; it never reaches the count of the next one.
   */
  const partsNow = async (): Promise<Kept[]> =>
    (await partsOnDisk()).filter((f) => !partsBefore.some((k) => k.name === f.name));
  /** The objects of the bucket that are not in `known`. */
  const newObjects = async (known: readonly Kept[]): Promise<Kept[]> =>
    (await filesOf(dir.objects)).filter((f) => !known.some((k) => k.name === f.name));

  beforeAll(async () => {
    dir = await Workdir.make();
    // A start that fails leaves no folder behind.
    app = await dir.start('leyyo').catch(async (e: unknown) => {
      await dir.remove();
      throw e;
    });
  });

  beforeEach(async () => {
    partsBefore = await partsOnDisk();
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
    '[nvl-t871] Leyyo: by default a 64 MiB video is in memory while it arrives, at most twice at its peak, and the handler writes it whole',
    async () => {
      const before = await buffersOf(app);
      const upload = form('/videos/memory');
      await upload.sendTo(56 * MIB);
      const grew = await growthWhen(app, before, (g) => g >= 48 * MIB);
      assert.ok(grew >= 48 * MIB, `buffers grew by ${String(grew)}`);
      assert.deepEqual(await filesOf(dir.temp), []);
      assert.deepEqual(await filesOf(dir.videos), []);
      // The end of the form, where the file is made of what was read and the handler writes it:
      // the buffers hold the video twice at their peak (about 130 MiB over the start), not four
      // times as `@leyyo/server` 2.0.78 did (256 MiB).
      let answer: Answer = {};
      const peak = await peakGrowthDuring(app, before, async () => {
        await upload.sendTo();
        answer = await upload.answer();
      });
      assert.equal(answer.status, 201);
      assert.ok(peak < 2.5 * VIDEO_BYTES, `buffers grew by ${String(peak)} at their peak`);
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
    "[nvl-t872] Leyyo: with @UploadStorage('temp') or { spillBytes } the 64 MiB go to a temp file as they arrive and the buffers stay small",
    async () => {
      for (const path of ['/videos/temp', '/videos/spill']) {
        const before = await buffersOf(app);
        const upload = form(path);
        await upload.sendTo(56 * MIB);
        const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 48 * MIB);
        assert.ok(partial !== undefined && partial.size >= 48 * MIB, JSON.stringify(partial));
        const grew = await growthWhen(app, before, (g) => g < 16 * MIB);
        assert.ok(grew < 16 * MIB, `${path}: buffers grew by ${String(grew)}`);
        assert.deepEqual(await filesOf(dir.videos), []);
        await upload.sendTo();
        const answer = await upload.answer();
        assert.equal(answer.status, 201, path);
        const receipt = answer.body as Receipt;
        assert.deepEqual(
          { size: receipt.size, isOnDisk: receipt.isOnDisk },
          { size: VIDEO_BYTES, isOnDisk: true },
        );
        assert.equal(await hashOfFile(join(dir.videos, receipt.storedName)), hash);
        assert.deepEqual(await tempLeft(), []);
        await dir.empty();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t873] Leyyo: a chunked upload (tus) of 64 MiB goes into the bucket part by part; the buffers do not grow with what was sent, six chunks take less than a second of processor time and the process grows by less than 128 MiB',
    async () => {
      const known = await filesOf(dir.objects);
      const before = await buffersOf(app);
      const upload = tus();
      const created = await upload.create();
      assert.equal(created.status, 201);
      assert.equal(created.headers?.['tus-resumable'], '1.0.0');
      assert.equal(created.headers['tus-max-size'], String(2 * 1024 * MIB));
      assert.match(created.headers.location ?? '', /^\/videos\/chunked\/[\w-]{32}$/);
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
      // What was sent is on disk already, as parts of 5 MiB of the bucket's multipart upload.
      const parts = await partsNow();
      const onDisk = parts.reduce((sum, p) => sum + p.size, 0);
      assert.ok(onDisk >= 40 * MIB, `parts hold ${String(onDisk)}`);
      assert.deepEqual(await newObjects(known), []);
      // The last chunk answers what the handler returns.
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      const receipt = last.body as Receipt;
      assert.deepEqual(
        { size: receipt.size, type: receipt.type, title: receipt.title },
        { size: VIDEO_BYTES, type: 'video/mp4', title: 'Test ride' },
      );
      const objects = await newObjects(known);
      assert.deepEqual(
        objects.map((o) => o.size),
        [VIDEO_BYTES],
      );
      assert.equal(await hashOfFile(join(dir.objects, objects[0]?.name ?? '')), hash);
      assert.deepEqual(await partsNow(), []);
      // Fixed in `@leyyo/server` 2.0.79: a chunk is no longer copied byte by byte into an object
      // (about 1.9 s of processor time a chunk before). The 48 MiB of the six chunks take less than
      // ten times the processor time of a form of 64 MiB on the temp storage, the yardstick of
      // nvl-t881, and less than 1 s in all: 574 ms to 643 ms here, about 11 s before.
      const whole = await costOf(app, () => postForm(app, '/videos/temp', video));
      assert.ok(
        chunks.cpuMs < 10 * Math.max(whole.cpuMs, 20),
        `chunks ${String(chunks.cpuMs)} ms, form ${String(whole.cpuMs)} ms`,
      );
      assert.ok(chunks.cpuMs < 1_000, `the six chunks took ${String(chunks.cpuMs)} ms`);
      // Fixed in `@leyyo/core` 2.0.170: the input check no longer walks the bytes of a chunk as the
      // values of an object (an array of 8 388 608 numbers a chunk, about 64 MiB of heap). The
      // process was 253 MiB to 330 MiB larger after one of the six chunks, and 58 MiB to 114 MiB
      // with that fix. Since `@leyyo/server` 2.0.82 a binary body is the bytes read, with no second
      // copy of a chunk: 53 MiB to 57 MiB in six runs, and the bound is the one of tus (nvl-t881
      // asserts less than 128 MiB, and saw 14 MiB to 43 MiB in the same runs).
      assert.ok(chunks.rssBytes < 128 * MIB, `the process grew by ${String(chunks.rssBytes)}`);
      // Finding: the content class of the package's README is warned about on its first use.
      const output = await app.outputMatching(/undeclared input fields were dropped/);
      const dropped = logLines(output, 'warn').filter((l) =>
        l.includes('leyyo.core.dto.input.dropped'),
      );
      assert.ok(
        dropped.some((l) => l.includes('"keys":["name"]')),
        dropped.join('\n'),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t874] Leyyo: 64 MiB against a limit of 16 MiB: a form gets its 413 while the client still sends, every time, and the connection is kept for a client that sends the rest and cut 5 s after the answer for one that goes on slowly; a chunked upload is refused before its first byte',
    async () => {
      // Since @leyyo/server 2.0.93 the 413 goes out once 8 MiB past the limit were read, and the
      // rest of the form is read and dropped for at most `BODY_LINGER_MS` (5 s): no try gets a
      // reset in place of the answer (2.0.91 and 2.0.92 closed at once, and a try in five did).
      const agent = new Agent({ keepAlive: true, maxSockets: 1 });
      try {
        for (let attempt = 0; attempt < 5; attempt++) {
          const upload = form('/videos/clip', video, agent);
          const sending = upload.sendTo();
          const answer = await upload.answer();
          assert.equal(answer.error, undefined, `try ${String(attempt)}`);
          assert.equal(answer.status, 413);
          const refusal = answer.body as Refusal;
          assert.equal(refusal.name, 'leyyo.http.UploadTooLargeError');
          assert.equal(refusal.message, 'The file of video is larger than 16777216 bytes');
          // The server answers once it read 8 MiB past the limit. How far this client got by then
          // says nothing on loopback: writing as fast as the socket takes, it has often written
          // all 64 MiB before it reads the answer (7 tries of 20 by hand; the paced client below
          // shows the answer comes while the form is still on its way).
          const sent = answer.sentWhenAnswered ?? 0;
          assert.ok(sent >= 16 * MIB && sent <= VIDEO_BYTES, `answered at ${String(sent)}`);
          assert.equal(answer.headers?.connection, 'keep-alive');
          // The client sends the other half of the video after its answer, and the server takes
          // all of it: the next request of the client is answered over the same connection (the
          // agent has one, and the port of the client's end is the same).
          await sending;
          assert.equal(upload.sent, VIDEO_BYTES);
          assert.ok(upload.localPort > 0);
          assert.deepEqual(await getThrough(agent, app, '/probe/memory'), {
            status: 200,
            localPort: upload.localPort,
          });
        }
      } finally {
        agent.destroy();
      }
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await filesOf(dir.videos), []);

      // A client that waits a millisecond after every write, as a network makes it: the 413 is
      // there while more than a quarter of the form is still to be sent, in every try.
      for (let attempt = 0; attempt < 5; attempt++) {
        const paced = form('/videos/clip', video);
        const sending = paced.sendTo(VIDEO_BYTES, 1);
        const answer = await paced.answer();
        assert.equal(answer.error, undefined, `paced try ${String(attempt)}`);
        assert.equal(answer.status, 413);
        const sent = answer.sentWhenAnswered ?? 0;
        assert.ok(sent >= 16 * MIB && sent < 48 * MIB, `paced, answered at ${String(sent)}`);
        await sending;
        assert.equal(paced.sent, VIDEO_BYTES);
      }
      assert.deepEqual(await tempLeft(), []);

      // A client that keeps writing slowly after the answer (64 KiB every 100 ms) cannot keep the
      // server reading: its connection is cut 5 s after the 413 (5.0 s by hand), far from the end.
      const slow = form('/videos/clip');
      await slow.sendTo(32 * MIB);
      const early = await slow.answer();
      assert.equal(early.status, 413);
      assert.equal(early.headers?.connection, 'keep-alive');
      const cutAfterMs = await slow.trickle(64 * 1024, 100);
      assert.ok(cutAfterMs >= 4_000 && cutAfterMs < 8_000, `cut after ${String(cutAfterMs)} ms`);
      assert.ok(slow.sent < 40 * MIB, `sent ${String(slow.sent)}`);
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await filesOf(dir.videos), []);

      const clip = new TusUpload(app, '/videos/clip-chunked', video);
      const created = await clip.create();
      assert.equal(created.status, 413);
      assert.equal((created.body as Refusal).name, 'leyyo.file.chunked.ChunkedUploadTooLargeError');
      assert.equal((created.body as Refusal).message, 'An upload may have at most 16777216 bytes');
      assert.equal(created.headers?.['tus-max-size'], '16777216');
      assert.deepEqual(await partsNow(), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t875] Leyyo: a form cut at 60 % leaves no temp file, and nothing to go on with: the client sends the video again from its first byte',
    async () => {
      const upload = form('/videos/temp');
      await upload.sendTo(Math.floor(VIDEO_BYTES * 0.6));
      const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 32 * MIB);
      assert.ok(partial !== undefined && partial.size >= 32 * MIB, JSON.stringify(partial));
      upload.leave();
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await filesOf(dir.videos), []);
      const again = await postForm(app, '/videos/temp', video);
      assert.equal(again.status, 201);
      assert.equal(await hashOfFile(join(dir.videos, (again.body as Receipt).storedName)), hash);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t876] Leyyo: a chunked upload cut at 60 % goes on from the byte of the cut, which the first HEAD after it answers; one left alone keeps its part for 24 hours, a terminated one leaves none behind',
    async () => {
      // 48 MiB: 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const known = await filesOf(dir.objects);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      // 24 MiB are in; the fourth chunk is cut after 4.8 MiB, at 60 % of the video.
      await upload.cutAfter(cutAt - 3 * CHUNK_BYTES);
      // One `HEAD`, right after the cut: it waits for the chunk of its upload that is being
      // written (`@leyyo/file-chunked` 0.2.14) and answers the offset of the cut byte, in 6 ms to
      // 11 ms here. Before, a `HEAD` in the same instant still answered the offset before the
      // chunk for 10 ms to 20 ms, and the client had to ask until it moved.
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      // What arrived of the cut chunk is kept (`@leyyo/server` 2.0.79 with `@leyyo/file-chunked`
      // 0.2.13; dropped whole before): the upload stands at the byte of the cut, and the client
      // sends only the rest.
      assert.equal(upload.offset, cutAt);
      // Of the 28.8 MiB, five parts of 5 MiB are in the bucket's folder; only the 3.8 MiB that are
      // not in a part yet wait in the chunk store, as a chunk of their own that starts at the end of
      // the fifth part (25 MiB). Since `@leyyo/file-chunked` 0.2.33 with
      // `@leyyo/file-chunked-files` 0.1.11 a part a chunk fills goes to the bucket without passing
      // the chunk store (file-236): the file of the cut chunk, 4.8 MiB from 24 MiB, is gone.
      // Up to 0.2.30 the whole cut chunk waited there (`25165824.chunk`, 4.8 MiB) until the next
      // part was cut from it.
      const waiting = await filesWhen(
        dir.chunks,
        (files) =>
          files
            .filter((f) => !f.name.endsWith('upload.json'))
            .map((f) => f.name.split('/').pop())
            .join() === `${String(25 * MIB)}.chunk`,
      );
      assert.deepEqual(
        (await partsNow()).filter((p) => !p.name.endsWith('.json')).map((p) => p.size),
        [5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB],
      );
      assert.deepEqual(
        waiting
          .filter((f) => f.name.endsWith('.chunk'))
          .map((f) => ({ name: f.name.split('/').pop(), size: f.size })),
        [{ name: `${String(25 * MIB)}.chunk`, size: cutAt - 25 * MIB }],
      );
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      const objects = await newObjects(known);
      assert.equal(objects.length, 1);
      assert.equal(await hashOfFile(join(dir.objects, objects[0]?.name ?? '')), ride.hash());

      const dropped = tus(ride);
      await dropped.create();
      await dropped.sendTo(CHUNK_BYTES);
      // An upload the client leaves stays open with what it sent: one part of 5 MiB and the
      // record of its multipart upload in the bucket's folder, until the upload expires 24 hours
      // after its last chunk (`expiresInMs`), or the client terminates it.
      const left = await partsNow();
      assert.deepEqual(
        left.filter((p) => !p.name.endsWith('.json')).map((p) => p.size),
        [5 * MIB],
      );
      assert.equal(left.filter((p) => p.name.endsWith('.json')).length, 1);
      // Its record and the 3 MiB past the part, which wait for the next part, are files of the
      // chunk store; since `@leyyo/file-chunked` 0.2.33 (file-236) the part went to the bucket
      // without passing the store, so they start at 5 MiB (up to 0.2.30 the whole first chunk
      // waited, `0.chunk`).
      const droppedId = dropped.location.split('/').pop() ?? '';
      const stateOf = async (id: string): Promise<string[]> =>
        (await filesOf(join(dir.chunks, id))).map((f) => f.name);
      assert.deepEqual(await stateOf(droppedId), [`${String(5 * MIB)}.chunk`, 'upload.json']);
      const standing = await dropped.resume();
      assert.equal(standing.status, 200);
      assert.equal(dropped.offset, CHUNK_BYTES);
      const expiresInMs = Date.parse(String(standing.headers?.['upload-expires'])) - Date.now();
      assert.ok(
        expiresInMs > DAY_MS - 600_000 && expiresInMs <= DAY_MS,
        `expires in ${String(expiresInMs)} ms`,
      );
      assert.equal((await dropped.terminate()).status, 204);
      assert.deepEqual(await partsNow(), []);
      assert.deepEqual(await stateOf(droppedId), []);
      assert.equal((await dropped.resume()).status, 404);
      assert.equal((await newObjects(known)).length, 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t877] Leyyo: three videos at once are all kept whole, 64 MiB each on the temp storage and 16 MiB each in chunks, with buffers far below their sum; no chunk is answered 5xx',
    async () => {
      const before = await buffersOf(app);
      let answers: { status?: number; body?: unknown }[] = [];
      const formPeak = await peakGrowthDuring(app, before, async () => {
        answers = await Promise.all([1, 2, 3].map(() => postForm(app, '/videos/temp', video)));
      });
      assert.deepEqual(
        answers.map((a) => a.status),
        [201, 201, 201],
      );
      for (const answer of answers) {
        assert.equal(await hashOfFile(join(dir.videos, (answer.body as Receipt).storedName)), hash);
      }
      assert.ok(formPeak < 96 * MIB, `forms: buffers grew by ${String(formPeak)}`);
      assert.deepEqual(await tempLeft(), []);

      // The same 16 MiB each as on the NestJS side (nvl-t885).
      const clip = new Video(2 * CHUNK_BYTES);
      const known = await filesOf(dir.objects);
      const uploads = [tus(clip), tus(clip), tus(clip)];
      await Promise.all(uploads.map((u) => u.create()));
      // The client goes on after a 5xx as a tus client does: `HEAD`, then `PATCH` from there.
      await Promise.all(uploads.map((u) => u.finish()));
      // Fixed in `@leyyo/bucket-fs` 2.0.29 (and by what a chunk costs now, nvl-t873): on a busy
      // machine the last chunk of one or two of the three answered 504 before, because the time
      // limit of the folder bucket counted the time other chunks held the thread. None does now.
      assert.deepEqual(
        uploads.map((u) => u.retried.map((r) => r.answer.status)),
        [[], [], []],
      );
      assert.equal(
        logLines(app.output, 'error').filter((l) => l.includes('"status":504')).length,
        0,
      );
      assert.equal(app.output.includes('leyyo.bucket.BucketTimeoutError'), false);
      assert.deepEqual(
        uploads.map((u) => u.last.status),
        [200, 200, 200],
      );
      const objects = await newObjects(known);
      assert.equal(objects.length, 3);
      for (const object of objects) {
        assert.equal(await hashOfFile(join(dir.objects, object.name)), clip.hash());
      }
      assert.deepEqual(await partsNow(), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t878] Leyyo: a program sent as image/png is refused as a content mismatch by every form route and by the chunked upload, and so is an MP4 declared as a PNG; a declared type outside the list keeps its own error',
    async () => {
      const exe = new Video(2 * MIB, EXE_HEAD);
      // `@Upload({ types })` reads the first bytes of the file once the application imports
      // `@leyyo/file-probe` (`@leyyo/server` 2.0.79; the declared type alone before, when every
      // one of these routes kept the program): on the memory storage, in a temp file and past
      // `spillBytes` alike, with no line of the sample for it.
      for (const path of ['/videos/memory', '/videos/temp', '/videos/spill']) {
        const refused = await postForm(app, path, exe, PNG);
        assert.equal(refused.status, 422, path);
        const refusal = refused.body as Refusal;
        assert.equal(refusal.name, 'leyyo.http.UploadContentMismatchError', path);
        assert.equal(
          refusal.message,
          'The content of the file of video is application/x-msdownload, not image/png',
        );
        assert.deepEqual(refusal.params, {
          field: 'video',
          declared: 'image/png',
          detected: 'application/x-msdownload',
        });
        // An MP4 declared as a PNG is a type of the list, and still not what it says: the same
        // error, which names both types (`@leyyo/server` 2.0.80; refused under the message of a
        // type outside the list before).
        const mislabeled = await postForm(app, path, new Video(2 * MIB), PNG);
        assert.equal(mislabeled.status, 422, path);
        assert.equal(
          (mislabeled.body as Refusal).name,
          'leyyo.http.UploadContentMismatchError',
          path,
        );
        assert.equal(
          (mislabeled.body as Refusal).message,
          'The content of the file of video is video/mp4, not image/png',
        );
        assert.deepEqual((mislabeled.body as Refusal).params, {
          field: 'video',
          declared: 'image/png',
          detected: 'video/mp4',
        });
        // A declared type the field does not take keeps its own error.
        const text = await postForm(app, path, exe, { filename: 'notes.txt', type: 'text/plain' });
        assert.equal(text.status, 422, path);
        assert.equal((text.body as Refusal).name, 'leyyo.http.UploadTypeError', path);
        assert.equal(
          (text.body as Refusal).message,
          'The file of video must be one of video/mp4, image/png',
        );
        assert.deepEqual((text.body as Refusal).params, {
          field: 'video',
          types: 'video/mp4, image/png',
        });
        // What it says it is, is kept.
        const kept = await postForm(app, path, new Video(2 * MIB));
        assert.equal(kept.status, 201, path);
        assert.equal((kept.body as Receipt).type, 'video/mp4');
      }
      assert.equal((await filesOf(dir.videos)).length, 3);
      assert.deepEqual(await tempLeft(), []);
      // The chunked upload checks the content by itself (`rules.content` and the stored type).
      const known = await filesOf(dir.objects);
      const upload = tus(exe, PNG);
      assert.equal((await upload.create()).status, 201);
      const last = await upload.sendTo();
      assert.equal(last.status, 422);
      assert.equal((last.body as Refusal).name, 'leyyo.file.probe.FileTypeMismatchError');
      assert.equal(
        (last.body as Refusal).message,
        'The content of the file is application/x-msdownload, not image/png',
      );
      assert.deepEqual(await newObjects(known), []);
      assert.deepEqual(await partsNow(), []);
      assert.equal((await upload.resume()).status, 404);
      const mislabeled = tus(new Video(2 * MIB), PNG);
      assert.equal((await mislabeled.create()).status, 201);
      const wrong = await mislabeled.sendTo();
      assert.equal(wrong.status, 422);
      assert.equal(
        (wrong.body as Refusal).message,
        'The content of the file is video/mp4, not image/png',
      );
      assert.deepEqual(await newObjects(known), []);
      assert.deepEqual(await partsNow(), []);
      // A type the route does not take is refused at the creation, before a byte is sent.
      const text = tus(exe, { filename: 'notes.txt', type: 'text/plain' });
      const refused = await text.create();
      assert.equal(refused.status, 422);
      assert.equal(
        (refused.body as Refusal).items?.[0]?.message,
        'Must be one of the media types video/mp4, image/png',
      );
    },
    TEST_TIMEOUT_MS,
  );

  // The two scenarios below stop the application and start it again on the same folders: they are
  // the last ones, so every scenario above runs in the process `beforeAll` started.
  test(
    '[nvl-t983] Leyyo: a chunked upload goes on after the process was stopped (SIGTERM) and started again on the same folders: HEAD answers the 24 MiB it had, the client sends the rest and the object is the video byte for byte',
    async () => {
      const ride = new Video(48 * MIB);
      const known = await filesOf(dir.objects);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      // Of the 24 MiB, four parts of 5 MiB are in the bucket's folder; the last 4 MiB wait in the
      // chunk store, next to the record, as a chunk of their own from 20 MiB. Up to
      // `@leyyo/file-chunked` 0.2.30 the whole third chunk waited there (`16777216.chunk`, 8 MiB);
      // since 0.2.33 a part goes to the bucket without passing the store (file-236).
      const waiting = [
        { name: `${String(20 * MIB)}.chunk`, size: 4 * MIB },
        { name: 'upload.json' },
      ];
      const stateOf = async (): Promise<{ name: string; size?: number }[]> =>
        (await filesOf(join(dir.chunks, id))).map((f) =>
          f.name === 'upload.json' ? { name: f.name } : f,
        );
      const partSizes = async (): Promise<number[]> =>
        (await partsNow()).filter((p) => !p.name.endsWith('.json')).map((p) => p.size);
      assert.deepEqual(await stateOf(), waiting);
      assert.deepEqual(await partSizes(), [5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB]);
      // SIGTERM, as Kubernetes stops a pod: the lifecycle runs its stop hooks and the process
      // ends by itself, with the exit code 0.
      const stopping = app;
      stopping.signal('SIGTERM');
      assert.deepEqual(await stopping.exited(), { code: 0, signal: null });
      const stopped = logLines(stopping.output, 'info');
      assert.ok(
        stopped.some((l) => l.includes('"message":"shutting down"') && l.includes('SIGTERM')),
        stopping.output.slice(-600),
      );
      assert.ok(
        stopped.some(
          (l) => l.includes('"message":"application stopped"') && l.includes('"failed":0'),
        ),
        stopping.output.slice(-600),
      );
      // The stop changed nothing on disk: the upload is what its two folders hold.
      assert.deepEqual(await stateOf(), waiting);
      assert.deepEqual(await partSizes(), [5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB]);
      // A new process on the same folders, at another port: it knows the upload from the files.
      app = await dir.start('leyyo');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      assert.equal(upload.offset, 3 * CHUNK_BYTES);
      // The expiry of the upload is the one its last chunk set, not one of the new process.
      const expiresInMs = Date.parse(String(head.headers['upload-expires'])) - Date.now();
      assert.ok(
        expiresInMs > DAY_MS - 600_000 && expiresInMs <= DAY_MS,
        `expires in ${String(expiresInMs)} ms`,
      );
      // The client sends the other 24 MiB; the new process cuts the 4 MiB that waited and the new
      // chunks into parts and makes the object of all ten.
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      const objects = await newObjects(known);
      assert.deepEqual(
        objects.map((o) => o.size),
        [ride.size],
      );
      assert.equal(await hashOfFile(join(dir.objects, objects[0]?.name ?? '')), ride.hash());
      assert.deepEqual(await partsNow(), []);
      assert.deepEqual(await stateOf(), [{ name: 'upload.json' }]);
      assert.deepEqual(logLines(app.output, 'error'), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t984] Leyyo: killed (SIGKILL) in the middle of a chunk, a chunked upload goes on from the end of its last whole part: of the 4.8 MiB of the open chunk the 1 MiB that filled the fifth part is in the bucket, the 3.8 MiB gathered in memory for the sixth are lost and sent again, and the object is the video byte for byte',
    async () => {
      // The same 48 MiB and the same byte as the cut of nvl-t876: 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const known = await filesOf(dir.objects);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      const id = upload.location.split('/').pop() ?? '';
      const stateOf = async (): Promise<string[]> =>
        (await filesOf(join(dir.chunks, id))).map((f) => f.name);
      // 24 MiB are in; the fourth chunk stands at 4.8 MiB with its connection open when the
      // process is killed: no stop hook runs, nothing is flushed.
      await upload.stallAfter(cutAt - 3 * CHUNK_BYTES);
      const killed = app;
      killed.signal('SIGKILL');
      assert.deepEqual(await killed.exited(), { code: null, signal: 'SIGKILL' });
      // Since `@leyyo/file-chunked` 0.2.33 with `@leyyo/file-chunked-files` 0.1.11 the parts a
      // chunk fills go to the bucket without passing the chunk store (file-236): the 4 MiB that
      // waited from 20 MiB and the first 1 MiB of the open chunk made the fifth part, which is in
      // the bucket with the offset at 25 MiB. The 3.8 MiB past it gather in memory for the sixth
      // part; the store writes them as they arrive only once they gathered for a second
      // (`GATHER_MS` of the uploader), and the kill came 200 ms after them, so nothing of them is on
      // disk. The README of `@leyyo/file-chunked-files` says so: a kill loses the part being
      // gathered, at most a second of what the client sent. From `@leyyo/file-chunked` 0.2.21
      // to 0.2.30 the open chunk was written as it arrived (`25165824.open`) and the kill lost
      // nothing; up to 0.2.20 the server held the chunk in memory and the kill lost all 4.8 MiB.
      assert.deepEqual(await stateOf(), ['upload.json']);
      assert.deepEqual(
        (await partsNow()).filter((p) => !p.name.endsWith('.json')).map((p) => p.size),
        [5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB, 5 * MIB],
      );
      app = await dir.start('leyyo');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      // The upload stands at the end of the fifth part, 3.8 MiB before the byte the kill stopped
      // at; tus stands at that byte (nvl-t986). The client sends those 3.8 MiB again.
      assert.equal(upload.offset, 25 * MIB);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      const objects = await newObjects(known);
      assert.deepEqual(
        objects.map((o) => o.size),
        [ride.size],
      );
      assert.equal(await hashOfFile(join(dir.objects, objects[0]?.name ?? '')), ride.hash());
      assert.deepEqual(await partsNow(), []);
      assert.deepEqual(await stateOf(), ['upload.json']);
      assert.deepEqual(logLines(app.output, 'error'), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t994] Leyyo: stopped (SIGTERM) in the middle of a chunk, the process waits for the open chunk until the drain time of its server (9 s of the 10 s default), exits with 0 and keeps the 4.8 MiB that arrived; the upload goes on from that byte',
    async () => {
      // The same 48 MiB and the same byte as the kill of nvl-t984: 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const cutAt = Math.floor(ride.size * 0.6);
      const known = await filesOf(dir.objects);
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
      // The drain of the server ends a tenth of `drainTimeoutMs` before it; the open chunk is cut
      // there and the stop hooks run.
      assert.deepEqual(stop.ended, { code: 0, signal: null });
      assert.ok(
        stop.tookMs > 8_000 && stop.tookMs < 12_000,
        `stopped in ${String(stop.tookMs)} ms`,
      );
      const lines = logLines(stopping.output, 'info');
      assert.ok(
        lines.some(
          (l) => l.includes('"message":"application stopped"') && l.includes('"failed":0'),
        ),
        stopping.output.slice(-600),
      );
      // As after a cut (nvl-t876): the fifth part (20 to 25 MiB) is in the bucket's folder, and the
      // 3.8 MiB of the open chunk past it are a chunk of their own (since `@leyyo/file-chunked`
      // 0.2.33, file-236; up to 0.2.30 the 4.8 MiB of the open chunk were, `25165824.chunk`).
      assert.deepEqual(
        (await filesOf(join(dir.chunks, id))).map((f) =>
          f.name === 'upload.json' ? { name: f.name } : f,
        ),
        [{ name: `${String(25 * MIB)}.chunk`, size: cutAt - 25 * MIB }, { name: 'upload.json' }],
      );
      app = await dir.start('leyyo');
      upload.moveTo(app);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(upload.offset, cutAt);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
      assert.equal((last.body as Receipt).size, ride.size);
      const objects = await newObjects(known);
      assert.deepEqual(
        objects.map((o) => o.size),
        [ride.size],
      );
      assert.equal(await hashOfFile(join(dir.objects, objects[0]?.name ?? '')), ride.hash());
      assert.deepEqual(logLines(app.output, 'error'), []);
    },
    TEST_TIMEOUT_MS,
  );
});
