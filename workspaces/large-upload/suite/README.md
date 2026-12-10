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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 upload
🟩 large-files

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-large-upload

Large uploads, NestJS next to Leyyo: the suite builds both applications, starts each with
folders of its own in a folder `nvl-large-upload-*` of the temp folder of the system (removed
when the file ends) and sends a video of 64 MiB that it makes as it sends it: as a multipart
form written by hand, or in chunks with a tus client of a few lines (which asks where the
upload stands and goes on after a 5xx, as a tus client does), so it can look at the
folders and the memory of the process while the upload stands, or leave. It stops before it
starts when the temp folder has less than 2 GiB free.

```sh
npm test -w @leyyo/nest-vs-leyyo-large-upload
```

Test ids nvl-t871 to nvl-t886, and nvl-t983 to nvl-t986 for the restart of the process (the
range of the topic was full). The 500 MB and 1 GB rows are the measurement command's,
`../commands/measure.cjs`. The results are in `../README.md`.
