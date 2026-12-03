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

░██                                               ░██░██
░██                                               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░██  ░██ ░█████████
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██  ░██░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██   ░███    ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 live

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-live

Changes while running, NestJS next to Leyyo: the suite builds both applications, starts two
processes of each, plays the sender (a fake central application, a fake text server, files and
routes) and asserts what both processes do.

```sh
npm test -w @leyyo/nest-vs-leyyo-live
```

Test ids nvl-t282 to nvl-t301. The results are in `../README.md`.
