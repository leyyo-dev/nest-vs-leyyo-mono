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

                           ░██            ░██
                           ░██            ░██
░██    ░██    ░██░██████░████████░███████ ░████████
░██    ░██    ░██     ░██  ░██  ░██    ░██░██    ░██
 ░██  ░████  ░██ ░███████  ░██  ░██       ░██    ░██
  ░██░██ ░██░██ ░██   ░██  ░██  ░██    ░██░██    ░██
   ░███   ░███   ░█████░██  ░████░███████ ░██    ░██

░██
░██
░██ ░███████  ░███████ ░████████
░██░██    ░██░██    ░██░██    ░██
░██░██    ░██░██    ░██░██    ░██
░██░██    ░██░██    ░██░███   ░██
░██ ░███████  ░███████ ░██░█████
                       ░██
                       ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

# @leyyo/nest-vs-leyyo-watch-loop

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 watch

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-watch-loop

Save to running, NestJS next to Leyyo: the watch command of each scaffold started in a temporary folder, a handler body, a DTO field, a new route, a new file and a type error saved, and what each loop serves, refuses and lets through.

The scenarios of the topic. There is no application to build: the suite makes a folder
`nvl-watch-loop-*` in the system's temporary folder, scaffolds both projects in it, runs the four
watch commands one after the other over the edits of `../edits.json`, each with the environment
of a terminal and in its own process group, and deletes the folder when it ends. It asserts no
time; the times are those of `../commands/measure.cjs`.

```sh
NVL_WATCH_LOOP=1 npm test -w @leyyo/nest-vs-leyyo-watch-loop
```

It needs the npm registry and the registry of the `@leyyo` scope (`npm config get
@leyyo:registry`) and takes about two and a half minutes; without `NVL_WATCH_LOOP=1` every test is skipped.
It needs no container.

| File                      | What it is                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `test/watch-loop.test.ts` | the scenarios, nvl-t887 to nvl-t902, over what the loops saw                        |
| `test/loops.ts`           | the two scaffolds, the four rows, every edit saved and taken back under each        |
| `test/edits.ts`           | the edits of `../edits.json`: saving, taking back, counting their lines             |
| `test/shell.ts`           | commands, watch commands (stopped by their own process group), lines without blanks |
