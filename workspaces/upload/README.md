# A file upload

A customer of the Velo bike shop uploads a photo of a bike: a multipart form with the file
`photo`, a `caption` (1 to 80 characters) and a `position` in the gallery (1 to 20). The shop
takes PNG and JPEG, at most 32 MiB, and keeps the photo in a folder. Where are the bytes while the
upload runs, what refuses a form and what does the client get, what is left on disk afterwards,
and what does the developer write (nvl-8)? Each side is one application, built with its own
compiler settings and started from `dist/` as a real process.

```sh
npm test -w @leyyo/vs-nest-upload
```

It needs no container. The suite writes only into a `.run-*` folder of this topic (ignored by
git) and removes it when a test file ends. The files are 10 kB to 48 MiB; uploads of 500 MB and
1 GB, timings and memory figures are another item (nvl-34) and not in this topic.

Tested (2026-12-11): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3 (Express 5.3.0) with multer 2.5.0 on busboy 1.6.0, file-type
22.3.0, `@types/multer` 2.3.0, class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core`
2.0.196, `@leyyo/server` 2.0.101 on `@leyyo/server-node` 2.0.27, `@leyyo/common-http` 2.0.72,
`@leyyo/security` 2.0.35.
Re-run (2026-12-29, Node.js 24.22.1) with `@nestjs/*` 12.7.6, `@leyyo/core` 2.0.323, `@leyyo/server`
2.0.172 on `@leyyo/server-node` 2.0.49, `@leyyo/common-http` 2.0.103, `@leyyo/security` 2.0.64 and,
new, `@leyyo/file-probe` 0.1.13, which the Leyyo entry point now imports. One result changed: text
declared as `image/png` is refused (nvl-t807). The other twenty tests passed unchanged.

## What each side writes

| Row                            | Leyyo                                                                                                                                                                         | NestJS                                                                                                                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the form                       | one DTO: `@Upload({ types }) @Field('leyyo.http.HttpFile') photo` next to the text fields with their types (`PlainText<{ min: 1, max: 80 }>`, `Integer<{ min: 1, max: 20 }>`) | two parameters: `@UploadedFile(new ParseFilePipe({ validators })) photo: Express.Multer.File` and `@Body() form: PhotoFormDto` with class-validator and `@Type(() => Number)`; `@types/multer` as a dev dependency |
| the file in memory             | nothing more, the default; the handler calls `file.moveTo(path)`                                                                                                              | `@UseInterceptors(FileInterceptor('photo', { limits }))`, the default storage; the handler writes `photo.buffer` itself                                                                                            |
| the file on disk               | `@UploadStorage('temp')` on the route (or `.http({ uploadStorage })` for the server); the same handler, `moveTo` renames the temp file                                        | `storage: diskStorage({ destination })` in the options of the interceptor; multer writes into the final folder, the handler reads `photo.filename`                                                                 |
| memory up to a size, then disk | `@UploadStorage({ spillBytes: 1_048_576 })`                                                                                                                                   | not in multer: a storage engine of one's own (`_handleFile`, `_removeFile`)                                                                                                                                        |
| the size limit                 | `.http({ uploadLimitBytes })` for the server, the whole form (10 MB by default); `@Upload({ maxSizeBytes })` for one field                                                    | `limits: { fileSize }` per interceptor; `MaxFileSizeValidator` in the `ParseFilePipe`                                                                                                                              |
| the type                       | `@Upload({ types: ['image/png', 'image/jpeg'] })`                                                                                                                             | `FileTypeValidator` in the `ParseFilePipe` (memory storage only, see below), or a `fileFilter` function in the options                                                                                             |
| the count limits               | none to write: a field of one file takes one, a file in a field the DTO does not declare is refused, a form has at most 1000 parts                                            | `limits: { files: 1, fields: 10 }`                                                                                                                                                                                 |

Lines without blanks and comments, the code of the photo routes (`src/photos/`): Leyyo 134 lines
in 5 files (five routes: two form DTOs 34, the answer DTO 28, the shelf 24, the controller 48)
one line of the server setup (`uploadLimitBytes`) and, for the content check, one import in
`main.ts`; NestJS 152 lines in 4 files (five routes:
the form DTO 12, the multer options 31, the shelf service 34, the controller 75). A route is 6
lines in Leyyo (7 with `@UploadStorage`) and 5 to 15 in NestJS, by its `ParseFilePipe`. From
memory to disk is one line on either side; in NestJS the handler changes with it (`photo.buffer`
is `undefined` on the disk storage, `photo.path` on the memory storage), in Leyyo it does not.

## Where the bytes are while the upload runs

A 28 MiB photo; the client stops after 24 MiB and the suite looks at the process (its buffers
after a collection, `--expose-gc`) and at the folders.

| Storage     | Leyyo                                                                                                                                                                                                                         | NestJS                                                                                                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the default | in memory: the buffers hold 20 MiB or more of the 24, no file anywhere; the handler writes the file, mode 0600 (nvl-t802)                                                                                                     | in memory: the buffers hold 20 MiB or more of the 24, no file anywhere (nvl-t812)                                                                                                                       |
| on disk     | a temp file `leyyo-upload-<pid>-<random>`, mode 0600, in `SERVER_UPLOAD_TEMP_DIR`; the buffers stay under 8 MiB; the photo folder gets the file when the handler moves it, and the temp folder is empty afterwards (nvl-t803) | a file with multer's random name (32 hex digits) in the destination folder itself, half written while the upload runs, with the default mode of the process (0644 here); buffers under 8 MiB (nvl-t813) |
| a threshold | `{ spillBytes: 1 MiB }`: a 100 kB photo reaches the handler in memory, the 28 MiB one in a temp file, buffers under 8 MiB (nvl-t804)                                                                                          | no such storage in multer                                                                                                                                                                               |

Both keep the whole file intact (SHA-256 of what was sent and what was kept; nvl-t802, nvl-t803,
nvl-t812, nvl-t813). On the disk row the two differ in where the half-written file stands:
Leyyo's is in a folder of temp files and gets into the photo folder by one rename; multer's is
in the folder the application reads its photos from, unless the developer gives it another
`destination` and moves the file in the handler.

## What refuses a form, and what the client gets

| The form                                                  | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | NestJS                                                                                                                                                                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 36 MiB against the limit of 32 MiB, checked on the stream | 413 `leyyo.http.UploadTooLargeError`; the temp file is gone as soon as the limit is passed; the answer comes once the client sent the rest, and the connection stays (`Connection: keep-alive`). A form of 40 MiB to the byte, 8 MiB past the limit, is the last one read whole (nvl-t805)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 413 `File too large`; the file, cut one byte past the limit, stays in the photo folder while the client sends the rest (3 s in the test) and is removed with the answer; the connection stays (`Connection: keep-alive`) (nvl-t815) |
| 48 MiB against the same limit                             | the same 413 once 8 MiB past the limit were read, while the client still sends (a client at 64 KiB a millisecond has written 40 MiB to under 44 MiB of the 48), with `Connection: keep-alive`; since `@leyyo/server` 2.0.93 the server then reads and drops the rest for at most `BODY_LINGER_MS` (5 s): a client that sends its last 8 MiB gets the next request answered over the same connection, one that goes on at 64 KiB every 100 ms is cut 5 s after the answer. The paced client, one writing as fast as the socket takes and `fetch` get the 413 in every try, none sent again (nvl-t805). 2.0.98 also stopped reading after 8 MiB (`BODY_LINGER_BYTES`) and fast clients lost the 413 again; 2.0.101 removed that bound. In 2.0.91 and 2.0.92 the answer said `Connection: close` and the connection was closed at once, a reset for a client that still wrote: some got `ECONNRESET` or `EPIPE` and no status (30 of 160 by hand); up to 2.0.90 the connection stayed open, unread | the same 413 once the client sent all 48 MiB: the rest is read to its end and dropped, and the connection stays (`Connection: keep-alive`); every client gets the status (nvl-t815)                                                 |
| 6 MiB against a limit of 4 MiB of the one field           | `@Upload({ maxSizeBytes })`, checked on the stream since `@leyyo/server` 2.0.76: the temp file is gone as soon as the 4 MiB are passed, and the 413 `UploadTooLargeError` (`maxSizeBytes: 4194304`) comes once the client sent the rest; up to 2.0.75 the file was received whole first (nvl-t806)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `MaxFileSizeValidator`: the file is written whole, then **400** `Validation failed (current file size is 6291456, expected size is less than 4194304)`; the file is removed (nvl-t816)                                              |
| text sent as `text/plain`                                 | 422 `leyyo.http.UploadTypeError`, `The file of photo must be one of image/png, image/jpeg`; nothing kept (nvl-t807)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | memory storage: 400 `Validation failed (file type could not be detected from its content; ...)`; disk storage with a `fileFilter`: the status and text the developer wrote (415 here), no byte written (nvl-t817)                   |
| the same text sent as `image/png`                         | 422 `leyyo.http.UploadContentMismatchError`, `The content of the file of photo is application/octet-stream, not image/png`, on the memory, temp file and spill storages; nothing kept. It takes one import of `@leyyo/file-probe` in the entry point; without it the file is taken by its declared type, and the start warns of each such route (nvl-t807)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | memory storage: refused, `FileTypeValidator` reads the magic numbers; disk storage with a `fileFilter`: taken and kept (nvl-t817)                                                                                                   |
| a real PNG, `FileTypeValidator` next to the disk storage  | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 400 `Validation failed (file buffer is not available; file type validation could not be performed; ...)` for every file: the validator needs the buffer of the memory storage (nvl-t814)                                            |
| a second file in the field `photo`                        | 413 `leyyo.http.UploadCountError` as it comes, since `@leyyo/common-http` 2.0.96 (a 422 of the DTO after both were read before) (nvl-t808)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 400 `Too many files` (`limits.files: 1`) (nvl-t818)                                                                                                                                                                                 |
| a 4 MiB file in a field the route does not have           | 400 `leyyo.http.UnexpectedUploadError`, `The route takes no file in other`, since `@leyyo/server` 2.0.76: no byte of it is written, the answer comes once the client sent the form, nothing is kept and nothing is logged at `info` or above; up to 2.0.75 a 201, the file written to the temp folder and dropped (nvl-t808)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 400 `Unexpected file field - other` (nvl-t818)                                                                                                                                                                                      |
| eleven text fields                                        | 201: the undeclared ones are dropped; a form of more than 1000 parts is 413 `leyyo.http.TooManyPartsError` (nvl-t808)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 400 `Too many fields` (`limits.fields: 10`) (nvl-t818)                                                                                                                                                                              |
| no file                                                   | 422, `Expected leyyo.http.HttpFile at $.photo, got undefined` (nvl-t808)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | with the one-line `new ParseFilePipe()` of the docs 400 `File is required` (nvl-t1107, the row that scores); as first written, `@UploadedFile()` alone, the handler gets `undefined` and fails, 500 (nvl-t818)                      |
| an empty caption and `position: third`                    | 422 `leyyo.core.ValidationError` with one item per field, `Expected leyyo.core.PlainText at $.caption, got string (empty)` (the `(empty)`, with `reason: empty` in the item's params, came between `@leyyo/core` 2.0.185 and 2.0.193; `got string` with 2.0.184), `Expected leyyo.core.Integer at $.position, got string`; `position: 21` is `Must be an integer from 1 to 20` (nvl-t810)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 400 with the messages of class-validator, `caption must be longer than or equal to 1 characters`, `position must be an integer number`, ...; `position: 21` is `position must not be greater than 20` (nvl-t820)                    |

After every refusal of the table neither side has a file left, in the temp folder or in the photo
folder (nvl-t805 to nvl-t808, nvl-t810; nvl-t814 to nvl-t818, nvl-t820): NestJS 12 removes what
multer stored when a pipe rejects the request. The text fields are checked the same whether they
come before or after the file, since both read the form whole first (nvl-t810, nvl-t820), and
both make the number of `position: 20` and drop an undeclared `admin` field (Leyyo by its DTO,
NestJS by `@Type(() => Number)` and `whitelist: true`).

## The client leaves, and the name of the file

| Scenario                                                                 | Leyyo                                                                                                                                                                                                                                                                                                                                                             | NestJS                                                                                                                                                                            |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the client closes the connection at 20 of 28 MiB                         | the temp file is removed, the photo folder untouched, nothing in the log at `info` or above, the next upload works (nvl-t809)                                                                                                                                                                                                                                     | multer removes the half-written file from the photo folder, the next upload works; the log gets `ERROR [ExceptionsHandler] Error: Request aborted` with its stack (nvl-t819)      |
| `../../escape.png`, `..\..\escape2.png`, `/etc/abs.png`, `a/../../b.png` | the handler gets the last segment (`escape.png`, ...): a route that keeps the file under the client's name writes inside the photo folder, nothing outside it (nvl-t811)                                                                                                                                                                                          | the same: `file.originalname` is the last segment, a `filename` callback that gives it back writes inside the folder (nvl-t821)                                                   |
| `%2e%2e%2fenc.png`                                                       | kept under that very name, not decoded (nvl-t811)                                                                                                                                                                                                                                                                                                                 | the same (nvl-t821)                                                                                                                                                               |
| the name on disk when the developer names nothing                        | the temp file has the server's random name; the stored name is what the handler passes to `moveTo` (a UUID here) (nvl-t803, nvl-t811)                                                                                                                                                                                                                             | multer's random name of 32 hex digits (nvl-t813, nvl-t821)                                                                                                                        |
| a name of only dots (`..`, `.`, `../..`) or ending in a separator (`a/`) | since `@leyyo/server` 2.0.74 the file reaches the handler under the name of its field, `photo`: the route that keeps it under the client's name writes `photo` inside the folder (201), the route that answers the name answers `photo` (201); nothing at `warn` or `error` in the log. Up to 2.0.73 the name was `''` and both routes failed with 500 (nvl-t811) | no file reaches the handler: `undefined`, as for a form without a file, so both routes fail with 500 (`@UploadedFile()` without a `ParseFilePipe`) and nothing is kept (nvl-t821) |

## Where NestJS is ahead or equal

- **Equal, the storage**: both keep the file in memory by default and both can write it to disk
  as it arrives, with a random name of their own and flat memory (nvl-t802, nvl-t803, nvl-t812,
  nvl-t813). multer's `diskStorage` matches Leyyo's temp storage for a form that is taken.
- **Equal, the cleanup**: a client that leaves, a file too large, a wrong type, a failed text
  field: neither leaves a file behind (nvl-t805 to nvl-t810, nvl-t814 to nvl-t820).
- **Equal, the file name**: both hand the handler the last segment of the name, so `../../x` does
  not leave the folder even when the developer uses the client's name (nvl-t811, nvl-t821).
- **Equal, the content check** (NestJS was ahead up to the run of 2026-12-29): `FileTypeValidator`
  reads the magic numbers on the memory storage and refuses text declared as `image/png` with 400;
  `@Upload({ types })` refuses it with 422 once the application imports `@leyyo/file-probe`
  (nvl-t807, nvl-t817). Each side has a line to remember: NestJS the validator on every route,
  Leyyo one import for the application, whose absence the start warns of. On the disk they differ:
  Leyyo's check is the same on every storage, while NestJS's validator refuses every file next to
  `diskStorage` (nvl-t814), where the sample's `fileFilter` sees the declared type only; a check
  there is a pipe or a storage engine of one's own.
- **Equal since `@leyyo/server` 2.0.76, the size limit of a route and a file in another field**:
  `limits.fileSize` of the interceptor and `@Upload({ maxSizeBytes })` of the field both act on
  the stream (nvl-t815, nvl-t806), and both refuse a file in a field the route does not have with
  400 before a byte of it is kept (nvl-t818, nvl-t808). Up to 2.0.75 NestJS was ahead on both:
  Leyyo checked `maxSizeBytes` after the file was received whole, and read an undeclared file
  into its storage, dropped it and answered 201.
- **Ahead, a count limit of text fields per route**: `limits.fields` refuses an eleventh text
  field with 400 (nvl-t818); Leyyo drops undeclared text fields with a 201 and counts them only
  against its 1000 parts (nvl-t808). For files the two are even since `@leyyo/common-http` 2.0.96:
  a field of one file takes one, so the second stops the read with 413, where `limits.files: 1`
  answers 400 (a 422 of the DTO after both were read before; nvl-1052); `@Upload({ maxCount })`
  sets more, as Multer's `maxCount`. Left on purpose (2026-12-26, nvl-1052, decided by the session's proposal): an
  undeclared text field is not read into the input, so it costs only its bytes, which the form's
  body limit and its 1000 parts bound; a count of its own would refuse a form for a field the
  route ignores. And a client that goes on sending slowly after a 413 is cut after
  `BODY_LINGER_MS` (5 s), where NestJS reads to the end: a refused body may not hold the server
  (the `@leyyo/server` README, "a lingering close").
- **Equal, up to 8 MiB past the limit**: both read the rest of the form, answer 413 once the
  client sent all of it and keep the connection (nvl-t805, nvl-t815).
- **No longer ahead, equal: the answer far past the limit.** NestJS reads the rest of a form
  that is too large to its end, whatever its size, and every client gets the 413 on a
  connection that stays (nvl-t815; 128 MiB by hand, 40 of 40). Since `@leyyo/server` 2.0.93
  every client of Leyyo gets the 413 too, on a connection that stays when the client sends the
  rest within 5 s (nvl-t805: 48 MiB, 20 requests of three kinds of client in a run, none sent
  again). With 2.0.91 and 2.0.92 NestJS was ahead: Leyyo closed under the client's writes, and
  the client got a bare `ECONNRESET` or `EPIPE` in place of the 413 in about one request in
  five (finding 1), and with 2.0.98 to 2.0.100 again: a bound in bytes on the reading after the
  answer closed under a fast client's writes (a form of 52 MiB got the 413 in 85 of 100 tries
  by hand on 2.0.98); 2.0.101 removed it. What is left on NestJS's side: it keeps the
  connection of a client however long it takes to send the rest, where Leyyo cuts a client that
  still sends 5 s after its answer (nvl-t805).
- **No longer ahead, a name of only dots**: multer treats it as no file, so a route without a
  `ParseFilePipe` fails with 500 (nvl-t821). Leyyo hands the handler the file under the name of
  its field since `@leyyo/server` 2.0.74, and both routes answer 201 (nvl-t811); up to 2.0.73
  it handed over a file with an empty name, which failed both routes with 500, and NestJS was
  ahead there.

Where Leyyo is ahead: one DTO for the file and the text fields with one 422 that names each
field's path; a missing file is refused without anything more to write (nvl-t808). The 500 of
nvl-t818 is the route as first written, `@UploadedFile()` without a pipe; the documented one-line
`@UploadedFile(new ParseFilePipe())` answers a form with no file with 400 `File is required`, logs
nothing and keeps nothing (nvl-t1107), so the row that scores is that one: what stays is one
answer against two (with no file and bad fields NestJS names the file only, and the fields come
in a second 400 once the file is sent) and one line to remember per route; the half-written file is apart from the folder of the photos and has mode 0600
(nvl-t803); a refused form's temp file is gone at the limit, not at the end of the request
(nvl-t805); a client far past the limit has its 413 once 8 MiB past the limit were read, where NestJS
answers once the client sent all of it (48 MiB in the suite; nvl-t805, nvl-t815); what a refused
form costs the server is bounded in time: Leyyo reads and drops what a client sends after the
answer for at most 5 s, so a fast client's whole body is read (the whole 48 MiB in the suite),
as multer reads it before it answers, and only a client that still sends after 5 s is cut,
where multer reads for as long as it sends (128 MiB by hand). That reading is the price of an
answer the client always reads. A bound in bytes does not hold it: up to `@leyyo/server` 2.0.92
the server read 8 MiB past the limit and no more, and 2.0.98 stopped the reading after the
answer at 8 MiB (`BODY_LINGER_BYTES`), and both times the close while the client still wrote
reset the connection and some clients lost the 413; 2.0.101 removed the bound; the spill threshold
(nvl-t804); the same handler for every storage; no error line
for a client that left (nvl-t809); 413 for both size limits where `MaxFileSizeValidator` answers
400 (nvl-t806, nvl-t816).

## Findings against Leyyo

1. Fixed in `@leyyo/server` 2.0.93: **far past the limit the 413 could be lost to a reset**
   (nvl-t805). Up to 2.0.90 a form of 48 MiB against 32 MiB got the 413 with
   `Connection: keep-alive` and the connection stayed open with the rest of the body not taken
   (60 s by hand). In 2.0.91 and 2.0.92 the 413 said `Connection: close` and the connection was
   closed at once (50 ms after the request began, by hand) while the client still sent; the
   bytes left unread made the close a reset, and the client got the 413 or the reset before it
   had read the 413. By hand on the loopback interface, a form of 48 MiB or 128 MiB: the
   suite's client writing as fast as the socket takes got the 413 in 130 of 160 requests
   (`ECONNRESET` or `EPIPE` in 30), `fetch` in 145 of 160, a client at 64 KiB a millisecond in
   60 of 60. Now the 413 goes out once 8 MiB past the limit were read, with
   `Connection: keep-alive`, and the server reads and drops what the client still sends for at
   most `BODY_LINGER_MS` (5 s), "a lingering close" in the README of `@leyyo/server`. The suite
   asserts the 413 for every try of the paced client (5), of the fast one (5) and of `fetch`
   (10), no try sent again; the same connection for the next request of a client that sent the
   rest; and the cut 5 s after the answer (between 4 s and 8 s) for a client that goes on at
   64 KiB every 100 ms. Up to 8 MiB past the limit the body is read whole as before and the
   413 comes at its end. `@leyyo/server` 2.0.98 added a bound in bytes to that reading
   (`BODY_LINGER_BYTES`, 8 MiB) and lost the 413 for fast clients again: by hand on 2.0.98 a
   form of 52 MiB against 32 MiB got it in 85 of 100 tries. 2.0.101 removed the bound, and the
   README of `@leyyo/server` gives the reason: a close while the client still writes resets the
   connection, so the 5 s of reading are the price of an answer the client always reads.
   By hand on 2.0.101 (2026-12-11, loopback, a client that never waits): forms of 44, 48, 52
   and 128 MiB, on the disk and on the memory storage, 100 tries each, got the 413 with
   `Connection: keep-alive` in 800 of 800.
2. Fixed in `@leyyo/server` 2.0.76: **`@Upload({ maxSizeBytes })` is checked on the stream**
   (nvl-t806). A field limited to 4 MiB has its temp file removed as soon as the limit is
   passed; the 413 comes once the client sent the rest of the 6 MiB, as for `uploadLimitBytes`.
   Up to 2.0.75 the file was received whole, up to `uploadLimitBytes`, before the 413. Run on
   the temp storage; the memory storage is read in the README of `@leyyo/server`, not run.
3. Closed, seen with `@leyyo/server` 2.0.172 and `@leyyo/file-probe` 0.1.13: **the type was the
   declared one** (nvl-t807). With 2.0.101 and no content check, text sent as `image/png` was kept as
   a photo. Now the server compares the first bytes of each file of a field with `types` with its
   declared type and answers 422 `leyyo.http.UploadContentMismatchError` (`field`, `declared` and
   `detected` in its params). It stays a step of the developer: without the import of
   `@leyyo/file-probe` the same upload gets a 201 as before, and the start logs
   `leyyo.http.upload.content.unchecked`.
4. Fixed in `@leyyo/server` 2.0.76: **a file in an undeclared field is refused** (nvl-t808)
   with 400 `leyyo.http.UnexpectedUploadError`, "The route takes no file in other" (`field` in
   its params); nothing of it is written to the route's storage. Up to 2.0.75 the bytes were
   written up to `uploadLimitBytes` and dropped without a log line, and the request was a 201.
5. Fixed in `@leyyo/server` 2.0.74: **a file name of only dots** (nvl-t811). Up to 2.0.73
   `filename=".."` gave the handler a file whose `name` was `''`: `file.moveTo(join(dir,
file.name))` failed with `The uploaded file could not be moved` (`EISDIR`), and a handler that
   answered `file.name` through a `PlainText` field failed on its answer
   (`leyyo.core.handler.invalid-output`) after the file was moved. Now a name that is only dots
   (`..`, `.`, `...`, `../..`) or ends in a separator (`a/`) is the name of the field, `photo`,
   with no extension; `filename=""` is still no file (422).
6. By design, not a defect: **the substituted name is not unique** (nvl-t811). A route that
   keeps files under the client's name writes every upload with such a name over the one file
   `photo`. The Leyyo side's answer: a client's file name is data, never a storage key; two
   clients that both send `photo.jpg` overwrite each other the same way. It was
   to be documented, and the README of `@leyyo/server` 2.0.75 says it: the name "is never
   unique" and "never safe as a path", an upload is stored under a name of the application's
   own (an id) and the client's name is kept only as data. The sample's main route does that
   (a UUID, nvl-t803); the row above stays as measured.

## Not measured

- Sizes above 48 MiB, timings, peak memory, several uploads at once and a process with a memory
  limit: nvl-34.
- Resumable or chunked uploads (tus, `@leyyo/file-chunked`): nvl-34.
- The Fastify adapter: `FileInterceptor` is the Express adapter's, and the documentation names
  `@fastify/multipart` for Fastify.
- `FilesInterceptor`, `FileFieldsInterceptor` and lists of files in one field; `MulterModule`
  options for the whole application.
- What a crash leaves behind and the sweep at start, a move across devices, function platforms
  (read in the `@leyyo/server` README, not run here).
- `fallbackToMimetype` and `skipMagicNumbersValidation` of `FileTypeValidator`, which make it take
  the declared type next to `diskStorage` (read in its source, not run).
