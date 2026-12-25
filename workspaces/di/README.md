# Dependency injection

Dependency injection (A1): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A1) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-di
```

## What each answers

| Pitfall                                                                          | NestJS answers                                                                                                         | Leyyo answers                                                                                                                                                                               |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 a mailer asked for by an interface, or by a class imported with `import type` | the start fails: `can't resolve dependencies ... (?)`, the argument at index [0] (`Function` for the type-only import) | `@Inject` takes a value, so neither compiles; a key nobody provides fails the start: `No provider for Token(velo.shop.Mailer), required by the @Inject accessor ReceiptsController._mailer` |

## On the Scoreboard

| Id                 | Criterion                                                         | Ahead | Margin | Figure                                                                                              | Tests       |
| ------------------ | ----------------------------------------------------------------- | ----- | ------ | --------------------------------------------------------------------------------------------------- | ----------- |
| di-interface-token | a dependency asked by an interface or an `import type` class (A1) | leyyo | clear  | does not compile; a missing key fails the start naming the accessor vs start fails naming index [0] | samples-t13 |

## Tests

| Id          | What it asserts                                                                                          | File              |
| ----------- | -------------------------------------------------------------------------------------------------------- | ----------------- |
| samples-t13 | A1 a mailer asked for by an interface or a type-only import: both fail at the start, Leyyo names the key | `test/di.test.ts` |
