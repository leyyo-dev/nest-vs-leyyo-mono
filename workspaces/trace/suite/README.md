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
░████████░██░████░██████  ░███████  ░███████
   ░██   ░███         ░██░██    ░██░██    ░██
   ░██   ░██     ░███████░██       ░█████████
   ░██   ░██    ░██   ░██░██    ░██░██
    ░████░██     ░█████░██░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 trace

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-trace

A 500 in production, NestJS next to Leyyo: the scenarios of the topic.

```sh
npm test -w @leyyo/nest-vs-leyyo-trace
```

| File                    | What                                                                                     | Scenarios            |
| ----------------------- | ---------------------------------------------------------------------------------------- | -------------------- |
| `test/defaults.test.ts` | the default logger and filter of NestJS next to Leyyo                                    | nvl-t482 to nvl-t492 |
| `test/json.test.ts`     | the built-in logger of NestJS with `json: true`                                          | nvl-t493, nvl-t494   |
| `test/pino.test.ts`     | nestjs-pino as its README sets it up, then with `genReqId` and `redact`                  | nvl-t495 to nvl-t500 |
| `test/cls.test.ts`      | nestjs-cls with an interceptor and an exception filter of the application, next to Leyyo | nvl-t501             |

`test/runs.ts` starts an entry point from `dist/` with `NODE_ENV=production`, gives it the port of
a stock server (one that listens for nvl-t482, a closed port otherwise), sends the requests one
after the other and keeps each answer with what the process wrote for it. `test/trace.ts` holds
the eight requests of a run; a test file starts each entry point once.

The results, the lines and what was not measured are in `../README.md`.
