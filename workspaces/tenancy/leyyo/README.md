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
🟩 tenancy

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-tenancy-leyyo

Multi-tenancy: the Leyyo application of the topic: two bike shops, `north` and `south`, as one
isolated entity of `@leyyo/entity` on the `node:http` server.

```sh
npm run build -w @leyyo/nest-vs-leyyo-tenancy-leyyo
npm start -w @leyyo/nest-vs-leyyo-tenancy-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| File                                        | What it is                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/shop-ctx.ts`, `src/tenant.enricher.ts` | the tenant of a call: a context field, set from the `Tenant-Id` header        |
| `src/bike.ts`, `src/bike.repo.ts`           | the entity with `isolation: ['tenant']` and its repository                    |
| `src/price-list.service.ts`                 | `@Cacheable` with the tenant in `context`, and the one added later without it |
| `src/stock.job.ts`                          | the work of the start outside a request: the seed and the two jobs            |
| `src/bikes.controller.ts`                   | `/bikes`, written with care, and `/later/*`, the methods added later          |

The records and the cache stay in the process: `MemoryEntityStore` of `@leyyo/entity/testing`
and `CacheMemory` of `@leyyo/cache/testing`.

The suite of the topic, `../suite`, runs it next to the other framework's applications; the
results are in `../README.md`.
