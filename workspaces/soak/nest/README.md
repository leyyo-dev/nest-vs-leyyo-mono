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
🟩 soak

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soak-nest

A soak test: the NestJS application of the topic: a small shop API on NestJS 12, the bikes kept in
memory on a shelf that cannot grow (200 seeded bikes and the last 300 added ones).

```sh
npm run build -w @leyyo/nest-vs-leyyo-soak-nest
npm start -w @leyyo/nest-vs-leyyo-soak-nest   # dist/main.js; PORT, 7262 by default
```

| Entry point      | What it is                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `main`           | the shop on Express, the default adapter, with the global `ValidationPipe` of the documentation                                      |
| `fastify.main`   | the same module on `FastifyAdapter`                                                                                                  |
| `equipped.main`  | on Express, plus `@nestjs/throttler` as the global guard and `/metrics` of `@willsoto/nestjs-prometheus` with the team's interceptor |
| `raw-label.main` | the metrics with a mistake: the address of the request as the `route` label                                                          |

| Route                | What it answers                                                                         |
| -------------------- | --------------------------------------------------------------------------------------- |
| `GET /bikes`         | a page of the bikes (`limit`, `offset`), `{ items, pagination }`                        |
| `GET /bikes/:bikeId` | one bike; 404 `NotFoundException` when the shelf has none with the id                   |
| `POST /bikes`        | puts a bike on the shelf, 201; 400 of the `ValidationPipe` when a field breaks its rule |
| `GET /probe/memory`  | `process.memoryUsage()` of the process, no collection forced; for the measurement       |

`equipped.main` reads `TRUST_PROXY` (the `trust proxy` option of Express) and `THROTTLE_TTL_MS`
(the window of the limit, a minute by default; 100 calls per window).

The suite of the topic, `../suite`, and the measurement, `../commands/measure.cjs`, run it next to
the other framework's application; the results are in `../README.md`.
