# Interceptors and guards

Interceptors and guards (A15): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A15) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-interceptor
```

## What each answers

| Pitfall                                                                             | NestJS answers                                               | Leyyo answers                                                                                 |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| A15 a 401 from the token guard and a 403 from the staff guard, a global interceptor | the interceptor sees neither; guards run before interceptors | the default interceptor (`wraps: 'handler'`) sees neither; one with `wraps: 'call'` sees both |

## On the Scoreboard

| Id                               | Criterion                                                         | Ahead | Margin | Figure                                    | Tests       |
| -------------------------------- | ----------------------------------------------------------------- | ----- | ------ | ----------------------------------------- | ----------- |
| interceptor-guard-errors-default | a global interceptor and the 401 and 403 of guards, default (A15) | equal | -      | sees neither vs sees neither              | samples-t20 |
| interceptor-wraps-call           | an interceptor that must see the guards' errors (A15)             | leyyo | clear  | `wraps: 'call'` sees both vs sees neither | samples-t20 |

## Tests

| Id          | What it asserts                                                                                       | File                       |
| ----------- | ----------------------------------------------------------------------------------------------------- | -------------------------- |
| samples-t20 | A15 a 401 and a 403: Nest's global interceptor sees neither, Leyyo's sees both when it wraps the call | `test/interceptor.test.ts` |
