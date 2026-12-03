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

          ░██                            ░██
          ░██                            ░██
 ░██████  ░████████  ░███████ ░██░████░████████
      ░██ ░██    ░██░██    ░██░███       ░██
 ░███████ ░██    ░██░██    ░██░██        ░██
░██   ░██ ░███   ░██░██    ░██░██        ░██
 ░█████░██░██░█████  ░███████ ░██         ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 abort

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-abort

The client leaves mid-request, NestJS next to Leyyo: the suite builds both applications, starts
them with a warehouse service of its own (`test/warehouse.main.ts`, started with Node.js as it
is), sends requests whose connection it closes after 100 ms and asserts what the warehouse and
the applications did afterwards.

```sh
npm test -w @leyyo/nest-vs-leyyo-abort
```

Test ids nvl-t542 to nvl-t561. The results are in `../README.md`.
