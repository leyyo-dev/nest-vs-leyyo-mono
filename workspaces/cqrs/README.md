# In-process events

In-process events (A26): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A26) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/cqrs` 12.2.0, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/app-events` 2.0.17, `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-cqrs
```

## What each answers

| Pitfall                                         | NestJS answers                                                                                             | Leyyo answers                                                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A26 one of two in-process event handlers throws | `@nestjs/cqrs` logs it (`has thrown an unhandled exception`); the process stays up, the other handler runs | `@leyyo/app-events` logs it (`a local event listener failed`); the process stays up, the other listener runs |

## On the Scoreboard

| Id                   | Criterion                                         | Ahead | Margin | Figure                                   | Tests       |
| -------------------- | ------------------------------------------------- | ----- | ------ | ---------------------------------------- | ----------- |
| cqrs-failing-handler | one of two in-process event handlers throws (A26) | equal | -      | logged, other runs vs logged, other runs | samples-t21 |

## Tests

| Id          | What it asserts                                                                                                    | File                |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | ------------------- |
| samples-t21 | A26 one of two event handlers throws: on both the process stays up, the other handler runs and the error is logged | `test/cqrs.test.ts` |
