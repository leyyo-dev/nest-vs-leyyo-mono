<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
                                ░██
                                ░██
░████████  ░███████  ░███████░████████    ░██    ░██ ░███████
░██    ░██░██    ░██░██         ░██░██████░██    ░██░██
░██    ░██░█████████ ░███████   ░██        ░██  ░██  ░███████
░██    ░██░██              ░██  ░██         ░██░██         ░██
░██    ░██ ░███████  ░███████    ░████       ░███    ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

░██
░██
░██ ░██████  ░██░████░████████ ░███████
░██      ░██ ░███   ░██    ░██░██    ░██
░██ ░███████ ░██    ░██    ░██░█████████
░██░██   ░██ ░██    ░██   ░███░██
░██ ░█████░██░██     ░█████░██ ░███████
                           ░██
                     ░███████

                    ░██                          ░██
                    ░██                          ░██
░██    ░██░████████ ░██ ░███████  ░██████  ░████████
░██    ░██░██    ░██░██░██    ░██      ░██░██    ░██
░██    ░██░██    ░██░██░██    ░██ ░███████░██    ░██
░██   ░███░███   ░██░██░██    ░██░██   ░██░██   ░███
 ░█████░██░██░█████ ░██ ░███████  ░█████░██░█████░██
          ░██
          ░██

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 upload
🟩 large-files

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-large-upload-leyyo

Large uploads: the Leyyo application of the topic: Leyyo on the `node:http` server, a ride video
read from a multipart form by an `@Upload()` field, or taken in chunks by `@ChunkedUpload` of
`@leyyo/file-chunked` (the tus protocol 1.0) into a bucket that is a folder (`@leyyo/bucket-fs`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-large-upload-leyyo
npm start -w @leyyo/nest-vs-leyyo-large-upload-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Route                                | Where the file is while the request runs                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `POST /videos/memory`                | in memory, the default                                                                        |
| `POST /videos/temp`                  | in a temp file, `@UploadStorage('temp')`                                                      |
| `POST /videos/spill`                 | in memory up to 1 MiB, then in a temp file, `@UploadStorage({ spillBytes })`                  |
| `POST /videos/clip`                  | in a temp file; the field has `@Upload({ maxSizeBytes })` of 16 MiB                           |
| `POST /videos/checked`               | in a temp file; the handler reads its magic bytes with `@leyyo/file-probe` before it keeps it |
| `/videos/chunked`, `/:uploadId`      | `@ChunkedUpload`: chunks of at most 8 MiB, 2 GiB at most, into the bucket `videos`            |
| `/videos/clip-chunked`, `/:uploadId` | the same with 16 MiB at most                                                                  |
| `GET /probe/memory`                  | `process.memoryUsage()` and the processor time, for the suite and the measurement command     |

A form is the file `video` (`video/mp4` or `image/png` by its declared type) and a `title` (1 to
80 characters), at most 2 GiB together (`uploadLimitBytes`); a `PATCH` of a chunked upload is at
most 8 MiB (`bodyLimitBytes`). `SHOP_VIDEO_DIR` is the folder the videos of the forms are kept in,
`SERVER_UPLOAD_TEMP_DIR` the folder of the temp files, `BUCKET_FS_VIDEOS_ROOT`,
`BUCKET_FS_VIDEOS_NAME` and `BUCKET_FS_VIDEOS_SHOULD_CREATE` the bucket; the suite sets them all.

The sessions and the chunks of the chunked uploads are in `memoryChunkStore()` of
`@leyyo/file-chunked/testing`, the store of the tests: the store of a database
(`@leyyo/file-chunked-records`) needs a database server, which this topic does not start.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
