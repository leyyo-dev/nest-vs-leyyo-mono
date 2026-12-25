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

                      ░██   ░██
                      ░██
 ░███████ ░████████░████████░██ ░███████ ░████████  ░███████
░██    ░██░██    ░██  ░██   ░██░██    ░██░██    ░██░██
░██    ░██░██    ░██  ░██   ░██░██    ░██░██    ░██ ░███████
░██    ░██░███   ░██  ░██   ░██░██    ░██░██    ░██       ░██
 ░███████ ░██░█████    ░████░██ ░███████ ░██    ░██ ░███████
          ░██
          ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 options

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-options

Module options, NestJS next to Leyyo: A19: `forRoot` and `forRootAsync` against a package that
reads its own config. A price list of another team (`prices-nest`, `prices-leyyo`, packages of
this topic) needs the application's currency and connects once at the start; the shop serves
`GET /prices/:model` on it.

```sh
npm test -w @leyyo/nest-vs-leyyo-options
```

It needs no container.

| Row    | What it is                                                                                                                                                                                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS | the package: a `ConfigurableModuleBuilder` module (`forRoot`, `forRootAsync`), its service injects `MODULE_OPTIONS_TOKEN`; the shop: `ConfigModule.forRoot()` and `PricesModule.forRootAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory })`, as the documentation writes it |
| Leyyo  | the package: a `@Config` class with the prefix `PRICES` and an `@Injectable()` service that reads it; the shop imports the package and sets `PRICES_CURRENCY`                                                                                                                                   |

| Case                                                                                                   | Leyyo                                                                                | NestJS                                                                                                                             |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| configured once (nvl-t1008)                                                                            | the price in `EUR`, one connection                                                   | the same                                                                                                                           |
| two feature modules that each import the price list (nvl-t1009), first written, does not score         | one price list, one connection: there are no modules to import it into               | **two price lists, two connections**: each `forRootAsync` is a module of its own                                                   |
| the same, as the documentation writes it: configured once in a core module that exports it (nvl-t1128) | one price list, one connection                                                       | one price list, one connection                                                                                                     |
| `forRootAsync` without `imports: [ConfigModule]` (nvl-t1010)                                           | no such step                                                                         | does not start: "Nest can't resolve dependencies of the `CONFIGURABLE_MODULE_OPTIONS[…]` (?)", the hash of the options in the name |
| `PRICES_CURRENCY` missing (nvl-t1011)                                                                  | does not start: `leyyo.core.ConfigLoadError`, with every bad key at once and its fix | does not start: `TypeError: Configuration key "PRICES_CURRENCY" does not exist`, thrown from the factory of the options            |

- **Where NestJS is equal.** Configured once at the root, both serve the same price with one
  connection, and both refuse to start without the currency.
- **Equal when written as documented** (nvl-t1128): the price list configured once in a core
  module that exports it, the features importing that module ("Shared modules" and "Module
  re-exporting" of the documentation), gives one price list and one connection, as Leyyo.
- **What breaks silently on NestJS, first written.** A feature module that imports the package it
  uses with `forRootAsync`, as a module does for its other dependencies, makes a second instance:
  here two connections, in a real pool two pools. Nothing is logged (nvl-t1009). It is the trap,
  not the scoring row: the documented form above closes it.
- **Where Leyyo is ahead.** The package reads its own config, so the application writes no options
  factory and has nothing to import into; a missing key fails with the key named, beside every other
  bad key.
- **Where NestJS is ahead.** Options as code: a NestJS application can pass a value that is not in
  the environment (a function, an object of another package) straight to `forRoot`; on Leyyo such a
  value goes through a provider of the package (`attach`), not through its config.

Code: the NestJS package is 40 lines and the shop's wiring 42; the Leyyo package is 28 lines.

Tested on `@leyyo/core` 2.0.236, `@leyyo/server` 2.0.112; NestJS 12.6.3, `@nestjs/config` 12.1.1.

Not measured: `isGlobal`, `ConfigurableModuleBuilder`'s `setExtras`, a `useClass` of options.
