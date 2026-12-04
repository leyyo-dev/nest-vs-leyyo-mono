# Large uploads

A customer of the Velo bike shop uploads the recording of a test ride: a file `video` of hundreds
of megabytes with a `title`, as one multipart form or in chunks that can be resumed (the tus
protocol). What does the server hold in memory while it arrives, how long does it take, what does
a size limit below the file do, what happens when the connection is cut at 60 %, when three
uploads run at once, and when the bytes are not what the client says they are (nvl-34)? Each
side is one application, built with its own compiler settings and started from `dist/` as a real
process.

The topic has two parts. The **suite** sends 64 MiB and asserts what does not depend on the
clock of the machine. The **measurement command** sends 500 MB and 1 GB and writes the times and
the memory; its tables are below, under "The measurement".

```sh
npm test -w @leyyo/nest-vs-leyyo-large-upload                 # the suite, about 45 s
node workspaces/large-upload/commands/measure.cjs             # the measurement, see below
```

It needs no container. Every file is under the temp folder of the system in a folder
`nvl-large-upload-*`, removed when a test file or the command ends, also after a failure; the
suite stops before it starts when that folder has less than 2 GiB free, the command when it has
less than it needs (about 4.1 GiB for the default sizes). The suite holds about 0.6 GiB there at
its peak (three videos of 64 MiB at once, and the objects of Leyyo's bucket until its file ends);
the command prints the peak of its run, by its sizes at most about 3 GB (three chunked uploads of
500 MB with their parts and their objects). The client never holds a video: it makes it a
mebibyte at a time as it sends it.

The small uploads, the limits and the storage of `@leyyo/server` and multer are measured in
[`../upload`](../upload/README.md) (nvl-8) with files of 10 kB to 48 MiB; this topic refers to
its results and does not repeat them.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3 (Express 5.3.0) with multer 2.5.0 on busboy 1.6.0, file-type
22.3.0, `@tus/server` 2.4.7 with `@tus/file-store` 2.1.2; `@leyyo/core` 2.0.167, `@leyyo/server`
2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.33,
`@leyyo/file-chunked` 0.2.10, `@leyyo/file-probe` 0.1.7, `@leyyo/file-upload` 0.1.6,
`@leyyo/bucket` 2.0.42 with `@leyyo/bucket-fs` 2.0.28.

## The rows

| Row            | What it is                                                                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nest, memory   | `FileInterceptor` with multer's memory storage, the default of the documentation; the handler writes `video.buffer`                                                                            |
| Nest, disk     | `FileInterceptor` with `diskStorage({ destination })`                                                                                                                                          |
| Nest, tus      | `@tus/server` with `@tus/file-store`, the community package for resumable uploads; a controller hands it the request, as its Express example mounts it. NestJS itself has no chunked upload    |
| Leyyo, memory  | a form read by an `@Upload()` field, the default storage; the handler calls `file.moveTo(path)`                                                                                                |
| Leyyo, temp    | the same with `@UploadStorage('temp')`                                                                                                                                                         |
| Leyyo, spill   | the same with `@UploadStorage({ spillBytes: 1 MiB })`                                                                                                                                          |
| Leyyo, chunked | `@ChunkedUpload` of `@leyyo/file-chunked` (tus) into a bucket that is a folder (`@leyyo/bucket-fs`, native parts); the sessions and chunks in `memoryChunkStore()`, **the store of the tests** |

The chunked rows get the same client on both sides: a creation, then one `PATCH` of 8 MiB per
chunk. Leyyo's row runs on the memory store because the store of a database
(`@leyyo/file-chunked-records`, which replaced `@leyyo/file-chunked-sql` on 2026-12-02) needs a
database server and this topic starts none; `@tus/file-store` needs only a folder. With native
parts the store holds about one part of an upload at a time, so the row is Leyyo's flow without
the writes to a database: what it would cost with them is not measured.

## What each side writes

| Row                          | Leyyo                                                                                                                                                                                                                                       | NestJS                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form in memory             | a route of 6 lines and the form DTO; `uploadLimitBytes` of the server raised from its 10 MB to 2 GiB                                                                                                                                        | a route of 8 lines with `FileInterceptor('video', { limits })` and a `ParseFilePipe`                                                                                                                      |
| a form on disk               | one more line, `@UploadStorage('temp')` or `@UploadStorage({ spillBytes })`; the same handler                                                                                                                                               | `storage: diskStorage({ destination })` and a `fileFilter` of 7 lines in the options; another handler (`video.filename` instead of `video.buffer`)                                                        |
| a limit of 16 MiB            | `@Upload({ maxSizeBytes })` on the field of a second DTO (13 lines)                                                                                                                                                                         | `limits: { fileSize }` in a second set of options (1 line each)                                                                                                                                           |
| the content against the type | not in `@Upload({ types })`: 20 lines in the shelf that read the head of the temp file and call `fileProber.check` and `fileProber.storedType` of `@leyyo/file-probe`, and a rule class of 12 lines                                         | `new ParseFilePipe({ validators: [new FileTypeValidator({ fileType })] })`, 2 lines, on the memory storage only (nvl-t814 of the upload topic)                                                            |
| chunked, resumable           | `@ChunkedUpload({ path, chunkSizeBytes, maxSizeBytes, rules })` on a method (42 lines for two routes), two rule classes (27 lines), and in `main.ts` a bucket and an uploader (5 lines); `bodyLimitBytes` of the server raised to one chunk | a service that makes a `Server` of `@tus/server` per size limit with `onUploadCreate` and `onUploadFinish` (45 lines) and a controller that passes `req` and `res` on (12 lines); two packages to install |
| the chunk store              | a database: an entity store and `@leyyo/file-chunked-records` (not written here, see "Not measured")                                                                                                                                        | none to write: `new FileStore({ directory })`                                                                                                                                                             |

Lines without blanks and comments, the code of the video routes (`src/videos/`): Leyyo 205 lines
in 8 files (the forms 136 in 5: two form DTOs 29, the answer DTO 22, the shelf 37, the controller
48; the chunked uploads 69 in 3) and 6 lines of `main.ts` and the server setup; NestJS 165 lines
in 6 files (the forms 108 in 4: the form DTO 6, the multer options 27, the shelf service 30, the
controller 45; tus 57 in 2) and 2 lines of the module.

## What the suite asserts

A video of 64 MiB (`ftyp` header of an MP4, then random bytes). "Buffers" are
`process.memoryUsage().arrayBuffers` of the server after a collection (`--expose-gc`), read
through a route of the sample.

### Where the bytes are while the upload runs

| Row            | Leyyo                                                                                                                                                                                                                                                                                                                                                     | NestJS                                                                                                                                                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| memory         | the buffers hold 48 MiB or more of the 56 sent, no file anywhere; the handler writes the video, kept whole by its SHA-256 (nvl-t871)                                                                                                                                                                                                                      | the same (nvl-t879)                                                                                                                                                                                                                                                                         |
| disk           | `temp` and `spill`: a temp file that grows with the upload, the buffers under 16 MiB over their start; the handler moves it, kept whole, the temp folder empty afterwards (nvl-t872)                                                                                                                                                                      | `diskStorage`: the file grows in the video folder itself, the buffers under 16 MiB over their start; kept whole (nvl-t880)                                                                                                                                                                  |
| chunked        | the creation answers 201 with `Location` and `Tus-Max-Size`; every chunk 204 with `Upload-Offset`. After 48 MiB the buffers are under 24 MiB over their start and the bytes are on disk as parts of 5 MiB in `.leyyo-tmp` of the bucket's root; the last chunk answers the handler's receipt (200), the object is whole and the parts are gone (nvl-t873) | the creation answers 201 with `Location`; every chunk 204. After 48 MiB the buffers are under 24 MiB over their start and the file of the upload in the store is 48 MiB; the last chunk answers what `onUploadFinish` returns (200), the file is whole, its `.json` record stays (nvl-t881) |
| chunked, costs | the six chunks of 48 MiB take **more than ten times** the processor time of a whole form of 64 MiB on the temp storage, and leave the process more than 128 MiB larger (nvl-t873); see the findings                                                                                                                                                       | the six chunks take less than ten times the processor time of a form of 64 MiB on the disk storage and leave the process less than 128 MiB larger (nvl-t881)                                                                                                                                |

### A limit of 16 MiB against the 64 MiB

| Row     | Leyyo                                                                                                                                                                                                                                                                                 | NestJS                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | 413 `leyyo.http.UploadTooLargeError`, `The file of video is larger than 16777216 bytes`, **while the client still sends**: it has written between 16 and 48 MiB of the 64 when the answer comes (the server reads 8 MiB past the limit); no temp file and no video is left (nvl-t874) | 413 `File too large` **once the client sent all 64 MiB**, on the memory and on the disk storage: multer cuts the file at the limit and reads the rest to its end; nothing is left (nvl-t882) |
| chunked | 413 `leyyo.file.chunked.ChunkedUploadTooLargeError`, `An upload may have at most 16777216 bytes`, at the creation, before a byte of the file; the answer carries `Tus-Max-Size: 16777216` (nvl-t874)                                                                                  | 413 `Maximum size exceeded` at the creation, before a byte of the file (nvl-t882)                                                                                                            |

What the connection of Leyyo's refused form does afterwards is the first finding of the upload
topic (nvl-t805): it stays open with the rest of the body not taken.

### The connection cut at 60 %

| Row     | Leyyo                                                                                                                                                                                                                                         | NestJS                                                                                                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | the temp file is removed and no video is kept; there is nothing to go on with, the client sends the 64 MiB again from the first byte and that upload is kept whole (nvl-t875)                                                                 | the half-written file is removed from the video folder, with `ERROR [ExceptionsHandler] Error: Request aborted` in the log; nothing to go on with, the second upload is kept whole (nvl-t883)     |
| chunked | 48 MiB, cut 4.8 MiB into the fourth chunk: `HEAD` answers 200 with `Upload-Offset: 25165824`, the end of the **last whole chunk**; the cut chunk is dropped and sent again whole. The upload then finishes and the object is whole (nvl-t876) | the same cut: `HEAD` answers an offset past the last whole chunk, up to the byte of the cut: **what arrived of the cut chunk is kept**. The upload then finishes and the file is whole (nvl-t884) |
| chunked | a terminated upload (`DELETE`, 204) leaves no part in the bucket's root, and its address answers 404 (nvl-t876)                                                                                                                               | a terminated upload (`DELETE`, 204) leaves neither its file nor its record, and its address answers 404 (nvl-t884)                                                                                |

### Three uploads at once

| Row     | Leyyo                                                                                                                                    | NestJS                                                                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| a form  | three videos of 64 MiB on the temp storage: all three 201 and whole; the buffers grow by less than 96 MiB of their 192 (nvl-t877)        | three videos of 64 MiB on the disk storage: all three 201 and whole; the buffers grow by less than 96 MiB (nvl-t885) |
| chunked | three videos of 16 MiB in chunks: all three 200 and whole, no part left (nvl-t877). 16 MiB because of what a chunk costs here (nvl-t873) | the same three videos of 16 MiB: all three 200 and whole (nvl-t885)                                                  |

The memory rows are not run three at once in the suite; the command does it.

### A program sent as `image/png`

2 MiB that start with the `MZ` header of a Windows program, declared `image/png`, file name
`poster.png`.

| Row                      | Leyyo                                                                                                                                                                                                                                                           | NestJS                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| memory                   | 201, kept as `image/png`: `@Upload({ types })` reads the declared type (nvl-t878)                                                                                                                                                                               | 400 `Validation failed (current file type is application/x-msdownload, expected type is /^(video\/mp4\|image\/png)$/)`, nothing kept: `FileTypeValidator` reads the buffer (nvl-t886) |
| disk                     | `temp` and `spill`: 201, kept as `image/png` (nvl-t878)                                                                                                                                                                                                         | 201, kept as `image/png`: the `fileFilter` reads the declared type (nvl-t886)                                                                                                         |
| the handler probes       | the route whose handler calls `@leyyo/file-probe` on the temp file: 422 `leyyo.core.ValidationError`, `Must be one of the media types video/mp4, image/png`; nothing kept, no temp file left (nvl-t878)                                                         | –                                                                                                                                                                                     |
| chunked                  | the creation is taken (201, the declared type is one of the list); the last chunk answers 422 `leyyo.file.probe.FileTypeMismatchError`, `The content of the file is application/x-msdownload, not image/png`; no object, no part, the upload is gone (nvl-t878) | 200, kept as `image/png`: tus knows the declared type and nothing of the content (nvl-t886)                                                                                           |
| an MP4 declared as a PNG | the probing handler: 422 `The content of the file is video/mp4, not image/png` (nvl-t878)                                                                                                                                                                       | memory: 201, kept as `image/png`: the content is a type of the list, so the validator passes it (nvl-t886)                                                                            |
| `text/plain`, chunked    | 422 at the creation, `Must be one of the media types video/mp4, image/png` (`rules.declared`; nvl-t878)                                                                                                                                                         | 415 at the creation, the text the developer threw in `onUploadCreate` (nvl-t886)                                                                                                      |

Whether Leyyo's magic-byte check was built at the run: the form reader of `@leyyo/server` 2.0.77
has none, `@Upload({ types })` is the declared type as in the upload topic (nvl-t807).
`@leyyo/file-probe` 0.1.7 reads the magic bytes; `@leyyo/file-chunked` calls it by itself, a form
route calls it in its handler.

## The measurement

```sh
node workspaces/large-upload/commands/measure.cjs            # 500 MB and 1 GB, three runs each
node workspaces/large-upload/commands/measure.cjs --quick    # 48 MB, one run: proves the command
```

Flags: `--sizes 500,1000` (MB of 10^6 bytes), `--runs 3`, `--rows nest-memory,leyyo-temp,...`,
`--only upload,limit,cut,three,content`, `--no-build`. The real run is estimated at
about half an hour on the machine it was written on (the command prints what it took), most of
it the chunked row of Leyyo (see the findings); nothing else should run beside it, the other
suites of this repository least of all. It writes
`results/large-upload-<date>.json` (the Node.js version, the platform, the processor, the package
versions, the parameters and every run) and prints the tables below.

Method:

- One application at a time, never both; a **fresh process per run**, so a peak is that upload's
  alone. A 1 MiB upload goes first, so the code of the route is loaded. The rows alternate run by
  run.
- Both applications are built to `dist/` and started with `NODE_ENV=production` and
  `DEPLOY_ENV=production`, each with the log it writes by default (NestJS its console logger,
  Leyyo JSON lines at `info`), without `--expose-gc`.
- The same client for every row, in the command: `node:http`, the file made a mebibyte at a time.
  A form is one request; a chunked upload is a creation and one `PATCH` of 8 MiB per chunk, one
  after the other.
- **Time**: from the first byte of the request to the end of the answer (the creation included
  for the chunked rows). **Kept whole**: the status, and the size and SHA-256 of the file the
  server kept, read after the time was taken.
- **Peak RSS**: `ps -o rss=` of the server process every 50 ms, and once at the end. **Peak heap
  used** and **peak buffers**: `process.memoryUsage()` through `GET /probe/memory` of the sample
  every 250 ms, without a forced collection; a server that does not answer meanwhile is not read
  meanwhile. **Processor time**: `process.cpuUsage()` before and after.
- **Longest wait of a small request**: how long that `GET /probe/memory` took at worst while the
  upload ran: what another request of the same process waits.
- Three runs per row and size: the median, with the lowest and the highest in brackets.

What the numbers do not say:

- The client and the server share one machine and the loopback interface: there is no network, so
  a time is what the server and the disk take, not what a customer waits.
- "Peak RSS under 512 MiB" is read from the peak; **no process ran under a memory limit**. A
  container limited to 512 MB kills a process whose RSS passes it, so a "no" there is a likely
  kill, not an observed one.
- Leyyo's chunked row has no database behind its chunk store (see "The rows").
- macOS and its file system; RSS on Linux reads differently.

### The run

RESULTS-PENDING

### One upload

RESULTS-PENDING

### 1000 MB against a limit of 16 MiB

RESULTS-PENDING

### 500 MB, the connection cut at 60 %

RESULTS-PENDING

### Three uploads of 500 MB at once

RESULTS-PENDING

### A program of 2 MiB sent as `image/png`

RESULTS-PENDING

## Where NestJS is ahead or equal

- **Equal, a form in memory and on disk** (nvl-t871, nvl-t872, nvl-t879, nvl-t880): both hold the
  whole file in buffers on their default storage and write it to disk as it arrives on the other,
  as the upload topic found with 28 MiB. multer's `diskStorage` matches Leyyo's temp storage for
  a form that is taken.
- **Ahead, what a chunk costs** (nvl-t881 against nvl-t873): `@tus/server` writes a chunk to its
  file as it arrives; `@leyyo/server` 2.0.77 spends more than ten times the processor time of a
  whole form on the chunks of less than that form, and the process grows by more than 128 MiB.
  The times and the memory are in "One upload".
- **Ahead, where a cut upload goes on** (nvl-t884 against nvl-t876): tus keeps what arrived of
  the cut chunk and goes on from that byte; Leyyo drops the cut chunk and takes it again whole, up
  to one chunk (8 MiB here) sent twice.
- **Ahead, the store of the chunked uploads**: `@tus/file-store` is a folder; Leyyo's stores are
  a database (`@leyyo/file-chunked-records`) or the memory store of the tests. A sample without a
  database server cannot run Leyyo's chunked row as its README sets it up.
- **Ahead, the content on the memory storage** (nvl-t886 against nvl-t878): `FileTypeValidator`
  refuses the program with two lines of code; Leyyo's `types` keeps it, and the check is a call
  of `@leyyo/file-probe` in the handler. It works on the memory storage only, the one a large
  file should not be on.
- **Equal, a limit on a chunked upload** (nvl-t874, nvl-t882): both refuse at the creation,
  before a byte of the file.
- **Equal, three at once and the cleanup** (nvl-t877, nvl-t885; nvl-t875, nvl-t883; nvl-t876,
  nvl-t884): all three are kept whole; a cut form and a terminated chunked upload leave nothing.

Where Leyyo is ahead: a form past its limit is refused while the client still sends, not after
all of it arrived (nvl-t874 against nvl-t882); the chunked upload checks the content against the
declared type by itself and removes what fails (nvl-t878), where the disk storage and tus keep a
program as a PNG (nvl-t886); an MP4 declared as a PNG is refused as a mismatch where
`FileTypeValidator` passes it (nvl-t878, nvl-t886); the declared type and name of a chunked
upload are checked by rule classes, not by code in a hook; a cut form leaves no error line in the
log (nvl-t809 of the upload topic against nvl-t883); the same handler for every storage.

## Findings against Leyyo

1. **A chunk of a chunked upload costs the server seconds of processor time and hundreds of
   mebibytes** (nvl-t873). Six chunks of 8 MiB take more than ten times the processor time of a
   whole form of 64 MiB, and the process is more than 128 MiB larger afterwards; on NestJS with
   tus neither holds (nvl-t881). Read in `@leyyo/server` 2.0.77, `inputOf` of
   `dist/server/server.js`: a route whose input is a value and that has a path parameter
   (`PATCH <path>/:uploadId`) builds `{ ...body, ...request.params }`, and the test before it,
   `isRecord`, is true for the `Uint8Array` of a chunk, so the 8 MiB are copied into an object
   with one property per byte, on the main thread. A CPU profile of an upload of 64 MiB
   (`node --cpu-prof`, run by hand) has most of its samples in that function. The copy is
   synchronous, so the process answers nothing else meanwhile: the command's "longest wait of a
   small request" is that wait. The suite sends less in chunks than as forms for this
   reason, and the command spends most of its time in this row.
2. **A cut chunk is dropped whole** (nvl-t876). By design: the README of `@leyyo/file-chunked`
   says a chunk is read from the request's body. tus keeps the bytes that arrived (nvl-t884).
3. **No store for chunked uploads without a database**, and the store of the tests attaches in
   production without a word: `ChunkedUploader.create().store(memoryChunkStore())` starts with
   `DEPLOY_ENV=production` and logs nothing about it (run by hand; the command runs the row so).
4. **The content class of the README is warned about** (nvl-t873). A class with `mediaType` and
   `sizeBytes`, as the READMEs of `@leyyo/file-chunked` and `@leyyo/file-probe` show it, logs
   `undeclared input fields were dropped` (`key: leyyo.core.dto.input.dropped`, `keys: ["name"]`)
   at `warn` when the first upload is checked: the probe hands the class a `name` it does not
   declare. The same classes without `@Fqn`, as the READMEs show them, log the developer warning
   `leyyo.core.fqn.missing` ("VideoContent reaches a contract (an API document, a schema or the
   wire) without an FQN"); the sample gives them an FQN (run by hand before that).
5. **The type of a form is the declared one** (nvl-t878), as in the upload topic (nvl-t807): a
   program sent as `image/png` is kept by `@Upload({ types })` on every storage.
6. **A bucket attached too late answers 503** (run by hand, not in the suite). With
   `BucketFs.create('videos').configure({...}).attach()` in an `@OnBootstrap()` method, next to
   the HTTP server, the application starts and the creation of a chunked upload answers 503
   `leyyo.bucket.BucketUnavailableError`, `Bucket videos is unavailable (multipart)`. Attached in
   `main.ts` before `lifecycle.start()`, as the READMEs do, it works. Nothing at the start says
   that the attach came too late.

## Not measured

- **A process under a memory limit of 512 MB**: it needs a container (a cgroup); this topic
  starts none, and macOS has no limit on the resident memory of a process. The tables say
  whether the peak RSS stayed under 512 MiB.
- **Leyyo's chunked upload on the store of a database** (`@leyyo/file-chunked-records` on
  PostgreSQL, the successor of `file-chunked-sql` the task names): it needs a database server.
  What it takes: an entity store (`@leyyo/entity-postgres`), `recordsChunkStore({ store })` and
  its schema; a chunk is then a row of the database, as base64.
- A chunked upload sent as one `PATCH` (tus-js-client without `chunkSize`, which Leyyo refuses
  with 413 and tus takes), chunk sizes other than 8 MiB, parallel chunks (the `concatenation`
  extension of tus).
- An S3 bucket as the target, `@tus/s3-store`, a bucket without multipart uploads, `as: 'path'`
  and `as: 'buffer'` of `@ChunkedUpload`.
- The Fastify adapter (`@fastify/multipart`), a real network (latency, a slow client, a proxy in
  front), Linux.
- What a crash of the server leaves behind (temp files, parts, tus files) and the sweeps that
  remove it; the expiry of abandoned uploads.
- A virus scan of the content (`@IsVirusFree` of `@leyyo/scanner`).
