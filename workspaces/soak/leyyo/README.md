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
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 soak

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soak-leyyo

A soak test: the Leyyo application of the topic: a small shop API on the `node:http` server, the
bikes kept in memory on a shelf that cannot grow (200 seeded bikes and the last 300 added ones).

```sh
npm run build -w @leyyo/nest-vs-leyyo-soak-leyyo
npm start -w @leyyo/nest-vs-leyyo-soak-leyyo   # dist/main.js; PORT, 8040 by default
```

| Entry point     | What it is                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------- |
| `main`          | the shop alone                                                                                      |
| `equipped.main` | plus the rate limit of every call (`@leyyo/caller-limit`) and `import '@leyyo/app-infra'` (metrics) |

| Route                | What it answers                                                                   |
| -------------------- | --------------------------------------------------------------------------------- |
| `GET /bikes`         | a page of the bikes (`limit`, `offset`), `{ items, pagination }`                  |
| `GET /bikes/:bikeId` | one bike; 404 `NotFoundError` when the shelf has none with the id                 |
| `POST /bikes`        | puts a bike on the shelf, 201; 422 `ValidationError` when a field breaks its rule |
| `GET /probe/memory`  | `process.memoryUsage()` of the process, no collection forced; for the measurement |

`equipped.main` reads `INFRA_METRICS_TOKEN` (the bearer token of `/infra/metrics`),
`CALLER_IP_TRUSTED_PROXIES` (whose `X-Forwarded-For` is believed), `CALLER_LIMIT_*` (100 calls in
60 seconds per caller by default) and `CALLER_IP_GEO` (off by default since `@leyyo/caller-ip`
2.0.20; `true` looks up the country and time zone).

The suite of the topic, `../suite`, and the measurement, `../commands/measure.cjs`, run it next to
the other framework's application; the results are in `../README.md`.
