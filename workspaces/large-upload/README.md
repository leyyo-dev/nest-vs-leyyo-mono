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
npm test -w @leyyo/nest-vs-leyyo-large-upload                 # the suite, about 20 s
node workspaces/large-upload/commands/measure.cjs             # the measurement, see below
```

It needs no container. Every file is under the temp folder of the system in a folder
`nvl-large-upload-*`, removed when a test file or the command ends, also after a failure; the
suite stops before it starts when that folder has less than 2 GiB free, the command when it has
less than it needs (about 4.1 GiB for the default sizes). The suite holds about 0.6 GiB there at
its peak (three videos of 64 MiB at once, and the objects of Leyyo's bucket until its file ends);
the command prints the peak of its run: 2803.9 MiB in the run of 2026-12-10. The client never holds a video: it makes it a
mebibyte at a time as it sends it.

The small uploads, the limits and the storage of `@leyyo/server` and multer are measured in
[`../upload`](../upload/README.md) (nvl-8) with files of 10 kB to 48 MiB; this topic refers to
its results and does not repeat them.

Tested (2026-12-10, the suite): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`,
`@nestjs/common` and `@nestjs/platform-express` 12.6.3 (Express 5.3.0) with multer 2.5.0 on busboy
1.6.0, file-type 22.3.0, `@tus/server` 2.4.7 with `@tus/file-store` 2.1.2; `@leyyo/core` 2.0.170,
`@leyyo/server` 2.0.82 on `@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67,
`@leyyo/security` 2.0.34, `@leyyo/file-chunked` 0.2.14, `@leyyo/file-probe` 0.1.8,
`@leyyo/file-upload` 0.1.6, `@leyyo/bucket` 2.0.42 with `@leyyo/bucket-fs` 2.0.29. The measured
tables below are of 2026-12-10, with the versions the command printed: the same packages.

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
database: what it would cost with them is not measured.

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

| Row            | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | NestJS                                                                                                                                                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| memory         | the buffers hold 48 MiB or more of the 56 sent, no file anywhere; at their peak, when the file is made of what was read, they hold less than 2.5 times the video (twice: 124 MiB to 128 MiB over the start in the runs of 2026-12-10; four times before `@leyyo/server` 2.0.79); the handler writes the video, kept whole by its SHA-256 (nvl-t871)                                                                                                                                                                                                                           | the buffers hold 48 MiB or more of the 56 sent, no file anywhere; the handler writes the video, kept whole (nvl-t879). The peak is not asserted; by hand it is twice the video, as on Leyyo                                                                                                 |
| disk           | `temp` and `spill`: a temp file that grows with the upload, the buffers under 16 MiB over their start; the handler moves it, kept whole, the temp folder empty afterwards (nvl-t872)                                                                                                                                                                                                                                                                                                                                                                                          | `diskStorage`: the file grows in the video folder itself, the buffers under 16 MiB over their start; kept whole (nvl-t880)                                                                                                                                                                  |
| chunked        | the creation answers 201 with `Location` and `Tus-Max-Size`; every chunk 204 with `Upload-Offset`. After 48 MiB the buffers are under 24 MiB over their start and the bytes are on disk as parts of 5 MiB in `.leyyo-tmp` of the bucket's root; the last chunk answers the handler's receipt (200), the object is whole and the parts are gone (nvl-t873)                                                                                                                                                                                                                     | the creation answers 201 with `Location`; every chunk 204. After 48 MiB the buffers are under 24 MiB over their start and the file of the upload in the store is 48 MiB; the last chunk answers what `onUploadFinish` returns (200), the file is whole, its `.json` record stays (nvl-t881) |
| chunked, costs | the six chunks of 48 MiB take less than ten times the processor time of a whole form of 64 MiB on the temp storage and less than 1 s in all (574 ms to 643 ms in sixteen runs of 2026-12-10, 96 ms to 107 ms a chunk; about 1.9 s a chunk before `@leyyo/server` 2.0.79). The process is less than 128 MiB larger after any of them, the bound of the tus row (53 MiB to 57 MiB in six runs on `@leyyo/server` 2.0.82; 58 MiB to 114 MiB on 2.0.80, 253 MiB to 330 MiB before `@leyyo/core` 2.0.170), with the buffers and the heap where they were (nvl-t873); see finding 1 | the six chunks take less than ten times the processor time of a form of 64 MiB on the disk storage (325 ms to 386 ms in the same sixteen runs, 54 ms to 64 ms a chunk) and the process is never 128 MiB larger after one of them (10 MiB to 33 MiB; nvl-t881)                               |

### A limit of 16 MiB against the 64 MiB

| Row     | Leyyo                                                                                                                                                                                                                                                                                 | NestJS                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | 413 `leyyo.http.UploadTooLargeError`, `The file of video is larger than 16777216 bytes`, **while the client still sends**: it has written between 16 and 48 MiB of the 64 when the answer comes (the server reads 8 MiB past the limit); no temp file and no video is left (nvl-t874) | 413 `File too large` **once the client sent all 64 MiB**, on the memory and on the disk storage: multer cuts the file at the limit and reads the rest to its end; nothing is left (nvl-t882) |
| chunked | 413 `leyyo.file.chunked.ChunkedUploadTooLargeError`, `An upload may have at most 16777216 bytes`, at the creation, before a byte of the file; the answer carries `Tus-Max-Size: 16777216` (nvl-t874)                                                                                  | 413 `Maximum size exceeded` at the creation, before a byte of the file (nvl-t882)                                                                                                            |

What the connection of Leyyo's refused form does afterwards is the first finding of the upload
topic (nvl-t805): it stays open with the rest of the body not taken.

### The connection cut at 60 %

| Row     | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                              | NestJS                                                                                                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a form  | the temp file is removed and no video is kept; there is nothing to go on with, the client sends the 64 MiB again from the first byte and that upload is kept whole (nvl-t875)                                                                                                                                                                                                                                                                                      | the half-written file is removed from the video folder, with `ERROR [ExceptionsHandler] Error: Request aborted` in the log; nothing to go on with, the second upload is kept whole (nvl-t883)     |
| chunked | 48 MiB, cut 4.8 MiB into the fourth chunk: the first `HEAD` after the cut answers 200 with `Upload-Offset: 30198988`, **the byte of the cut** (it waits for the write of what arrived; finding 9, fixed): the cut chunk is kept (five parts of 5 MiB in the bucket's folder, and the file of the cut chunk in the chunk store, whose last 3.8 MiB wait for a part) and the client sends only the rest. The upload then finishes and the object is whole (nvl-t876) | the same cut: `HEAD` answers an offset past the last whole chunk, up to the byte of the cut: **what arrived of the cut chunk is kept**. The upload then finishes and the file is whole (nvl-t884) |
| chunked | an upload the client leaves after its first chunk stays open: one part of 5 MiB and the record of the multipart upload in `.leyyo-tmp` of the bucket's root, its record and the chunk (`upload.json`, `0.chunk`) in the chunk store, `HEAD` 200 with `Upload-Expires` 24 hours after the chunk (`expiresInMs`); nothing removes it sooner (nvl-t876)                                                                                                               | the same upload stays open: its file of 8 MiB and its record in the store, `HEAD` 200 **without** `Upload-Expires`: `new FileStore({ directory })` sets no expiry (nvl-t884)                      |
| chunked | a terminated upload (`DELETE`, 204) leaves no part in the bucket's root and no file in the chunk store, and its address answers 404 (nvl-t876)                                                                                                                                                                                                                                                                                                                     | a terminated upload (`DELETE`, 204) leaves neither its file nor its record, and its address answers 404 (nvl-t884)                                                                                |

### The process stopped and started again

The same upload on both sides: 48 MiB, three chunks (24 MiB) sent, then the process ends and a new
one starts on the same folders, at another port; the client asks `HEAD` there and sends the rest.

| Row                                     | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | NestJS                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SIGTERM` between two chunks            | the process logs `shutting down` and `application stopped` (no hook failed) and ends with the exit code 0; the four parts of 5 MiB in the bucket's folder and the chunk file and record of the chunk store are as before. The new process answers `HEAD` 200 with `Upload-Offset: 25165824` and the `Upload-Expires` of the last chunk; the client sends 24 MiB, the object is the video **byte for byte** (SHA-256), no part is left and no error is logged (nvl-t983) | NestJS runs its shutdown hooks and ends by the signal; the file of 24 MiB and its record are as before. The new process answers `HEAD` 200 with `Upload-Offset: 25165824`; the client sends 24 MiB and the file is the video **byte for byte**, no error is logged (nvl-t985)                                                                              |
| `SIGKILL` 4.8 MiB into the fourth chunk | the server held the open chunk in memory: nothing of it is on disk. The new process answers `HEAD` 200 with `Upload-Offset: 25165824`, **the last whole chunk**: the 4.8 MiB are lost with the process and the client sends them again (24 MiB in all). The object is the video byte for byte, no part is left and no error is logged (nvl-t984; finding 10)                                                                                                            | the file store wrote the open chunk into the file as it arrived: the file holds 28.8 MiB (asserted: past 24 MiB, at most the byte the client stood at; all 4.8 MiB in every run). The new process answers `HEAD` with the size of the file, **the byte the client stood at**; the client sends 19.2 MiB and the file is the video byte for byte (nvl-t986) |

No byte is lost or doubled in a finished file on either side. Not in the suite, by hand once
(2026-12-10): `SIGTERM` while the fourth chunk stands open at 4.8 MiB. Leyyo waited 9.0 s for the
open request, stopped with the exit code 0 and kept nothing of the open chunk (`HEAD` at 24 MiB
after the restart); the NestJS process was still running 40 s after the signal, since its HTTP
server waits for the open connection, and was killed; its file held the 4.8 MiB (`HEAD` at
28.8 MiB). Both uploads finished whole afterwards.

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
`--only upload,limit,cut,three,content`, `--no-build`. The real run took 159 s on the machine of
"The run" below; nothing else should run beside it, the other suites of this repository least of
all. It writes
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

Measured 2026-12-10 on Node.js 24.22.1, darwin 24.2.0 arm64, Apple M3 Max (16 cores, 64 GiB), in 159 s. 3 run(s) per row and size: the median, with the lowest and the highest in brackets. The folder of the run under the temp folder of the system held at most 2803.9 MiB at once (read about once a second).

The packages are those the "Tested" line names for the measurement; the JSON of the run lists
them. The command ran alone, and the machine was not idle: its load average was about 7 on 16
cores when the command started and about 9 when it ended. What that does to the rows is said
under "One upload".

### One upload

| Row                                                                         | Size    | Kept whole | Time                      | Peak RSS                        | RSS before                   | Peak heap used            | Peak buffers                    | Processor time            | Longest wait of a small request | Peak RSS under 512 MiB |
| --------------------------------------------------------------------------- | ------- | ---------- | ------------------------- | ------------------------------- | ---------------------------- | ------------------------- | ------------------------------- | ------------------------- | ------------------------------- | ---------------------- |
| NestJS `FileInterceptor`, memory storage (the default)                      | 500 MB  | 3 of 3     | 419 ms (404 ms to 574 ms) | 1085 MiB (1081 MiB to 1085 MiB) | 125 MiB (123 MiB to 128 MiB) | 31 MiB (30 MiB to 31 MiB) | 954 MiB (954 MiB to 954 MiB)    | 600 ms (570 ms to 606 ms) | 5 ms (4 ms to 5 ms)             | no                     |
| NestJS `FileInterceptor`, `diskStorage`                                     | 500 MB  | 3 of 3     | 355 ms (347 ms to 387 ms) | 307 MiB (301 MiB to 323 MiB)    | 123 MiB (121 MiB to 124 MiB) | 29 MiB (28 MiB to 29 MiB) | 32 MiB (9 MiB to 48 MiB)        | 700 ms (687 ms to 703 ms) | 2 ms (1 ms to 3 ms)             | yes                    |
| NestJS with `@tus/server` and `@tus/file-store`                             | 500 MB  | 3 of 3     | 483 ms (461 ms to 2.4 s)  | 349 MiB (261 MiB to 358 MiB)    | 125 MiB (124 MiB to 125 MiB) | 29 MiB (29 MiB to 29 MiB) | 27 MiB (18 MiB to 53 MiB)       | 973 ms (960 ms to 1.9 s)  | 2 ms (2 ms to 6 ms)             | yes                    |
| Leyyo form, memory storage (the default)                                    | 500 MB  | 3 of 3     | 636 ms (602 ms to 657 ms) | 1145 MiB (1120 MiB to 1148 MiB) | 135 MiB (132 MiB to 139 MiB) | 28 MiB (27 MiB to 34 MiB) | 523 MiB (512 MiB to 530 MiB)    | 1.0 s (984 ms to 1.1 s)   | 4 ms (3 ms to 5 ms)             | no                     |
| Leyyo form, `@UploadStorage('temp')`                                        | 500 MB  | 3 of 3     | 358 ms (355 ms to 370 ms) | 355 MiB (303 MiB to 369 MiB)    | 132 MiB (128 MiB to 133 MiB) | 32 MiB (30 MiB to 33 MiB) | 39 MiB (20 MiB to 61 MiB)       | 675 ms (663 ms to 686 ms) | 1 ms (1 ms to 2 ms)             | yes                    |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                         | 500 MB  | 3 of 3     | 358 ms (355 ms to 370 ms) | 323 MiB (300 MiB to 355 MiB)    | 132 MiB (131 MiB to 132 MiB) | 32 MiB (32 MiB to 33 MiB) | 40 MiB (38 MiB to 42 MiB)       | 677 ms (673 ms to 705 ms) | 2 ms (2 ms to 2 ms)             | yes                    |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 500 MB  | 3 of 3     | 2.6 s (2.6 s to 2.7 s)    | 478 MiB (463 MiB to 504 MiB)    | 138 MiB (138 MiB to 138 MiB) | 28 MiB (27 MiB to 33 MiB) | 41 MiB (40 MiB to 41 MiB)       | 4.8 s (4.8 s to 4.9 s)    | 8 ms (8 ms to 8 ms)             | yes                    |
| NestJS `FileInterceptor`, memory storage (the default)                      | 1000 MB | 3 of 3     | 871 ms (868 ms to 1.0 s)  | 2041 MiB (2041 MiB to 2042 MiB) | 127 MiB (123 MiB to 128 MiB) | 30 MiB (30 MiB to 31 MiB) | 1908 MiB (1908 MiB to 1908 MiB) | 1.2 s (1.2 s to 1.4 s)    | 5 ms (5 ms to 6 ms)             | no                     |
| NestJS `FileInterceptor`, `diskStorage`                                     | 1000 MB | 3 of 3     | 700 ms (683 ms to 748 ms) | 324 MiB (297 MiB to 345 MiB)    | 125 MiB (125 MiB to 125 MiB) | 28 MiB (28 MiB to 29 MiB) | 46 MiB (44 MiB to 57 MiB)       | 1.3 s (1.3 s to 1.4 s)    | 3 ms (3 ms to 3 ms)             | yes                    |
| NestJS with `@tus/server` and `@tus/file-store`                             | 1000 MB | 3 of 3     | 942 ms (903 ms to 950 ms) | 384 MiB (365 MiB to 403 MiB)    | 125 MiB (125 MiB to 126 MiB) | 29 MiB (29 MiB to 29 MiB) | 57 MiB (27 MiB to 68 MiB)       | 1.9 s (1.8 s to 2.0 s)    | 2 ms (2 ms to 2 ms)             | yes                    |
| Leyyo form, memory storage (the default)                                    | 1000 MB | 3 of 3     | 1.3 s (1.3 s to 1.4 s)    | 2121 MiB (2111 MiB to 2121 MiB) | 133 MiB (132 MiB to 138 MiB) | 33 MiB (29 MiB to 34 MiB) | 1908 MiB (1908 MiB to 1909 MiB) | 2.3 s (2.3 s to 2.3 s)    | 6 ms (6 ms to 11 ms)            | no                     |
| Leyyo form, `@UploadStorage('temp')`                                        | 1000 MB | 3 of 3     | 710 ms (708 ms to 851 ms) | 336 MiB (308 MiB to 351 MiB)    | 133 MiB (128 MiB to 138 MiB) | 32 MiB (29 MiB to 32 MiB) | 37 MiB (35 MiB to 50 MiB)       | 1.4 s (1.3 s to 1.5 s)    | 4 ms (4 ms to 5 ms)             | yes                    |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                         | 1000 MB | 3 of 3     | 741 ms (711 ms to 767 ms) | 343 MiB (312 MiB to 355 MiB)    | 131 MiB (129 MiB to 134 MiB) | 32 MiB (32 MiB to 33 MiB) | 46 MiB (35 MiB to 68 MiB)       | 1.4 s (1.3 s to 1.4 s)    | 4 ms (4 ms to 5 ms)             | yes                    |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 1000 MB | 3 of 3     | 5.3 s (5.3 s to 5.4 s)    | 501 MiB (498 MiB to 505 MiB)    | 134 MiB (131 MiB to 134 MiB) | 33 MiB (32 MiB to 33 MiB) | 53 MiB (51 MiB to 61 MiB)       | 9.9 s (9.5 s to 9.9 s)    | 6 ms (6 ms to 8 ms)             | yes                    |

What the rows say, like with like. A file of 500 MB is 477 MiB, one of 1000 MB is 954 MiB; a
chunked upload of them is 60 and 120 chunks of 8 MiB.

- **A form on disk: equal.** `diskStorage`, `temp` and `spill` take 355 ms to 358 ms for 500 MB
  and 700 ms to 741 ms for 1000 MB, and 675 ms to 700 ms and 1.3 s to 1.4 s of processor time;
  the ranges overlap. The peak RSS is 307 MiB to 355 MiB at 500 MB and 324 MiB to 343 MiB at
  1000 MB, with ranges that overlap at both sizes (301 MiB to 323 MiB on `diskStorage`, 303 MiB
  to 369 MiB on `temp`, 300 MiB to 355 MiB on `spill` at 500 MB): it does not grow with the
  file, and every row stays under 512 MiB. Leyyo's process starts about 8 MiB larger (131 MiB
  to 133 MiB against 123 MiB to 125 MiB). A small request waits 1 ms to 4 ms.
- **A form on the default (memory) storage: equal in memory, NestJS ahead in time.** Both hold
  the file twice at their peak: the peak RSS is 1085 MiB on NestJS and 1145 MiB on Leyyo at
  500 MB, 2041 MiB and 2121 MiB at 1000 MB, so Leyyo's is 60 MiB and 80 MiB higher (6 % and
  4 %; its process starts 8 MiB to 10 MiB larger). The peak of the buffers is 1908 MiB on both
  at 1000 MB; at 500 MB it reads 954 MiB on multer and 523 MiB on Leyyo, which is a reading
  taken every 250 ms of an upload of about 0.6 s and not what Leyyo held: its RSS says twice
  the file there too. NestJS takes 419 ms (404 ms to 574 ms) against 636 ms (602 ms to 657 ms)
  for 500 MB and 871 ms (868 ms to 1.0 s) against 1.3 s (1.3 s to 1.4 s) for 1000 MB, with
  600 ms against 1.0 s and 1.2 s against 2.3 s of processor time; the ranges do not overlap.
  A small request waits 4 ms to 6 ms on both. No memory row stays under 512 MiB on either side.
- **Chunked, tus against tus: NestJS is ahead by about five times in time and processor time.**
  `@tus/server` takes 483 ms (461 ms to 2.4 s) for 500 MB and 942 ms (903 ms to 950 ms) for
  1000 MB, with 973 ms and 1.9 s of processor time, a peak RSS of 349 MiB and 384 MiB, and a
  small request waits 2 ms. Leyyo's `@ChunkedUpload` takes 2.6 s (2.6 s to 2.7 s) and 5.3 s
  (5.3 s to 5.4 s), with 4.8 s and 9.9 s of processor time, a peak RSS of 478 MiB (463 MiB to
  504 MiB) and 501 MiB (498 MiB to 505 MiB), and a small request waits 8 ms and 6 ms. That is
  5.4 and 5.6 times the time, 4.9 and 5.2 times the processor time and 129 MiB and 117 MiB more
  at the peak. The peak heap is 28 MiB to 33 MiB on both.
- **What a chunk costs.** Per chunk of 8 MiB Leyyo takes about 44 ms and about 80 ms of
  processor time at both sizes (4.8 s for 60 chunks, 9.9 s for 120), tus about 8 ms and about
  16 ms (973 ms, 1.9 s). Leyyo's time and processor time double with the file; its peak RSS
  does not (478 MiB and 501 MiB), and neither does that of tus (349 MiB and 384 MiB). The same
  500 MB as a form on the temp storage take Leyyo 358 ms and 355 MiB. Leyyo's row writes more
  than the row of tus does: every chunk into a file of the sample's chunk store, then parts of
  5 MiB into the bucket, then the object from the parts, where `@tus/file-store` appends to
  one file; the table does not say how much of the difference that is.
- **Under 512 MiB**: the disk rows of both sides and both chunked rows, at both sizes; Leyyo's
  chunked row by 8 MiB to 49 MiB over its six runs. Not the memory rows of either side.

The load of the machine: one run of tus at 500 MB took 2.4 s with 1.9 s of processor time where
the other two took 461 ms and 483 ms with 960 ms and 973 ms; a few form rows have one run above
the others (574 ms over a median of 419 ms, 851 ms over 710 ms). No reading above rests on such
a run: the medians are of the other two. The ranges of Leyyo's chunked row are within 2 % of
its median in time. `temp` and `spill` show the same time at 500 MB, 358 ms (355 ms to 370 ms):
their three runs took the same three values in another order.

### 1000 MB against a limit of 16 MiB

| Row                                                                         | Answer                                                                                        | Refused                                    | The client had sent | Time to the answer | Left on disk 1 s later |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------- | ------------------ | ---------------------- |
| NestJS `FileInterceptor`, memory storage (the default)                      | 413 `File too large`                                                                          | after all was received                     | 953.7 MiB           | 529 ms             | nothing                |
| NestJS `FileInterceptor`, `diskStorage`                                     | 413 `File too large`                                                                          | after all was received                     | 953.7 MiB           | 531 ms             | nothing                |
| NestJS with `@tus/server` and `@tus/file-store`                             | 413 `Maximum size exceeded`                                                                   | at the creation, before a byte of the file | 0 MiB               | 7 ms               | nothing                |
| Leyyo form, `@UploadStorage('temp')`                                        | 413 leyyo.http.UploadTooLargeError `The file of video is larger than 16777216 bytes`          | while the client still sends               | 28 MiB              | 26 ms              | nothing                |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 413 leyyo.file.chunked.ChunkedUploadTooLargeError `An upload may have at most 16777216 bytes` | at the creation, before a byte of the file | 0 MiB               | 7 ms               | nothing                |

One run per row. A form: Leyyo answers after 26 ms, when the client has sent 28 MiB; multer
answers after 529 ms and 531 ms, when all 953.7 MiB have arrived. Chunked: both refuse at the
creation in 7 ms, before a byte of the file. Nothing is left on disk on any row.

### 500 MB, the connection cut at 60 %

| Row                                                                         | On disk after the cut | Can go on    | Stands at | Sent again | Finished whole afterwards |
| --------------------------------------------------------------------------- | --------------------- | ------------ | --------- | ---------- | ------------------------- |
| NestJS `FileInterceptor`, memory storage (the default)                      | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| NestJS `FileInterceptor`, `diskStorage`                                     | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| NestJS with `@tus/server` and `@tus/file-store`                             | 1 file(s), 286.1 MiB  | yes (`HEAD`) | 286.1 MiB | 0 MiB      | yes                       |
| Leyyo form, memory storage (the default)                                    | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo form, `@UploadStorage('temp')`                                        | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                         | nothing               | no           | 0 MiB     | 286.1 MiB  | yes                       |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 58 file(s), 291.1 MiB | yes (`HEAD`) | 286.1 MiB | 0 MiB      | yes                       |

One run per row; `HEAD` is asked 1.5 s after the cut. A form cannot go on, on either side: the
286.1 MiB are sent again. Both chunked rows go on at the byte of the cut and send nothing twice
(Leyyo stood at the end of the last whole chunk, 280 MiB, and sent 6.1 MiB again before
`@leyyo/server` 2.0.79 and `@leyyo/file-chunked` 0.2.13). tus holds the 286.1 MiB as one file;
Leyyo holds 291.1 MiB in 58 files, 5 MiB more than arrived: the parts of 5 MiB in the bucket's
folder and the files of the chunk store, where the file of the cut chunk (6.1 MiB) stays whole
while its first 5 MiB are in a part already.

### Three uploads of 500 MB at once

| Row                                                                         | Kept whole | Time for all three | Each                      | Peak RSS | Peak buffers | Processor time | Longest wait of a small request |
| --------------------------------------------------------------------------- | ---------- | ------------------ | ------------------------- | -------- | ------------ | -------------- | ------------------------------- |
| NestJS `FileInterceptor`, memory storage (the default)                      | 3 of 3     | 1.5 s              | 1.3 s (1.3 s to 1.3 s)    | 2985 MiB | 2144 MiB     | 1.9 s          | 9 ms                            |
| NestJS `FileInterceptor`, `diskStorage`                                     | 3 of 3     | 1.0 s              | 971 ms (969 ms to 972 ms) | 378 MiB  | 63 MiB       | 2.0 s          | 3 ms                            |
| NestJS with `@tus/server` and `@tus/file-store`                             | 3 of 3     | 1.0 s              | 877 ms (874 ms to 879 ms) | 639 MiB  | 81 MiB       | 2.3 s          | 2 ms                            |
| Leyyo form, memory storage (the default)                                    | 3 of 3     | 1.7 s              | 1.6 s (1.6 s to 1.6 s)    | 2755 MiB | 1908 MiB     | 3.3 s          | 151 ms                          |
| Leyyo form, `@UploadStorage('temp')`                                        | 3 of 3     | 1.0 s              | 998 ms (998 ms to 999 ms) | 408 MiB  | 66 MiB       | 2.0 s          | 5 ms                            |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                         | 3 of 3     | 1.3 s              | 1.0 s (1.0 s to 1.0 s)    | 479 MiB  | 53 MiB       | 2.1 s          | 5 ms                            |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 3 of 3     | 6.9 s              | 6.6 s (6.6 s to 6.6 s)    | 771 MiB  | 108 MiB      | 12.2 s         | 10 ms                           |

One run per row, so there are no ranges; the bracket of "Each" is the lowest and the highest of
the three uploads of that run.

- **Forms on disk: equal.** 1.0 s for all three on `diskStorage` and `temp` and 1.3 s on `spill`
  (each of its uploads 1.0 s), 2.0 s to 2.1 s of processor time, a small request waits 3 ms to
  5 ms. The peak RSS is 378 MiB on `diskStorage`, 408 MiB on `temp` and 479 MiB on `spill`: all
  three under 512 MiB in this run. In the two earlier runs of these rows (2026-12-06 and the
  run of 2026-12-10 this one replaced) they were 493 MiB, 670 MiB and 568 MiB, and 424 MiB,
  435 MiB and 456 MiB: the peak RSS of these rows varies between runs by more than the rows
  differ.
- **Forms in memory**: 1.5 s on NestJS and 1.7 s on Leyyo, with 1.9 s and 3.3 s of processor
  time; the peak RSS is 2985 MiB on NestJS and 2755 MiB on Leyyo (4451 MiB on Leyyo before
  `@leyyo/server` 2.0.79). The peak of the buffers, read every 250 ms, is under what the RSS
  says on both. A small request waits 9 ms on NestJS and 151 ms on Leyyo.
- **Chunked**: tus takes 1.0 s for all three with 2.3 s of processor time and a peak RSS of
  639 MiB; a small request waits 2 ms. Leyyo takes 6.9 s (each upload 6.6 s) with 12.2 s of
  processor time and a peak RSS of 771 MiB, and a small request waits 10 ms. That is 6.8 times
  the time, 5.3 times the processor time and 132 MiB more at the peak; neither side stays under
  512 MiB. Three at once take Leyyo 2.6 times its one upload (2.6 s) and tus 2.1 times its one
  (483 ms). Before `@leyyo/server` 2.0.79 the row took 342.8 s with a peak RSS of
  2715 MiB and a small request waited 5.5 s (`@leyyo/server` 2.0.78, the memory chunk store).

### A program of 2 MiB sent as `image/png`

| Row                                                                         | Answer                                                                                                                  | Kept |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---- |
| NestJS `FileInterceptor`, memory storage (the default)                      | 400 `Validation failed (current file type is application/x-msdownload, expected type is /^(video\/mp4\|image\/png)$/)`  | no   |
| NestJS `FileInterceptor`, `diskStorage`                                     | 201                                                                                                                     | yes  |
| NestJS with `@tus/server` and `@tus/file-store`                             | 200                                                                                                                     | yes  |
| Leyyo form, memory storage (the default)                                    | 422 leyyo.http.UploadContentMismatchError `The content of the file of video is application/x-msdownload, not image/png` | no   |
| Leyyo form, `@UploadStorage('temp')`                                        | 422 leyyo.http.UploadContentMismatchError `The content of the file of video is application/x-msdownload, not image/png` | no   |
| Leyyo form, `@UploadStorage({ spillBytes: 1 MiB })`                         | 422 leyyo.http.UploadContentMismatchError `The content of the file of video is application/x-msdownload, not image/png` | no   |
| Leyyo `@ChunkedUpload` (tus), file chunk store of the sample, folder bucket | 422 leyyo.file.probe.FileTypeMismatchError `The content of the file is application/x-msdownload, not image/png`         | no   |

The answers of the suite (nvl-t878, nvl-t886), with the built applications: `FileTypeValidator`
on the memory storage and every row of Leyyo refuse the program; `diskStorage` and tus keep it
as `image/png`. Before `@leyyo/server` 2.0.79 Leyyo's three form rows kept it too.

## Where NestJS is ahead or equal

The numbers of the measurement in this section are those of the tables above; what the suite
asserts is of the packages of the "Tested" line.

- **Equal, a form on disk** (nvl-t872, nvl-t880; "One upload"): both write the file to disk as it
  arrives. 500 MB take 355 ms on `diskStorage`, 358 ms on `temp` and 358 ms on `spill`, 1000 MB
  700 ms, 710 ms and 741 ms, with overlapping ranges and the same processor time; the peak RSS is
  307 MiB to 355 MiB on every row and size, with overlapping ranges, under 512 MiB. Three at
  once: 1.0 s on `diskStorage` and `temp`, 1.3 s on `spill`.
- **Equal now, the memory of a form on the default storage; ahead, its time** (nvl-t871,
  nvl-t879; "One upload"): both hold the whole file in buffers, twice at their peak. The peak
  RSS is 1085 MiB on NestJS and 1145 MiB on Leyyo for 500 MB and 2041 MiB and 2121 MiB for
  1000 MB: 60 MiB and 80 MiB more on Leyyo, 6 % and 4 % (2051 MiB and 3699 MiB on Leyyo before
  `@leyyo/server` 2.0.79, which held the file four times). NestJS is ahead in time: 419 ms
  against 636 ms and 871 ms against 1.3 s, with 600 ms against 1.0 s and 1.2 s against 2.3 s
  of processor time, and the ranges do not overlap. A small request waits 4 ms to 6 ms on both
  with one upload; with three at once 9 ms on NestJS and 151 ms on Leyyo (one run).
- **Ahead, what a chunk costs: about five times, where it was more than a hundred** (nvl-t881
  against nvl-t873; "One upload"): `@tus/server` writes a chunk to its file as it arrives.
  Measured, `@tus/server` takes 483 ms for 500 MB and 942 ms for 1000 MB with 973 ms and 1.9 s
  of processor time; Leyyo's `@ChunkedUpload` takes 2.6 s and 5.3 s with 4.8 s and 9.9 s: per
  chunk of 8 MiB about 44 ms and about 80 ms of processor time against about 8 ms and about
  16 ms. The peak RSS is 349 MiB and 384 MiB on tus and 478 MiB and 501 MiB on Leyyo; both stay
  under 512 MiB with one upload and neither with three at once (639 MiB, 771 MiB). A small
  request waits 2 ms on tus and 6 ms to 10 ms on Leyyo. Three of 500 MB at once: 1.0 s against
  6.9 s. Before `@leyyo/server` 2.0.79 Leyyo took 111.9 s and 220.6 s with a peak RSS of
  2073 MiB and 2228 MiB, about 1.9 s of processor time a chunk, and a small request waited
  1.8 s to 1.9 s (2026-12-06, `results/large-upload-2026-12-06.json`). In the suite both sides
  pass the same yardstick (six chunks in less than ten times the processor time of a whole
  form): sixteen runs of 2026-12-10 on a busy machine (a load average of 30 to 40 on 16 cores,
  `@leyyo/server` 2.0.80), the six chunks take 574 ms to 643 ms of processor time on Leyyo and
  325 ms to 386 ms on tus, and the process is 58 MiB to 114 MiB larger after one of them on
  Leyyo and 10 MiB to 33 MiB on tus. On `@leyyo/server` 2.0.82, which holds a chunk once less
  (six runs on a quiet machine): 548 ms to 632 ms and 53 MiB to 57 MiB on Leyyo, 314 ms to
  368 ms and 14 MiB to 43 MiB on tus, and both tests now assert less than 128 MiB. The growth is
  not memory the process holds (finding 1).
- **Equal, three forms on disk at once under 512 MiB** ("Three uploads of 500 MB at once"): the
  peak RSS is 378 MiB on `diskStorage`, 408 MiB on `temp` and 479 MiB on `spill`, one run each.
  On 2026-12-06 only `diskStorage` stayed under it (493 MiB against 568 MiB and 670 MiB); the
  runs differ by more than the rows do.
- **Equal now, where a cut upload goes on** (nvl-t884, nvl-t876): both keep what arrived of the
  cut chunk and go on from that byte; cut at 60 % of 500 MB, both stand at 286.1 MiB and send
  nothing twice ("500 MB, the connection cut at 60 %"). Leyyo dropped the cut chunk whole
  before `@leyyo/server` 2.0.79 and `@leyyo/file-chunked` 0.2.13 and sent 6.1 MiB again.
- **Ahead, the store of the chunked uploads**: `@tus/file-store` is a folder and one line
  (`new FileStore({ directory })`); Leyyo's stores are a database (`@leyyo/file-chunked-records`)
  or the memory store of the tests, which `@leyyo/file-chunked` 0.2.13 refuses to open in
  production (finding 3). A sample without a database server writes its own: 252 lines here.
  With it both sides keep an unfinished upload over a restart of the process (the next two
  rows).
- **Equal, a restart between two chunks** (nvl-t983, nvl-t985; "The process stopped and started
  again"): after a `SIGTERM` the new process answers the 24 MiB the upload had on both sides,
  the client sends the rest and the finished file is the video byte for byte. Leyyo's process
  ends with the exit code 0; NestJS ends by the signal after its hooks.
- **Ahead, a process killed in the middle of a chunk: by the open chunk** (nvl-t986 against
  nvl-t984): `@tus/file-store` has written what arrived of the open chunk, and the upload goes
  on from the byte the client stood at (28.8 MiB). Leyyo holds a chunk in memory until it ended
  or was cut, so the upload goes on from its last whole chunk (24 MiB) and the client sends the
  4.8 MiB again: at most one chunk, 8 MiB here. The finished file is byte for byte the video on
  both sides (finding 10).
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
28 MiB where multer answers after about 0.5 s and all 953.7 MiB); the content of a file is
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

Findings 1, 7, 8 and 9 were reported to the Leyyo side as defects on 2026-12-10 and fixed the same
day; what the suite asserts is the released behaviour, and the measurement of 2026-12-10 ran on
it (`@leyyo/server` 2.0.82, `@leyyo/file-chunked` 0.2.14).

1. **A chunk of a chunked upload cost the server seconds of processor time and hundreds of
   mebibytes** (nvl-t873). Fixed in `@leyyo/server` 2.0.79 and `@leyyo/core` 2.0.170. Six chunks
   of 8 MiB take 574 ms to 643 ms of processor time in the suite (sixteen runs of 2026-12-10 on
   a busy machine; less than the 1 s the test allows and less than ten times a whole form of
   64 MiB, 166 ms to 244 ms), and the process was 58 MiB to 114 MiB larger after one of them on
   `@leyyo/server` 2.0.80 and is 53 MiB to 57 MiB larger on 2.0.82 (six runs; the test allows
   128 MiB, as the test of the tus row does, and allowed 192 MiB before). In the measurement of 2026-12-10 a chunk takes about 80 ms of
   processor time and a small request waits 6 ms to 8 ms: 500 MB take 2.6 s with 4.8 s of
   processor time and a peak RSS of 478 MiB, 1000 MB 5.3 s with 9.9 s and 501 MiB (was 111.9 s
   with 114.0 s and 2073 MiB, and 220.6 s with 224.6 s and 2228 MiB). Was, first: `inputOf` of `dist/server/server.js` of `@leyyo/server`
   2.0.77 built `{ ...body, ...request.params }` for a route with a path parameter, and its test
   `isRecord` was true for the `Uint8Array` of a chunk, so the 8 MiB were copied into an object
   with one property per byte, on the main thread: about 1.9 s of processor time per chunk in
   the measurement of 2026-12-06 (114.0 s for the 60 chunks of 500 MB), and a small request
   waited that long. Was, second, up to `@leyyo/core` 2.0.169: `opaque` of the input walk read a
   value of a type that is kept as it came with `Object.values(current)`, and the chunk of a
   `PATCH` is such a value: 8 MiB became an array of 8 388 608 numbers (about 64 MiB of heap), a
   chunk; the six chunks took 876 ms to 972 ms and the process was 253 MiB to 330 MiB larger.
   Since 2.0.170 a typed array, a `Buffer`, an `ArrayBuffer`, a `Blob` and a stream are leaves.
   What is left: a chunk is still about five times as dear as on tus, in time and in
   processor time ("One upload"; the row also writes each chunk to the sample's chunk store
   before the bucket), and the resident memory grows more than on tus: a peak RSS of 478 MiB
   and 501 MiB against 349 MiB and 384 MiB with one upload, 771 MiB against 639 MiB with three
   at once. By hand on `@leyyo/server` 2.0.80, in a fresh process, it grew by 158 MiB to
   173 MiB against 39 MiB to 71 MiB over six chunks and by 320 MiB to 359 MiB against 119 MiB
   over thirty, and it was not memory the process holds: after twenty chunks `vmmap --summary`
   of the two processes showed a physical footprint of 89 MiB on Leyyo and 91 MiB on tus, and
   the difference in the `MALLOC_MEDIUM` regions, 303 MiB resident of which 5 MiB are dirty on
   Leyyo, 92 MiB of which 6 MiB on tus: pages the allocator freed and the system has not taken
   back. They come from holding a chunk whole: `readBytes` of `dist/server/body.js` of
   `@leyyo/server` gathers the body and joins it (`Buffer.concat`, 8 MiB), and the part cutter
   of `@leyyo/file-chunked` fills a part of 5 MiB; `@tus/server` pipes the request into its
   file. In 2.0.80 `readBody` also copied the chunk once more for `body`
   (`new Uint8Array(bytes)`, 8 MiB, next to `raw`); 2.0.82 hands out a view of the same bytes
   (read in its `body.js`; the by-hand numbers were not taken again, the growth in the suite was:
   53 MiB to 57 MiB over six chunks, against 14 MiB to 43 MiB on tus in the same six runs).
2. **A cut chunk was dropped whole** (nvl-t876). Fixed in `@leyyo/server` 2.0.79 with
   `@leyyo/file-chunked` 0.2.13: the bytes that arrived before the cut are kept and `HEAD`
   answers the byte of the cut, as tus does (nvl-t884); measured with 500 MB cut at 60 %, the
   upload stands at 286.1 MiB and nothing is sent twice. Was: the upload stood at the end of its
   last whole chunk (280 MiB) and the cut chunk was sent again whole (6.1 MiB).
3. **No store for chunked uploads without a database.** `@leyyo/file-chunked` has the store of
   a database and `memoryChunkStore()`, the store of the tests, which refuses to open in
   production since 0.2.13 (and with neither `DEPLOY_ENV` nor `NODE_ENV` set): the start fails
   with `leyyo.file.chunked.memory-in-production`,
   `The memory chunk store of the tests is attached in production` (run by hand, 2026-12-10;
   before 0.2.13 it attached in production without a word, and the command ran the chunked row
   so until 2026-12-10). There is no store on files or on a bucket and no way to opt in, so the sample writes
   252 lines, `fileChunkStore()`, where `@tus/file-store` needs none. With it the application
   starts under `NODE_ENV=production` and `DEPLOY_ENV=production` and takes a chunked upload
   (by hand, 2026-12-10), and an upload is still there after the process was stopped (`SIGTERM`)
   or killed (`SIGKILL`) and started again: `HEAD` answers where it stands and the upload
   finishes byte for byte, as on tus (nvl-t983, nvl-t984 against nvl-t985, nvl-t986; the ids are
   outside the range of the topic, which was full).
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
   `@leyyo/server` 2.0.80, `leyyo.http.UploadTypeError` in 2.0.79); the three form rows of the
   measurement answer it so ("A program of 2 MiB sent as `image/png`"). Was: kept as `image/png`
   by every form route; the sample probed the temp file in a handler of its own.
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
9. **Right after a cut, `HEAD` still answered the offset before the cut chunk** (nvl-t876; found
   2026-12-10). Fixed in `@leyyo/file-chunked` 0.2.14: a `HEAD` that comes while a chunk of its
   upload is being written in the same process waits for that write (its README and its test
   file-t232; a write on another pod is not waited for). nvl-t876 now asks once, right after the
   client closed the connection, and asserts the byte of the cut on that first `HEAD`: it
   answered it in six runs of six, 6 ms to 11 ms after it was sent (the file store of the
   sample). Was, on 0.2.13: the server appends what arrived of a cut chunk once it saw the cut, and the
   store then writes it: by hand a `HEAD` 5 ms to 15 ms after the client closed the connection
   answered the offset before the chunk, one 9 ms to 18 ms after it the byte of the cut (three
   runs, the file store of the sample); on tus the first `HEAD`, 3 ms after, answered the byte
   of the cut, since `@tus/file-store` writes as the bytes arrive and reads the offset from the
   size of the file. A client that asks that soon sends the cut chunk from its start, and that
   `PATCH` was at the wrong offset once the bytes were written; the test asked until the offset
   moved.
10. **A chunk that is open when the process dies is lost whole** (nvl-t984; found 2026-12-10,
    open). The server gathers a chunk in memory and hands it to the store when it ended, or what
    arrived of it when the connection was cut (finding 2). A process killed 4.8 MiB into a chunk
    of 8 MiB leaves nothing of it: after the restart `HEAD` answers the last whole chunk and the
    client sends the 4.8 MiB again, where `@tus/file-store` has them in its file and goes on
    from that byte (nvl-t986). Nothing is lost or doubled in the finished file; the cost is at
    most one chunk sent twice. By hand, once: a `SIGTERM` in the same place waits 9.0 s for the
    open request and then stops without keeping what arrived of it either, though the process
    stops in order and a cut connection in the same place keeps it.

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
- What a crash of the server leaves behind besides the upload itself (temp files of a form, a
  `.tmp` file or an empty folder of the sample's chunk store when the kill comes while the store
  writes; nvl-t984 and nvl-t986 kill while a chunk arrives) and the sweeps that remove it; a
  `SIGTERM` while a chunk is open (by hand once, see "The process stopped and started again"); the sample's chunk
  store with two processes on one folder (it is written for one, as `@tus/file-store` with its
  memory locker is); the expiry of abandoned uploads run to its end (the suite reads `Upload-Expires`,
  nvl-t876, nvl-t884).
- A published tus client (tus-js-client, Uppy); more than three chunked uploads at once; an
  upload whose completion fails (a 504 of the last chunk), which `@leyyo/file-chunked` 0.2.13
  completes at the next `HEAD`.
- A form route of Leyyo without `@leyyo/file-probe` imported (only the declared type is checked
  then, and the route is warned of at the start).
- A virus scan of the content (`@IsVirusFree` of `@leyyo/scanner`).
