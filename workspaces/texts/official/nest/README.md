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

             ░████    ░████░██          ░██          ░██
            ░██      ░██                             ░██
 ░███████░████████░████████░██ ░███████ ░██ ░██████  ░██
░██    ░██  ░██      ░██   ░██░██    ░██░██      ░██ ░██
░██    ░██  ░██      ░██   ░██░██       ░██ ░███████ ░██
░██    ░██  ░██      ░██   ░██░██    ░██░██░██   ░██ ░██
 ░███████   ░██      ░██   ░██ ░███████ ░██ ░█████░██░██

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

# @leyyo/nest-vs-leyyo-texts-official-nest

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 texts
🟩 i18n

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-texts-official-nest

Texts in the caller's language: the NestJS application on `@nestjs/i18n`, the official package:
NestJS 12 on Express, the same routes as the other rows of the topic.

```sh
npm run build -w @leyyo/nest-vs-leyyo-texts-official-nest
npm start -w @leyyo/nest-vs-leyyo-texts-official-nest   # dist/main.js; PORT, 7263 by default
```

It has `I18nModule.forRoot` with `JsonI18nLoader` and `defaultLocale: 'en'`, `I18nValidationPipe`
as `APP_PIPE`, `I18nService.t`, `formatNumber` and `formatDate` inside the services, and the
typed keys of `src/translations.ts`. The texts are
`src/assets/i18n/{en,tr}/{errors,stock,validation}.json`.

It is a workspace of its own because `@nestjs/i18n` 0.0.3 asks for class-validator `^0.14.0`
and the applications of `../../nest` run on class-validator 0.15: with both in one package.json
`npm install` stops with `ERESOLVE`.

The suite of the topic, `../../suite`, runs it next to the other rows; the results are in
`../../README.md`.
