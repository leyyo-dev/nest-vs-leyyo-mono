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
🟩 texts
🟩 i18n

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-texts-nest

Texts in the caller's language: the NestJS applications of the topic: NestJS 12 on Express, one
entry point per row, the same routes as the Leyyo application.

```sh
npm run build -w @leyyo/nest-vs-leyyo-texts-nest
npm start -w @leyyo/nest-vs-leyyo-texts-nest   # dist/main.js; PORT, 7262 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                                                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                        | no i18n package (`src/hand`): two flat JSON files, a `TextsService`, keys in the `message` option of class-validator and in a `ShopException`, one exception filter, the language from `request.acceptsLanguages` of Express           |
| `i18n`                        | nestjs-i18n (`src/i18n`): `I18nModule.forRoot` with `AcceptLanguageResolver` and `fallbackLanguage: 'en'`, `I18nValidationPipe`, `I18nValidationExceptionFilter`, `i18nValidationMessage`, `I18nContext.current()` inside the services |

The texts of `main` are `src/assets/texts/{en,tr}.json`; those of `i18n` are
`src/assets/i18n/{en,tr}/{errors,stock,validation}.json`.

The row of `@nestjs/i18n`, the official package, is the workspace `../official/nest`.

The suite of the topic, `../suite`, runs them next to the other framework's application; the
results are in `../README.md`.
