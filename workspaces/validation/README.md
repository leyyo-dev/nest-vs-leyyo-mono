# Input validation (A6, A7, A8, A9, C1)

Input validation (A6, A7, A8, A9, C1): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A6, A7, A8, A9) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/nest-vs-leyyo-shared` 1.0.3, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-validation
```

## What each answers

| Pitfall                                                                  | NestJS answers                                                           | Leyyo answers                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| A6 `lines[]` without `@ValidateNested` / `@Type`, a quantity of `"many"` | 201, the order is placed with `quantity: "many"` and `totalCents: null`  | 422 at `$.lines[0].quantity`                                                        |
| A7 `?inStock=false` with `@Type(() => Boolean)`                          | 200, the bikes **in** stock (`Boolean('false')` is true)                 | 200, the bikes out of stock                                                         |
| A7 `?isElectric=false` without a conversion                              | 400 `isElectric must be a boolean value`                                 | 200, the bikes that are not electric                                                |
| A8 `{ "nickname": null }` to `nickname?: string`                         | 200, `nickname` stored as `null`                                         | 200, null is no value of `string \                                                  |
| A9 a sign-up with `isAdmin: true`                                        | 201, `isAdmin` dropped (whitelist)                                       | 201, `isAdmin` dropped (strip, the default)                                         |
| A9 a review with `isVerified: true`                                      | 201, dropped silently; refusing needs `forbidNonWhitelisted` on the pipe | 422 at `$.isVerified`, `unknown field`, with `@Dto({ extra: 'reject' })` on the DTO |

## On the Scoreboard

| Id                               | Criterion                                                        | Ahead | Margin | Figure                                                                    | Tests                  |
| -------------------------------- | ---------------------------------------------------------------- | ----- | ------ | ------------------------------------------------------------------------- | ---------------------- |
| validation-non-object-body       | a body that is no object (C1)                                    | equal | -      | 422 vs 400                                                                | samples-t8             |
| validation-unknown-fields        | unknown fields dropped (A9)                                      | equal | -      | dropped (strip) vs dropped (whitelist)                                    | samples-t6, samples-t7 |
| validation-nested-lines          | `lines[]` without `@ValidateNested`, a quantity of `"many"` (A6) | leyyo | large  | 422 at `$.lines[0].quantity` vs 201, order placed with `quantity: "many"` | samples-t2             |
| validation-boolean-type-false    | `?inStock=false` (A7)                                            | equal | -      | 200, bikes not in stock vs the same                                       | nvl-t1099              |
| validation-boolean-no-conversion | `?isElectric=false` (A7)                                         | equal | -      | 200, bikes not electric vs the same with `ParseBoolPipe`                  | nvl-t1100              |
| validation-boolean-text          | a text that is no boolean in the query                           | leyyo | clear  | 422 vs 200, read as `false`                                               | nvl-t1101              |
| validation-null-optional         | `{ "nickname": null }` to `nickname?: string` (A8)               | leyyo | large  | 200, the nickname stays vs 200, stored as `null`                          | samples-t5             |
| validation-unknown-field-refused | refusing an unknown field (A9)                                   | equal | -      | 422 with `@Dto({ extra: 'reject' })` vs 400 with `forbidNonWhitelisted`   | samples-t7             |

## Tests

| Id         | What it asserts                                                                                                                                         | File                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| samples-t1 | a valid request answers the same on both                                                                                                                | `test/validation.test.ts` |
| samples-t2 | A6 a line of an order with a wrong quantity: Nest places it, Leyyo answers 422 at the line                                                              | `test/validation.test.ts` |
| samples-t3 | A7 ?inStock=false with @Type(() => Boolean): Nest filters for true, Leyyo for false                                                                     | `test/validation.test.ts` |
| samples-t4 | A7 ?isElectric=false without a conversion: Nest answers 400, Leyyo filters                                                                              | `test/validation.test.ts` |
| samples-t5 | A8 an optional nickname sent as null: Nest stores null, Leyyo reads no value                                                                            | `test/validation.test.ts` |
| samples-t6 | A9 a sign-up with isAdmin: both drop the field, so both keep isAdmin false                                                                              | `test/validation.test.ts` |
| samples-t7 | A9 a review that claims isVerified: Nest drops it silently, Leyyo refuses it per DTO                                                                    | `test/validation.test.ts` |
| samples-t8 | C1 a body that is no object to an all-optional DTO: Nest answers 400, Leyyo one 422 at $                                                                | `test/validation.test.ts` |
| nvl-t1099  | A7 ?inStock=false by the primitive conversion of the ValidationPipe: Nest filters for false, as Leyyo does                                              | `test/validation.test.ts` |
| nvl-t1100  | A7 ?isElectric=false with ParseBoolPipe: Nest filters for false, as Leyyo does                                                                          | `test/validation.test.ts` |
| nvl-t1101  | A7 a text that is no boolean (?inStock=maybe, ?isElectric=maybe): both documented ways read it as false next to the global transform, Leyyo answers 422 | `test/validation.test.ts` |
