# Module options: `forRoot` and `forRootAsync` against a package that reads its own config

Module options: `forRoot` and `forRootAsync` against a package that reads its own config (A19): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications, and `prices-leyyo/`, `prices-nest/` the rows beside them. The pitfalls named here (A19) are the ones of the root README, "What each answers".

Tested (2026-12-26; nvl-t1142 and nvl-t1143 on 2026-12-27 with `@leyyo/common-http` 2.0.99, `@leyyo/core` 2.0.313, `@leyyo/server` 2.0.167, `@leyyo/server-node` 2.0.46; macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/config` 12.1.2, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/nest-vs-leyyo-options-prices-leyyo` 1.0.0, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-options
```

## What each answers

| Pitfall                                                                   | NestJS answers                                                                                                                                                                                                    | Leyyo answers                                                                                                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A19 a configured package (`forRootAsync`) imported by two feature modules | first written (`forRootAsync` in each feature): two instances, two connections, no line in the log (nvl-t1009); as documented (configured once in a core module that exports it): one instance, equal (nvl-t1128) | one instance: the package reads its own `@Config`, nothing to import it into (nvl-t1009)                                                                                                    |
| A code value (a function) given to the package                            | `forRoot({ round: Math.ceil })` in `imports`, 1 line; the package's module 15 lines (nvl-t1142)                                                                                                                   | `container.provide(PRICE_ROUNDING, { useValue: Math.ceil })` and the import of the token, 2 lines; the package's token and service 11 lines (nvl-t1142)                                     |
| The code value left out                                                   | does not start: "can't resolve dependencies of the RoundedPrices (?)", the argument `CONFIGURABLE_MODULE_OPTIONS[<random id>]`; `forRoot` is not named (nvl-t1143)                                                | does not start: no provider for `Token(nest-vs-leyyo.prices.PriceRounding)`, required by `RoundedPrices._round`, and the fix `container.provide(Token(...), { useValue: ... })` (nvl-t1143) |
| A19 `forRootAsync` without `imports: [ConfigModule]`                      | does not start: "can't resolve dependencies of the `CONFIGURABLE_MODULE_OPTIONS[…]` (?)" (nvl-t1010)                                                                                                              | no such step                                                                                                                                                                                |

## A code value

A value that is code, not text (a function, an object of another package), cannot come from the
environment. NestJS gives it to `forRoot`; a Leyyo package exports a typed token for it and the
application provides it before the start, with no provider and no `attach`:

```ts
// the package
export const PRICE_ROUNDING = token<(price: number) => number>(
  'nest-vs-leyyo.prices.PriceRounding',
);

// the application, before lifecycle.start()
container.provide(PRICE_ROUNDING, { useValue: Math.ceil });
```

Left out, NestJS's start names the builder's key with a random id and not `forRoot`; Leyyo's
names the token, the accessor that needs it and the line that provides it (nvl-t1143). The token
is the price: one line more in the application, four fewer in the package.

## On the Scoreboard

| Id                          | Criterion                                                             | Ahead | Margin | Figure                                                                                                                                                | Tests     |
| --------------------------- | --------------------------------------------------------------------- | ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| options-two-feature-modules | a configured package used by two feature modules, as documented (A19) | equal | -      | one price list, one connection vs the same                                                                                                            | nvl-t1128 |
| options-code-value          | a code value (a function) given to the package                        | equal | -      | 11 lines in the package, 2 in the app (`container.provide` of a token) vs 15 and 1 (`forRoot`); both answer 134                                       | nvl-t1142 |
| options-code-value-missing  | the code value left out                                               | leyyo | clear  | start refused naming the token, the accessor and the `container.provide(...)` line vs start refused naming `CONFIGURABLE_MODULE_OPTIONS[<random id>]` | nvl-t1143 |

## Tests

| Id        | What it asserts                                                                                                                                                                             | File                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| nvl-t1008 | configured once: both answer the price in the currency of the config and connect once                                                                                                       | `test/options.test.ts` |
| nvl-t1009 | two feature modules that each import the configured price list: NestJS builds it twice and connects twice; Leyyo has one price list for the process                                         | `test/options.test.ts` |
| nvl-t1128 | the two feature modules as the documentation writes them, the price list configured once in a core module that exports it: NestJS has one price list and one connection, as Leyyo           | `test/options.test.ts` |
| nvl-t1010 | `forRootAsync` without `imports: [ConfigModule]`: NestJS does not start, "can\'t resolve dependencies" with a `?` for the ConfigService; Leyyo has no such step                             | `test/options.test.ts` |
| nvl-t1142 | a code value, a function given to the package: NestJS passes it to `forRoot({ round })`, Leyyo provides the token of the package; both answer the rounded price                             | `test/options.test.ts` |
| nvl-t1143 | the code value left out: both refuse to start; NestJS names the class and a key of the builder with a random id, not `forRoot`; Leyyo the token, the accessor and the line that provides it | `test/options.test.ts` |
| nvl-t1011 | the currency missing from the environment: neither starts; NestJS throws from the factory of the options, Leyyo names the key                                                               | `test/options.test.ts` |
