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

   ░██                        ░██
   ░██                        ░██
░████████░███████░██    ░██░████████░███████
   ░██  ░██    ░██░██  ░██    ░██  ░██
   ░██  ░█████████ ░█████     ░██   ░███████
   ░██  ░██       ░██  ░██    ░██         ░██
    ░████░███████░██    ░██    ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 texts
🟩 i18n

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-texts

Texts in the caller's language, NestJS next to Leyyo: the suite builds both applications, starts
their four entry points and the application of `../official/nest` as processes and sends each
the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-texts
```

It needs nothing: no container and no text server.

| File                    | What                                                                             | Scenarios            |
| ----------------------- | -------------------------------------------------------------------------------- | -------------------- |
| `test/texts.test.ts`    | the error per `Accept-Language`, validation, fallbacks, plural, formats, the log | nvl-t422 to nvl-t438 |
| `test/rows.ts`          | the four rows and the request every row gets                                     |                      |
| `test/official.test.ts` | the same scenarios on `@nestjs/i18n`, the official package, and its typed keys   | nvl-t823 to nvl-t838 |

The results and what was not measured are in `../README.md`.
