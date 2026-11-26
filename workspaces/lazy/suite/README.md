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
░██ ░██████  ░█████████░██    ░██
░██      ░██      ░███ ░██    ░██
░██ ░███████    ░███   ░██    ░██
░██░██   ░██  ░███     ░██   ░███
░██ ░█████░██░█████████ ░█████░██
                              ░██
                        ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 lazy-loading

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lazy

Lazy loading, NestJS next to Leyyo: five feature areas, what each loads at start and after the
first request to one of them.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each application from its build with `../commands/measure.cjs` preloaded and assert which of the
areas' packages are loaded after the start and after the first `GET /reports`.

```sh
npm test -w @leyyo/nest-vs-leyyo-lazy
```

It needs no container. The timings, the module counts and the heap are measured by
`../commands/lazy.cjs`; the method and the results are in `../README.md`.
