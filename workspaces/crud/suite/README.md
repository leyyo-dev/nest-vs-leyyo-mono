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
 ░███████ ░██░████░██    ░██ ░████████
░██    ░██░███    ░██    ░██░██    ░██
░██       ░██     ░██    ░██░██    ░██
░██    ░██░██     ░██   ░███░██   ░███
 ░███████ ░██      ░█████░██ ░█████░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 crud

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-crud

A CRUD endpoint and its changes: the suite of the topic. It builds both applications, starts
their entry points from `dist/` as processes, runs `tsc` on the variants that must not compile
and runs the two generators in an empty folder.

```sh
npm test -w @leyyo/nest-vs-leyyo-crud
```

It needs no container.

| File                  | Part                                        | Scenarios            |
| --------------------- | ------------------------------------------- | -------------------- |
| `test/crud.test.ts`   | A: the endpoint from zero (nvl-38)          | nvl-t342 to nvl-t347 |
| `test/field.test.ts`  | B: a new field, `Bike.color` (nvl-39)       | nvl-t348 to nvl-t355 |
| `test/rename.test.ts` | C: `price` renamed to `priceCents` (nvl-40) | nvl-t356 to nvl-t361 |

The results, the messages and what was not measured are in `../README.md`.
