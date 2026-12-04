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

               ░██                       ░██
                                         ░██
░█████████████ ░██░████████ ░██    ░██░████████░███████
░██   ░██   ░██░██░██    ░██░██    ░██   ░██  ░██    ░██
░██   ░██   ░██░██░██    ░██░██    ░██   ░██  ░█████████
░██   ░██   ░██░██░██    ░██░██   ░███   ░██  ░██
░██   ░██   ░██░██░██    ░██ ░█████░██    ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 serverless
🟩 cold-start

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-first-minute

The first minute of a serverless function, NestJS next to Leyyo: the scenario suite of the topic.
It builds both applications (`../leyyo`, `../nest`), starts their built entries and their
one-file bundles as fresh processes and asserts what does not depend on the clock: what the
waking request answers and loads, what the first minute's traffic keeps loaded, what a bundle
needs to work and what is logged.

```sh
npm test -w @leyyo/nest-vs-leyyo-first-minute                          # nvl-t855 to nvl-t868
NVL_FIRST_MINUTE_FULL=1 npm test -w @leyyo/nest-vs-leyyo-first-minute  # and nvl-t869, about two minutes
```

The times and the memory are measured by `../commands/measure.cjs`, not here; the results and
the method are in `../README.md`.
