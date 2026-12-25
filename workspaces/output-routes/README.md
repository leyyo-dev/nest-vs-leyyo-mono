# Answers and routes

Answers and routes (A10, A11, A14): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A10, A11, A14) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1, `zod` 4.6.7; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/nest-vs-leyyo-shared` 1.0.3, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-output-routes
```

## What each answers

| Pitfall                                                                | NestJS answers                                               | Leyyo answers                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| A14 `GET /bikes/featured` after `GET /bikes/:id`                       | 404 `Bike featured not found`                                | 200, the bike of the week                                                              |
| A10 a customer record with `passwordHash` returned from the handler    | 200 with `passwordHash`                                      | 200 without it: `@Output(CustomerDto)` is a whitelist                                  |
| A11 a branch whose bikes point back to it                              | 500; log: `TypeError: Converting circular structure to JSON` | 200 through `@Output(BranchDto)`, the back reference is not declared                   |
| A11 the same cycle with no answer type (`@Output('unknown')` on Leyyo) | 500, as above                                                | 500; log: `leyyo.core.handler.circular-output` at `BranchesController.raw`, with a fix |

## On the Scoreboard

| Id                           | Criterion                                                  | Ahead | Margin | Figure                                                                    | Tests                            |
| ---------------------------- | ---------------------------------------------------------- | ----- | ------ | ------------------------------------------------------------------------- | -------------------------------- |
| output-routes-route-order    | `GET /bikes/featured` after `GET /bikes/:id` (A14)         | leyyo | slight | 200 by default vs 200 with `routeResolutionStrategy: 'specificity'`       | samples-t9, nvl-t1104, nvl-t1105 |
| output-routes-password-hash  | a record with `passwordHash` returned (A10)                | leyyo | slight | 200 without it by `@Output` vs the same with a schema per route           | samples-t10, nvl-t1106           |
| output-routes-circular-typed | a branch whose bikes point back, with an answer type (A11) | leyyo | slight | 200 vs 200 with a schema per route                                        | samples-t11, nvl-t1106           |
| output-routes-circular-raw   | the same cycle with no answer type, the log (A11)          | leyyo | slight | 500, `circular-output` with a fix vs 500, `TypeError` of `JSON.stringify` | samples-t12                      |

## Tests

| Id          | What it asserts                                                                                                                                                                                                                         | File                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| nvl-t1104   | A14 with `routeResolutionStrategy: 'specificity'`: Nest serves /bikes/featured declared after /bikes/:id, as Leyyo does by default                                                                                                      | `test/documented.test.ts`    |
| nvl-t1105   | A14 with `routeConflictPolicy: { shadow: 'error' }` and the declaration order: Nest refuses to start and names both handlers                                                                                                            | `test/documented.test.ts`    |
| nvl-t1106   | A10 and A11 with `StandardSchemaSerializerInterceptor` and a zod schema per route: Nest answers the customer without the password hash and the branch without the cycle, as Leyyo; a route without a schema still sends what it returns | `test/documented.test.ts`    |
| samples-t9  | A14 /bikes/featured after /bikes/:id: Nest looks for a bike named featured, Leyyo serves the page                                                                                                                                       | `test/output-routes.test.ts` |
| samples-t10 | A10 a customer returned as stored: Nest sends the password hash, Leyyo only the declared fields                                                                                                                                         | `test/output-routes.test.ts` |
| samples-t11 | A11 a branch whose bikes point back to it: Nest answers 500, Leyyo answers its DTO                                                                                                                                                      | `test/output-routes.test.ts` |
| samples-t12 | A11 the same cycle with no answer type: both answer 500, Leyyo names the handler                                                                                                                                                        | `test/output-routes.test.ts` |
