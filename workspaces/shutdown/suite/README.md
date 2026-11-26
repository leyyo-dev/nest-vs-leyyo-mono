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

          ░██                    ░██         ░██
          ░██                    ░██         ░██
 ░███████ ░████████ ░██    ░██░████████░████████ ░███████ ░██    ░██    ░██░████████
░██       ░██    ░██░██    ░██   ░██  ░██    ░██░██    ░██░██    ░██    ░██░██    ░██
 ░███████ ░██    ░██░██    ░██   ░██  ░██    ░██░██    ░██ ░██  ░████  ░██ ░██    ░██
       ░██░██    ░██░██   ░███   ░██  ░██   ░███░██    ░██  ░██░██ ░██░██  ░██    ░██
 ░███████ ░██    ░██ ░█████░██    ░████░█████░██ ░███████    ░███   ░███   ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 shutdown

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-shutdown

Graceful shutdown, NestJS next to Leyyo: A28: SIGTERM while a request runs.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-shutdown
```

It needs no container.

The table of what each framework answers is in the README of the repository.
