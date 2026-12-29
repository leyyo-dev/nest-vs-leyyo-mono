// Leyyo: a photo uploaded as a multipart form; where its bytes are while the request runs, what
// refuses it and what is left afterwards.
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { Agent } from 'node:http';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/vs-nest-shared/testing';
import {
  buffersOf,
  filesOf,
  filesWhen,
  formOf,
  getThrough,
  growthOf,
  hashOf,
  logLines,
  MIB,
  photoForm,
  pngOf,
  post,
  settledGrowthOf,
  sleep,
  SlowUpload,
  Workdir,
  type Form,
  type Kept,
  type Part,
} from './uploads.ts';

const TEST_TIMEOUT_MS = 60_000;
const TEMP_NAME = /^leyyo-upload-\d+-[\w-]{24}$/;
/** The limit of the shop's forms and the 8 MiB the server reads past it before it answers. */
const DRAINED_BYTES = 40 * MIB;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The answer to an uploaded photo. */
interface Receipt {
  readonly storedName: string;
  readonly clientName: string;
  readonly size: number;
  readonly isOnDisk: boolean;
  readonly caption: string;
  readonly position: number;
}

/** The public form of an error of Leyyo, the parts the scenarios read. */
interface Refusal {
  readonly name: string;
  readonly message: string;
  readonly params?: object;
  readonly items?: { readonly name: string; readonly message: string }[];
}

const png = (name: string, content: Buffer): Part => ({
  name,
  filename: 'bike.png',
  type: 'image/png',
  content,
});
const POSITION: Part = { name: 'position', value: '3' };
const FIELDS: Part[] = [{ name: 'caption', value: 'Blue gravel bike' }, POSITION];

describe('Leyyo: a file upload', () => {
  let dir: Workdir;
  let app: ShopApp;
  let photos: string;
  const open: SlowUpload[] = [];

  /** The names in the photo folder now. */
  const photoNames = async (): Promise<string[]> => (await filesOf(photos)).map((f) => f.name);
  /** The temp folder once it is empty, or what it still holds after 3 s. */
  const tempLeft = (): Promise<Kept[]> => filesWhen(dir.temp, (files) => files.length === 0);

  /** A client that sends in parts; it is gone when its test ends, however it ends. */
  const slow = (path: string, form: Form, agent?: Agent): SlowUpload => {
    const upload = new SlowUpload(app, path, form, agent);
    open.push(upload);
    return upload;
  };

  beforeAll(async () => {
    dir = await Workdir.make();
    photos = dir.photos('leyyo');
    app = await dir.start('leyyo');
  });

  afterEach(() => {
    for (const upload of open.splice(0)) {
      upload.leave();
    }
  });

  afterAll(async () => {
    await app.stop();
    await dir.remove();
  });

  test(
    '[nvl-t802] Leyyo: by default the file of a running upload is in memory, no file on disk until the handler writes it',
    async () => {
      const content = pngOf(28 * MIB);
      const before = await buffersOf(app);
      const upload = slow('/photos/memory', photoForm(content));
      await upload.sendTo(24 * MIB);
      const grew = await growthOf(app, before, 20 * MIB);
      assert.ok(grew >= 20 * MIB, `buffers grew by ${String(grew)}`);
      assert.deepEqual(await filesOf(dir.temp), []);
      assert.deepEqual(await filesOf(photos), []);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.equal(receipt.isOnDisk, false);
      assert.match(receipt.storedName, UUID);
      assert.equal(hashOf(await readFile(join(photos, receipt.storedName))), hashOf(content));
      assert.deepEqual(await filesOf(photos), [
        { name: receipt.storedName, size: 28 * MIB, mode: 0o600 },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t803] Leyyo: with @UploadStorage('temp') the bytes go to a temp file as they arrive, and the handler moves it",
    async () => {
      const content = pngOf(28 * MIB);
      const known = await photoNames();
      const before = await buffersOf(app);
      const upload = slow('/photos/disk', photoForm(content));
      await upload.sendTo(24 * MIB);
      const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 20 * MIB);
      assert.ok(partial !== undefined && partial.size >= 20 * MIB, JSON.stringify(partial));
      // A name of the server's own and a file only the process reads.
      assert.match(partial.name, TEMP_NAME);
      assert.equal(partial.mode, 0o600);
      const grew = await settledGrowthOf(app, before, 8 * MIB);
      assert.ok(grew < 8 * MIB, `buffers grew by ${String(grew)}`);
      // The photo folder gets nothing until the handler moves the file.
      assert.deepEqual(await photoNames(), known);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.equal(receipt.isOnDisk, true);
      assert.match(receipt.storedName, UUID);
      assert.equal(hashOf(await readFile(join(photos, receipt.storedName))), hashOf(content));
      assert.deepEqual(await tempLeft(), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t804] Leyyo: with { spillBytes } a small file stays in memory and a large one goes to a temp file',
    async () => {
      const small = await post(app, '/photos/spill', photoForm(pngOf(100_000)));
      assert.equal(small.status, 201);
      assert.equal((small.body as Receipt).isOnDisk, false);
      const before = await buffersOf(app);
      const upload = slow('/photos/spill', photoForm(pngOf(28 * MIB)));
      await upload.sendTo(24 * MIB);
      const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 20 * MIB);
      assert.ok(partial !== undefined && partial.size >= 20 * MIB, JSON.stringify(partial));
      const grew = await settledGrowthOf(app, before, 8 * MIB);
      assert.ok(grew < 8 * MIB, `buffers grew by ${String(grew)}`);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      assert.equal((answer.body as Receipt).isOnDisk, true);
      assert.deepEqual(await tempLeft(), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t805] Leyyo: a form past uploadLimitBytes is refused on the stream and its temp file goes at once; up to 8 MiB past the limit the 413 comes once the body was read, on a connection that stays; further past it the 413 comes once 8 MiB past the limit were read, every time, and the connection stays for a client that sends the rest and is cut 5 s after the answer for one that goes on slowly',
    async () => {
      const known = await photoNames();
      const tooLarge = {
        name: 'leyyo.http.UploadTooLargeError',
        message: 'The file of photo is larger than 33554432 bytes',
        params: { field: 'photo', maxSizeBytes: 33554432 },
      };
      const cut = ({ name, message, params }: Refusal): object => ({ name, message, params });
      // 36 MiB against 32 MiB: the client stops one MiB past the limit and looks.
      const form = photoForm(pngOf(36 * MIB));
      const upload = slow('/photos/disk', form);
      await upload.sendTo(33 * MIB);
      assert.deepEqual(await tempLeft(), []);
      await sleep(300);
      // No answer yet: the rest of the body is read and dropped first.
      assert.equal(upload.isAnswered, false);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 413);
      assert.deepEqual(cut(answer.body as Refusal), tooLarge);
      assert.equal(answer.sentWhenAnswered, form.body.length);
      // The body was read to its end, so the connection is in order and stays.
      assert.equal(answer.connection, 'keep-alive');
      assert.equal(await upload.closedWithin(500), false);
      // A client that sends the form whole gets the same answer, in memory too.
      for (const route of ['disk', 'memory']) {
        const whole = await post(app, `/photos/${route}`, form);
        assert.equal(whole.status, 413, route);
        assert.deepEqual(cut(whole.body as Refusal), tooLarge, route);
      }
      // A form of 40 MiB to the byte, 8 MiB past the limit (`BODY_DRAIN_LIMIT_BYTES`), is the
      // last one read whole.
      const overhead = photoForm(Buffer.alloc(0)).body.length;
      const last = photoForm(pngOf(DRAINED_BYTES - overhead));
      assert.equal(last.body.length, DRAINED_BYTES);
      for (const route of ['disk', 'memory']) {
        const drained = slow(`/photos/${route}`, last);
        void drained.sendTo();
        const whole = await drained.answer();
        assert.equal(whole.status, 413, route);
        assert.deepEqual(cut(whole.body as Refusal), tooLarge, route);
        assert.equal(whole.sentWhenAnswered, DRAINED_BYTES, route);
        assert.equal(whole.connection, 'keep-alive', route);
        assert.equal(await drained.closedWithin(500), false, route);
      }
      // 48 MiB: more than 8 MiB past the limit. Since `@leyyo/server` 2.0.93 the 413 goes out
      // once the 40 MiB were read, with `Connection: keep-alive`, and the server keeps reading
      // and dropping the rest for at most `BODY_LINGER_MS` (5 s): every client that sends on
      // gets the answer (2.0.91 and 2.0.92 answered `Connection: close` and closed at once, and
      // some clients got a reset in place of the 413). A client at 64 KiB a millisecond, five
      // times over one connection, no try sent again:
      const larger = photoForm(pngOf(48 * MIB));
      const agent = new Agent({ keepAlive: true, maxSockets: 1 });
      try {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const second = slow('/photos/disk', larger, agent);
          const sending = second.sendTo(larger.body.length, 1);
          const early = await second.answer();
          assert.equal(early.error, undefined, `try ${String(attempt)}`);
          assert.equal(early.status, 413);
          assert.deepEqual(cut(early.body as Refusal), tooLarge);
          assert.equal(early.connection, 'keep-alive');
          // The answer came while the client still sent: it was at the 40 MiB the server read,
          // plus what the sockets held.
          const sentAt = early.sentWhenAnswered ?? 0;
          assert.ok(
            sentAt >= DRAINED_BYTES && sentAt < DRAINED_BYTES + 4 * MIB,
            `answered at ${String(sentAt)}`,
          );
          // The temp file went at the limit, not with the end of the request.
          assert.deepEqual(await tempLeft(), []);
          // The client sends its last 8 MiB after the answer and the server takes them: the
          // next request goes over the same connection (the agent has one; the same port).
          await sending;
          assert.equal(second.sent, larger.body.length);
          assert.ok(second.localPort > 0);
          assert.deepEqual(await getThrough(agent, app, '/probe/memory'), {
            status: 200,
            localPort: second.localPort,
          });
        }
      } finally {
        agent.destroy();
      }
      // A client that writes as fast as the socket takes, and `fetch`, get the 413 as well,
      // every time, on disk and in memory.
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const fast = slow('/photos/disk', larger);
        void fast.sendTo();
        const whole = await fast.answer();
        assert.equal(whole.error, undefined, `try ${String(attempt)}`);
        assert.equal(whole.status, 413);
        assert.equal(whole.connection, 'keep-alive');
        for (const route of ['disk', 'memory']) {
          const fetched = await post(app, `/photos/${route}`, larger);
          assert.equal(fetched.status, 413, route);
          assert.deepEqual(cut(fetched.body as Refusal), tooLarge, route);
        }
      }
      // A client that goes on slowly after its answer (64 KiB every 100 ms, 13 s for its last
      // 8 MiB) cannot keep the server reading: the connection is cut 5 s after the 413.
      const crawling = slow('/photos/disk', larger);
      await crawling.sendTo(DRAINED_BYTES + 64 * 1024);
      const refused = await crawling.answer();
      assert.equal(refused.status, 413);
      assert.equal(refused.connection, 'keep-alive');
      const answeredAt = Date.now();
      void crawling.sendTo(larger.body.length, 100);
      assert.equal(await crawling.closedWithin(10_000), true);
      const cutAfterMs = Date.now() - answeredAt;
      assert.ok(cutAfterMs >= 4_000 && cutAfterMs < 8_000, `cut after ${String(cutAfterMs)} ms`);
      assert.ok(crawling.sent < larger.body.length, `sent ${String(crawling.sent)}`);
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t806] Leyyo: the limit of one field, @Upload({ maxSizeBytes }), is checked on the stream: the temp file goes when the limit is passed, the client gets 413',
    async () => {
      const known = await photoNames();
      const form = photoForm(pngOf(6 * MIB));
      const upload = slow('/photos/thumbnail', form);
      // Below the field's limit of 4 MiB the temp file is being written.
      await upload.sendTo(3 * MIB);
      const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 2 * MIB);
      assert.ok(partial !== undefined && partial.size >= 2 * MIB, JSON.stringify(partial));
      // One MiB past it the file is gone; up to `@leyyo/server` 2.0.75 it was received whole.
      await upload.sendTo(5 * MIB);
      assert.deepEqual(await tempLeft(), []);
      await sleep(300);
      // No answer yet: the rest of the body is read and dropped first.
      assert.equal(upload.isAnswered, false);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 413);
      assert.equal(answer.sentWhenAnswered, form.body.length);
      const { name, message, params } = answer.body as Refusal;
      assert.deepEqual(
        { name, message, params },
        {
          name: 'leyyo.http.UploadTooLargeError',
          message: 'The file of photo is larger than 4194304 bytes',
          params: { field: 'photo', maxSizeBytes: 4194304 },
        },
      );
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t807] Leyyo: a file of another media type is refused with 422 by the type the client declared, and text declared as image/png with 422 by its content, on every storage',
    async () => {
      const known = await photoNames();
      const text = Buffer.from('just text, not a picture\n'.repeat(1000));
      for (const route of ['memory', 'disk']) {
        const refused = await post(
          app,
          `/photos/${route}`,
          photoForm(text, { filename: 'notes.txt', type: 'text/plain' }),
        );
        assert.equal(refused.status, 422, route);
        const { name, message, params } = refused.body as Refusal;
        assert.deepEqual(
          { name, message, params },
          {
            name: 'leyyo.http.UploadTypeError',
            message: 'The file of photo must be one of image/png, image/jpeg',
            params: { field: 'photo', types: 'image/png, image/jpeg' },
          },
          route,
        );
      }
      // The same text under the type of a photo: `@leyyo/file-probe`, imported by the entry point,
      // reads the first bytes, whatever storage holds the file. Without the import it was taken.
      const disguised = photoForm(text, { filename: 'notes.png', type: 'image/png' });
      for (const route of ['memory', 'disk', 'spill', 'thumbnail']) {
        const refused = await post(app, `/photos/${route}`, disguised);
        assert.equal(refused.status, 422, route);
        const { name, message, params } = refused.body as Refusal;
        assert.deepEqual(
          { name, message, params },
          {
            name: 'leyyo.http.UploadContentMismatchError',
            message: 'The content of the file of photo is application/octet-stream, not image/png',
            params: {
              field: 'photo',
              declared: 'image/png',
              detected: 'application/octet-stream',
            },
          },
          route,
        );
      }
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
      // A real PNG passes the same check on each of them.
      for (const route of ['memory', 'disk', 'spill', 'thumbnail']) {
        const taken = await post(app, `/photos/${route}`, photoForm(pngOf(50_000)));
        assert.equal(taken.status, 201, route);
      }
      // The start warns of a route whose content is not checked; with the import none is.
      assert.ok(!app.output.includes('leyyo.http.upload.content.unchecked'), app.output);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t808] Leyyo: a second file in the field is a 413 as it comes, a file in an undeclared field is a 400 before a byte of it is kept; undeclared text fields are dropped, a form has at most 1000 parts',
    async () => {
      const known = await photoNames();
      const content = pngOf(50_000);
      const twice = await post(
        app,
        '/photos/disk',
        formOf([...FIELDS, png('photo', content), png('photo', content)]),
      );
      // Since `@leyyo/common-http` 2.0.96 a field of one file takes one: the read stops at the
      // second with 413 (nvl-1052); it was a 422 of the DTO after both were read whole.
      assert.equal(twice.status, 413);
      assert.deepEqual(
        [(twice.body as { name?: string }).name, (twice.body as { params?: unknown }).params],
        ['leyyo.http.UploadCountError', { field: 'photo', maxCount: 1 }],
      );
      const none = await post(app, '/photos/disk', formOf(FIELDS));
      assert.equal(none.status, 422);
      assert.deepEqual(
        (none.body as Refusal).items?.map((i) => i.message),
        ['Expected leyyo.http.HttpFile at $.photo, got undefined'],
      );
      assert.deepEqual(await photoNames(), known);
      // A file nobody declared: refused, and nothing of it reaches the storage of the route. Up
      // to `@leyyo/server` 2.0.75 it was written to the temp folder, dropped, and the answer a 201.
      const logged = app.output.length;
      const strayForm = formOf([...FIELDS, png('other', pngOf(4 * MIB)), png('photo', content)]);
      const stray = slow('/photos/disk', strayForm);
      await stray.sendTo(3 * MIB);
      await sleep(300);
      assert.deepEqual(await filesOf(dir.temp), []);
      assert.equal(stray.isAnswered, false);
      await stray.sendTo();
      const refused = await stray.answer();
      assert.equal(refused.status, 400);
      assert.equal(refused.sentWhenAnswered, strayForm.body.length);
      {
        const { name, message, params } = refused.body as Refusal;
        assert.deepEqual(
          { name, message, params },
          {
            name: 'leyyo.http.UnexpectedUploadError',
            message: 'The route takes no file in other',
            params: { field: 'other' },
          },
        );
      }
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
      assert.equal(app.output.slice(logged), '');
      // Text fields nobody declared are dropped as well.
      const extras = Array.from({ length: 9 }, (_, i) => ({
        name: `extra${String(i)}`,
        value: 'x',
      }));
      const many = await post(
        app,
        '/photos/disk',
        formOf([...FIELDS, ...extras, png('photo', content)]),
      );
      assert.equal(many.status, 201);
      assert.equal((await photoNames()).length, known.length + 1);
      const parts = Array.from({ length: 1000 }, (_, i) => ({
        name: `extra${String(i)}`,
        value: 'x',
      }));
      const flood = await post(
        app,
        '/photos/disk',
        formOf([...FIELDS, ...parts, png('photo', content)]),
      );
      assert.equal(flood.status, 413);
      const { name, message } = flood.body as Refusal;
      assert.deepEqual(
        { name, message },
        { name: 'leyyo.http.TooManyPartsError', message: 'The form has more than 1000 parts' },
      );
      assert.deepEqual(await tempLeft(), []);
      assert.equal((await photoNames()).length, known.length + 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t809] Leyyo: a client that leaves mid-upload leaves no temp file and no line at info or above in the log',
    async () => {
      const known = await photoNames();
      const logged = app.output.length;
      const upload = slow('/photos/disk', photoForm(pngOf(28 * MIB)));
      await upload.sendTo(20 * MIB);
      const [partial] = await filesWhen(dir.temp, (files) => (files[0]?.size ?? 0) >= 16 * MIB);
      assert.ok(partial !== undefined && partial.size >= 16 * MIB, JSON.stringify(partial));
      upload.leave();
      assert.equal((await upload.answer()).error, 'ECONNRESET');
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
      await sleep(300);
      assert.equal(app.output.slice(logged), '');
      const next = await post(app, '/photos/disk', photoForm(pngOf(50_000)));
      assert.equal(next.status, 201);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t810] Leyyo: the text fields next to the file are checked by the same DTO: one 422 with a path per field, an empty caption named as such (got string (empty)), and the file is not kept',
    async () => {
      const known = await photoNames();
      const content = pngOf(50_000);
      const messagesOf = (body: unknown): string[] | undefined =>
        (body as Refusal).items?.map((i) => i.message);
      for (const route of ['memory', 'disk']) {
        const bad = await post(
          app,
          `/photos/${route}`,
          photoForm(content, {}, { caption: '', position: 'third' }),
        );
        assert.equal(bad.status, 422, route);
        assert.equal((bad.body as Refusal).name, 'leyyo.core.ValidationError');
        assert.deepEqual(
          messagesOf(bad.body),
          [
            'Expected leyyo.core.PlainText at $.caption, got string (empty)',
            'Expected leyyo.core.Integer at $.position, got string',
          ],
          route,
        );
        const missing = await post(app, `/photos/${route}`, photoForm(content, {}, {}));
        assert.equal(missing.status, 422, route);
        assert.deepEqual(
          messagesOf(missing.body),
          [
            'Expected leyyo.core.PlainText at $.caption, got undefined',
            'Expected leyyo.core.Integer at $.position, got undefined',
          ],
          route,
        );
        const outOfRange = await post(
          app,
          `/photos/${route}`,
          photoForm(content, {}, { caption: 'ok', position: '21' }),
        );
        assert.equal(outOfRange.status, 422, route);
        assert.deepEqual(messagesOf(outOfRange.body), ['Must be an integer from 1 to 20'], route);
        // The fields may come after the file: the form is read whole before the check.
        const late = await post(
          app,
          `/photos/${route}`,
          formOf([png('photo', content), { name: 'caption', value: '' }, POSITION]),
        );
        assert.equal(late.status, 422, route);
        assert.deepEqual(
          messagesOf(late.body),
          ['Expected leyyo.core.PlainText at $.caption, got string (empty)'],
          route,
        );
      }
      assert.deepEqual(await tempLeft(), []);
      assert.deepEqual(await photoNames(), known);
      // The text of a form field is cast to the type of its field; an undeclared field is dropped.
      const good = await post(
        app,
        '/photos/disk',
        photoForm(content, {}, { caption: 'Blue gravel bike', position: '20', admin: 'true' }),
      );
      assert.equal(good.status, 201);
      const { caption, position, ...rest } = good.body as Receipt & { admin?: unknown };
      assert.deepEqual({ caption, position }, { caption: 'Blue gravel bike', position: 20 });
      assert.equal(rest.admin, undefined);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t811] Leyyo: a hostile file name does not leave the folder: the handler gets its last segment; a name of only dots, or empty after its path, reaches the handler as the name of its field',
    async () => {
      const content = pngOf(10_000);
      const above = await filesOf(join(dir.root, '..'));
      const hostile = [
        ['../../escape.png', 'escape.png'],
        ['..\\..\\escape2.png', 'escape2.png'],
        ['/etc/abs.png', 'abs.png'],
        ['a/../../b.png', 'b.png'],
        ['%2e%2e%2fenc.png', '%2e%2e%2fenc.png'],
      ] as const;
      for (const [filename, expected] of hostile) {
        // The developer's mistake: the file is kept under the name the client sent.
        const naive = await post(app, '/photos/client-name', photoForm(content, { filename }));
        assert.equal(naive.status, 201, filename);
        assert.equal((naive.body as Receipt).storedName, expected, filename);
        assert.equal((naive.body as Receipt).clientName, expected, filename);
        // The documented way: a name of the application's own.
        const safe = await post(app, '/photos/disk', photoForm(content, { filename }));
        assert.equal(safe.status, 201, filename);
        assert.match((safe.body as Receipt).storedName, UUID, filename);
      }
      const names = await photoNames();
      for (const [, expected] of hostile) {
        assert.ok(names.includes(expected), expected);
      }
      // Nothing outside the photo folder: the folders of the run and the topic are as before.
      assert.deepEqual(
        (await filesOf(dir.root)).map((f) => f.name),
        ['leyyo-photos', 'leyyo-temp', 'nest-photos'],
      );
      assert.deepEqual(
        (await filesOf(join(dir.root, '..'))).map((f) => f.name),
        above.map((f) => f.name),
      );
      // A name that is only dots, or that ends in a separator, has no last segment. Since
      // `@leyyo/server` 2.0.74 the handler gets the name of the field for it, `photo`: the naive
      // route keeps the file under that name inside the folder, and the route that answers the
      // name as PlainText answers it. Up to 2.0.73 the name was '' and both routes were a 500
      // (EISDIR on the move; `leyyo.core.handler.invalid-output` on the answer).
      const before = names.length;
      const logged = app.output.length;
      const nameless = ['..', '.', '...', '../..', 'a/'];
      for (const filename of nameless) {
        const naive = await post(app, '/photos/client-name', photoForm(content, { filename }));
        assert.equal(naive.status, 201, filename);
        assert.equal((naive.body as Receipt).storedName, 'photo', filename);
        assert.equal((naive.body as Receipt).clientName, 'photo', filename);
        const safe = await post(app, '/photos/disk', photoForm(content, { filename }));
        assert.equal(safe.status, 201, filename);
        assert.match((safe.body as Receipt).storedName, UUID, filename);
        assert.equal((safe.body as Receipt).clientName, 'photo', filename);
      }
      assert.deepEqual(logLines(app.output.slice(logged), 'error'), []);
      assert.deepEqual(logLines(app.output.slice(logged), 'warn'), []);
      assert.deepEqual(await tempLeft(), []);
      // One file `photo` from the naive route, written over by each of its calls, and one file
      // per call of the other route.
      const after = await photoNames();
      assert.ok(after.includes('photo'));
      assert.equal(after.length, before + 1 + nameless.length);
      // A part with no file name at all is still no file: 422.
      const unnamed = await post(app, '/photos/disk', photoForm(content, { filename: '' }));
      assert.equal(unnamed.status, 422);
      assert.deepEqual(
        (unnamed.body as Refusal).items?.map((i) => i.message),
        ['Expected leyyo.http.HttpFile at $.photo, got undefined'],
      );
    },
    TEST_TIMEOUT_MS,
  );
});
