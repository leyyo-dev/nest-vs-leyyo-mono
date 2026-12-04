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
 ░███████  ░███████  ░██████  ░██    ░██
░██       ░██    ░██      ░██ ░██   ░██
 ░███████ ░██    ░██ ░███████ ░███████
       ░██░██    ░██░██   ░██ ░██   ░██
 ░███████  ░███████  ░█████░██░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 soak

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soak

A soak test, NestJS next to Leyyo: the suite builds both applications, starts each row as a
process of its own and sends it the request mix of the measurement as fast as it answers: 20,000
requests on the plain rows, and on the equipped rows addresses nobody asked for before and 10,000
callers. It asserts only what does not depend on the clock: the statuses, that the shelf is
bounded, that nothing is logged per request, that the metric series and the heap stay bounded.
The hour of steady load is `../commands/measure.cjs`.

```sh
npm test -w @leyyo/nest-vs-leyyo-soak
```

Test ids nvl-t951 to nvl-t966. The results are in `../README.md`.
