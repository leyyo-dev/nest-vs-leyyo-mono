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

                    ░██       ░██
                    ░██       ░██
 ░███████  ░███████ ░██ ░████████
░██    ░██░██    ░██░██░██    ░██
░██       ░██    ░██░██░██    ░██
░██    ░██░██    ░██░██░██   ░███
 ░███████  ░███████ ░██ ░█████░██

            ░██                       ░██
            ░██                       ░██
 ░███████░████████░██████  ░██░████░████████
░██         ░██        ░██ ░███       ░██
 ░███████   ░██   ░███████ ░██        ░██
       ░██  ░██  ░██   ░██ ░██        ░██
 ░███████    ░████░█████░██░██         ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 cold-start

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cold-start

Cold start, NestJS next to Leyyo: the suite builds both applications (tsc and the esbuild
bundles), copies them out of the repository as they are deployed (`../commands/deploy.cjs`, into
a folder `nvl-cold-start-*` under the temp folder of the system, removed when the file ends) and
starts each of the twelve rows from there, one process per row, with the module hooks of
`../../lazy/commands/measure.cjs` preloaded. It asserts which routes answer, what a start loads
and writes and ceilings of the heap; it measures no time.

```sh
npm test -w @leyyo/nest-vs-leyyo-cold-start
NVL_COLD_START_FULL=1 npm test -w @leyyo/nest-vs-leyyo-cold-start   # also the quick run of ../commands/measure.cjs
```

Test ids nvl-t839 to nvl-t854. The results are in `../README.md`.
