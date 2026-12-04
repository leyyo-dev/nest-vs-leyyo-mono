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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 upload
🟩 large-files

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-large-upload-nest

Large uploads: the NestJS application of the topic: NestJS 12 on Express with `FileInterceptor`
on multer, as the "File upload" page of its documentation shows it, with multer's memory storage
(the default) and its `diskStorage`; and `@tus/server` with `@tus/file-store` behind a controller
that hands it the request, as the package's Express example mounts it.

```sh
npm run build -w @leyyo/nest-vs-leyyo-large-upload-nest
npm start -w @leyyo/nest-vs-leyyo-large-upload-nest   # dist/main.js; PORT, 7262 by default
```

| Route                      | Where the file is while the request runs, and what checks it                  |
| -------------------------- | ----------------------------------------------------------------------------- |
| `POST /videos/memory`      | a `Buffer` in memory, the default; `ParseFilePipe` with `FileTypeValidator`   |
| `POST /videos/disk`        | a file in the video folder, `diskStorage({ destination })`; a `fileFilter`    |
| `POST /videos/clip-memory` | the memory storage with `limits.fileSize` of 16 MiB                           |
| `POST /videos/clip`        | the disk storage with `limits.fileSize` of 16 MiB                             |
| `/videos/tus`, `/:id`      | `@tus/server`: 2 GiB at most (`maxSize`), the file in `@tus/file-store`       |
| `/videos/clip-tus`, `/:id` | the same with 16 MiB at most                                                  |
| `GET /probe/memory`        | `process.memoryUsage()` and the processor time, for the suite and the command |

A form is the file `video` and a `title` (1 to 80 characters); the routes have
`limits: { fileSize: 2 GiB, files: 1, fields: 10 }`. `SHOP_VIDEO_DIR` is the folder the videos
are kept in, `SHOP_TUS_DIR` the folder of the tus file store (the files and a `.json` record
beside each); the suite sets both.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
