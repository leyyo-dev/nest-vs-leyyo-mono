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

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/vs-nest-upload-leyyo

A file upload: the Leyyo application of the topic: Leyyo on the `node:http` server, a photo read
from a multipart form by an `@Upload()` field and kept with `UploadedFile.moveTo`.

```sh
npm run build -w @leyyo/vs-nest-upload-leyyo
npm start -w @leyyo/vs-nest-upload-leyyo   # dist/main.js; PORT, 8040 by default
```

| Route                      | Where the file is while the request runs                                      |
| -------------------------- | ----------------------------------------------------------------------------- |
| `POST /photos/memory`      | in memory, the default                                                        |
| `POST /photos/disk`        | in a temp file, `@UploadStorage('temp')`                                      |
| `POST /photos/spill`       | in memory up to 1 MiB, then in a temp file, `@UploadStorage({ spillBytes })`  |
| `POST /photos/client-name` | in a temp file; the handler keeps it under the name the client sent           |
| `POST /photos/thumbnail`   | in a temp file; the field has `@Upload({ maxSizeBytes })` of 4 MiB of its own |
| `GET /probe/memory`        | the bytes the process holds in buffers, for the suite                         |

A form is the file `photo` (PNG or JPEG by its declared type and, with `@leyyo/file-probe` imported
in `main.ts`, by its content), `caption` (1 to 80 characters) and
`position` (1 to 20), at most 32 MiB together (`uploadLimitBytes`). `SHOP_PHOTO_DIR` is the folder
the photos are kept in, `SERVER_UPLOAD_TEMP_DIR` the folder of the temp files; the suite sets both.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
