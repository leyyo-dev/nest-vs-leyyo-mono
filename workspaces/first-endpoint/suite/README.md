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

    ░████░██                   ░██
   ░██                         ░██
░████████░██░██░████░███████░████████
   ░██   ░██░███   ░██         ░██
   ░██   ░██░██     ░███████   ░██
   ░██   ░██░██           ░██  ░██
   ░██   ░██░██     ░███████    ░████

                           ░██                    ░██            ░██
                           ░██                                   ░██
 ░███████ ░████████  ░████████░████████  ░███████ ░██░████████░████████
░██    ░██░██    ░██░██    ░██░██    ░██░██    ░██░██░██    ░██  ░██
░█████████░██    ░██░██    ░██░██    ░██░██    ░██░██░██    ░██  ░██
░██       ░██    ░██░██   ░███░███   ░██░██    ░██░██░██    ░██  ░██
 ░███████ ░██    ░██ ░█████░██░██░█████  ░███████ ░██░██    ░██   ░████
                              ░██
                              ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 scaffold

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-first-endpoint

Zero to the first endpoint, NestJS next to Leyyo: nest new and npm create @leyyo run in a temporary folder, the steps typed, the files and packages they bring, and what it takes until GET /bikes of each generator answers 200.

The scenarios of the topic. There is no application to build: the suite makes a folder in the
system's temporary folder (or in `NVL_FIRST_ENDPOINT_DIR`), runs both journeys in it one after
the other, each command with the environment of a terminal, and deletes the two projects when it
ends. With `NVL_FIRST_ENDPOINT_DIR` the record of the run, `results.json`, stays in the run's
folder there.

```sh
NVL_FIRST_ENDPOINT=1 npm test -w @leyyo/nest-vs-leyyo-first-endpoint
```

It needs the npm registry and the registry of the `@leyyo` scope (`npm config get
@leyyo:registry`) and takes about a minute; without `NVL_FIRST_ENDPOINT=1` every test is skipped.
It needs no container.

| File                          | What it is                                                                 |
| ----------------------------- | -------------------------------------------------------------------------- |
| `test/first-endpoint.test.ts` | the scenarios, nvl-t502 to nvl-t519, over what the two journeys saw        |
| `test/leyyo-journey.ts`       | the Leyyo side, and the five lines a developer writes by hand on the way   |
| `test/nest-journey.ts`        | the NestJS side                                                            |
| `test/shell.ts`               | commands, started processes (stopped by their own process group), counting |
