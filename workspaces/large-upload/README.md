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
npm test -w @leyyo/nest-vs-leyyo-large-upload                 # the suite, about 15 s
node workspaces/large-upload/commands/measure.cjs             # the measurement, see below
```

It needs no container. Every file is under the temp folder of the system in a folder
`nvl-large-upload-*`, removed when a test file or the command ends, also after a failure; the
suite stops before it starts when that folder has less than 2 GiB free, the command when it has
less than it needs (about 4.1 GiB for the default sizes). The suite holds about 0.6 GiB there at
its peak (three videos of 64 MiB at once, and the objects of Leyyo's bucket until its file ends);
the command prints the peak of its run: 2491.7 MiB in the run of 2026-12-06 (three chunked uploads
of 500 MB with their parts and their objects). The client never holds a video: it makes it a
mebibyte at a time as it sends it.

The small uploads, the limits and the storage of `@leyyo/server` and multer are measured in
[`../upload`](../upload/README.md) (nvl-8) with files of 10 kB to 48 MiB; this topic refers to
its results and does not repeat them.

Tested (2026-12-10, the suite): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`,
`@nestjs/common` and `@nestjs/platform-express` 12.6.3 (Express 5.3.0) with multer 2.5.0 on busboy
1.6.0, file-type 22.3.0, `@tus/server` 2.4.7 with `@tus/file-store` 2.1.2; `@leyyo/core` 2.0.170,
`@leyyo/server` 2.0.80 on `@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67,
`@leyyo/security` 2.0.34, `@leyyo/file-chunked` 0.2.13, `@leyyo/file-probe` 0.1.8,
`@leyyo/file-upload` 0.1.6, `@leyyo/bucket` 2.0.42 with `@leyyo/bucket-fs` 2.0.29. The measured
tables below are older than these packages: of 2026-12-06, with the versions the command printed
(`@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22,
`@leyyo/file-chunked` 0.2.10, `@leyyo/bucket-fs` 2.0.28), before the fixes named under "Findings
against Leyyo", and with Leyyo's chunked row on the memory chunk store, which still opened in
production then.

## The rows

| Row            | What it is                                                                                                                                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nest, memory   | `FileInterceptor` with multer's memory storage, the default of the documentation; the handler writes `video.buffer`                                                                                                                                 |
| Nest, disk     | `FileInterceptor` with `diskStorage({ destination })`                                                                                                                                                                                               |
| Nest, tus      | `@tus/server` with `@tus/file-store`, the community package for resumable uploads; a controller hands it the request, as its Express example mounts it. NestJS itself has no chunked upload                                                         |
| Leyyo, memory  | a form read by an `@Upload()` field, the default storage; the handler calls `file.moveTo(path)`                                                                                                                                                     |
| Leyyo, temp    | the same with `@UploadStorage('temp')`                                                                                                                                                                                                              |
| Leyyo, spill   | the same with `@UploadStorage({ spillBytes: 1 MiB })`                                                                                                                                                                                               |
| Leyyo, chunked | `@ChunkedUpload` of `@leyyo/file-chunked` (tus) into a bucket that is a folder (`@leyyo/bucket-fs`, native parts); the sessions and the chunks that wait for a part in **a chunk store of the sample**, a folder (`src/videos/file-chunk-store.ts`) |

The chunked rows get the same client on both sides: a creation, then one `PATCH` of 8 MiB per
chunk. Leyyo's row runs on a store the sample wrote itself, which keeps an upload in a folder: its
record as `upload.json` and the chunks that wait for a whole part as files. `@leyyo/file-chunked`
has two stores, and neither fits a sample without a database server: the store of a database
(`@leyyo/file-chunked-records`, which replaced `@leyyo/file-chunked-sql` on 2026-12-02), and the
memory store of the tests, which refuses to open in production since 0.2.13 (finding 3).
`@tus/file-store` needs only a folder. With native parts the store holds about one part of an
upload at a time, so the row is Leyyo's flow with the writes of a file store, not with those of a
database: what it would cost with them is not measured. The measured tables below ran on the
memory store.

## What each side writes

| Row                          | Leyyo                                                                                                                                                                                                                                                                                                                                                         | NestJS                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form in memory             | a route of 6 lines and the form DTO; `uploadLimitBytes` of the server raised from its 10 MB to 2 GiB                                                                                                                                                                                                                                                          | a route of 8 lines with `FileInterceptor('video', { limits })` and a `ParseFilePipe`                                                                                                                      |
| a form on disk               | one more line, `@UploadStorage('temp')` or `@UploadStorage({ spillBytes })`; the same handler                                                                                                                                                                                                                                                                 | `storage: diskStorage({ destination })` and a `fileFilter` of 7 lines in the options; another handler (`video.filename` instead of `video.buffer`)                                                        |
| a limit of 16 MiB            | `@Upload({ maxSizeBytes })` on the field of a second DTO (13 lines)                                                                                                                                                                                                                                                                                           | `limits: { fileSize }` in a second set of options (1 line each)                                                                                                                                           |
| the content against the type | nothing in a route: `@Upload({ types })` reads the first bytes of the file once the application imports `@leyyo/file-probe` (1 line of `main.ts`), on every storage                                                                                                                                                                                           | `new ParseFilePipe({ validators: [new FileTypeValidator({ fileType })] })`, 2 lines, on the memory storage only (nvl-t814 of the upload topic)                                                            |
| chunked, resumable           | `@ChunkedUpload({ path, chunkSizeBytes, maxSizeBytes, rules })` on a method (42 lines for two routes), two rule classes (27 lines), and in `main.ts` a bucket and an uploader (5 lines); `bodyLimitBytes` of the server raised to one chunk                                                                                                                   | a service that makes a `Server` of `@tus/server` per size limit with `onUploadCreate` and `onUploadFinish` (45 lines) and a controller that passes `req` and `res` on (12 lines); two packages to install |
| the chunk store              | **252 lines**: `fileChunkStore()` of the sample, the 17 calls of `ChunkStore` on a folder (a record per upload replaced by a rename, a queue per upload so two calls at once never both win), and 2 lines of config for its folder (`SHOP_CHUNK_DIR`); or a database: a record store and `@leyyo/file-chunked-records` (not written here, see "Not measured") | none to write: `new FileStore({ directory })`                                                                                                                                                             |

Lines without blanks and comments, the code of the video routes (`src/videos/`): Leyyo 430 lines
in 9 files (the forms 109 in 5: two form DTOs 29, the answer DTO 22, the shelf 17, the controller
41; the chunked uploads 321 in 4, of which the chunk store 252 in 1) and 9 lines of `main.ts`,
the config and the server setup; NestJS 165 lines
in 6 files (the forms 108 in 4: the form DTO 6, the multer options 27, the shelf service 30, the
controller 45; tus 57 in 2) and 2 lines of the module.

## What the suite asserts

A video of 64 MiB (`ftyp` header of an MP4, then random bytes). "Buffers" are
`process.memoryUsage().arrayBuffers` of the server after a collection (`--expose-gc`), read
through a route of the sample.

### Where the bytes are while the upload runs

| Row            | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | NestJS                                                                                                                                                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| memory         | the buffers hold 48 MiB or more of the 56 sent, no file anywhere; at their peak, when the file is made of what was read, they hold less than 2.5 times the video (twice: 124 MiB to 128 MiB over the start in the runs of 2026-12-10; four times before `@leyyo/server` 2.0.79); the handler writes the video, kept whole by its SHA-256 (nvl-t871)                                                                                                                               | the buffers hold 48 MiB or more of the 56 sent, no file anywhere; the handler writes the video, kept whole (nvl-t879). The peak is not asserted; by hand it is twice the video, as on Leyyo                                                                                                 |
| disk           | `temp` and `spill`: a temp file that grows with the upload, the buffers under 16 MiB over their start; the handler moves it, kept whole, the temp folder empty afterwards (nvl-t872)                                                                                                                                                                                                                                                                                              | `diskStorage`: the file grows in the video folder itself, the buffers under 16 MiB over their start; kept whole (nvl-t880)                                                                                                                                                                  |
| chunked        | the creation answers 201 with `Location` and `Tus-Max-Size`; every chunk 204 with `Upload-Offset`. After 48 MiB the buffers are under 24 MiB over their start and the bytes are on disk as parts of 5 MiB in `.leyyo-tmp` of the bucket's root; the last chunk answers the handler's receipt (200), the object is whole and the parts are gone (nvl-t873)                                                                                                                         | the creation answers 201 with `Location`; every chunk 204. After 48 MiB the buffers are under 24 MiB over their start and the file of the upload in the store is 48 MiB; the last chunk answers what `onUploadFinish` returns (200), the file is whole, its `.json` record stays (nvl-t881) |
| chunked, costs | the six chunks of 48 MiB take less than ten times the processor time of a whole form of 64 MiB on the temp storage and less than 1 s in all (574 ms to 643 ms in sixteen runs of 2026-12-10, 96 ms to 107 ms a chunk; about 1.9 s a chunk before `@leyyo/server` 2.0.79). The process is less than 192 MiB larger after any of them (58 MiB to 114 MiB; 253 MiB to 330 MiB before `@leyyo/core` 2.0.170), with the buffers and the heap where they were (nvl-t873); see finding 1 | the six chunks take less than ten times the processor time of a form of 64 MiB on the disk storage (325 ms to 386 ms in the same sixteen runs, 54 ms to 64 ms a chunk) and the process is never 128 MiB larger after one of them (10 MiB to 33 MiB; nvl-t881)                               |

### A limit of 16 MiB against the 64 MiB

| Row     | Leyyo                                                                                                                                                                                                                                                                                 | NestJS                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | 413 `leyyo.http.UploadTooLargeError`, `The file of video is larger than 16777216 bytes`, **while the client still sends**: it has written between 16 and 48 MiB of the 64 when the answer comes (the server reads 8 MiB past the limit); no temp file and no video is left (nvl-t874) | 413 `File too large` **once the client sent all 64 MiB**, on the memory and on the disk storage: multer cuts the file at the limit and reads the rest to its end; nothing is left (nvl-t882) |
| chunked | 413 `leyyo.file.chunked.ChunkedUploadTooLargeError`, `An upload may have at most 16777216 bytes`, at the creation, before a byte of the file; the answer carries `Tus-Max-Size: 16777216` (nvl-t874)                                                                                  | 413 `Maximum size exceeded` at the creation, before a byte of the file (nvl-t882)                                                                                                            |

What the connection of Leyyo's refused form does afterwards is the first finding of the upload
topic (nvl-t805): it stays open with the rest of the body not taken.

### The connection cut at 60 %

| Row     | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                           | NestJS                                                                                                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | the temp file is removed and no video is kept; there is nothing to go on with, the client sends the 64 MiB again from the first byte and that upload is kept whole (nvl-t875)                                                                                                                                                                                                                                                   | the half-written file is removed from the video folder, with `ERROR [ExceptionsHandler] Error: Request aborted` in the log; nothing to go on with, the second upload is kept whole (nvl-t883)     |
| chunked | 48 MiB, cut 4.8 MiB into the fourth chunk: `HEAD` answers 200 with `Upload-Offset: 30198988`, **the byte of the cut**, once the server wrote what arrived (finding 9): the cut chunk is kept (five parts of 5 MiB in the bucket's folder, and the file of the cut chunk in the chunk store, whose last 3.8 MiB wait for a part) and the client sends only the rest. The upload then finishes and the object is whole (nvl-t876) | the same cut: `HEAD` answers an offset past the last whole chunk, up to the byte of the cut: **what arrived of the cut chunk is kept**. The upload then finishes and the file is whole (nvl-t884) |
| chunked | an upload the client leaves after its first chunk stays open: one part of 5 MiB and the record of the multipart upload in `.leyyo-tmp` of the bucket's root, its record and the chunk (`upload.json`, `0.chunk`) in the chunk store, `HEAD` 200 with `Upload-Expires` 24 hours after the chunk (`expiresInMs`); nothing removes it sooner (nvl-t876)                                                                            | the same upload stays open: its file of 8 MiB and its record in the store, `HEAD` 200 **without** `Upload-Expires`: `new FileStore({ directory })` sets no expiry (nvl-t884)                      |
| chunked | a terminated upload (`DELETE`, 204) leaves no part in the bucket's root and no file in the chunk store, and its address answers 404 (nvl-t876)                                                                                                                                                                                                                                                                                  | a terminated upload (`DELETE`, 204) leaves neither its file nor its record, and its address answers 404 (nvl-t884)                                                                                |

### Three uploads at once

| Row     | Leyyo                                                                                                                                                                                                                                                                                                               | NestJS                                                                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | three videos of 64 MiB on the temp storage: all three 201 and whole; the buffers grow by less than 96 MiB of their 192 (nvl-t877)                                                                                                                                                                                   | three videos of 64 MiB on the disk storage: all three 201 and whole; the buffers grow by less than 96 MiB (nvl-t885)                          |
| chunked | three videos of 16 MiB in chunks, sent by a client that goes on after a 5xx as a tus client does (`HEAD`, then `PATCH` from there): all three end 200 and whole, no part left, **no chunk answered 5xx** and no `leyyo.bucket.BucketTimeoutError` in the log, on a busy machine either (nvl-t877; finding 7, fixed) | the same three videos of 16 MiB with the same client: all three 200 and whole, **no chunk answered 5xx**, on a busy machine either (nvl-t885) |

The memory rows are not run three at once in the suite; the command does it. The machine of the
runs of 2026-12-10 was busy (a load average of 30 to 43 on 16 cores, other suites of this
repository beside it): nvl-t877 ran eleven times and its three chunked uploads five more times by
hand, 48 uploads, and no chunk was answered 5xx. Before `@leyyo/bucket-fs` 2.0.29 the last chunk
of one or two of the three answered 504 on such a machine (finding 7).

### A program sent as `image/png`

2 MiB that start with the `MZ` header of a Windows program, declared `image/png`, file name
`poster.png`.

| Row                      | Leyyo                                                                                                                                                                                                                                                                  | NestJS                                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| memory                   | 422 `leyyo.http.UploadContentMismatchError`, `The content of the file of video is application/x-msdownload, not image/png`, with `field`, `declared` and `detected` in its params; nothing kept: `@Upload({ types })` reads the first bytes of the file (nvl-t878)     | 400 `Validation failed (current file type is application/x-msdownload, expected type is /^(video\/mp4\|image\/png)$/)`, nothing kept: `FileTypeValidator` reads the buffer (nvl-t886) |
| disk                     | `temp` and `spill`: the same 422, nothing kept, no temp file left (nvl-t878)                                                                                                                                                                                           | 201, kept as `image/png`: the `fileFilter` reads the declared type (nvl-t886)                                                                                                         |
| chunked                  | the creation is taken (201, the declared type is one of the list); the last chunk answers 422 `leyyo.file.probe.FileTypeMismatchError`, `The content of the file is application/x-msdownload, not image/png`; no object, no part, the upload is gone (nvl-t878)        | 200, kept as `image/png`: tus knows the declared type and nothing of the content (nvl-t886)                                                                                           |
| an MP4 declared as a PNG | a form on every storage: 422 `leyyo.http.UploadContentMismatchError`, `The content of the file of video is video/mp4, not image/png` (finding 8, fixed); chunked: 422 `The content of the file is video/mp4, not image/png` at the last chunk, nothing kept (nvl-t878) | memory: 201, kept as `image/png`: the content is a type of the list, so the validator passes it (nvl-t886)                                                                            |
| `text/plain`             | a form on every storage: 422 `leyyo.http.UploadTypeError`, `The file of video must be one of video/mp4, image/png`; chunked: 422 at the creation, `Must be one of the media types video/mp4, image/png` (`rules.declared`; nvl-t878)                                   | chunked: 415 at the creation, the text the developer threw in `onUploadCreate` (nvl-t886); a form is not sent                                                                         |

Leyyo's magic-byte check: the form reader of `@leyyo/server` (since 2.0.79) calls `@leyyo/file-probe`
0.1.8 for every file of an `@Upload({ types })` field once the application imported that package
(the sample imports it in `main.ts`); without the import only the declared type is checked, as
`@leyyo/server` 2.0.78 did (nvl-t807 of the upload topic), and each such route is warned of once
at the start (`leyyo.http.upload.content.unchecked`, read in its README, not run here).
`@leyyo/file-chunked` calls the probe by itself. The sample had a route whose handler probed the
temp file (`/videos/checked`, 20 lines of the shelf); it is removed, since the reader refuses the
file before a handler runs.

## The measurement

```sh
node workspaces/large-upload/commands/measure.cjs            # 500 MB and 1 GB, three runs each
node workspaces/large-upload/commands/measure.cjs --quick    # 48 MB, one run: proves the command
```

Flags: `--sizes 500,1000` (MB of 10^6 bytes), `--runs 3`, `--rows nest-memory,leyyo-temp,...`,
`--only upload,limit,cut,three,content`, `--no-build`. The real run took 1732 s (29 minutes) on the
machine of "The run" below, about 1500 s of it the chunked row of Leyyo (its six single uploads
and its three at once; see the findings); nothing else should run beside it, the other suites of
this repository least of all. It writes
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

Measured 2026-12-06 on Node.js 24.22.1, darwin 24.2.0 arm64, Apple M3 Max (16 cores, 64 GiB), in 1732 s. 3 run(s) per row and size: the median, with the lowest and the highest in brackets. The folder of the run under the temp folder of the system held at most 2491.7 MiB at once (read about once a second).

The packages are those the "Tested" line names for 2026-12-06; the JSON of the run lists them. The machine was not
idle when the command started: its load average was about 10 on 16 cores. What that does to the
rows is said under "One upload".

### One upload

| Row                                                             | Size    | Kept whole | Time                         | Peak RSS                        | RSS before                   | Peak heap used                | Peak buffers                    | Processor time               | Longest wait of a small request | Peak RSS under 512 MiB |
| --------------------------------------------------------------- | ------- | ---------- | ---------------------------- | ------------------------------- | ---------------------------- | ----------------------------- | ------------------------------- | ---------------------------- | ------------------------------- | ---------------------- |
| NestJS `FileInterceptor`, memory storage (the default)          | 500 MB  | 3 of 3     | 464 ms (450 ms to 663 ms)    | 1082 MiB (1080 MiB to 1084 MiB) | 126 MiB (124 MiB to 126 MiB) | 31 MiB (30 MiB to 31 MiB)     | 954 MiB (954 MiB to 954 MiB)    | 636 ms (611 ms to 679 ms)    | 5 ms (4 ms to 6 ms)             | no                     |
| NestJS `FileInterceptor`, `diskStorage`                         | 500 MB  | 3 of 3     | 361 ms (358 ms to 364 ms)    | 295 MiB (291 MiB to 309 MiB)    | 125 MiB (122 MiB to 127 MiB) | 28 MiB (28 MiB to 28 MiB)     | 30 MiB (9 MiB to 46 MiB)        | 702 ms (678 ms to 714 ms)    | 2 ms (1 ms to 2 ms)             | yes                    |
| NestJS with `@tus/server` and `@tus/file-store`                 | 500 MB  | 3 of 3     | 411 ms (409 ms to 451 ms)    | 352 MiB (279 MiB to 358 MiB)    | 125 MiB (124 MiB to 126 MiB) | 28 MiB (28 MiB to 29 MiB)     | 64 MiB (16 MiB to 75 MiB)       | 873 ms (847 ms to 938 ms)    | 2 ms (2 ms to 2 ms)             | yes                    |
| Leyyo form, memory storage (the default)                        | 500 MB  | 3 of 3     | 606 ms (599 ms to 894 ms)    | 2051 MiB (2049 MiB to 2052 MiB) | 141 MiB (139 MiB to 141 MiB) | 28 MiB (26 MiB to 29 MiB)     | 1908 MiB (1908 MiB to 1908 MiB) | 870 ms (861 ms to 1.1 s)     | 7 ms (7 ms to 181 ms)           | no                     |
| Leyyo form, `@UploadStorage('temp')`                            | 500 MB  | 3 of 3     | 350 ms (346 ms to 381 ms)    | 269 MiB (253 MiB to 284 MiB)    | 141 MiB (136 MiB to 141 MiB) | 26 MiB (26 MiB to 26 MiB)     | 17 MiB (9 MiB to 24 MiB)        | 668 ms (649 ms to 732 ms)    | 1 ms (1 ms to 2 ms)             | yes                    |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`             | 500 MB  | 3 of 3     | 362 ms (338 ms to 402 ms)    | 281 MiB (277 MiB to 365 MiB)    | 142 MiB (139 MiB to 142 MiB) | 29 MiB (26 MiB to 29 MiB)     | 22 MiB (8 MiB to 32 MiB)        | 701 ms (651 ms to 737 ms)    | 2 ms (2 ms to 4 ms)             | yes                    |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket | 500 MB  | 3 of 3     | 111.9 s (110.2 s to 112.6 s) | 2073 MiB (2056 MiB to 2173 MiB) | 202 MiB (201 MiB to 202 MiB) | 753 MiB (753 MiB to 753 MiB)  | 82 MiB (79 MiB to 82 MiB)       | 114.0 s (112.0 s to 114.7 s) | 1869 ms (1774 ms to 2022 ms)    | no                     |
| NestJS `FileInterceptor`, memory storage (the default)          | 1000 MB | 3 of 3     | 1.2 s (905 ms to 1.3 s)      | 2041 MiB (2040 MiB to 2042 MiB) | 126 MiB (125 MiB to 127 MiB) | 30 MiB (30 MiB to 31 MiB)     | 1908 MiB (1908 MiB to 1908 MiB) | 1.3 s (1.2 s to 1.4 s)       | 4 ms (4 ms to 226 ms)           | no                     |
| NestJS `FileInterceptor`, `diskStorage`                         | 1000 MB | 3 of 3     | 758 ms (684 ms to 926 ms)    | 292 MiB (258 MiB to 390 MiB)    | 125 MiB (122 MiB to 126 MiB) | 28 MiB (28 MiB to 29 MiB)     | 31 MiB (28 MiB to 32 MiB)       | 1.4 s (1.3 s to 1.7 s)       | 3 ms (3 ms to 4 ms)             | yes                    |
| NestJS with `@tus/server` and `@tus/file-store`                 | 1000 MB | 3 of 3     | 926 ms (852 ms to 978 ms)    | 364 MiB (349 MiB to 372 MiB)    | 126 MiB (126 MiB to 126 MiB) | 28 MiB (28 MiB to 28 MiB)     | 36 MiB (33 MiB to 65 MiB)       | 1.9 s (1.7 s to 2.0 s)       | 2 ms (2 ms to 2 ms)             | yes                    |
| Leyyo form, memory storage (the default)                        | 1000 MB | 3 of 3     | 2.0 s (2.0 s to 2.3 s)       | 3699 MiB (3074 MiB to 3969 MiB) | 141 MiB (141 MiB to 142 MiB) | 30 MiB (30 MiB to 30 MiB)     | 3815 MiB (3815 MiB to 3815 MiB) | 2.2 s (2.0 s to 2.4 s)       | 1002 ms (467 ms to 1115 ms)     | no                     |
| Leyyo form, `@UploadStorage('temp')`                            | 1000 MB | 3 of 3     | 709 ms (707 ms to 749 ms)    | 326 MiB (320 MiB to 345 MiB)    | 138 MiB (138 MiB to 139 MiB) | 30 MiB (27 MiB to 31 MiB)     | 62 MiB (29 MiB to 73 MiB)       | 1.3 s (1.3 s to 1.3 s)       | 4 ms (2 ms to 5 ms)             | yes                    |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`             | 1000 MB | 3 of 3     | 722 ms (682 ms to 834 ms)    | 317 MiB (311 MiB to 345 MiB)    | 140 MiB (139 MiB to 141 MiB) | 29 MiB (27 MiB to 30 MiB)     | 47 MiB (42 MiB to 70 MiB)       | 1.4 s (1.3 s to 1.5 s)       | 5 ms (2 ms to 5 ms)             | yes                    |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket | 1000 MB | 3 of 3     | 220.6 s (216.0 s to 227.4 s) | 2228 MiB (1537 MiB to 2511 MiB) | 205 MiB (200 MiB to 206 MiB) | 754 MiB (679 MiB to 1568 MiB) | 87 MiB (71 MiB to 103 MiB)      | 224.6 s (220.1 s to 232.5 s) | 1785 ms (1710 ms to 1823 ms)    | no                     |

What the rows say, like with like. A file of 500 MB is 477 MiB, one of 1000 MB is 954 MiB; a
chunked upload of them is 60 and 120 chunks of 8 MiB.

- **A form on disk: equal.** `diskStorage`, `temp` and `spill` take 350 ms to 362 ms for 500 MB
  and 709 ms to 758 ms for 1000 MB, and 668 ms to 702 ms and 1.3 s to 1.4 s of processor time;
  the ranges overlap. The peak RSS is 269 MiB to 295 MiB at 500 MB and 292 MiB to 326 MiB at
  1000 MB: it does not grow with the file, and every row stays under 512 MiB. At 500 MB the temp
  row is 26 MiB under `diskStorage` and their ranges do not overlap (253 MiB to 284 MiB, 291 MiB
  to 309 MiB); at 1000 MB it is 34 MiB over it and they do (320 MiB to 345 MiB, 258 MiB to
  390 MiB). Leyyo's process starts 16 MiB larger (141 MiB against 125 MiB). A small request
  waits 1 ms to 5 ms.
- **A form on the default (memory) storage: NestJS holds half of what Leyyo holds.** The peak of
  the buffers is twice the file on multer (954 MiB and 1908 MiB) and four times the file on Leyyo
  (1908 MiB and 3815 MiB), read without a forced collection. The peak RSS is 1082 MiB against
  2051 MiB at 500 MB and 2041 MiB against 3699 MiB at 1000 MB. The time at 500 MB is 464 ms
  against 606 ms with ranges that overlap (450 ms to 663 ms, 599 ms to 894 ms); at 1000 MB it is
  1.2 s (905 ms to 1.3 s) against 2.0 s (2.0 s to 2.3 s), with 1.3 s against 2.2 s of processor
  time. At 1000 MB a small request waited 1002 ms (467 ms to 1115 ms) on Leyyo and 4 ms (4 ms to
  226 ms) on NestJS. No memory row stays under 512 MiB on either side.
- **Chunked, tus against tus: NestJS is ahead by more than a hundred times in time and processor
  time.** `@tus/server` takes 411 ms (409 ms to 451 ms) for 500 MB and 926 ms (852 ms to 978 ms)
  for 1000 MB, with 873 ms and 1.9 s of processor time, a peak RSS of 352 MiB and 364 MiB, a
  peak heap of 28 MiB, and a small request waits 2 ms. Leyyo's `@ChunkedUpload` takes 111.9 s
  (110.2 s to 112.6 s) and 220.6 s (216.0 s to 227.4 s), with 114.0 s and 224.6 s of processor
  time, a peak RSS of 2073 MiB and 2228 MiB (1537 MiB to 2511 MiB), a peak heap of 753 MiB and
  754 MiB (679 MiB to 1568 MiB), and a small request waits 1869 ms and 1785 ms. That is about
  270 and 240 times the time, about 130 and 120 times the processor time and about 6 times the
  peak RSS.
- **What a chunk costs.** Per chunk of 8 MiB Leyyo spends about 1.9 s of processor time at both
  sizes (114.0 s for 60 chunks, 224.6 s for 120) and tus about 15 ms (873 ms, 1.9 s). Leyyo's
  time and processor time double with the file; its peak RSS does not (the ranges of the two
  sizes overlap, about 1.9 GiB over the 202 MiB of the start), so the memory is what one chunk
  takes, not what the upload piles up. The longest wait of a small request is the time of one
  chunk. The same 500 MB as a form on the temp storage take Leyyo 350 ms and 269 MiB.
- **Under 512 MiB**: the disk rows of both sides and tus, at both sizes. Not the memory rows of
  either side, and not Leyyo's chunked row.

The load of the machine: the lowest and the median of a row are close and a single run is high
in some form rows (663 ms over a median of 464 ms, 894 ms over 606 ms, 926 ms over 758 ms; a
wait of 181 ms and one of 226 ms where the median is 7 ms and 4 ms), which is what other work on
the machine looks like. The only reading that rests on such a range is the time of the memory
rows at 500 MB, said as overlapping above. The ranges of Leyyo's chunked row are within 3 % of
its median in time; its peak RSS at 1000 MB is wide (1537 MiB to 2511 MiB), which does not
change the answer to 512 MiB. At 1000 MB the peak RSS of Leyyo's memory row (3699 MiB) is under
the peak of its buffers (3815 MiB): the two are read by different means, 50 ms and 250 ms apart,
and macOS does not count compressed pages in the RSS.

### 1000 MB against a limit of 16 MiB

| Row                                                             | Answer                                                                                        | Refused                                    | The client had sent | Time to the answer | Left on disk 1 s later |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------- | ------------------ | ---------------------- |
| NestJS `FileInterceptor`, memory storage (the default)          | 413 `File too large`                                                                          | after all was received                     | 953.7 MiB           | 495 ms             | nothing                |
| NestJS `FileInterceptor`, `diskStorage`                         | 413 `File too large`                                                                          | after all was received                     | 953.7 MiB           | 553 ms             | nothing                |
| NestJS with `@tus/server` and `@tus/file-store`                 | 413 `Maximum size exceeded`                                                                   | at the creation, before a byte of the file | 0 MiB               | 7 ms               | nothing                |
| Leyyo form, `@UploadStorage('temp')`                            | 413 leyyo.http.UploadTooLargeError `The file of video is larger than 16777216 bytes`          | while the client still sends               | 26 MiB              | 26 ms              | nothing                |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket | 413 leyyo.file.chunked.ChunkedUploadTooLargeError `An upload may have at most 16777216 bytes` | at the creation, before a byte of the file | 0 MiB               | 7 ms               | nothing                |

One run per row. A form: Leyyo answers after 26 ms, when the client has sent 26 MiB; multer
answers after 495 ms and 553 ms, when all 953.7 MiB have arrived. Chunked: both refuse at the
creation in 7 ms, before a byte of the file. Nothing is left on disk on any row.

### 500 MB, the connection cut at 60 %

| Row                                                             | On disk after the cut | Can go on    | Stands at | Sent again | Finished whole afterwards |
| --------------------------------------------------------------- | --------------------- | ------------ | --------- | ---------- | ------------------------- |
| NestJS `FileInterceptor`, memory storage (the default)          | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| NestJS `FileInterceptor`, `diskStorage`                         | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| NestJS with `@tus/server` and `@tus/file-store`                 | 1 file(s), 286.1 MiB  | yes (`HEAD`) | 286.1 MiB | 0 MiB      | yes                       |
| Leyyo form, memory storage (the default)                        | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo form, `@UploadStorage('temp')`                            | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`             | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket | 56 file(s), 280 MiB   | yes (`HEAD`) | 280 MiB   | 6.1 MiB    | yes                       |

One run per row. A form cannot go on, on either side: the 286.1 MiB are sent again. tus goes on
at the byte of the cut and sends nothing twice; Leyyo goes on at the end of the last whole chunk
(280 MiB, held as 56 parts of 5 MiB) and sends 6.1 MiB again, 1.3 % of the file and never more
than one chunk.

### Three uploads of 500 MB at once

This table is of the run of 2026-12-10 (`--only three`, 362 s, a load average of about 6 on 16
cores; `results/large-upload-2026-12-10.json`); the other tables are of 2026-12-06. The same
rows on 2026-12-06, with a load average of about 10, are in `results/large-upload-2026-12-06.json`.

| Row                                                             | Kept whole | Time for all three | Each                         | Peak RSS | Peak buffers | Processor time | Longest wait of a small request |
| --------------------------------------------------------------- | ---------- | ------------------ | ---------------------------- | -------- | ------------ | -------------- | ------------------------------- |
| NestJS `FileInterceptor`, memory storage (the default)          | 3 of 3     | 2.1 s              | 2.0 s (1.9 s to 2.0 s)       | 2996 MiB | 2343 MiB     | 2.1 s          | 328 ms                          |
| NestJS `FileInterceptor`, `diskStorage`                         | 3 of 3     | 1.0 s              | 974 ms (971 ms to 975 ms)    | 424 MiB  | 73 MiB       | 2.1 s          | 5 ms                            |
| NestJS with `@tus/server` and `@tus/file-store`                 | 3 of 3     | 1.0 s              | 895 ms (893 ms to 897 ms)    | 647 MiB  | 68 MiB       | 2.3 s          | 2 ms                            |
| Leyyo form, memory storage (the default)                        | 3 of 3     | 1.8 s              | 1.7 s (1.7 s to 1.7 s)       | 4451 MiB | 3815 MiB     | 2.9 s          | 249 ms                          |
| Leyyo form, `@UploadStorage('temp')`                            | 3 of 3     | 1.1 s              | 1.0 s (1.0 s to 1.0 s)       | 435 MiB  | 37 MiB       | 2.0 s          | 5 ms                            |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`             | 3 of 3     | 1.0 s              | 988 ms (987 ms to 990 ms)    | 456 MiB  | 63 MiB       | 2.0 s          | 5 ms                            |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket | 3 of 3     | 342.8 s            | 342.5 s (342.5 s to 342.5 s) | 2715 MiB | 148 MiB      | 354.1 s        | 5477 ms                         |

One run per row, so there are no ranges.

- **Forms on disk: equal.** 1.0 s to 1.1 s for all three, 2.0 s to 2.1 s of processor time, a
  small request waits 5 ms. The peak RSS is 424 MiB on `diskStorage`, 435 MiB on `temp` and
  456 MiB on `spill`: all three under 512 MiB in this run. On 2026-12-06 they were 493 MiB,
  670 MiB and 568 MiB, so only `diskStorage` was under it: the peak RSS of these rows varies
  between runs by more than the rows differ.
- **Forms in memory**: 2.1 s and a peak RSS of 2996 MiB on NestJS, 1.8 s and 4451 MiB on Leyyo;
  a small request waits 328 ms and 249 ms.
- **Chunked**: tus takes 1.0 s for all three with 2.3 s of processor time and a peak RSS of
  647 MiB; a small request waits 2 ms. Leyyo takes 342.8 s (each upload 342.5 s) with 354.1 s of
  processor time and a peak RSS of 2715 MiB, and a small request waited 5.5 s. The time is that
  of the 180 chunks one after the other (three times the 114.0 s of one upload is 342 s): the
  chunks of the three uploads are copied one at a time on the one thread, and a small request
  waits behind up to three of them (about 1.9 s each). On 2026-12-06 the same row took 500.6 s
  with 322.1 s of processor time and a small request waited 190 s; this run did not repeat
  either number, so they were the load of the machine that day, not the row.

### A program of 2 MiB sent as `image/png`

| Row                                                                            | Answer                                                                                                                 | Kept |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ---- |
| NestJS `FileInterceptor`, memory storage (the default)                         | 400 `Validation failed (current file type is application/x-msdownload, expected type is /^(video\/mp4\|image\/png)$/)` | no   |
| NestJS `FileInterceptor`, `diskStorage`                                        | 201                                                                                                                    | yes  |
| NestJS with `@tus/server` and `@tus/file-store`                                | 200                                                                                                                    | yes  |
| Leyyo form, memory storage (the default)                                       | 201                                                                                                                    | yes  |
| Leyyo form, `@UploadStorage('temp')`                                           | 201                                                                                                                    | yes  |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                            | 201                                                                                                                    | yes  |
| Leyyo `@ChunkedUpload` (tus), memory chunk store, folder bucket                | 422 leyyo.file.probe.FileTypeMismatchError `The content of the file is application/x-msdownload, not image/png`        | no   |
| Leyyo form, temp storage, the handler probes the content (`@leyyo/file-probe`) | 422 leyyo.core.ValidationError `Must be one of the media types video/mp4, image/png`                                   | no   |

The answers of the suite (nvl-t878, nvl-t886), with the built applications: `FileTypeValidator`
on the memory storage, Leyyo's chunked upload and Leyyo's probing handler refuse the program; the
other rows keep it as `image/png`.

## Where NestJS is ahead or equal

The numbers of the measurement in this section are those of the tables above (2026-12-06 and
2026-12-10, before the fixes); what the suite asserts is of the packages of the "Tested" line.

- **Equal, a form on disk** (nvl-t872, nvl-t880; "One upload"): both write the file to disk as it
  arrives. 500 MB take 361 ms on `diskStorage`, 350 ms on `temp` and 362 ms on `spill`, 1000 MB
  758 ms, 709 ms and 722 ms, with overlapping ranges and the same processor time; the peak RSS is
  269 MiB to 326 MiB on every row and size, under 512 MiB. Three at once: 1.0 s to 1.1 s on both
  sides.
- **Equal now, the memory of a form on the default storage** (nvl-t871, nvl-t879): both hold the
  whole file in buffers, twice at their peak. Run by hand on 2026-12-10 with a form of 477 MiB,
  a fresh process a run, three runs a side, no forced collection: the buffers peak at 1.99 to
  2.05 times the file on Leyyo and at 1.99 to 2.00 times on multer, the RSS at 1106 MiB to
  1133 MiB and at 1082 MiB to 1087 MiB. The tables above are of `@leyyo/server` 2.0.77, which
  held the file four times (a peak RSS of 2051 MiB against 1082 MiB for 500 MB).
- **Ahead, what a chunk costs, by less than before** (nvl-t881 against nvl-t873): `@tus/server`
  writes a chunk to its file as it arrives. Both sides pass the same yardstick (six chunks in
  less than ten times the processor time of a whole form), and Leyyo's chunks are still the
  dearer ones, by less than twice. In the suite, sixteen runs of 2026-12-10 on a busy machine (a
  load average of 30 to 40 on 16 cores): the six chunks take 574 ms to 643 ms of processor time
  on Leyyo and 325 ms to 386 ms on tus, and the process is 58 MiB to 114 MiB larger after one of
  them on Leyyo and 10 MiB to 33 MiB on tus. By hand through the probe, a fresh process a run:
  a chunk of 8 MiB takes 66 ms to 128 ms on Leyyo (three runs) and 31 ms to 72 ms on tus (five),
  and over six chunks the process grows by 158 MiB to 173 MiB on Leyyo and by 39 MiB to 71 MiB
  on tus; over thirty chunks by 320 MiB to 359 MiB and by 119 MiB, where both level off. On the
  memory store of the tests Leyyo's chunk takes 60 ms to 75 ms (393 ms to 417 ms for six): about
  30 ms of a chunk are the files of the sample's store. The growth is not memory the process
  holds (finding 1). The tables above are of `@leyyo/server` 2.0.77: about 1.9 s a chunk,
  111.9 s against 411 ms for 500 MB.
- **Equal, three forms on disk at once under 512 MiB** ("Three uploads of 500 MB at once"): the
  peak RSS is 424 MiB on `diskStorage`, 435 MiB on `temp` and 456 MiB on `spill` in the run of
  2026-12-10, one run each. On 2026-12-06 only `diskStorage` stayed under it (493 MiB against
  568 MiB and 670 MiB); the two runs differ by more than the rows do.
- **Equal now, where a cut upload goes on** (nvl-t884, nvl-t876): both keep what arrived of the
  cut chunk and go on from that byte. Leyyo dropped the cut chunk whole before `@leyyo/server`
  2.0.79 and `@leyyo/file-chunked` 0.2.13 (the table "500 MB, the connection cut at 60 %" is of
  that time).
- **Ahead, the store of the chunked uploads**: `@tus/file-store` is a folder and one line
  (`new FileStore({ directory })`); Leyyo's stores are a database (`@leyyo/file-chunked-records`)
  or the memory store of the tests, which `@leyyo/file-chunked` 0.2.13 refuses to open in
  production (finding 3). A sample without a database server writes its own: 252 lines here.
  With it both sides keep an unfinished upload over a restart of the process (by hand, see
  finding 3).
- **Equal, a limit on a chunked upload** (nvl-t874, nvl-t882): both refuse at the creation,
  before a byte of the file.
- **Equal now, three chunked uploads at once on a busy machine** (nvl-t885, nvl-t877): no chunk
  is answered 5xx on either side. Before `@leyyo/bucket-fs` 2.0.29, with 14 processes spinning
  beside the application on 16 cores, Leyyo answered the last chunk of 10 of 33 uploads 504 and
  `@tus/server` 12 of 12 uploads 200 (finding 7).
- **Equal, the cleanup** (nvl-t875, nvl-t883; nvl-t876, nvl-t884): a cut form and a terminated
  chunked upload leave nothing.

Where Leyyo is ahead: a form past its limit is refused while the client still sends, not after
all of it arrived (nvl-t874 against nvl-t882; with 1000 MB against 16 MiB, after 26 ms and
26 MiB where multer answers after about 0.5 s and all 953.7 MiB); the content of a file is
checked against its declared type on every storage and in the chunked upload, with one import and
no line in a route (nvl-t878), where `FileTypeValidator` works on the memory storage only and the
disk storage and tus keep a program as a PNG (nvl-t886); an MP4 declared as a PNG is refused as a
mismatch, by an error of its own that names both types, where `FileTypeValidator` passes it
(nvl-t878, nvl-t886); the declared type and name of
a chunked upload are checked by rule classes, not by code in a hook; a cut form leaves no error
line in the log (nvl-t809 of the upload topic against nvl-t883); the same handler for every
storage; a chunked upload the client leaves expires by itself 24 hours after its last chunk
(`Upload-Expires`, nvl-t876), where the tus store as the sample sets it up gives it no expiry
(nvl-t884; `@tus/file-store` has `expirationPeriodInMilliseconds` and `cleanUpExpiredUploads` for
it, not set up here; neither expiry was run to its end).

## Findings against Leyyo

Findings 1, 7 and 8 were reported to the Leyyo side as defects on 2026-12-10 and fixed the same
day; what the suite asserts is the released behaviour. The numbers of the measurement are still
those of the versions named with each table.

1. **A chunk of a chunked upload cost the server seconds of processor time and hundreds of
   mebibytes** (nvl-t873). Fixed in `@leyyo/server` 2.0.79 and `@leyyo/core` 2.0.170. Six chunks
   of 8 MiB take 574 ms to 643 ms of processor time in the suite (sixteen runs of 2026-12-10 on
   a busy machine; less than the 1 s the test allows and less than ten times a whole form of
   64 MiB, 166 ms to 244 ms), and the process is 58 MiB to 114 MiB larger after one of them (the
   test allows 192 MiB). Was, first: `inputOf` of `dist/server/server.js` of `@leyyo/server`
   2.0.77 built `{ ...body, ...request.params }` for a route with a path parameter, and its test
   `isRecord` was true for the `Uint8Array` of a chunk, so the 8 MiB were copied into an object
   with one property per byte, on the main thread: about 1.9 s of processor time per chunk in
   the measurement ("One upload"; 114.0 s for the 60 chunks of 500 MB), and a small request
   waited that long. Was, second, up to `@leyyo/core` 2.0.169: `opaque` of the input walk read a
   value of a type that is kept as it came with `Object.values(current)`, and the chunk of a
   `PATCH` is such a value: 8 MiB became an array of 8 388 608 numbers (about 64 MiB of heap), a
   chunk; the six chunks took 876 ms to 972 ms and the process was 253 MiB to 330 MiB larger.
   Since 2.0.170 a typed array, a `Buffer`, an `ArrayBuffer`, a `Blob` and a stream are leaves.
   What is left: the resident memory still grows more than on tus (10 MiB to 33 MiB in the
   suite; by hand in a fresh process 158 MiB to 173 MiB against 39 MiB to 71 MiB over six
   chunks, 320 MiB to 359 MiB against 119 MiB over thirty). It is not memory the process holds:
   after twenty chunks `vmmap --summary` of the two processes shows a physical footprint of
   89 MiB on Leyyo and 91 MiB on tus, and the difference in the `MALLOC_MEDIUM` regions, 303 MiB
   resident of which 5 MiB are dirty on Leyyo, 92 MiB of which 6 MiB on tus: pages the allocator
   freed and the system has not taken back. They come from holding a chunk whole: `readBytes`
   of `dist/server/body.js` of `@leyyo/server` 2.0.80 gathers the body and joins it
   (`Buffer.concat`, 8 MiB), `readBody` copies it once more for `body`
   (`new Uint8Array(bytes)`, 8 MiB, next to `raw`), and the part cutter of
   `@leyyo/file-chunked` fills a part of 5 MiB; after a chunk and a forced collection the
   process still holds 16 MiB of buffers. `@tus/server` pipes the request into its file.
2. **A cut chunk was dropped whole** (nvl-t876). Fixed in `@leyyo/server` 2.0.79 with
   `@leyyo/file-chunked` 0.2.13: the bytes that arrived before the cut are kept and `HEAD`
   answers the byte of the cut, as tus does (nvl-t884). Was: the upload stood at the end of its
   last whole chunk and the cut chunk was sent again whole.
3. **No store for chunked uploads without a database.** `@leyyo/file-chunked` has the store of
   a database and `memoryChunkStore()`, the store of the tests, which refuses to open in
   production since 0.2.13 (and with neither `DEPLOY_ENV` nor `NODE_ENV` set): the start fails
   with `leyyo.file.chunked.memory-in-production`,
   `The memory chunk store of the tests is attached in production` (run by hand, 2026-12-10;
   before 0.2.13 it attached in production without a word, and the command ran the chunked row
   so). There is no store on files or on a bucket and no way to opt in, so the sample writes
   252 lines, `fileChunkStore()`, where `@tus/file-store` needs none. With it the application
   starts under `NODE_ENV=production` and `DEPLOY_ENV=production` and takes a chunked upload
   (by hand, 2026-12-10), and an upload cut in its second chunk is still there after the process
   was stopped and started again, also after a `SIGKILL`: `HEAD` answers the byte of the cut and
   the upload finishes whole; so it does on tus. That is not in the suite: the id range of the
   topic has no free number for the test.
4. **The content class of the README is warned about** (nvl-t873). A class with `mediaType` and
   `sizeBytes`, as the READMEs of `@leyyo/file-chunked` and `@leyyo/file-probe` show it, logs
   `undeclared input fields were dropped` (`key: leyyo.core.dto.input.dropped`, `keys: ["name"]`)
   at `warn` when the first upload is checked: the probe hands the class a `name` it does not
   declare. The same classes without `@Fqn`, as the READMEs show them, log the developer warning
   `leyyo.core.fqn.missing` ("VideoContent reaches a contract (an API document, a schema or the
   wire) without an FQN"); the sample gives them an FQN (run by hand before that).
5. **The type of a form was the declared one** (nvl-t878). Fixed in `@leyyo/server` 2.0.79 with
   `@leyyo/file-probe` 0.1.8: once the application imports `@leyyo/file-probe`,
   `@Upload({ types })` reads the first bytes of the file and refuses a program sent as
   `image/png` with 422 on every storage (`leyyo.http.UploadContentMismatchError` since
   `@leyyo/server` 2.0.80, `leyyo.http.UploadTypeError` in 2.0.79). Was: kept as `image/png` by every form route;
   the sample probed the temp file in a handler of its own.
6. **A bucket attached too late answers 503** (run by hand on 2026-12-06, not in the suite and
   not run again). With `BucketFs.create('videos').configure({...}).attach()` in an
   `@OnBootstrap()` method, next to the HTTP server, the application starts and the creation of
   a chunked upload answers 503 `leyyo.bucket.BucketUnavailableError`, `Bucket videos is
unavailable (multipart)`. Attached in `main.ts` before `lifecycle.start()`, as the READMEs do,
   it works. Nothing at the start says that the attach came too late.
7. **Three chunked uploads at once: on a busy machine a last chunk answered 504, and the upload
   stayed open at its full length with no object** (nvl-t877; found 2026-12-10). Fixed in
   `@leyyo/bucket-fs` 2.0.29: only the time of the file system counts against the time limit of
   the folder bucket (`requestTimeoutMs`, 5 s a file call), not the time other work held the
   thread; and a chunk no longer holds the thread for seconds (finding 1). nvl-t877 asserts that
   no chunk of the three uploads is answered 5xx and that the log has no
   `leyyo.bucket.BucketTimeoutError`: eleven runs and five more rounds by hand on 2026-12-10, 48
   uploads beside the other suites of this repository (a load average of 30 to 43 on 16 cores),
   none answered 5xx. Was, with `@leyyo/bucket-fs` 2.0.28 and 14 processes that spin beside the
   application: the last chunk of 10 of 33 uploads answered 504
   (`{"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout",...}`, the hidden form
   of `leyyo.bucket.BucketTimeoutError`), the upload stood at its length with no object, and an
   empty `PATCH` there completed it. `@leyyo/file-chunked` 0.2.13 also says that the next `HEAD`
   completes an upload whose every byte arrived and whose completion failed, so that a full
   `Upload-Offset` always means the file exists; no 504 came in these runs, so that is read in
   its README and not run here.
8. **A file whose content contradicts its declared type was refused under the message of another
   error** (nvl-t878; found 2026-12-10). Fixed in `@leyyo/server` 2.0.80: the mismatch is a
   class of its own, 422 `leyyo.http.UploadContentMismatchError`,
   `The content of the file of video is video/mp4, not image/png`, with `field`, `declared` and
   `detected` in its params, for an MP4 declared as `image/png` and for a program declared so;
   `leyyo.http.UploadTypeError` (`The file of video must be one of video/mp4, image/png`, with
   `field` and `types`) stays for a declared type the field does not take. Was, in 2.0.79: both
   answered `UploadTypeError` with that message, where the declared and the detected type of
   the MP4 are both of the list, and only `params` told what was wrong. The chunked upload
   answers the same file with `leyyo.file.probe.FileTypeMismatchError`,
   `The content of the file is video/mp4, not image/png`, as before.
9. **Right after a cut, `HEAD` still answers the offset before the cut chunk** (nvl-t876; found
   2026-12-10). The server appends what arrived of a cut chunk once it saw the cut, and the
   store then writes it: by hand a `HEAD` 5 ms to 15 ms after the client closed the connection
   answered the offset before the chunk, one 9 ms to 18 ms after it the byte of the cut (three
   runs, the file store of the sample); on tus the first `HEAD`, 3 ms after, answered the byte
   of the cut, since `@tus/file-store` writes as the bytes arrive and reads the offset from the
   size of the file. A client that asks that soon sends the cut chunk from its start, and that
   `PATCH` is at the wrong offset once the bytes are written. nvl-t876 asks until the offset
   moved (it did within one more `HEAD` in every run) and asserts the byte of the cut then. On
   the memory store of the first round the first `HEAD` answered it in eleven runs.

## Not measured

- **A process under a memory limit of 512 MB**: it needs a container (a cgroup); this topic
  starts none, and macOS has no limit on the resident memory of a process. The tables say
  whether the peak RSS stayed under 512 MiB.
- **Leyyo's chunked upload on the store of a database** (`@leyyo/file-chunked-records` on
  PostgreSQL, the successor of `file-chunked-sql` the task names): it needs a database server.
  What it takes: a record store (`@leyyo/record-postgres`), `recordsChunkStore({ store })` and
  its schema; a chunk is then a row of the database, as base64.
- A chunked upload sent as one `PATCH` (tus-js-client without `chunkSize`, which Leyyo refuses
  with 413 and tus takes), chunk sizes other than 8 MiB, parallel chunks (the `concatenation`
  extension of tus).
- An S3 bucket as the target, `@tus/s3-store`, a bucket without multipart uploads, `as: 'path'`
  and `as: 'buffer'` of `@ChunkedUpload`.
- The Fastify adapter (`@fastify/multipart`), a real network (latency, a slow client, a proxy in
  front), Linux.
- What a crash of the server leaves behind (temp files, parts, tus files, a `.tmp` file or an
  empty folder of the sample's chunk store) and the sweeps that remove it; the sample's chunk
  store with two processes on one folder (it is written for one, as `@tus/file-store` with its
  memory locker is); the expiry of abandoned uploads run to its end (the suite reads `Upload-Expires`,
  nvl-t876, nvl-t884).
- A published tus client (tus-js-client, Uppy); more than three chunked uploads at once; an
  upload whose completion fails (a 504 of the last chunk), which `@leyyo/file-chunked` 0.2.13
  completes at the next `HEAD`.
- A form route of Leyyo without `@leyyo/file-probe` imported (only the declared type is checked
  then, and the route is warned of at the start).
- A virus scan of the content (`@IsVirusFree` of `@leyyo/scanner`).
