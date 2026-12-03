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

                                ░██
                                ░██
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 abort

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-abort-nest

The client leaves mid-request: the NestJS application of the topic: NestJS 12 with
`HttpService` of `@nestjs/axios`, two hand-written signal decorators and the `TimeoutInterceptor`
of the documentation.

```sh
npm run build -w @leyyo/nest-vs-leyyo-abort-nest
npm start -w @leyyo/nest-vs-leyyo-abort-nest   # dist/main.js; PORT, 7262 by default
```

| Entry point (`src/*main.ts`) | What it is                             |
| ---------------------------- | -------------------------------------- |
| `main`                       | the module on the Express adapter      |
| `fastify.main`               | the same module on the Fastify adapter |

| Route                                   | What it does                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `GET /quotes/:run/warehouse`            | awaits the warehouse with the signal of `@ClientSignal()`                                                           |
| `GET /quotes/:run/warehouse-forgotten`  | awaits the warehouse without a signal                                                                               |
| `GET /quotes/:run/warehouse-observable` | returns the observable of `HttpService`                                                                             |
| `GET`, `POST /quotes/:run/steps`        | counts in 12 steps with the signal of `@ClientSignal()` (the request)                                               |
| `POST /quotes/:run/steps-gone`          | counts in 12 steps with the signal of `@GoneSignal()` (the response)                                                |
| `GET /quotes/:run/steps-forgotten`      | counts in 12 steps without a signal                                                                                 |
| `GET /deadline/:run/...`                | `warehouse`, `warehouse-observable`, `warehouse-by-hand`, `steps`, `steps-by-hand` behind `TimeoutInterceptor(300)` |
| `GET /runs/:run`                        | how far the step work of a run came                                                                                 |

`WAREHOUSE_BASE_URL` is the address of the warehouse service; the suite starts one.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
