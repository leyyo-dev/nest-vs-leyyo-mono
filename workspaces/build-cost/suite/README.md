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

░██                 ░██░██       ░██
░██                    ░██       ░██
░████████ ░██    ░██░██░██ ░████████
░██    ░██░██    ░██░██░██░██    ░██
░██    ░██░██    ░██░██░██░██    ░██
░███   ░██░██   ░███░██░██░██   ░███
░██░█████  ░█████░██░██░██ ░█████░██

                                ░██
                                ░██
 ░███████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██       ░██    ░██ ░███████   ░██
░██    ░██░██    ░██       ░██  ░██
 ░███████  ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 build

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-build-cost

The cost of building, NestJS next to Leyyo: `leyyo gen` and tsc against `nest build` on tsc and
on SWC, for the same application.

The scenarios of the topic (nvl-t967 to nvl-t982): they build `../leyyo` and `../nest` (and the
shared workspace), write copies of both applications into `../.run-*` with
`../commands/generate.cjs`, build the copies with the scripts of the applications' package.json
and assert what does not depend on the clock: what each side writes, what each build leaves in
`dist`, what is written again after one changed file, and what each build command does with a
type error and with two wrong uses of a decorator.

```sh
npm test -w @leyyo/nest-vs-leyyo-build-cost
NVL_BUILD_COST_FULL=1 npm test -w @leyyo/nest-vs-leyyo-build-cost   # also runs measure.cjs --quick (nvl-t982)
```

It needs no container. The times are measured by `../commands/measure.cjs`; the method and the
results are in `../README.md`.
