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
░████████░███████ ░████████  ░██████  ░████████  ░███████ ░██    ░██
   ░██  ░██    ░██░██    ░██      ░██ ░██    ░██░██    ░██░██    ░██
   ░██  ░█████████░██    ░██ ░███████ ░██    ░██░██       ░██    ░██
   ░██  ░██       ░██    ░██░██   ░██ ░██    ░██░██    ░██░██   ░███
    ░████░███████ ░██    ░██ ░█████░██░██    ░██ ░███████  ░█████░██
                                                                 ░██
                                                           ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 tenancy

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-tenancy

Multi-tenancy, NestJS next to Leyyo: two shops in one application, a forgotten tenant filter, a
cache key without the tenant, a forged tenant in a body and a job outside a request.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
the Leyyo application and the two NestJS applications from their builds, each in a process of its
own on a free port, and assert what each answered and logged.

```sh
npm test -w @leyyo/nest-vs-leyyo-tenancy
```

It needs no container.

| File                   | Scenarios                                                                      |
| ---------------------- | ------------------------------------------------------------------------------ |
| `test/tenancy.test.ts` | nvl-t242 to nvl-t261: the careful code, the four mistakes, a call with no shop |

The results, the messages and what was not measured are in `../README.md`.
