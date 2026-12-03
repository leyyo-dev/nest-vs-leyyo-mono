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

░██                                               ░██░██            ░██
░██                                               ░██               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██ ░███████░████████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██         ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░███████   ░██
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██       ░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██ ░███████    ░████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 list

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-list

A list endpoint with paging, filters and sort: the suite of the topic. It builds both
applications and starts five processes from `dist/` (Leyyo, NestJS hand-written, NestJS as first
written, `nestjs-paginate` with its defaults and with `throwOnInvalidFilter`), once per test file.

```sh
npm test -w @leyyo/nest-vs-leyyo-list
```

It needs no container.

| File                    | Part                                                          | Scenarios            |
| ----------------------- | ------------------------------------------------------------- | -------------------- |
| `test/window.test.ts`   | a page, a window outside the range, what is no parameter      | nvl-t382 to nvl-t386 |
| `test/filter.test.ts`   | fields, operators, values, sort, nested fields, total, search | nvl-t387 to nvl-t397 |
| `test/document.test.ts` | the OpenAPI documents next to the routes; the code counted    | nvl-t398 to nvl-t401 |

The results, the messages and what was not measured are in `../README.md`.
