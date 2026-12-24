// NestJS: a photo uploaded as a multipart form through `FileInterceptor` on multer; where its
// bytes are while the request runs, what refuses it and what is left afterwards.
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  buffersOf,
  defaultModeIn,
  filesOf,
  filesWhen,
  formOf,
  growthOf,
  hashOf,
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
/** The name multer's disk storage gives a file: 16 random bytes in hex. */
const MULTER_NAME = /^[0-9a-f]{32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PHOTO_TYPE = String.raw`/^image\/(png|jpeg)$/`;

/** The answer to an uploaded photo. */
interface Receipt {
  readonly storedName: string;
  readonly clientName: string;
  readonly size: number;
  readonly isOnDisk: boolean;
  readonly caption: string;
  readonly position: number;
}

const png = (name: string, content: Buffer): Part => ({
  name,
  filename: 'bike.png',
  type: 'image/png',
  content,
});
const POSITION: Part = { name: 'position', value: '3' };
const FIELDS: Part[] = [{ name: 'caption', value: 'Blue gravel bike' }, POSITION];

describe('NestJS: a file upload', () => {
  let dir: Workdir;
  let app: ShopApp;
  let photos: string;
  const open: SlowUpload[] = [];

  /** The names in the photo folder now. */
  const photoNames = async (): Promise<string[]> => (await filesOf(photos)).map((f) => f.name);
  /** The files of the photo folder that were not there before, once none is left or after 3 s. */
  const newLeft = async (known: readonly string[]): Promise<Kept[]> =>
    (await filesWhen(photos, (files) => files.every((f) => known.includes(f.name)))).filter(
      (f) => !known.includes(f.name),
    );
  /** The file of the photo folder that was not there before, once it has the size, or after 3 s. */
  const partialOf = async (known: readonly string[], size: number): Promise<Kept | undefined> =>
    (
      await filesWhen(photos, (files) =>
        files.some((f) => !known.includes(f.name) && f.size >= size),
      )
    ).find((f) => !known.includes(f.name));
  /** A client that sends in parts; it is gone when its test ends, however it ends. */
  const slow = (path: string, form: Form): SlowUpload => {
    const upload = new SlowUpload(app, path, form);
    open.push(upload);
    return upload;
  };

  beforeAll(async () => {
    dir = await Workdir.make();
    photos = dir.photos('nest');
    app = await dir.start('nest');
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
    '[nvl-t812] Nest: with FileInterceptor as documented (memory storage) the file of a running upload is in memory, no file on disk until the handler writes it',
    async () => {
      const content = pngOf(28 * MIB);
      const before = await buffersOf(app);
      const upload = slow('/photos/memory', photoForm(content));
      await upload.sendTo(24 * MIB);
      const grew = await growthOf(app, before, 20 * MIB);
      assert.ok(grew >= 20 * MIB, `buffers grew by ${String(grew)}`);
      assert.deepEqual(await filesOf(photos), []);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.equal(receipt.isOnDisk, false);
      assert.match(receipt.storedName, UUID);
      assert.equal(hashOf(await readFile(join(photos, receipt.storedName))), hashOf(content));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "[nvl-t813] Nest: with multer's diskStorage the bytes go to a file in the destination folder as they arrive, under a random name",
    async () => {
      const content = pngOf(28 * MIB);
      const known = await photoNames();
      const before = await buffersOf(app);
      const upload = slow('/photos/disk', photoForm(content));
      await upload.sendTo(24 * MIB);
      const partial = await partialOf(known, 20 * MIB);
      assert.ok(partial !== undefined && partial.size >= 20 * MIB, JSON.stringify(partial));
      // The half-written file stands in the folder of the photos; its name is multer's own.
      assert.match(partial.name, MULTER_NAME);
      // multer opens the file with Node's default mode (0666 less the umask of the process), as
      // any file the process writes without a mode.
      assert.equal(partial.mode, await defaultModeIn(dir.temp));
      const grew = await settledGrowthOf(app, before, 8 * MIB);
      assert.ok(grew < 8 * MIB, `buffers grew by ${String(grew)}`);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 201);
      const receipt = answer.body as Receipt;
      assert.equal(receipt.isOnDisk, true);
      assert.equal(receipt.storedName, partial.name);
      assert.equal(hashOf(await readFile(join(photos, receipt.storedName))), hashOf(content));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t814] Nest: the FileTypeValidator of the documentation next to diskStorage refuses every file, a real PNG too: it reads the buffer only the memory storage has',
    async () => {
      const known = await photoNames();
      const refused = await post(app, '/photos/thumbnail-typed', photoForm(pngOf(50_000)));
      assert.deepEqual(refused, {
        status: 400,
        body: {
          message: `Validation failed (file buffer is not available; file type validation could not be performed; expected type is ${PHOTO_TYPE})`,
          error: 'Bad Request',
          statusCode: 400,
        },
      });
      // The file multer had written is removed after the pipe refused it.
      assert.deepEqual(await newLeft(known), []);
      // The same PNG on the memory storage passes the validator.
      const taken = await post(app, '/photos/memory', photoForm(pngOf(50_000)));
      assert.equal(taken.status, 201);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t815] Nest: a file past limits.fileSize is refused on the stream with 413 once the client sent all of it, 4 MiB or 16 MiB past the limit, on a connection that stays; its part stays on disk until the request ends',
    async () => {
      const known = await photoNames();
      const tooLarge = { message: 'File too large', error: 'Payload Too Large', statusCode: 413 };
      // 36 MiB against 32 MiB: the client stops one MiB past the limit and looks.
      const form = photoForm(pngOf(36 * MIB));
      const upload = slow('/photos/disk', form);
      await upload.sendTo(33 * MIB);
      const partial = await partialOf(known, 32 * MIB);
      await sleep(300);
      // multer stopped writing one byte past the limit; the file is still there, and no answer yet.
      assert.equal(partial?.size, 32 * MIB + 1);
      assert.equal((await newLeft([...known]))[0]?.size, 32 * MIB + 1);
      assert.equal(upload.isAnswered, false);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 413);
      assert.deepEqual(answer.body, tooLarge);
      assert.equal(answer.sentWhenAnswered, form.body.length);
      assert.equal(answer.connection, 'keep-alive');
      assert.deepEqual(await newLeft(known), []);
      // A client that sends the form whole gets the same answer, in memory too.
      for (const route of ['disk', 'memory']) {
        assert.deepEqual(
          await post(app, `/photos/${route}`, form),
          { status: 413, body: tooLarge },
          route,
        );
      }
      // 48 MiB: the answer comes once the client sent all of it; the server read it to its end.
      const larger = photoForm(pngOf(48 * MIB));
      const second = slow('/photos/disk', larger);
      void second.sendTo();
      const late = await second.answer();
      assert.equal(late.status, 413);
      assert.equal(late.sentWhenAnswered, larger.body.length);
      assert.equal(late.connection, 'keep-alive');
      assert.equal(await second.closedWithin(500), false);
      assert.deepEqual(await newLeft(known), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t816] Nest: the MaxFileSizeValidator of ParseFilePipe is checked once the file was written whole; 400, and the file is removed',
    async () => {
      const known = await photoNames();
      const form = photoForm(pngOf(6 * MIB));
      const upload = slow('/photos/thumbnail', form);
      await upload.sendTo(form.body.length - 1000);
      const partial = await partialOf(known, 6 * MIB - 2000);
      assert.ok(partial !== undefined && partial.size > 4 * MIB, JSON.stringify(partial));
      assert.equal(upload.isAnswered, false);
      await upload.sendTo();
      const answer = await upload.answer();
      assert.equal(answer.status, 400);
      assert.deepEqual(answer.body, {
        message:
          'Validation failed (current file size is 6291456, expected size is less than 4194304)',
        error: 'Bad Request',
        statusCode: 400,
      });
      assert.deepEqual(await newLeft(known), []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t817] Nest: FileTypeValidator on the memory storage reads the magic numbers, so text declared as image/png is refused; a fileFilter on diskStorage sees only the declared type',
    async () => {
      const known = await photoNames();
      const text = Buffer.from('just text, not a picture\n'.repeat(1000));
      const plain = photoForm(text, { filename: 'notes.txt', type: 'text/plain' });
      const disguised = photoForm(text, { filename: 'notes.png', type: 'image/png' });
      const undetected = {
        status: 400,
        body: {
          message: `Validation failed (file type could not be detected from its content; expected type is ${PHOTO_TYPE})`,
          error: 'Bad Request',
          statusCode: 400,
        },
      };
      assert.deepEqual(await post(app, '/photos/memory', plain), undetected);
      assert.deepEqual(await post(app, '/photos/memory', disguised), undetected);
      // The filter of the disk route answers what the developer wrote into it.
      assert.deepEqual(await post(app, '/photos/disk', plain), {
        status: 415,
        body: {
          message: 'Only PNG and JPEG photos are taken',
          error: 'Unsupported Media Type',
          statusCode: 415,
        },
      });
      assert.deepEqual(await newLeft(known), []);
      const taken = await post(app, '/photos/disk', disguised);
      assert.equal(taken.status, 201);
      const kept = await readFile(join(photos, (taken.body as Receipt).storedName));
      assert.equal(hashOf(kept), hashOf(text));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t818] Nest: the limits of the route refuse a second file, a file in another field and an eleventh text field with 400; without a ParseFilePipe a form with no file reaches the handler',
    async () => {
      const known = await photoNames();
      const content = pngOf(50_000);
      const badRequest = (message: string): object => ({
        status: 400,
        body: { message, error: 'Bad Request', statusCode: 400 },
      });
      assert.deepEqual(
        await post(
          app,
          '/photos/disk',
          formOf([...FIELDS, png('photo', content), png('photo', content)]),
        ),
        badRequest('Too many files'),
      );
      assert.deepEqual(
        await post(
          app,
          '/photos/disk',
          formOf([...FIELDS, png('other', pngOf(2 * MIB)), png('photo', content)]),
        ),
        badRequest('Unexpected file field - other'),
      );
      const extras = Array.from({ length: 9 }, (_, i) => ({
        name: `extra${String(i)}`,
        value: 'x',
      }));
      assert.deepEqual(
        await post(app, '/photos/disk', formOf([...FIELDS, ...extras, png('photo', content)])),
        badRequest('Too many fields'),
      );
      assert.deepEqual(await newLeft(known), []);
      // No file at all: `@UploadedFile()` alone hands the handler `undefined`.
      const logged = app.output.length;
      assert.deepEqual(await post(app, '/photos/disk', formOf(FIELDS)), {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      const crashed = /ERROR \[ExceptionsHandler\] TypeError: Cannot read properties of undefined/;
      assert.match((await app.outputMatching(crashed)).slice(logged), crashed);
      // With a ParseFilePipe on the parameter the file is required.
      assert.deepEqual(
        await post(app, '/photos/memory', formOf(FIELDS)),
        badRequest('File is required'),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t819] Nest: a client that leaves mid-upload leaves no file: multer removes the part; the log gets an error with a stack',
    async () => {
      const known = await photoNames();
      const logged = app.output.length;
      const upload = slow('/photos/disk', photoForm(pngOf(28 * MIB)));
      await upload.sendTo(20 * MIB);
      const partial = await partialOf(known, 16 * MIB);
      assert.ok(partial !== undefined && partial.size >= 16 * MIB, JSON.stringify(partial));
      upload.leave();
      assert.equal((await upload.answer()).error, 'ECONNRESET');
      assert.deepEqual(await newLeft(known), []);
      const aborted = /ERROR \[ExceptionsHandler\] Error: Request aborted\n\s+at IncomingMessage/;
      assert.match((await app.outputMatching(aborted)).slice(logged), aborted);
      const next = await post(app, '/photos/disk', photoForm(pngOf(50_000)));
      assert.equal(next.status, 201);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t820] Nest: the text fields next to the file are checked by the ValidationPipe on @Body(): one 400 with every message, and the file multer wrote is removed',
    async () => {
      const known = await photoNames();
      const content = pngOf(50_000);
      const messagesOf = (body: unknown): unknown => (body as { message: unknown }).message;
      for (const route of ['memory', 'disk']) {
        const bad = await post(
          app,
          `/photos/${route}`,
          photoForm(content, {}, { caption: '', position: 'third' }),
        );
        assert.equal(bad.status, 400, route);
        assert.deepEqual(
          messagesOf(bad.body),
          [
            'caption must be longer than or equal to 1 characters',
            'position must not be greater than 20',
            'position must not be less than 1',
            'position must be an integer number',
          ],
          route,
        );
        const missing = await post(app, `/photos/${route}`, photoForm(content, {}, {}));
        assert.equal(missing.status, 400, route);
        assert.deepEqual(
          messagesOf(missing.body),
          [
            'caption must be longer than or equal to 1 characters',
            'caption must be a string',
            'position must not be greater than 20',
            'position must not be less than 1',
            'position must be an integer number',
          ],
          route,
        );
        const outOfRange = await post(
          app,
          `/photos/${route}`,
          photoForm(content, {}, { caption: 'ok', position: '21' }),
        );
        assert.equal(outOfRange.status, 400, route);
        assert.deepEqual(messagesOf(outOfRange.body), ['position must not be greater than 20']);
        // The fields may come after the file: multer reads the form whole before the pipes run.
        const late = await post(
          app,
          `/photos/${route}`,
          formOf([png('photo', content), { name: 'caption', value: '' }, POSITION]),
        );
        assert.equal(late.status, 400, route);
        assert.deepEqual(
          messagesOf(late.body),
          ['caption must be longer than or equal to 1 characters'],
          route,
        );
      }
      assert.deepEqual(await newLeft(known), []);
      // `@Type(() => Number)` makes the number; `whitelist: true` drops an undeclared field.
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
    '[nvl-t821] Nest: a hostile file name does not leave the folder: multer hands over its last segment, and diskStorage without filename gives a random name',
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
        // The developer's mistake: `filename` of diskStorage gives back the client's name.
        const naive = await post(app, '/photos/client-name', photoForm(content, { filename }));
        assert.equal(naive.status, 201, filename);
        assert.equal((naive.body as Receipt).storedName, expected, filename);
        assert.equal((naive.body as Receipt).clientName, expected, filename);
        // diskStorage without `filename`: multer's random name.
        const safe = await post(app, '/photos/disk', photoForm(content, { filename }));
        assert.equal(safe.status, 201, filename);
        assert.match((safe.body as Receipt).storedName, MULTER_NAME, filename);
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
      // A name that is only dots is no file to multer: the handler of both routes gets
      // `undefined`, as for a form without a file, and fails on it. Nothing is kept.
      for (const filename of ['..', '.']) {
        for (const route of ['client-name', 'disk']) {
          const reply = await post(app, `/photos/${route}`, photoForm(content, { filename }));
          assert.deepEqual(
            reply,
            { status: 500, body: { statusCode: 500, message: 'Internal server error' } },
            `${route} ${filename}`,
          );
        }
      }
      assert.deepEqual(await photoNames(), names);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1107] Nest, the one-line `new ParseFilePipe()` of the docs on the disk route: a form with no file is a 400 `File is required` instead of a 500; with no file and bad fields only the file is named, the fields come in a second 400',
    async () => {
      const known = await photoNames();
      const badRequest = (message: unknown): object => ({
        status: 400,
        body: { message, error: 'Bad Request', statusCode: 400 },
      });
      const logged = app.output.length;
      assert.deepEqual(
        await post(app, '/photos/disk-required', formOf(FIELDS)),
        badRequest('File is required'),
      );
      // The file and the fields are checked by two pipes: the first that fails answers.
      assert.deepEqual(
        await post(app, '/photos/disk-required', formOf([])),
        badRequest('File is required'),
      );
      const fieldsRefused = await post(
        app,
        '/photos/disk-required',
        formOf([png('photo', pngOf(50_000))]),
      );
      assert.equal(fieldsRefused.status, 400);
      assert.deepEqual((fieldsRefused.body as { message: string[] }).message.length > 0, true);
      assert.equal(app.output.slice(logged).includes('ERROR'), false);
      assert.deepEqual(await newLeft(known), []);
      const kept = await post(app, '/photos/disk-required', photoForm(pngOf(50_000)));
      assert.equal(kept.status, 201);
      assert.equal((kept.body as Receipt).isOnDisk, true);
    },
    TEST_TIMEOUT_MS,
  );
});
