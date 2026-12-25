# SIGTERM while a request runs

SIGTERM while a request runs (A28): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A28) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-shutdown
```

## What each answers

| Pitfall                                                   | NestJS answers                                                                                                                                       | Leyyo answers                                                                                                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A28 SIGTERM while a 2 s request runs, a keep-alive client | with `enableShutdownHooks()`: the request completes, new connections are refused, the process ends by the signal after Node's 5 s keep-alive timeout | the request completes, new connections are refused; its answer carries `Connection: close`, so the process exits 0 right after it (after `@leyyo/server` 2.0.39, todo server-370) |

## On the Scoreboard

| Id             | Criterion                              | Ahead | Margin | Figure                                                                     | Tests       |
| -------------- | -------------------------------------- | ----- | ------ | -------------------------------------------------------------------------- | ----------- |
| shutdown-drain | SIGTERM while a 2 s request runs (A28) | equal | -      | exit 0 about 2 s after the answer vs ends at keep-alive timeout, about 5 s | samples-t19 |

## Tests

| Id          | What it asserts                                                                          | File                    |
| ----------- | ---------------------------------------------------------------------------------------- | ----------------------- |
| samples-t19 | A28 SIGTERM during a 2 s request: both finish it, refuse new connections and end cleanly | `test/shutdown.test.ts` |
