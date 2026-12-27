# Texts in the caller's language

An error of the Velo web shop and the validation messages of an order, answered in the language
the caller asks for: Turkish and English have texts, German has none. The same routes are written
on Leyyo and on NestJS 12, built with their own compiler settings and started from `dist/` as
processes; the suite sends each row the same requests and asserts what it answers (nvl-44). The
four rows of the first measurement are asserted in `suite/test/texts.test.ts` (nvl-t422 to
nvl-t438); the row of `@nestjs/i18n`, the official package of NestJS, was added on 2026-12-04 and
is asserted in `suite/test/official.test.ts` (nvl-t823 to nvl-t838).

```sh
npm test -w @leyyo/nest-vs-leyyo-texts
```

It needs no container and no text server: every row reads its texts from files. Changing texts
while the process runs is measured in [`../live`](../live/README.md) (nvl-28) and the language
between two services in [`../sdk`](../sdk/README.md) (nvl-t367, nvl-t371); neither is repeated
here.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3, class-validator 0.15.1, class-transformer 0.5.1, nestjs-i18n
10.8.5; `@nestjs/i18n` 0.0.3 with class-validator 0.14.4 in its own workspace; `@leyyo/core`
2.0.162, `@leyyo/common-i18n` 2.0.55, `@leyyo/caller-language` 2.0.12, `@leyyo/i18n-locale`
2.0.18, `@leyyo/common-http` 2.0.65, `@leyyo/security` 2.0.31, `@leyyo/server` 2.0.69 on
`@leyyo/server-node` 2.0.22.

Run again on the NestJS side (2026-12-25, nvl-1065): `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.7.6, `@nestjs/i18n` 1.0.1; the workspace `official/nest` now uses
class-validator 0.15.1 like the others, since 1.0.1 takes `^0.14.0 || ^0.15.0` (below).

## The rows

| Row                             | Entry point                 | How it is set up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                           | `leyyo/src/main.ts`         | `import '@leyyo/common-i18n'` (it becomes the error text source) and `pipeline.use(registry.get(CallerLanguage))` of `@leyyo/caller-language`. Texts: `src/assets/i18n/en.json` and `tr.json`, one root per kind: `velo.shop.error` (a text per error class), `velo.shop.StockNote` (the shop's own texts), `leyyo.core.error` (the Turkish of two validation texts of the framework)                                                                                                                                                                                      |
| Leyyo with `@leyyo/i18n-locale` | `leyyo/src/locale.main.ts`  | the same, plus `locales.configure({ allowed: ['en', 'tr'] })` and `locales.attach()` before the start: the languages the shop speaks are stated                                                                                                                                                                                                                                                                                                                                                                                                                            |
| NestJS, by hand                 | `nest/src/main.ts`          | no i18n package: what a team writes with what the rest of the documentation gives, and all there was before `@nestjs/i18n` (first published on 2026-09-29): a `TextsService` over two flat JSON files, a `ShopException` that carries a key and its values, the keys of validation texts in the `message` option of class-validator (`'validation.min\|$property\|$constraint1'`), one exception filter that writes both, the language from `request.acceptsLanguages` of Express                                                                                          |
| NestJS with @nestjs/i18n        | `official/nest/src/main.ts` | the official package, as the "Internationalization" page of the documentation sets it up: `I18nModule.forRoot({ defaultLocale: 'en', loader: new JsonI18nLoader({ path }) })` (the resolver is the default one, `Accept-Language`), `I18nValidationPipe` as `APP_PIPE`, `i18n.t('errors.outOfStock', { args })` where the exception is thrown, `i18n.formatNumber` and `i18n.formatDate`, and `translations.ts`, which types the keys from the English files. No decorator of the DTO names a text. A workspace of its own, see "The official package and class-validator" |
| NestJS with nestjs-i18n         | `nest/src/i18n.main.ts`     | the community package: `I18nModule.forRoot({ fallbackLanguage: 'en', resolvers: [AcceptLanguageResolver] })`, `I18nValidationPipe`, `I18nValidationExceptionFilter`, `i18nValidationMessage('validation.MIN')`, `i18n.t('errors.OUT_OF_STOCK', { args })` where the exception is thrown                                                                                                                                                                                                                                                                                    |

## The own error per `Accept-Language`

`POST /orders` asks for three of a bike the shop has one of: `OutOfStockError` with
`{ sku: 'city-e', available: 1 }`, status 409 on every row.

| `Accept-Language`    | Leyyo                                    | Leyyo with i18n-locale | NestJS, by hand | NestJS with @nestjs/i18n | NestJS with nestjs-i18n | Test               |
| -------------------- | ---------------------------------------- | ---------------------- | --------------- | ------------------------ | ----------------------- | ------------------ |
| `tr`                 | `city-e ürününden yalnızca 1 adet kaldı` | the same               | the same        | the same                 | the same                | nvl-t422, nvl-t823 |
| `en`                 | `Only 1 left of city-e`                  | the same               | the same        | the same                 | the same                | nvl-t423, nvl-t824 |
| `de` (nobody has it) | the English text                         | the English text       | the English one | the English one          | the English one         | nvl-t423, nvl-t824 |
| none                 | the English text                         | the English text       | the English one | the English one          | the English one         | nvl-t423, nvl-t824 |
| `tr-TR`              | Turkish                                  | Turkish                | Turkish         | Turkish                  | Turkish                 | nvl-t424, nvl-t825 |
| `tr;q=0.5, en;q=0.9` | English                                  | English                | English         | English                  | English                 | nvl-t425, nvl-t826 |
| `en;q=0.1, tr`       | Turkish                                  | Turkish                | Turkish         | Turkish                  | Turkish                 | nvl-t425, nvl-t826 |

The five rows answer the same text for every header of the table. The params are filled into the
text on every row. What differs is around the text:

| What                                              | Leyyo                                                                           | Leyyo with i18n-locale | NestJS, by hand                                                              | NestJS with @nestjs/i18n                                                | NestJS with nestjs-i18n                                | Test               |
| ------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ | ------------------ |
| `Content-Language` and `Vary` of the error        | `Content-Language: tr`, `Vary: Accept-Language`                                 | the same               | `Content-Language: tr` (the team's filter writes it); no `Vary`              | `Content-Language: tr`, `Vary: Accept-Language`; the module writes them | neither                                                | nvl-t426, nvl-t827 |
| the same on a success (201)                       | both                                                                            | both                   | neither: the filter runs on errors                                           | both                                                                    | neither                                                | nvl-t426, nvl-t827 |
| `Content-Language` of the `de` answer             | `en`                                                                            | `en`                   | `en`                                                                         | `en`                                                                    | none                                                   | nvl-t423, nvl-t824 |
| a stable name beside the message                  | `"name":"velo.shop.OutOfStockError"`, `"params":{"sku":"city-e","available":1}` | the same               | `"error":"errors.out-of-stock"`, the key the team's filter writes; no params | `"error":"Conflict"`: only the message tells the error                  | `"error":"Conflict"`: only the message tells the error | nvl-t432, nvl-t833 |
| the log line the service writes of the same error | `"message":"Only 5 left of trail-x"`: English, whatever the caller speaks       | the same               | `WARN [Stock] errors.out-of-stock`: the key                                  | `WARN [Stock] trail-x ürününden yalnızca 5 adet kaldı`                  | `WARN [Stock] trail-x ürününden yalnızca 5 adet kaldı` | nvl-t438, nvl-t837 |

- The Leyyo answer in both languages:
  `{"name":"velo.shop.OutOfStockError","message":"…","params":{"sku":"city-e","available":1},"status":409,…}`.
  A front end tells the error by `name` and can write its own text from `params`.
- The nestjs-i18n answer is `{"message":"city-e ürününden yalnızca 1 adet kaldı","error":"Conflict","statusCode":409}`,
  and the `@nestjs/i18n` answer is the same body (nvl-t833): on both the text is translated where
  the exception is made, so the exception carries the Turkish text from then on, into the log
  line too. A stable key is the team's to add (`new ConflictException({ message, code })`).
- `@nestjs/i18n` writes `Content-Language` and `Vary: Accept-Language` on errors and successes
  like Leyyo, from its middleware and with no line of the application (nvl-t827); nestjs-i18n
  writes neither (nvl-t426).
- On Leyyo the error is made with its params and written in the caller's language when it is
  answered; `error.message` inside the service is the English text of `@ErrorDef`. None of the
  rows logs the 409 on its own; the line of the table is one the service writes with
  `log.warn(error.message)`.

## Validation in Turkish

`POST /orders` with `Accept-Language: tr`.

| Body                                            | Leyyo (422)                                                                                                                                   | NestJS, by hand (400)                                                                   | NestJS with @nestjs/i18n (400)                                                                                                                                 | NestJS with nestjs-i18n (400)                                                                                                                                 | Test               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `quantity: 0`, `email: 'nobody'`                | `Girdi geçerli değil`; items `En az 1 olan bir tam sayı olmalı` (`$.quantity`), `Bir e-posta adresi olmalı` (`$.email`)                       | `quantity en az 1 olmalı`, `email bir e-posta adresi olmalı`                            | `quantity en az 1 olmalı`, `email bir e-posta adresi olmalı`: `validation.min` and `validation.isEmail` of the text files, found by the name of the constraint | `{"property":"quantity","constraints":{"min":"quantity en az 1 olmalı"}}`, `{"property":"email","constraints":{"isEmail":"email bir e-posta adresi olmalı"}}` | nvl-t427, nvl-t828 |
| no `sku`, `quantity: 'two'` (built-in messages) | `Girdi geçerli değil`; items `Expected leyyo.core.PlainText at $.sku, got undefined`, `Expected leyyo.core.Integer at $.quantity, got string` | `sku must be a string`, `quantity en az 1 olmalı`, `quantity must be an integer number` | `sku must be a string`, `quantity en az 1 olmalı`, `quantity must be an integer number`                                                                        | `sku`: `sku must be a string`; `quantity`: `quantity en az 1 olmalı` and `quantity must be an integer number`                                                 | nvl-t428, nvl-t829 |

- No side ships Turkish. `@leyyo/core` 2.0.162 has `assets/i18n/en.json` only, class-validator has
  English messages only, and nestjs-i18n and `@nestjs/i18n` add none. A text is Turkish where the team wrote it,
  and the rest of the same answer is English on every row (nvl-t428), with `Content-Language: tr`
  on the Leyyo rows and on the hand-written one.
- Where the team writes it differs. On Leyyo the two Turkish texts are two lines of the
  application's `tr.json` under the root `leyyo.core.error` (`Integer#at-least`, `Email`,
  `ValidationError`); they hold for every field of every DTO with that rule, and the DTO has no
  word about texts. `TypeMismatchError` was left out of the file on purpose and is the English of
  the second row.
- On the hand-written row and the nestjs-i18n row the text is named on each decorator of each
  DTO (`@Min(1, { message: … })`). A decorator without it (`@IsInt()`, `@IsString()` here)
  answers class-validator's English, and nothing warns about it.
- On the `@nestjs/i18n` row the DTO has no word about texts either: `I18nValidationPipe` looks
  `validation.{constraint}` up for every decorator without a `message` (`validation.min`,
  `validation.isEmail`), so two lines of `tr/validation.json` hold for every field with that
  rule, as on Leyyo (nvl-t828). A constraint with no line (`isString`, `isInt` here) answers
  class-validator's English, and nothing warns about it (nvl-t829). Its answer is the plain list
  of NestJS's `ValidationPipe`, the texts with the property name in them.
- The Leyyo items carry `params` (`{"min":1,"path":"$.quantity","rule":"leyyo.core.Integer"}`)
  beside the text; the field is in `path`, not in the text. The NestJS texts carry the property
  name as it is in the code (`quantity en az 1 olmalı`).

## Texts that are missing or wrong

| What                                                                | Leyyo                                                                                                                                                                                           | Leyyo with i18n-locale                   | NestJS, by hand                            | NestJS with @nestjs/i18n                                                                                                          | NestJS with nestjs-i18n               | Test               |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------ |
| an error with no Turkish text, asked in Turkish                     | the English text, `Content-Language: en`                                                                                                                                                        | the English text, `Content-Language: tr` | the English text, `Content-Language: tr`   | the English text, `Content-Language: tr`; a warning line                                                                          | the English text, no header           | nvl-t429, nvl-t830 |
| an error with a text in no file                                     | `Gift card VELO10 is empty`, the message of `@ErrorDef`, filled                                                                                                                                 | the same                                 | `errors.gift-card-empty`, the raw key      | `errors.giftCardEmpty`, the raw key; a warning line. `t()` of this key does not compile (nvl-t838); the route takes `translate()` | `errors.GIFT_CARD_EMPTY`, the raw key | nvl-t430, nvl-t831 |
| a text with a placeholder nobody fills                              | `VELO10 kuponunun süresi {{expiredOn}} tarihinde doldu`                                                                                                                                         | the same                                 | `VELO10 kuponunun süresi  tarihinde doldu` | `VELO10 kuponunun süresi {expiredOn} tarihinde doldu`                                                                             | the same hole                         | nvl-t431, nvl-t832 |
| a text that is no error and has no Turkish (`delivery` of the note) | `Delivered in three working days` (`texts.show`, since 2026-12-26; `texts.find` left the field out)                                                                                             | `Delivered in three working days`        | `Delivered in three working days`          | `Delivered in three working days`; a warning line                                                                                 | `Delivered in three working days`     | nvl-t436, nvl-t836 |
| the note asked with `Accept-Language: de-DE`                        | the English note in English formats, no `Content-Language` (since `@leyyo/common-i18n` 2.0.64; English in German formats under `Content-Language: de` before, no text at all with `texts.find`) | the English note, no `Content-Language`  | the English note                           | the English note, `Content-Language: en`                                                                                          | the English note                      | nvl-t437, nvl-t836 |

The four rows of the first measurement write no log line for a missing key or an unfilled
placeholder (nvl-t430, nvl-t431); the same was seen for texts changed at run time in `../live`
(nvl-t292, nvl-t295). `@nestjs/i18n` is the row that says it: a text served from the default
language is logged as
`WARN [I18nService] Missing translation "errors.returnWindowClosed" for locale "tr"; using "en"`
and a key in no file as `WARN [I18nService] Missing translation "errors.giftCardEmpty" (locale "tr")`,
one line for two requests each (`logMissingKeys: 'once'` is the default; nvl-t830, nvl-t831).
An unfilled placeholder is not logged there either (nvl-t832).

With `translations.ts` of the documentation (13 lines that name the English files as the shape of
the keys) a key that is in no English file does not compile:
`error TS2345: Argument of type '"errors.giftCardEmpty"' is not assignable to parameter of type 'I18nPath<Translations>'`,
and a plural asked without `count` answers `error TS2554: Expected 2 arguments, but got 1`
(nvl-t838). The route of the gift card had to take `translate()`, the unchecked form, to reach
the caller at all. A key with no Turkish text compiles: only the English files are the shape.

## Inside a service, plurals and formats

`GET /stock/:sku/note` answers texts that a service two levels below the controller writes
(`StockController` → `StockService` → the notes service); nobody hands it the language.

| What                                           | Leyyo (both rows)                                                                                               | NestJS, by hand                                                                                                                             | NestJS with @nestjs/i18n                                                                                                            | NestJS with nestjs-i18n                                                       | Test               |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------ |
| the language two levels deep                   | `callLanguage.locale` and `texts.show` read the call; the services are singletons                               | the notes service is `Scope.REQUEST` and injects `REQUEST`; it and the service above it are made again for every request: 3 requests, 3 + 3 | `I18nService` and `I18nContext` read the call; the services are made 1 time                                                         | `I18nContext.current()`; the services are made 1 time                         | nvl-t433, nvl-t834 |
| a plural: `1 bike left`, `5 bikes left`        | right; built in since `@leyyo/common-i18n` 2.0.65: `left#one`, `left#other` in the file, `count` picks the form | right; the team picks the form: `Intl.PluralRules` and two keys                                                                             | right; the package picks it: `{ "one": …, "other": … }` and `args: { count }`; without `count` the call does not compile (nvl-t838) | right; the package picks it: `{ "one": …, "other": … }` and `args: { count }` | nvl-t434, nvl-t835 |
| a price and a date: `€1.249,50`, `5 Mart 2027` | right; `Intl.NumberFormat` and `Intl.DateTimeFormat` in the team's code                                         | the same                                                                                                                                    | right; `i18n.formatNumber` and `i18n.formatDate` of the package, in the language of the call                                        | the same                                                                      | nvl-t435, nvl-t835 |

- No row formats numbers or dates in a text: the team formats the value and hands the string to
  the text. Four rows call `Intl` with the locale of the call; `@nestjs/i18n` has
  `i18n.formatNumber` and `i18n.formatDate`, which take the `Intl` options and the locale of the
  call by themselves (nvl-t835). Each side gives the locale without a parameter, except the
  hand-written row, which pays for it with the request scope.
- The request scope of the hand-written row is the documented default way to reach the request
  from a provider. The documentation also has an `AsyncLocalStorage` recipe, which keeps the
  services singletons; it is what nestjs-i18n and `@nestjs/i18n` do inside.

## Code counted

Files and lines without blanks and comments; the whole application of each row (routes, DTOs,
services, setup) and its text files.

| Row                             | Code                | Text files        | Written only for the texts                                                                                                                                                        |
| ------------------------------- | ------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                           | 16 files, 219 lines | 2 files, 31 lines | 3 lines: the import of `@leyyo/common-i18n`, the import of `CallerLanguage` and `pipeline.use(...)`                                                                               |
| Leyyo with `@leyyo/i18n-locale` | 16 files, 222 lines | 2 files, 31 lines | 3 lines more: the import, `locales.configure`, `locales.attach`                                                                                                                   |
| NestJS, by hand                 | 12 files, 230 lines | 2 files, 22 lines | 4 files, 86 lines: `texts.service.ts`, `language.ts`, `shop.exception.ts`, `texts.filter.ts`; a `message` option per decorator; 1 line for the plural                             |
| NestJS with @nestjs/i18n        | 9 files, 161 lines  | 6 files, 34 lines | the module options (4 lines), the pipe (1 line), `translations.ts` for the typed keys (1 file, 13 lines), `i18n.t(...)` where each exception is thrown; nothing on the decorators |
| NestJS with nestjs-i18n         | 8 files, 145 lines  | 6 files, 34 lines | the module options (7 lines), the pipe and the filter (2 lines), `i18nValidationMessage` per decorator, `i18n.t(...)` where each exception is thrown                              |

The `@nestjs/i18n` row is 8 files and 148 lines without the typed keys of `translations.ts`.

The Leyyo application is longer than the two NestJS ones with a package because of what it has for every topic
of this repository: the config class, the guard file, a DTO for each input and output. Its error
classes are four lines each and hold no text key; the key is the class.

## What is checked and what breaks silently

| Forgotten                                    | Leyyo                                                                                                                                                                                                                | NestJS, by hand                                         | NestJS with @nestjs/i18n                                                                                                  | NestJS with nestjs-i18n                                        |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| the Turkish text of an error                 | English, said in `Content-Language: en` (plain row); a warning `a text is missing in the language of the call` on both Leyyo rows (since `@leyyo/common-i18n` 2.0.60, nvl-t429)                                      | English; silent (nvl-t429)                              | English; a warning line (nvl-t830)                                                                                        | English; silent (nvl-t429)                                     |
| the text of an error in every file           | the message of the class; silent (nvl-t430)                                                                                                                                                                          | the raw key reaches the caller; silent (nvl-t430)       | does not compile with `t()` (nvl-t838); with `translate()` the raw key reaches the caller, with a warning line (nvl-t831) | the raw key reaches the caller; silent (nvl-t430)              |
| a param of a text                            | `{{expiredOn}}` reaches the caller; silent (nvl-t431)                                                                                                                                                                | a hole in the sentence; silent (nvl-t431)               | `{expiredOn}` reaches the caller; silent (nvl-t832)                                                                       | a hole in the sentence; silent (nvl-t431)                      |
| the Turkish of a built-in validation message | English inside a Turkish answer; silent (nvl-t428)                                                                                                                                                                   | the same; one `message` option per decorator (nvl-t428) | the same (nvl-t829); one line of `validation.json` per constraint, no decorator (nvl-t828)                                | the same; one `i18nValidationMessage` per decorator (nvl-t428) |
| a fallback for a text that is no error       | the default language's text with a warning (`texts.show`, since 2026-12-26); a caller of a language without files gets the default language, formats and all, since `@leyyo/common-i18n` 2.0.64 (nvl-t436, nvl-t437) | the team wrote `?? en ?? key`                           | `defaultLocale`, `en` when it is left out; the fallback is logged (nvl-t836)                                              | `fallbackLanguage` is a required option of the module          |

## Where NestJS is ahead or equal

- **Equal: the text for every `Accept-Language` of the table** (nvl-t422 to nvl-t425, nvl-t823
  to nvl-t826). `tr`, `en`, `de`, no header, `tr-TR` and both weighted headers answer the same on
  the five rows; the hand-written row gets it from one call of Express,
  `request.acceptsLanguages('en', 'tr')`.
- **Equal with `@nestjs/i18n`: `Content-Language` and `Vary`** (nvl-t827, nvl-t824). The official
  package writes both on errors and successes and says `en` to a German caller, as Leyyo does;
  nestjs-i18n writes neither and the hand-written row what the team wrote (nvl-t426).
- **Equal with `@nestjs/i18n`: a text missing in the caller's language is said in the log**
  (nvl-t830, nvl-t831, nvl-t836, nvl-t429): both Leyyo rows warn once per text and language
  since `@leyyo/common-i18n` 2.0.60. **Ahead with `@nestjs/i18n`: a key in no file is said**
  (nvl-t831); Leyyo answers the message of the error class and stays quiet on purpose, since that
  message is the text (nvl-t430). The two other NestJS rows are silent.
- **Ahead with `@nestjs/i18n`: keys checked by the compiler** (nvl-t838). A key in no English
  file and a plural without `count` do not compile. Leyyo has no key for an error (the class is
  the key, and its `@ErrorDef` message is the fallback, nvl-t430), and its own editor check for
  texts was not run here (see "Not measured").
- **Equal with `@nestjs/i18n`: validation texts live in the files, not on the DTO** (nvl-t828).
  One line per constraint holds for every field, as one line per rule does on Leyyo.
- **Equal: the fallback of a text that is no error** (nvl-t436, nvl-t437, nvl-t836; 2026-12-26).
  nestjs-i18n asks for `fallbackLanguage` and `@nestjs/i18n` has `defaultLocale`; both serve
  English for a missing Turkish text and for a German caller. Plain Leyyo does the same since
  `@leyyo/common-i18n` 2.0.63 (`texts.show` gives the default language's text, with a warning) and
  2.0.64 (a caller of a language the application has no texts in gets the default language, its
  formats and no `Content-Language`, as the nestjs-i18n row). Up to then it answered no text, then
  English texts in German formats under `Content-Language: de`.
- **Equal: plurals** (nvl-t434, nvl-t835; 2026-12-26). nestjs-i18n and `@nestjs/i18n` have them
  (`one`, `other`, and `zero`, `two`, `few`, `many` by `Intl.PluralRules`); Leyyo has them since
  `@leyyo/common-i18n` 2.0.65: the forms are keys of the file (`left#one`, `left#other`) and a
  number in `count` picks one. Up to then the team picked the variation of the key itself.
- **Ahead: less code with a package**: 8 files and 145 lines with nestjs-i18n, 9 files and 161
  lines with `@nestjs/i18n` (typed keys included), against 16 and 219.
- **Equal: built-in validation messages** (nvl-t428, nvl-t829). Nobody ships Turkish; every row
  mixes English into a Turkish answer until the team writes the text.
- **Equal: unfilled placeholders pass without a log line** on every row (nvl-t431, nvl-t832), and
  so do missing texts on the four rows of the first measurement (nvl-t429, nvl-t430).
- **Equal, a little ahead with `@nestjs/i18n`: number and date formats** (nvl-t435, nvl-t835):
  `Intl` in the team's code on four rows; the official package wraps it in `formatNumber` and
  `formatDate` with the locale of the call.
- **Equal or ahead, depending on who reads the log: the language of the log line** (nvl-t438).
  nestjs-i18n and `@nestjs/i18n` log the text the caller saw (nvl-t837); Leyyo logs English for
  every caller, which one operator can read and search.

## The official package and class-validator

- Since `@nestjs/i18n` 1.0.1 the optional peer is `^0.14.0 || ^0.15.0` (and `@standard-schema/spec`
  beside it), so the workspace `official/nest` has class-validator 0.15.1, one copy with the
  rest of the repository. The two points below are the state up to 0.0.3, kept for the rows
  measured then.
- `@nestjs/i18n` 0.0.3 declared class-validator `^0.14.0` as an optional peer. Added to
  `nest/package.json` next to class-validator 0.15.1, `npm install` stopped:
  `npm error Could not resolve dependency: npm error peerOptional class-validator@"^0.14.0" from @nestjs/i18n@0.0.3`.
  It was not forced. The row is the workspace `official/nest` with class-validator 0.14.4, the
  newest the range takes; nestjs-i18n 10.8.5 (peer `*`) and `@nestjs/common` 12.6.3 (peer
  `>=0.13.2`) take 0.15.1.
- In this repository the DTO's decorators and the package's lookup of the constraints then load
  class-validator 0.14.4 from the workspace, and `ValidationPipe` of the hoisted `@nestjs/common`
  loads 0.15.1 from the root; the answers of nvl-t828 and nvl-t829 are from that pair. An
  application of its own with class-validator 0.14 everywhere was not built.

## Where `@nestjs/i18n` is behind, next to the other rows

- **No name and no params beside the message** (nvl-t833), as on the nestjs-i18n row: the answer
  is NestJS's `{ message, error, statusCode }`, and a front end has only the translated sentence
  to tell the error by. Leyyo answers `name` and `params` (nvl-t432), the hand-written filter the
  key.
- **The exception carries the translated text** into the log (nvl-t837), as on the nestjs-i18n
  row.
- **A missing key with `translate()` reaches the caller as the raw key** (nvl-t831); Leyyo
  answers the message of the error class (nvl-t430). The warning line and the typed `t()` are
  what the package has against it.
- **Next to nestjs-i18n**: the validation answer is the flat list of NestJS, not nestjs-i18n's
  `{ property, constraints }` per field (nvl-t828, nvl-t427); the package was at 0.0.3 when these rows were written; 1.0.1 takes class-validator 0.15.

## Left as it is, on purpose

- **Text keys are not checked by the compiler** (nvl-t838 shows it on `@nestjs/i18n`). A Leyyo
  application may take its texts from a text server at run time, so the files are not the whole
  set of keys: a key the compiler refused because no file has it could be one the server brings.
  An error needs no key at all (the class is the key, its `@ErrorDef` message the fallback,
  nvl-t430), and the editor check of `@leyyo/common-i18n/editor` names an error class with no text
  in `en.json`.
- **The lines, 219 in 16 files against 145 in 8 and 161 in 9.** Only 3 lines are written for the
  texts; the rest is what every Leyyo application of this repository has: a config class, a guard
  file and a DTO for each input and output, measured in their own topics.

## Findings on the Leyyo side

1. **Fixed in `@leyyo/common-i18n` 2.0.64 and `@leyyo/core` 2.0.311 (2026-12-26, nvl-1033): a
   caller of a language without files gets the default language, formats and all** (nvl-t437):
   the default language policy gives a caller only the languages the application has text files
   in, and the default. Was: a caller that asks for a language without files gets English texts
   in its formats. With the setup of the two READMEs, `Accept-Language: de-DE` is accepted (the
   default language policy takes every ISO 639-1 language) and the call runs in `de`. Since the
   sample reads with `texts.show` (2026-12-26, nvl-1033; `@leyyo/common-i18n` 2.0.63 falls back to
   the default language), every text is the English one, with a warning, and its numbers and dates
   are German (`1.249,50 €`, `5. März 2027`) under `Content-Language: de`; up to then
   `texts.find` answered `undefined` for every key and the answer was `{"locale":"de"}`.
   The README of `@leyyo/caller-language` says "A caller asking for nothing the policy accepts
   gets the default language", which reads as if it covered this; the languages the application
   has texts for are not part of the policy until `@leyyo/i18n-locale` is attached with `allowed`.
2. **`texts.find` has no fallback to the default language, `texts.show` has** (nvl-t436): a key
   that is in `en.json` and not in `tr.json` is `undefined` for a Turkish caller with `find`, the
   read of "a text that may be missing". The sample reads with `show` since 2026-12-26 (nvl-1033),
   the read of a text for a person, which gives the English text with a warning, as an error in the
   same state is answered in English (nvl-t429).
3. **With `@leyyo/i18n-locale` the `Content-Language` of a fallback is no longer right**
   (nvl-t429): the error without a Turkish text is answered in English with
   `Content-Language: tr`; the plain row says `en`.
4. **A placeholder nobody fills reaches the caller as `{{expiredOn}}`**, with no log line
   (nvl-t431); the hand-written and the nestjs-i18n row leave a hole, also silently, and
   `@nestjs/i18n` serves `{expiredOn}`, also silently (nvl-t832).
5. **No formats in texts** (nvl-t435): a price or a date is formatted by the team's code. Plural
   forms are built in since `@leyyo/common-i18n` 2.0.65 (nvl-t434, 2026-12-26).

## Not measured

- Whether one more line of `tr.json` (`"TypeMismatchError": "…"`) turns the built-in messages of
  nvl-t428 Turkish for every field: the same file does it for `Integer#at-least` and `Email`
  (nvl-t427), and `../live` did it through a text server (nvl-t290); this key was not tried.
- The editor check of `@leyyo/common-i18n/editor` (`leyyo.i18n.error-text`: an error class with no
  text in `en.json`), which its README describes for the TypeScript plugin of the leyyo CLI. It
  would name `GiftCardEmptyError` of nvl-t430 in the editor; ESLint of this repository does not
  report it, and the plugin was not run.
- A text file that is not valid JSON at start, on either side.
- The caller's time zone (`Timezone` header, `caller.timeZone` of `@leyyo/caller`) for the date.
- Regions with texts of their own (`pt-BR.json`), custom locales and aliases of
  `@leyyo/i18n-locale`; the `fallbacks` option, the other resolvers and the typed keys of
  nestjs-i18n.
- Of `@nestjs/i18n`: the query, header and cookie resolvers, `supportedLocales` and `fallbacks`
  (`de-AT` on `de`), the `missingKey` policies other than the default (`'key'`, `'empty'`,
  `'throw'`, a function) and `logMissingKeys: 'always'` and `'never'`, `I18nContext.run` and
  `setLocale`, the in-memory loader and `watch`, the Standard Schema pipe (Zod, Valibot), an ICU
  formatter, nested DTOs (`{path}`), GraphQL, microservices and WebSocket gateways. Read on the
  documentation page and in the package's types, not run.
- `@nestjs/i18n` with class-validator 0.15.1 (npm refuses the pair; it was not installed with
  `--force` or `--legacy-peer-deps`), and with class-validator 0.14 in every package of an
  application.
- Whether a line `isInt` or `isString` in `tr/validation.json` turns the two English messages of
  nvl-t829 Turkish: `min` and `isEmail` do it by the same lookup (nvl-t828); these two keys were
  not tried.
- The `AsyncLocalStorage` recipe of the NestJS documentation for the hand-written row; it has the
  request scope, the default the "Injection scopes" page gives.
- Texts changed while running and the language between services: see `../live` and `../sdk`.
