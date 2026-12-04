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
░████████ ░██    ░██░████████  ░████████
░██    ░██░██    ░██░██    ░██░██    ░██
░██    ░██░██    ░██░██    ░██░██    ░██
░██    ░██░██   ░███░██    ░██░██   ░███
░██    ░██ ░█████░██░██    ░██ ░█████░██
                                     ░██
                               ░███████

       ░██                                                 ░██
       ░██                                                 ░██
 ░████████ ░███████ ░██    ░██    ░██░████████  ░███████░████████░██░████░███████ ░██████  ░█████████████
░██    ░██░██    ░██░██    ░██    ░██░██    ░██░██         ░██   ░███   ░██    ░██     ░██ ░██   ░██   ░██
░██    ░██░██    ░██ ░██  ░████  ░██ ░██    ░██ ░███████   ░██   ░██    ░█████████░███████ ░██   ░██   ░██
░██   ░███░██    ░██  ░██░██ ░██░██  ░██    ░██       ░██  ░██   ░██    ░██      ░██   ░██ ░██   ░██   ░██
 ░█████░██ ░███████    ░███   ░███   ░██    ░██ ░███████    ░████░██     ░███████ ░█████░██░██   ░██   ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

# @leyyo/nest-vs-leyyo-hung-downstream

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 hung-downstream

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-hung-downstream

A downstream service that hangs, NestJS next to Leyyo: the suite builds both applications, starts
them with a warehouse service of its own (`test/warehouse.main.ts`, started with Node.js as it
is) that accepts every request and holds it for 3 seconds, and asserts what reached the
warehouse, what the callers got and what was logged. The times and the memory are measured by
`../commands/measure.cjs`, with a hang of 30 seconds.

```sh
npm test -w @leyyo/nest-vs-leyyo-hung-downstream
```

Test ids nvl-t903 to nvl-t918. The results are in `../README.md`.
