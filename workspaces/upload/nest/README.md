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

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-upload-nest

A file upload: the NestJS application of the topic: NestJS 12 on Express with `FileInterceptor`
on multer, as the "File upload" page of its documentation shows it, with multer's memory storage
(the default) and its `diskStorage`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-upload-nest
npm start -w @leyyo/nest-vs-leyyo-upload-nest   # dist/main.js; PORT, 7262 by default
```

| Route                          | Where the file is while the request runs, and what checks it                       |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `POST /photos/memory`          | a `Buffer` in memory, the default; `ParseFilePipe` with `FileTypeValidator`        |
| `POST /photos/disk`            | a file in the photo folder, `diskStorage({ destination })`; a `fileFilter`         |
| `POST /photos/client-name`     | the same with `filename` giving back the name the client sent                      |
| `POST /photos/thumbnail`       | `diskStorage`; `ParseFilePipe` with `MaxFileSizeValidator` of 4 MiB                |
| `POST /photos/thumbnail-typed` | `diskStorage`; `ParseFilePipe` with `MaxFileSizeValidator` and `FileTypeValidator` |
| `GET /probe/memory`            | the bytes the process holds in buffers, for the suite                              |

A form is the file `photo`, `caption` (1 to 80 characters) and `position` (1 to 20); every route
has `limits: { fileSize: 32 MiB, files: 1, fields: 10 }`. `SHOP_PHOTO_DIR` is the folder the
photos are kept in; the suite sets it.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
