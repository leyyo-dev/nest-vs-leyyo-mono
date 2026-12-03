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
🟩 tenancy
🟩 mikro-orm
🟩 sqlite

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-tenancy-nest

Multi-tenancy: the NestJS applications of the topic: two bike shops, `north` and `south`, on
NestJS 12 with MikroORM on SQLite in memory, once with a hand-written tenant condition and once
with a filter of MikroORM.

```sh
npm run build -w @leyyo/nest-vs-leyyo-tenancy-nest
npm start -w @leyyo/nest-vs-leyyo-tenancy-nest   # dist/main.js; PORT, 7262 by default
node dist/filter.main.js                         # in this folder: the row with the filter
```

| Entry point          | Row                     | Sources       | The tenant condition                                                         |
| -------------------- | ----------------------- | ------------- | ---------------------------------------------------------------------------- |
| `src/main.ts`        | NestJS, hand-written    | `src/hand/`   | in every repository method; the tenant of the call in an `AsyncLocalStorage` |
| `src/filter.main.ts` | NestJS, MikroORM filter | `src/filter/` | `@Filter` on the entity; an interceptor sets its parameter per request       |

The row with the filter takes `NewBikeDto` and `TenantCacheInterceptor` from `src/hand/`.

The suite of the topic, `../suite`, runs them next to the other framework's application; the
results are in `../README.md`.
