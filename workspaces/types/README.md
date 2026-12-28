# Generics and interfaces as DTOs

Two things TypeScript erases before the code runs, each written on NestJS 12 and on Leyyo for the
Velo web shop (nvl-19, nvl-20):

- **A generic page.** `Page<T>` with `items: T[]` and `pagination: { limit, offset, total }` for two
  item types (bikes, customers): the answer of `GET /bikes` and `GET /customers`, and the body of
  `POST /bikes/import`. Is every item of the input checked, is every item of the answer cut to its
  declared fields, and is the OpenAPI document right with nothing written for it by hand?
- **An interface as a DTO.** `interface CreateBike { email: Email; name: …; gears: …; … }` as the
  body of `POST /listings`: is it validated as it is written?

Every row is a real process started from its build; the suite sends each the same requests and
asserts what it answers.

```sh
npm test -w @leyyo/vs-nest-types
```

It needs no container. Speed was not measured: the todo says typia is the fastest of these
validators today, and nothing here confirms or contradicts it.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/swagger` 12.1.3, class-validator 0.15.1, class-transformer 0.5.1; typia
15.5.0, `@nestia/core` and `@nestia/sdk` 14.4.0, built by ttsc 0.39.1 on TypeScript 7.0.2;
`@leyyo/core` 2.0.164, `@leyyo/server` 2.0.74 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http`
2.0.67, `@leyyo/doc-openapi` 2.0.30, `@leyyo/rule-types` 2.0.23, `@leyyo/cli` 2.0.111 (`leyyo extract`).
The suite ran again on 2026-12-11 with `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96 and
`@leyyo/common-http` 2.0.71: only the texts of two 422 answers changed (nvl-t197, nvl-t198).

## The rows

| Row                           | The page                                                                                                                                                                                                                                        | The listing                                                                                                                                                                                       | Process                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Leyyo                         | `HttpList<T>` of `@leyyo/common-http`, the generic list answer the framework ships (`@Dto({ params: ['T'] })` with `@Field('T[]')`); a use names its argument: `@Output('leyyo.http.HttpList<velo.shop.Bike>')` or `generic(HttpList, BikeDto)` | an exported interface with the format types of `@leyyo/rule-types`; `leyyo extract` records it and the route                                                                                      | `leyyo`, `dist/main.js`    |
| NestJS, documented            | the mixin factory `PaginatedDto(ItemDto)` with `@ValidateNested({ each: true })` and `@Type(() => ItemDto)`, a named class per item type; `@nestjs/swagger`                                                                                     | a class with class-validator decorators                                                                                                                                                           | `nest`, `dist/main.js`     |
| NestJS, generic class         | `GenericPageDto<T>` used as `GenericPageDto<BikeDto>`; in Swagger the documentation's recipe (`@ApiExtraModels`, `getSchemaPath`, `allOf`)                                                                                                      | the interface as the type of `@Body()`; first written, the form `pipes.md:200` warns against, does not score                                                                                      | the same process           |
| NestJS, typia / nestia        | `interface Page<T>`; `@TypedBody()` and `@TypedRoute` of nestia; `NestiaSwaggerComposer`                                                                                                                                                        | `interface CreateBike` with typia's tags                                                                                                                                                          | `nest`, `dist/ttsc/typia…` |
| NestJS, Standard Schema (zod) | not written (the listing only)                                                                                                                                                                                                                  | `z.object` schemas on `@Body({ schema })` with the global `StandardSchemaValidationPipe`; the answer cut by `@SerializeOptions({ schema })` and `StandardSchemaSerializerInterceptor` (NestJS 12) | `nest`, `dist/zod.main.js` |

The NestJS rows share the global `ValidationPipe({ whitelist: true, transform: true })` of the
other topics.

## Results: the generic page

| Question                                                                       | Leyyo                                                                               | NestJS, mixin factory                                                                                 | NestJS, generic class                                                                         | typia / nestia                          | Test                 |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------- |
| A page of good bikes                                                           | 201                                                                                 | 201                                                                                                   | –                                                                                             | 201                                     | nvl-t185             |
| One bad item (`gears: "many"`) among good ones                                 | **422** at `$.items[1].gears`                                                       | **400**, `items.1.gears must be an integer number`                                                    | **201**: the bad item passes, and every item reaches the handler as `{}` (`names: [null, …]`) | **400** at `$input.items[1].gears`      | nvl-t186, nvl-t187   |
| A key no item declares (`costCents`) in the input                              | dropped, with a `warn` line                                                         | dropped (`whitelist`)                                                                                 | every key dropped                                                                             | **reaches the handler**                 | nvl-t188             |
| The handler returns stock records (`costCents`, `passwordHash`)                | cut to the declared fields of each item, with a `warn` line                         | **all of it reaches the client**                                                                      | the same                                                                                      | cut to the declared fields of each item | nvl-t189             |
| … with `ClassSerializerInterceptor` and `@SerializeOptions({ type })`          | –                                                                                   | still all of it; cut only with `excludeExtraneousValues: true` and `@Expose()` on every field         | –                                                                                             | –                                       | nvl-t190             |
| OpenAPI: one schema per item type, `items` typed                               | yes: `leyyo.http.HttpList_velo.shop.Bike`, `leyyo.http.HttpList_velo.shop.Customer` | yes with a named class per item type: `BikePageDto`, `CustomerPageDto`                                | yes with the recipe, written per route; `GenericPageDto` itself has no `items`                | yes: `PageBike`, `PageCustomer`         | nvl-t191 to nvl-t195 |
| … the factory used in place, `@ApiOkResponse({ type: PaginatedDto(BikeDto) })` | –                                                                                   | **wrong**: both routes point to `PaginatedDtoClass`, whose items are customers; one `WARN` at the log | –                                                                                             | –                                       | nvl-t193             |
| `gears` in the schema                                                          | `integer`, 1 to 30, from the one `@Field`                                           | `number`; 1 to 30 only because `@ApiProperty` repeats `@Min` / `@Max`                                 | the same                                                                                      | `integer`, 1 to 30, from the type       | nvl-t191, nvl-t192   |

### What each answers to the bad item (nvl-t186)

`POST /bikes/import` with three bikes, the second with `"gears": "many"`.

Leyyo, 422:

```json
{
  "name": "leyyo.core.ValidationError",
  "message": "Input is not valid",
  "params": { "type": "leyyo.http.HttpList<velo.shop.Bike>" },
  "items": [
    {
      "name": "leyyo.core.TypeMismatchError",
      "message": "Expected leyyo.core.Integer at $.items[1].gears, got string",
      "params": { "path": "$.items[1].gears", "expected": "leyyo.core.Integer", "actual": "string" }
    }
  ],
  "status": 422
}
```

(`time`, `correlation` and `services` left out.)

NestJS, the mixin factory, 400:

```json
{
  "message": [
    "items.1.gears must not be greater than 30",
    "items.1.gears must not be less than 1",
    "items.1.gears must be an integer number"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

typia / nestia, 400:

```json
{
  "errors": [
    {
      "path": "$input.items[1].gears",
      "expected": "(number & Type<\"uint32\"> & Minimum<1> & Maximum<30>)",
      "value": "many"
    }
  ],
  "message": "Request body data is not following the promised type."
}
```

NestJS with `@Body() page: GenericPageDto<BikeDto>` (nvl-t187), 201:

```json
{ "imported": 3, "names": [null, null, null], "extraKeys": [] }
```

`@ValidateNested({ each: true })` is there, but no decorator can name `T`, so there is no `@Type`:
the items stay plain objects, no rule of `BikeDto` runs, and `whitelist` strips every key of them
because none is decorated. Nothing is logged. (The validation topic measures the same class of
miss without `@ValidateNested`, samples-t2; here the decorator is written and the page is still
not checked.)

### The OpenAPI documents

Leyyo (`@leyyo/doc-openapi`, two lines in the setup; nvl-t191): the schema of a use is named by
its type arguments, and the limits of a field come from its one declaration.

```json
"leyyo.http.HttpList_velo.shop.Bike": {
  "type": "object",
  "properties": {
    "items": { "type": "array", "items": { "$ref": "#/components/schemas/velo.shop.Bike" } },
    "pagination": { "$ref": "#/components/schemas/leyyo.http.HttpPagination" },
    "actions": { "type": "array", "items": { "type": "string", "minLength": 1 } }
  },
  "required": ["items", "pagination"]
}
```

The body of `POST /bikes/import` (`@Input(generic(HttpList, BikeDto))`) is the same shape written
in place in the operation, not a `$ref` to that schema.

NestJS, `@nestjs/swagger`, three ways:

- **A named class per item type** (`class BikePageDto extends PaginatedDto(BikeDto) {}`,
  `@ApiOkResponse({ type: BikePageDto })`; nvl-t192): two schemas, the items typed. No `allOf`
  recipe is needed; the cost is one class per item type and `@ApiProperty` on every field.
- **The factory used in place** (`@ApiOkResponse({ type: PaginatedDto(BikeDto) })`; nvl-t193): every
  class the factory makes is named `PaginatedDtoClass`, so both routes point to one schema and
  `GET /bikes/inline` is documented as a page of customers. `@nestjs/swagger` 12 says so in the
  log when the document is built, and the document is served all the same:

  ```text
  WARN Duplicate DTO detected: "PaginatedDtoClass" is defined multiple times with different schemas.
  Consider using unique class names or applying @ApiExtraModels() decorator with custom schema names.
  Note: This will throw an error in the next major version.
  ```

- **The recipe of the documentation** for a generic answer (`ApiPaginatedResponse(BikeDto)`:
  `@ApiExtraModels`, `getSchemaPath`, `allOf`; nvl-t194): right per route. `GenericPageDto` itself
  is `{ pagination }` with no `items`, so a body typed `GenericPageDto<BikeDto>` is documented as a
  page without items.

nestia (`NestiaSwaggerComposer.document(app, …)`; nvl-t195): `PageBike` and `PageCustomer`, the
items typed, `gears` an `integer` from 1 to 30, the JSDoc of the interfaces as descriptions.

## Results: an interface as the DTO

| Question                                                 | Leyyo                                                                                                                                                                                      | NestJS, class                                                                     | NestJS, interface                                  | typia / nestia                                      | Test                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------- | ---------------------------- |
| Is the interface the rule?                               | yes, through the record `leyyo extract` writes (`types.json`, 126 lines, generated)                                                                                                        | no interface: a class                                                             | **nothing is validated, nothing is stripped**: 201 | yes, compiled by `ttsc`                             | nvl-t198, nvl-t199, nvl-t202 |
| Five bad values                                          | 422, five problems with their paths                                                                                                                                                        | 400, five messages                                                                | 201, the five values and `isAdmin: true` answered  | 400, five errors with their paths                   | nvl-t198, nvl-t199           |
| A good listing with `isAdmin: true`                      | 201; `isAdmin` dropped; the answer is the five fields of `BikeListing`                                                                                                                     | 201; `isAdmin` dropped; the seller's `email` is answered, `isElectric` is missing | 201; everything answered                           | 201; the answer is the five fields of `BikeListing` | nvl-t197                     |
| `name: "  Old Rondine "`                                 | `"Old Rondine"`: trimmed, since `@leyyo/core` 2.0.164 as up to 2.0.160 (2.0.161 to 2.0.163 with `@leyyo/server` 2.0.70 or later: 422); a name of only spaces is a 422 with `reason: empty` | as sent                                                                           | as sent                                            | as sent                                             | nvl-t197                     |
| `isElectric: "yes"` or `1`, `gears: "22"` in a JSON body | 422, a problem per field, since `@leyyo/core` 2.0.161 with `@leyyo/server` 2.0.70 (201 before: cast to `true` and `22`)                                                                    | 400                                                                               | 201                                                | 400                                                 | nvl-t200                     |
| `isElectric: null`                                       | 201 with `"isElectric": false`, as when the field is left out                                                                                                                              | 201 with `"isElectric": null`                                                     | 201                                                | 400                                                 | nvl-t201                     |
| The body in the OpenAPI document                         | from the interface: formats and limits                                                                                                                                                     | from `@ApiProperty`, written next to the validators                               | **no `requestBody` at all**                        | from the interface: formats and limits              | nvl-t203                     |

### The zod row (nvl-t1124 to nvl-t1127)

NestJS 12 takes a Standard Schema on a parameter (`@Body({ schema: CreateBikeSchema })`) and has a
pipe and an interceptor for it; written as its documentation shows, with zod 4.6, the listing
answers the same questions as the other rows:

| Question                                                   | NestJS, Standard Schema (zod)                                                                  | Test      |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------- |
| A good listing with `isAdmin: true` and `"  Old Rondine "` | 201; `isAdmin` dropped; the five fields of the answer schema; the name trimmed (`.trim()`)     | nvl-t1124 |
| Five bad values                                            | 400, five messages, each with its path (`gears: Invalid input: expected int, received number`) | nvl-t1125 |
| `gears: "22"`, `isElectric: null`                          | 400, both refused                                                                              | nvl-t1126 |
| The body in the OpenAPI document                           | from the schema: formats and limits, by `@nestjs/swagger` 12.2 with no converter configured    | nvl-t1127 |

It is the closest NestJS row to Leyyo: one declaration per field gives the check, the cut of the
answer and the schema, with no second compiler and no generated file. Where it differs: the
schema is a value and the type is derived from it (`z.infer`), where Leyyo writes the interface
and derives the rule; a field left out is typed `boolean | undefined`, so the handler writes its
default by hand (`input.isElectric ?? false`) on TypeScript 7; and `null` for the optional field
is refused (400), where Leyyo reads it as left out (nvl-t201).

### Five bad values (nvl-t198)

`POST /listings` with
`{ "email": "nope", "name": "", "gears": 2.5, "priceCents": -1, "isElectric": "maybe" }`.

Leyyo, 422, `params: { "type": "velo.shop.CreateBike" }`, the `items`:

```text
leyyo.core.TypeMismatchError   Expected leyyo.core.PlainText at $.name, got string (empty)               reason: empty
leyyo.core.TypeMismatchError   Expected leyyo.core.Integer at $.gears, got number (not an integer)       reason: not an integer
leyyo.core.TypeMismatchError   Expected boolean at $.isElectric, got string
leyyo.core.RuleViolationError  Must be an email address                                                  path: $.email, rule: leyyo.core.Email
leyyo.core.RuleViolationError  Must be an integer of at least 0                                          path: $.priceCents, rule: leyyo.core.Integer
```

Since `@leyyo/core` 2.0.278 the message of an optional field names its type without
`| undefined` (`Expected boolean at $.isElectric`; nvl-t198, nvl-t200).

The reason of a type problem is in its message since the batch of 2026-12-11 (`@leyyo/core`
2.0.194 here); before, only `params.reason` carried it and both messages ended at `got string` /
`got number`.

NestJS, the class, 400:

```json
{
  "message": [
    "email must be an email",
    "name should not be empty",
    "gears must be an integer number",
    "priceCents must not be less than 0",
    "isElectric must be a boolean value"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

typia / nestia, 400, `message: "Request body data is not following the promised type."`, the
`errors`:

```text
$input.email       string & Format<"email">       "nope"
$input.name        string & MinLength<1>          ""
$input.gears       number & Type<"uint32">        2.5
$input.priceCents  number & Type<"uint32">        -1
$input.isElectric  (boolean | undefined)          "maybe"
```

NestJS with `@Body() input: CreateBike`, the interface (nvl-t199), 201:

```json
{
  "isElectric": "maybe",
  "email": "nope",
  "name": "",
  "gears": 2.5,
  "priceCents": -1,
  "isAdmin": true,
  "id": "listing-1"
}
```

The metadata of the parameter is `Object`, so the `ValidationPipe` has no class to check or to
whitelist by; nothing at the build or at the start says so.

**Which row scores (nvl-1066).** `@Body() input: CreateBike` is the form the documentation warns
against: "If a method parameter's type is declared as an interface instead of a class, the
`metatype` value is `Object`" (`pipes.md:200` of docs.nestjs.com), and its validation chapter
writes every body as a class. It is kept here as "first written", to show what the warned form
does, and does not score. The documented NestJS answer to "the body of `POST /listings`" is the
class row, and against it the result is **equal on validation**: five bad values are a 400 with
five messages on NestJS and a 422 with five problems on Leyyo (nvl-t198), and an undeclared
`isAdmin` is dropped on both (nvl-t197). What stays for Leyyo is narrower: the rule is the
interface itself (7 lines, no decorator, against a class of 19 lines and 16 decorators), at the
price of `leyyo extract` and a generated file (nvl-t202); and on NestJS the interface form, which
compiles and starts without a word, validates nothing (nvl-t199), a risk, not a result.

### The generation step of Leyyo

`leyyo extract` reads the exported interfaces and the signature of the route
(`create(input: CreateBike): BikeListing`, no `@Input`, no `@Output`) and writes
`src/assets/leyyo/types.json`; the build copies it and the application reads it at the first
call. It is part of this row's cost:

- one more step of the build (`leyyo extract && … tsc …`), the CLI `@leyyo/cli` as a dev dependency,
  and a generated file of 126 lines that is committed; `leyyo extract --check` fails while it is out
  of date (it passes on these sources, nvl-t202);
- the controller needs an FQN of its own. The first run without it stopped the build:

  ```text
  WARN   leyyo.cli.Cli  has handlers (create) but no FQN, so their signatures cannot be recorded and the core refuses them at the start; give the class @Fqn(FQN.of('ListingsController'))  workspace=. file=src/listings.controller.ts:7 member=ListingsController
  ERROR  leyyo.cli.Runner  command failed
    leyyo.core.DeveloperError [leyyo.cli.gen.open, developer]: 0 generated files are out of date, 1 types cannot be written
  ```

- every exported interface of the package gets a record, also the ones that are no DTO (here the
  stock records: `velo.shop.StockBike`, `velo.shop.StockPage`, …).

### The build of typia and nestia

typia 15 and nestia 14 run their transform only in `ttsc`, a compiler host on TypeScript 7; this
repository builds with `tsc` of TypeScript 6.0.3.

- **Built by the repository's `tsc`**, the sources compile and the process stops at its start
  (nvl-t196):

  ```text
  Error: Error on nestia.core.TypedRoute.Get(): no transform has been configured. Build the project with "ttsc" (not stock "tsc"); the Go-backed @nestia/core transform attaches automatically through ttsc plugin auto-discovery. If "ttsc" is missing, install the toolchain manually: npm i -D ttsc typescript. …
  ```

- **`ttsc` beside TypeScript 6** (run by hand, in an empty project): `ttsc: native TypeScript 7 or
newer is required.`
- **What the row runs on**: a second compiler for this one application, as ttsc's message
  suggests for a project that keeps its TypeScript: the dev dependencies `ttsc` and
  `"native-typescript": "npm:typescript@^7.0.2"`, a second `tsconfig.ttsc.json` and a second build
  step into `dist/ttsc/`. The same NestJS 12 sources, legacy decorators and their metadata
  included, built and ran there.
- **The OpenAPI document** needs `@nestia/sdk` at run time and the line
  `"plugins": [{ "transform": "@nestia/sdk/lib/transform" }]` in that tsconfig. Without the line
  (run by hand) the build passes and `NestiaSwaggerComposer.document` answers a document with
  `"paths": {}` and no schemas, with no error.

## What silently passes

| Row                   | Passes with no error and no log line                                                                                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                 | nothing found: a text or a number where a boolean or an integer is declared in a JSON body is a 422 since `@leyyo/core` 2.0.161 with `@leyyo/server` 2.0.70 (nvl-t200); `null` for an optional field is read as the field left out (nvl-t201) |
| NestJS, mixin factory | whatever the handler returns beyond the declared fields (`costCents`, `passwordHash`; nvl-t189); `null` for an `@IsOptional()` field, answered as `null` (nvl-t201); a wrong schema name (one `WARN`)                                         |
| NestJS, generic class | every item of the page, good or bad, emptied (nvl-t187)                                                                                                                                                                                       |
| NestJS, interface     | everything (nvl-t199)                                                                                                                                                                                                                         |
| typia / nestia        | undeclared keys of the input, which reach the handler (nvl-t188); a build by `tsc` compiles (it then fails at the start, nvl-t196); a missing sdk plugin line gives an empty document (by hand)                                               |

## Where NestJS is ahead or equal

- **Validation of the generic page is equal** once the mixin factory is written as the
  documentation shows: the bad item is refused at its own path (`items.1.gears`), and undeclared
  keys of an item are dropped (nvl-t186, nvl-t188).
- **The OpenAPI schema of the page is equal** with a named class per item type: two distinct
  schemas with typed items and no `allOf` recipe (nvl-t192).
- **Coercion is equal.** The class, typia and Leyyo refuse `"yes"` for a boolean and `"22"` for an
  integer in a JSON body (nvl-t200). NestJS and typia were stricter up to `@leyyo/core` 2.0.160
  with `@leyyo/server` 2.0.69, where Leyyo cast both; since `@leyyo/core` 2.0.161 with
  `@leyyo/server` 2.0.70 it reads a JSON body strictly and answers 422.
- **A name with a space at an end is taken on every row.** The class and typia answer
  `"  Old Rondine "` as it was sent; Leyyo answers it trimmed, `"Old Rondine"`, since
  `@leyyo/core` 2.0.164 (nvl-t197). `@leyyo/core` 2.0.161 to 2.0.163 with `@leyyo/server` 2.0.70 or
  later refused that name with a 422, and NestJS and typia were ahead there.
- **`null` for the optional boolean: all three differ, none fails.** The same handler answers 201
  on NestJS (with `"isElectric": null`, which its own return type does not allow) and 201 on Leyyo
  (with the handler's default, `"isElectric": false`); typia's 400 is the clearest of the three
  (nvl-t201). NestJS was ahead up to `@leyyo/core` 2.0.159, where Leyyo answered 500.
- **typia / nestia is equal to Leyyo on every question of both parts** except the undeclared
  input keys, and needs no generation step that writes a file: the interface is validated as
  written, the answer is cut per item, the document is right (nvl-t186, nvl-t189, nvl-t195,
  nvl-t198). It writes the fewest lines of all rows.
- **An interface as the body, against the documented class: equal on validation.** The class
  refuses the five bad values (400, five messages) as Leyyo does (422, five problems) and drops
  `isAdmin` (nvl-t197, nvl-t198). The NestJS interface row is the form `pipes.md:200` warns
  against; it is "first written" and does not score.
- **The Standard Schema row (zod) is equal to Leyyo on the listing**, and needs no generated
  file and no second compiler: it validates and trims as declared, drops `isAdmin`, cuts the
  answer to its schema and documents the body with formats and limits (nvl-t1124 to nvl-t1127).
  It refuses `null` for the optional boolean, which is the clearer answer (nvl-t1126, nvl-t201).
  Not written for the generic page.
- **Leyyo needs a generated, committed file for the interface row** and an `@Fqn` on the
  controller; the class row of NestJS needs neither (nvl-t202).

## Where Leyyo is weaker than expected

- **`null` for an optional field is read as the field left out, not refused** (nvl-t201). The
  handler's `{ isElectric: false, ...input }` keeps its default and the answer is
  `"isElectric": false`, as for a body without the field (nvl-t197); the client is not told that
  its `null` was ignored. Up to `@leyyo/core` 2.0.159 this ended in a 500: the input had
  `isElectric: undefined` as a key of its own, the spread lost the default, and the answer no
  longer fitted `BikeListing` (`leyyo.core.handler.invalid-output` in the log). Since 2.0.160 the
  field is absent from the input.
- **`PlainText` trims in a JSON body again** (nvl-t197): fixed since `@leyyo/core` 2.0.164.
  `"name": "  Old Rondine "` is a 201 with `"Old Rondine"`, as it was up to 2.0.160.
  `@leyyo/core` 2.0.161 to 2.0.163 with `@leyyo/server` 2.0.70 or later refused it with a 422
  whose only problem was `Expected leyyo.core.PlainText at $.name, got string`, with nothing that
  named the spaces as the reason. What is still refused says more: a name of only spaces is a
  422 with `Expected leyyo.core.PlainText at $.name, got string (empty)` and `reason: empty`, as
  an empty name is (nvl-t198), and a number for the name (`"name": 5`) is a 422 with
  `Expected leyyo.core.PlainText at $.name, got number`.
- **Texts are no longer cast to booleans and integers in a JSON body** (nvl-t200): fixed since
  `@leyyo/core` 2.0.161 with `@leyyo/server` 2.0.70, and the README of `@leyyo/core` now says how
  a JSON body and a text source (path, query, header) are read.
- **The body of the import is not a `$ref`** to the page's schema in the document, though the same
  page is one in the answers (nvl-t191); the shape is right.
- **The interface row stops at the first build** until the controller has an `@Fqn`; the message
  names the class, the file and the decorator to add (above).

## Where Leyyo is ahead

- The page is a class the framework ships, `HttpList<T>` of `@leyyo/common-http`, so the team
  writes no page at all (since 2026-12-27; a generic class of its own takes 2 files and 22 lines),
  and a use is one decorator; no class per item type, and no way to name two uses alike in the
  document (nvl-t191, nvl-t193). typia writes its `Page<T>` in 9 lines; NestJS 39 lines in 2
  files.
- The answer is cut to the declared fields of each item with nothing more written, and the log
  names the dropped keys (nvl-t189); the documented NestJS rows answer `passwordHash` unless every
  field carries `@Expose()` and the route its interceptor and options (nvl-t190).
- One declaration per field gives the check, the cut and the schema (`integer`, 1 to 30); the
  NestJS class writes the limits twice, for class-validator and for `@ApiProperty` (nvl-t192).
- An interface is validated as written, on the repository's compiler (nvl-t198); on NestJS that
  takes a class, typia with a second compiler (nvl-t196, nvl-t199), or a zod schema that the
  type is derived from (nvl-t1124).

## Left as it is, on purpose

- **One line per use against none on typia / nestia.** A route names its answer type with
  `@Output(...)`; typia reads the return type through a compiler transform. Leyyo runs on the
  stock `tsc` of the repository, so the type is named where the code runs (nvl-t196 shows what the
  transform asks of the build).
- **The generated file** (`leyyo extract`, 126 lines here) is the build step that records an interface
  as a rule without a second compiler; it is counted under "Around the build", never in the
  hand-written lines.

## Code

Lines without blanks and comments; the NestJS classes keep several decorators on a line, as
NestJS code does, and Leyyo one per line, so the decorators and tags are counted too. The item
types (bike, customer), the controllers' handlers and the stock are the same work on every row and
are left out.

| What is written                 | Leyyo                                                                                                                                                                              | NestJS, documented                                                                  | typia / nestia                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| The page and its pagination     | nothing: `HttpList` of `@leyyo/common-http` (2 files, 22 lines, 8 decorators for a generic class of the team's own, the shape of `HttpList`; nvl-t191 ran on one up to 2026-12-27) | 2 files, 39 lines, 21 decorators (factory, two named classes, pagination)           | 9 lines of 1 file, 3 tags                                   |
| Per use of the page             | 1 line: `@Output('leyyo.http.HttpList<velo.shop.Bike>')`                                                                                                                           | 1 class per item type and 1 line: `@ApiOkResponse({ type: BikePageDto })`           | nothing: the return type                                    |
| The recipe for a generic answer | –                                                                                                                                                                                  | 2 more files, 32 lines (`GenericPageDto`, `ApiPaginatedResponse`), 1 line per route | –                                                           |
| The answer cut per item         | nothing                                                                                                                                                                            | `@Expose()` on every field (12 here), 2 decorators per route                        | nothing                                                     |
| The OpenAPI document            | 2 lines of the setup, 2 packages                                                                                                                                                   | 4 lines of `main.ts`, 1 package, `@ApiProperty` on every field (12 here)            | 9 lines of `main.ts`, 1 package, 1 line of tsconfig         |
| `CreateBike`                    | 7 lines, no decorator, 4 format types                                                                                                                                              | 1 file, 19 lines, 16 decorators (11 of class-validator, 5 of Swagger)               | 7 lines, no decorator, 7 tags                               |
| The route of the listing        | no `@Input` / `@Output`; `@Fqn` on the controller                                                                                                                                  | `@Body() input: CreateBikeDto`                                                      | `@TypedBody() input: CreateBike`                            |
| Around the build                | `leyyo extract` before `tsc`, `@leyyo/cli`, a generated file of 126 lines                                                                                                          | nothing                                                                             | `ttsc`, TypeScript 7 beside TypeScript 6, a second tsconfig |

## Not measured

- Speed of any validator (the machine was shared with other measurements).
- `HttpList<T>` and `PageQuery` of `@leyyo/common-http`, Leyyo's own list answer; the topic writes
  its own `Page<T>` on every row.
- The other ways Leyyo names for an interface (`@Infer` on a class, `defineShape<T>` for rules a
  type cannot say) and a `-types` package shared with a front end.
- The NestJS Swagger CLI plugin, which writes `@ApiProperty` at the build of `nest build`; this
  repository builds with `tsc`, so every `@ApiProperty` is written by hand.
- `@SerializeOptions` with `strategy: 'excludeAll'`, other nestia options (`validatePrune`, which
  its documentation names for dropping undeclared keys), `typia.assert<T>()` called by hand.
- A generated client from any of the documents, and two types of one name in one document
  (nvl-26). The typia row has a second `CreateBike` in the same project (the plain interface of
  the NestJS interface row); nestia names its schemas `CreateBike-o1` and `BikeListing-o1`.
- `ttsc` beside TypeScript 6 and the document without the sdk plugin line were run by hand, not by
  the suite.
