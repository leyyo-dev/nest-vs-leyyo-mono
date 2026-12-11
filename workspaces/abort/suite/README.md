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

What the Leyyo half asserts about an outgoing call of `@leyyo/http`, since 2.0.52:

| The call gets                       | The client leaves       | `@Timeout(300)` passes                | The caller's `Request-Timeout: 0.3` passes       |
| ----------------------------------- | ----------------------- | ------------------------------------- | ------------------------------------------------ |
| `{ signal: ctx.signal }`            | canceled (nvl-t542)     | canceled, 504 (nvl-t547)              | not run                                          |
| no signal                           | canceled (nvl-t543)     | canceled, 504 (nvl-t547)              | canceled, always 504 (nvl-t548)                  |
| a signal of its own, never aborting | all 12 steps (nvl-t543) | all 12 steps after the 504 (nvl-t547) | canceled by the time left, always 504 (nvl-t548) |

With 2.0.51 the call without a signal under `Request-Timeout` was a 500 when the signal of the
call ended it before its own time left did.

Step work is as before: it stops only when it got the signal (nvl-t544, nvl-t545).
