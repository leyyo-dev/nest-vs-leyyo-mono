// Leyyo: a video of 64 MiB sent as one multipart form or in chunks (tus); where its bytes are
// while it arrives, what a size limit, a cut connection and three uploads at once do, and whether
// the content is checked against the declared type.
import { strict as assert } from 'node:assert';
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
  type Kept,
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
  const form = (path: string, content = video): FormUpload => {
    const upload = new FormUpload(app, path, content);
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
    '[nvl-t871] Leyyo: by default a 64 MiB video is in memory while it arrives, and the handler writes it whole',
    async () => {
      const before = await buffersOf(app);
      const upload = form('/videos/memory');
      await upload.sendTo(56 * MIB);
      const grew = await growthWhen(app, before, (g) => g >= 48 * MIB);
      assert.ok(grew >= 48 * MIB, `buffers grew by ${String(grew)}`);
      assert.deepEqual(await filesOf(dir.temp), []);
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
    '[nvl-t873] Leyyo: a chunked upload (tus) of 64 MiB goes into the bucket part by part; the buffers do not grow with what was sent, the processor time and the process do',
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
      // Finding: every chunk costs the server processor time and memory outside the buffers. The
      // 48 MiB of the six chunks take more than ten times the processor time of a form of 64 MiB
      // on the temp storage, and the process is more than 128 MiB larger after one of them.
      const whole = await costOf(app, () => postForm(app, '/videos/temp', video));
      assert.ok(
        chunks.cpuMs > 10 * whole.cpuMs,
        `chunks ${String(chunks.cpuMs)} ms, form ${String(whole.cpuMs)} ms`,
      );
      assert.ok(chunks.rssBytes > 128 * MIB, `the process grew by ${String(chunks.rssBytes)}`);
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
    '[nvl-t874] Leyyo: 64 MiB against a limit of 16 MiB: a form is refused while the client still sends, a chunked upload before its first byte',
    async () => {
      const upload = form('/videos/clip');
      void upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 413);
      const refusal = answer.body as Refusal;
      assert.equal(refusal.name, 'leyyo.http.UploadTooLargeError');
      assert.equal(refusal.message, 'The file of video is larger than 16777216 bytes');
      // The server reads 8 MiB past the limit; the rest is what the socket held.
      const sent = answer.sentWhenAnswered ?? 0;
      assert.ok(sent >= 16 * MIB && sent < 48 * MIB, `answered at ${String(sent)}`);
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
    '[nvl-t876] Leyyo: a chunked upload cut at 60 % goes on from its last whole chunk; one left alone keeps its part for 24 hours, a terminated one leaves none behind',
    async () => {
      // 48 MiB here, since every chunk costs the server seconds (nvl-t873): 60 % are 28.8 MiB.
      const ride = new Video(48 * MIB);
      const known = await filesOf(dir.objects);
      const upload = tus(ride);
      await upload.create();
      await upload.sendTo(3 * CHUNK_BYTES);
      // 24 MiB are in; the fourth chunk is cut after 4.8 MiB, at 60 % of the video.
      await upload.cutAfter(Math.floor(ride.size * 0.6) - 3 * CHUNK_BYTES);
      const head = await upload.resume();
      assert.equal(head.status, 200);
      assert.equal(head.headers?.['upload-length'], String(ride.size));
      // The cut chunk is dropped whole: the upload stands where its last whole chunk ended.
      assert.equal(upload.offset, 3 * CHUNK_BYTES);
      const last = await upload.sendTo();
      assert.equal(last.status, 200);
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
      assert.equal((await dropped.resume()).status, 404);
      assert.equal((await newObjects(known)).length, 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t877] Leyyo: three videos at once are all kept whole, 64 MiB each on the temp storage and 16 MiB each in chunks, with buffers far below their sum; a last chunk answered 504 by the time limit of the bucket is finished by a HEAD and an empty PATCH',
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

      // 16 MiB each in chunks, since every chunk costs the server seconds (nvl-t873).
      const clip = new Video(2 * CHUNK_BYTES);
      const known = await filesOf(dir.objects);
      const uploads = [tus(clip), tus(clip), tus(clip)];
      await Promise.all(uploads.map((u) => u.create()));
      // The client goes on after a 5xx as a tus client does: `HEAD`, then `PATCH` from there.
      await Promise.all(uploads.map((u) => u.finish()));
      // Finding: on a machine that is busy the last chunk of one or two of the three answers 504.
      // While the chunks of the other uploads hold the one thread (nvl-t873), a write of the
      // folder bucket passes its own time limit (`requestTimeoutMs`, 5 s by default,
      // `BUCKET_FS_VIDEOS_REQUEST_TIMEOUT_MS` here), the completion fails and the answer is the
      // hidden form of `leyyo.bucket.BucketTimeoutError`. The chunk was taken all the same: the
      // upload stands at its length, with no object yet, and an empty `PATCH` there completes it.
      // How often it happens is the machine's; what it looks like when it does is asserted.
      const retried = uploads.flatMap((u) => u.retried);
      for (const { answer, stoodAt } of retried) {
        assert.equal(answer.status, 504);
        const refusal = answer.body as Refusal;
        assert.equal(refusal.name, 'leyyo.core.GatewayTimeoutError');
        assert.equal(refusal.message, 'Gateway timeout');
        assert.equal(stoodAt, clip.size);
      }
      if (retried.length > 0) {
        const output = await app.outputMatching(/The request took more than 5000 ms/);
        const failed = logLines(output, 'error').filter((l) => l.includes('"status":504'));
        assert.ok(
          failed.some(
            (l) =>
              l.includes('"name":"leyyo.bucket.BucketTimeoutError"') &&
              l.includes('Bucket videos did not finish the request in time (multipart)') &&
              l.includes('The request took more than 5000 ms'),
          ),
          failed.join('\n'),
        );
      }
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
    '[nvl-t878] Leyyo: a program sent as image/png is kept by the plain form routes, refused by a route that probes the content and by the chunked upload',
    async () => {
      const exe = new Video(2 * MIB, EXE_HEAD);
      // `@Upload({ types })` reads the declared type (nvl-t807 of the upload topic).
      for (const path of ['/videos/memory', '/videos/temp', '/videos/spill']) {
        const kept = await postForm(app, path, exe, PNG);
        assert.equal(kept.status, 201, path);
        assert.equal((kept.body as Receipt).type, 'image/png');
      }
      assert.equal((await filesOf(dir.videos)).length, 3);
      // The handler that reads the magic bytes of the temp file (`@leyyo/file-probe`).
      const probed = await postForm(app, '/videos/checked', exe, PNG);
      assert.equal(probed.status, 422);
      assert.equal((probed.body as Refusal).name, 'leyyo.core.ValidationError');
      assert.equal(
        (probed.body as Refusal).items?.[0]?.message,
        'Must be one of the media types video/mp4, image/png',
      );
      assert.equal((await filesOf(dir.videos)).length, 3);
      assert.deepEqual(await tempLeft(), []);
      // An MP4 declared as a PNG is a type of the list, and still not what it says.
      const mislabeled = await postForm(app, '/videos/checked', new Video(2 * MIB), PNG);
      assert.equal(mislabeled.status, 422);
      assert.equal(
        (mislabeled.body as Refusal).message,
        'The content of the file is video/mp4, not image/png',
      );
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
});
