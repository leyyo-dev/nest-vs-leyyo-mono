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
 ░███████  ░███████  ░███████ ░██░████░███████░████████░███████
░██       ░██    ░██░██    ░██░███   ░██    ░██  ░██  ░██
 ░███████ ░█████████░██       ░██    ░█████████  ░██   ░███████
       ░██░██       ░██    ░██░██    ░██         ░██         ░██
 ░███████  ░███████  ░███████ ░██     ░███████    ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 secrets

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-secrets

Personal data and secrets, NestJS next to Leyyo: where a personal field and a secret of the environment show up, per place.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, send the requests of a
row one after the other, and assert what the process wrote after each request and what it
answered.

```sh
npm test -w @leyyo/nest-vs-leyyo-secrets
```

It needs no container.

| File                    | What                                                                             | Scenarios                      |
| ----------------------- | -------------------------------------------------------------------------------- | ------------------------------ |
| `test/pii.test.ts`      | the personal fields of a customer, the documented defaults of both sides         | nvl-t222 to nvl-t228, nvl-t232 |
| `test/pii-pino.test.ts` | the same places with nestjs-pino and three lists of `redact` paths               | nvl-t229 to nvl-t231           |
| `test/env.test.ts`      | two secrets of the environment: where they are after the start and where they go | nvl-t233 to nvl-t241           |

`test/places.ts` holds the twelve places of Part A and what counts as a leak; `test/runs.ts`
starts the processes. nvl-t241 reads the environment the operating system lists for a process
(`ps eww` on macOS, `/proc/<pid>/environ` on Linux) and is skipped elsewhere.

The results, the lines and what was not measured are in `../README.md`.
