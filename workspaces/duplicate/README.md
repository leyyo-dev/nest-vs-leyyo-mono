# Two framework copies: a package of another team with its own copy

Two framework copies: a package of another team with its own copy (A3): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications, and `stock-leyyo/`, `stock-nest/` the rows beside them. The pitfalls named here (A3) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/nest-vs-leyyo-duplicate-stock-leyyo` 1.0.0, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-duplicate
```

## What each answers

| Pitfall                                                                                 | NestJS answers                                                                                                                                      | Leyyo answers                                                                              |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| A3 a package of another team with its own copy of the framework, a 404 thrown inside it | starts without a word; the 404 of the package is no `HttpException` of the application: 500 `Internal server error` and an `ERROR` line (nvl-t1007) | does not start: `leyyo.core.package.duplicate`, naming the folder of each copy (nvl-t1007) |

## On the Scoreboard

| Id                    | Criterion                                                            | Ahead | Margin | Figure                                                            | Tests     |
| --------------------- | -------------------------------------------------------------------- | ----- | ------ | ----------------------------------------------------------------- | --------- |
| duplicate-one-copy    | one copy of the framework                                            | equal | -      | 200 and 404 vs the same                                           | nvl-t1006 |
| duplicate-second-copy | a package with its own copy of the framework, a 404 thrown inside it | leyyo | large  | does not start, both folders named vs starts, the 404 answers 500 | nvl-t1007 |

## Tests

| Id        | What it asserts                                                                                                                                                                                                                                                                                                                                                         | File                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| nvl-t1006 | one copy: the stock of a model is 200 and a model the shop has not is 404 on both, the 404 thrown inside the package of the other team                                                                                                                                                                                                                                  | `test/duplicate.test.ts` |
| nvl-t1007 | the package of the other team with its own copy: NestJS starts without a word and serves the stock, but the 404 of the package is no HttpException of the application: 500 "Internal server error" with an ERROR line of the ExceptionsHandler that shows the status 404 inside it; Leyyo does not start (leyyo.core.package.duplicate), naming the folder of each copy | `test/duplicate.test.ts` |
