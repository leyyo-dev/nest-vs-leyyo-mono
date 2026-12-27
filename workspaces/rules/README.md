# Rules (parametric bases)

The list, get, create, update and delete of three entities of the Velo bike shop (bikes,
customers, rentals), written once and reused (nvl-13). Each side keeps the shop in the same
in-memory store (`src/shop/shop-store.ts`, the same file on both sides); there is no database.

| Row                    | The base                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Leyyo                  | a rule: `defineRule('velo.shop.Crud', (o, Base) => class extends Base { ... })`, used as `extends Crud({ ... })`   |
| NestJS, mixin          | a factory that returns a controller class (`CrudController({ ... })`, `mixin()` of `@nestjs/common`), hand-written |
| NestJS, mixin as first | the same factory with its bodies typed by type parameters (`naive`)                                                |
| `@nestjsx/crud`        | the community package, 5.0.0-alpha.3 of April 2022, its last release: **unmaintained**                             |
| `@dataui/crud`         | its fork, 5.3.4 of April 2024, the last release of the fork                                                        |

```sh
npm test -w @leyyo/nest-vs-leyyo-rules
```

It needs no container.

Tested (2026-12-04): Node.js 26.12.1; `@nestjs/core` and `@nestjs/common` 12.6.3 on Express,
`@nestjs/mapped-types` 12.0.1, `@nestjs/swagger` 12.1.3, class-validator 0.15.1, class-transformer
0.5.1, `@nestjsx/crud` 5.0.0-alpha.3, `@dataui/crud` 5.3.4; `@leyyo/core` 2.0.165, `@leyyo/server`
2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.31,
`@leyyo/doc-openapi` 2.0.30. nvl-t134 and nvl-t137 ran again on 2026-12-25 with `@leyyo/core`
2.0.295 and `@leyyo/doc-openapi` 2.0.44 (the Leyyo build running `leyyo gen` first); what changed
says so.

`defineRule`, `rules` and `IgnoreRules` are exports of `@leyyo/core` with JSDoc; the README of
`@leyyo/core` does not describe them (they are in `docs/use-cases.md` and
`docs/nestjs-comparison.md` of leyyo/common-mono). leyyo/rule-mono holds the field rules
(validators and pipes), not these bases, and no Leyyo package ships a ready-made CRUD rule: the
rule of this topic is the application's own, as the mixin is on the NestJS side.

## Results

| What                                       | Leyyo rule                                                                                                                                                                                  | NestJS mixin                                                                     | `@dataui/crud`                              | `@nestjsx/crud`                            | Test                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------ | ---------------------------- |
| Installs and starts on NestJS 12           | –                                                                                                                                                                                           | –                                                                                | yes                                         | yes                                        | nvl-t132, nvl-t133           |
| The five routes of the three entities      | 200, 200, 201, 200, 204                                                                                                                                                                     | 200, 200, 201, 200, 204                                                          | 200, 200, 201, 200, **200** for delete      | list and create only; `:id` routes **500** | nvl-t125, nvl-t132, nvl-t133 |
| A bad body, same shape for the three       | 422, `leyyo.core.ValidationError`, one item per field with its `path`                                                                                                                       | 400, one message per field                                                       | as the mixin                                | 400 on create                              | nvl-t126, nvl-t133           |
| A stored field no DTO declares             | leaves on no route; a log line names it                                                                                                                                                     | leaves on no route                                                               | leaves on no route                          | not measured (its `:id` routes fail)       | nvl-t127, nvl-t133           |
| A missing id, same body for the three      | 404, `leyyo.core.NotFoundError`, `params: { entity, id }`                                                                                                                                   | 404, `"<entity> <id> not found"`                                                 | as the mixin                                | 500                                        | nvl-t128, nvl-t133           |
| The base as first written                  | the start refuses a handler without an output type                                                                                                                                          | **checks nothing**: `email: 42` stored, 201                                      | –                                           | –                                          | nvl-t129                     |
| One entity without its delete route        | `@IgnoreRules()` on an override: 405 with `Allow`                                                                                                                                           | an override without decorators: 404                                              | `routes.only`: 404                          | not measured                               | nvl-t130                     |
| One handler overridden as plain TypeScript | route, input check and output stay                                                                                                                                                          | **the route is gone** (404), nothing says so; works with its decorators repeated | not measured (`@Override()` of the package) | not measured                               | nvl-t131                     |
| A second base on the same controller       | `rules(Crud(...), Counted(...))`: 200 (since `@leyyo/server` 2.0.69; a 404 from `/bikes/:id` before)                                                                                        | `CountedController(CrudController(...))`: 200                                    | not measured                                | not measured                               | nvl-t138                     |
| OpenAPI document, nothing written for it   | 15 routes; answers, `POST` bodies, 404 and 422 typed per entity; the `PATCH` `:id`, its body of the fields that can be changed and the 422 too (doc-openapi 2.0.45)                         | 15 routes; no body, no answer type, no schema                                    | not measured                                | not measured                               | nvl-t134, nvl-t137           |
| Route list                                 | a `route` line per route on a developer machine, 15 (nvl-t1138); none under `NODE_ENV=test`; the build manifest lists the rule's 5 routes per controller, typed with the rule's expressions | a log line per route at start, 15                                                | a log line per route                        | a log line per route                       | nvl-t135                     |

### Code

Lines are code lines: no blank lines, no comments, as Prettier lays them out.

| Row             | The base                                                              | Per entity (bike / customer / rental)                                 | Where a new entity is named                                 |
| --------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Leyyo rule      | 2 files, 79 lines (`crud.rule.ts` 70, `id.dto.ts` 9)                  | 2 files, 29 / 29 / 33 lines (DTOs 18 / 18 / 22, controller 11)        | 1 import line in `main.ts`                                  |
| NestJS mixin    | 1 file, 70 lines (`crud.controller.ts`)                               | 2 files, 26 / 26 / 30 lines (DTOs 17 / 17 / 21, controller 9)         | 2 lines in `app.module.ts` (import, `controllers`)          |
| `@dataui/crud`  | 2 files, 63 lines (`memory-crud.service.ts` 50, `crud-options.ts` 13) | 3 files, 37 / 37 / 41 lines (DTOs as above, controller 11, service 9) | 4 lines in `app.module.ts` (2 imports, controller, service) |
| `@nestjsx/crud` | the same files as `@dataui/crud`, with the other import               | the same                                                              | the same                                                    |

- On both sides an entity is two DTO classes (what it answers, what `POST` takes) and a
  controller of one statement. Neither writes a `PATCH` DTO per entity: the Leyyo rule types its
  `PATCH` as `Partial<New...> & Id` (`generic('Partial', o.create)`), the mixin as
  `PartialType(o.create)` of `@nestjs/mapped-types`.
- A Leyyo DTO is longer by its `@Fqn` line (a class that reaches the wire without one is a
  developer warning, `leyyo.core.fqn.missing`); a NestJS answer DTO needs `@Exclude()` on the
  class and `@Expose()` on each field to be a whitelist.
- Of the 79 lines of the Leyyo base, 3 are `@Throws(NotFoundError)`: the contract and the
  OpenAPI document name the 404 of `GET`, `PATCH` and `DELETE /:id`. The mixin says nothing of it;
  on NestJS that is an `@ApiNotFoundResponse()` of `@nestjs/swagger` per route. Without them, on
  the same work, the base is 76 lines against 70.
- The base of the community rows is the package's service contract (`CrudService`, eight
  methods) over the in-memory store: what `@nestjsx/crud-typeorm` is for a TypeORM repository. With
  TypeORM that file is not written.
- The store (57 lines, identical on both sides), the Leyyo setup (`shop/`: guard, namespace,
  config, server attach) and the NestJS `main.ts` are not counted in any row.

| One different rule                                       | Leyyo rule                                         | NestJS mixin                                                       | `@dataui/crud`                |
| -------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------- |
| Rentals without delete (nvl-t130)                        | 1 file, +6 −1 (`@IgnoreRules()` on an override)    | 1 file, +4 −1 (an override without decorators)                     | 1 file, +4 −1 (`routes.only`) |
| Customers' emails in lowercase on create (nvl-t131)      | 1 file, +7 −1 (a plain override)                   | 1 file, +10 −3 (`@Post()`, `@Body(bodyOf(...))` and the override)  | not measured                  |
| The mixin from "as first written" to checking (nvl-t129) | –                                                  | 1 file, +18 −6 (a `ValidationPipe` with `expectedType` per body)   | –                             |
| A second base with `GET /count` (nvl-t138)               | 20 lines, used as `rules(Crud(...), Counted(...))` | 13 lines, used as `CountedController(CrudController(...), 'bike')` | not measured                  |

The numbers are the change inside the controller's file; the variant files of this repository sit
in folders of their own (`rentals-kept/`, `kept/`, ...) and differ by an import path more.

## What each side answers

### A bad body (nvl-t126)

`POST /rentals` with `{ "days": "three" }`.

Leyyo, 422:

```json
{
  "name": "leyyo.core.ValidationError",
  "message": "Input is not valid",
  "params": { "type": "velo.shop.NewRental" },
  "items": [
    {
      "name": "leyyo.core.TypeMismatchError",
      "message": "Expected leyyo.core.PlainText at $.bikeId, got undefined",
      "params": { "path": "$.bikeId", "expected": "leyyo.core.PlainText", "actual": "undefined" }
    },
    {
      "name": "leyyo.core.TypeMismatchError",
      "message": "Expected leyyo.core.PlainText at $.customerId, got undefined",
      "params": {
        "path": "$.customerId",
        "expected": "leyyo.core.PlainText",
        "actual": "undefined"
      }
    },
    {
      "name": "leyyo.core.TypeMismatchError",
      "message": "Expected leyyo.core.Integer at $.days, got string",
      "params": { "path": "$.days", "expected": "leyyo.core.Integer", "actual": "string" }
    }
  ],
  "status": 422,
  "time": 1796310034963,
  "correlation": "4486a017-3f1a-4e90-a6db-dcff6ce1e789"
}
```

NestJS (the mixin and `@dataui/crud`), 400:

```json
{
  "message": [
    "bikeId must be a string",
    "customerId must be a string",
    "days must be an integer number"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

The keys of the body are the same for the three entities on each side, and a `PATCH` with the
same wrong field names only that field (nvl-t126).

### A missing id (nvl-t128)

`GET`, `PATCH` and `DELETE` of `/rentals/nope`.

```json
{
  "name": "leyyo.core.NotFoundError",
  "message": "Not Found",
  "params": { "entity": "rental", "id": "nope" },
  "status": 404,
  "time": 1796309660329,
  "correlation": "63cb7316-4d19-46ec-9be0-7d52dd56ba53"
}
```

```json
{ "message": "rental nope not found", "error": "Not Found", "statusCode": 404 }
```

Both bases throw one error from one place, so the three entities cannot differ. Up to
`@leyyo/core` 2.0.164 the two Leyyo bodies above also carried
`"services": ["nest-vs-leyyo-rules-leyyo"]`; since 2.0.165 a plain HTTP caller, who is outside the
platform by default, does not get the field (nvl-t126, nvl-t128).

### Output (nvl-t127)

Each stored record has a field no DTO declares (`costCents`, `passwordHash`, `internalNote`), and
the requests of the scenario send one more. It leaves on no route of either side (list, get,
create, update), for the three entities. Leyyo writes what it dropped:

```json
{
  "level": "warn",
  "logger": "leyyo.core.Dto",
  "message": "undeclared output fields were dropped",
  "fields": {
    "key": "leyyo.core.dto.output.dropped",
    "type": "velo.shop.Customer",
    "keys": ["passwordHash"],
    "fix": "Declare the fields in the DTO of the answer, or leave them out of what the handler returns."
  }
}
```

On NestJS the whitelist is the mixin's `ClassSerializerInterceptor` with
`@SerializeOptions({ type: o.dto })` and the `@Exclude()` / `@Expose()` of the DTO; on
`@dataui/crud` its `serialize` option with the same DTO. With `@Expose()` on the fields and no
`@Exclude()` on the class, `@dataui/crud` sent `passwordHash` (seen while writing the row, no
scenario).

### The base as first written (nvl-t129)

A controller moved into a factory keeps its `@Body() body: C`, with `C` a type parameter.
TypeScript emits `Object` as its `design:paramtypes`, so the global `ValidationPipe` has no class
to check against. `POST /customers` with `{ "givenName": "Ada", "email": 42 }`:

```text
naive mixin:  201  {"id":"customer-101","givenName":"Ada","email":42}
mixin:        400  {"message":["email must be an email"],"error":"Bad Request","statusCode":400}
```

Nothing in the build or the start log of the naive mixin says so (nvl-t129). The fix is a pipe
per body that names its class: `@Body(new ValidationPipe({ whitelist: true, transform: true,
expectedType: o.create }))`.

The Leyyo rule has no such state: `@Input(o.create)` takes the class as a value. What it refused
while it was written was a handler without an output type, at the start (seen while writing the
rule, no scenario):

```text
leyyo.core.handler.untyped-output: The output of BikesController.remove is unknown; nothing would whitelist it
fix: Run leyyo gen so types.json records the return type of BikesController.remove, or add @Output(SomeDto), or @RawOutput() ...
```

### A partial body (nvl-t136, nvl-t137)

`PATCH` with `{ "priceCents": 5 }`; the handler returns the own keys of what it got.

| Input typed by                                                  | Keys               |
| --------------------------------------------------------------- | ------------------ |
| Leyyo, a DTO class with optional fields (`BikePatchDto`)        | `id`, `priceCents` |
| Leyyo, `Partial<NewBike> & Id` (what the rule uses)             | `id`, `priceCents` |
| NestJS, `PartialType(NewBikeDto)` with `whitelist`, `transform` | `priceCents`       |

Since `@leyyo/core` 2.0.160 the three forms give the handler only what was sent (Leyyo adds the
`id` of the path to its one input). Up to 2.0.159 the DTO class carried every declared field, the
ones the request left out as `undefined` (`id`, `model`, `priceCents`), so a base that writes
`{ ...stored, ...input }` wiped them. Written that way first, on 2.0.150, the rule answered the
`PATCH` with a 500 and logged `leyyo.core.handler.invalid-output` (`$.model: expected
leyyo.core.PlainText, got undefined`): the output check stopped the damaged record from leaving,
after the store had taken it. That is why the rule types its `PATCH` by a type expression; the
rule on a DTO class per entity was not run on 2.0.160.

The type expression has a price in the API document: the server checks both inputs the same (422),
and since `@leyyo/doc-openapi` 2.0.37 (doc-173) the document describes both, but not alike. The
DTO class has its `id` parameter, a body of `model` and `priceCents` and the 422. The type
expression has the `id` parameter (`type: string`) and the 422 too, and a body marked
`required: true` whose schema is `allOf: [{ $ref: velo.shop.PartialNewBike }, { $ref: velo.shop.Id }]`:
since doc-t257 the `Partial<NewBike>` part is a schema of its own with `model` and `priceCents`,
none required (nvl-t137). Up to doc-openapi 2.0.44 that part was an empty schema, so the body named
none of the fields that can be changed, only the `id` the path fills; up to 2.0.30 the operation
had no `id` parameter, no body and no 422.

### One different rule (nvl-t130, nvl-t131)

Rentals lose their delete route (nvl-t130). Leyyo, in `RentalsController`:

```ts
  @IgnoreRules()
  override remove(): void {
    // Not a route here.
  }
```

`DELETE /rentals/rental-1` answers 405 with `Allow: GET, HEAD, PATCH, OPTIONS`:

```json
{
  "name": "leyyo.core.MethodNotAllowedError",
  "message": "Method Not Allowed",
  "params": {
    "method": "DELETE",
    "path": "/rentals/rental-1",
    "allow": "GET, HEAD, PATCH, OPTIONS"
  },
  "status": 405
}
```

NestJS, the same override without a decorator, and `@dataui/crud` with `routes.only`, answer
Express's 404:

```json
{ "message": "Cannot DELETE /rentals/rental-1", "error": "Not Found", "statusCode": 404 }
```

The same mechanism is why a NestJS override that only changes the body of a handler loses its
route: the route, its method and its parameter decorators are metadata of the mixin's function,
and an override is another function. `CustomersController` overriding `create` to lowercase the
email:

| Side                                                           | `POST /customers`                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Leyyo, a plain override                                        | 201, `"email": "ada@mail.example"`; a bad email is still 422             |
| NestJS, a plain override                                       | 404 `Cannot POST /customers`; the start log maps four routes, no warning |
| NestJS, `@Post()` and `@Body(bodyOf(NewCustomerDto))` repeated | 201, `"email": "ada@mail.example"`; a bad email is still 400             |

On Leyyo the decorators belong to the member's name, so the override keeps them, and dropping
them is the explicit `@IgnoreRules()`.

### A second base (nvl-t138)

`class BikesController extends rules(Crud({ ... }), Counted({ entity: 'bike' })) {}` on Leyyo,
`extends CountedController(CrudController({ ... }), 'bike')` on NestJS; the second base adds
`GET /bikes/count`.

Both answer 200 with the count, 3. On NestJS the body is the number as text, `text/html`, as
Express sends a number a handler returns. Leyyo logs `"routes":6` at start, and its router finds
`/bikes/count` before `/bikes/:id`, as the README of `@leyyo/server` says of a fixed part.

Up to `@leyyo/server` 2.0.68 the request reached `GET /bikes/:id` and was answered with a 404 for
the bike `count` (`leyyo.core.NotFoundError`, `params: { "entity": "bike", "id": "count" }`): the
comparator of `HttpRouter` called routes of different lengths equal, so with these six routes its
sort left `/bikes/count` behind `/bikes/:id`. 2.0.69 sorts them right.

### `@nestjsx/crud` on NestJS 12 (nvl-t132)

It has no peer dependency on NestJS, so npm installs it without a complaint, and the application
starts and maps its routes. `GET /bikes` and `POST /bikes` answer. Every route that reads the
parsed request (here the three with `:id`) answers 500, and the log has:

```text
ERROR [ExceptionsHandler] TypeError: Cannot read properties of null (reading 'parsed')
    at CustomersService._idOf (.../dist/nestjsx/memory-crud.service.js:54:27)
    at CustomersService.deleteOne (.../dist/nestjsx/memory-crud.service.js:35:25)
    at CustomersController.deleteOneBase (.../node_modules/@nestjsx/crud/lib/crud/crud-routes.factory.js:209:33)
```

The package builds its request argument from `CUSTOM_ROUTE_AGRS_METADATA` of
`@nestjs/common/constants`, a constant NestJS has since renamed to `CUSTOM_ROUTE_ARGS_METADATA`;
the key it writes ends in `undefined`, and NestJS passes `null` (read in its `reflection.helper.js`;
`@dataui/crud` reads both names). With `@nestjsx/crud-typeorm` the list would fail too, since its
`getMany` reads the same argument (inferred, not run).

`@dataui/crud` 5.3.4 runs the same code with the other import (nvl-t133). Its delete answers 200
with an empty body where the mixin and the Leyyo rule answer 204.

### The routes as each side lists them (nvl-t134, nvl-t135)

Neither application writes anything for its API document beyond attaching it:
`OpenApiProvider.create().openapi({}).attach()` (and `API_DOC_IS_SERVED=true`), and
`SwaggerModule.setup('docs', app, ...)`. The base of the Leyyo row has `@Throws(NotFoundError)` on
three handlers, written once.

| In the document                     | Leyyo (`/infra/openapi.json`, OpenAPI 3.1)                                                                                                | NestJS (`/docs-json`, OpenAPI 3.0) |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Operations                          | 15                                                                                                                                        | 15                                 |
| Answer of list, get, create, update | `velo.shop.Bike` / `Customer` / `Rental` by `$ref`, a list as `array`                                                                     | none                               |
| `POST` body                         | a `$ref` to `velo.shop.NewBike` / ..., its fields and which are required                                                                  | none                               |
| `PATCH` body and its `id` parameter | the `id` parameter; a body of the fields that can be changed, none required (`Partial<...>` a schema of its own since doc-t257, nvl-t137) | the `id` parameter, no body        |
| 404 and 422                         | `leyyo.core.NotFoundError`, `leyyo.core.ValidationError`                                                                                  | none                               |
| `components.schemas`                | the three entities and the errors                                                                                                         | `{}`                               |

`@nestjs/swagger` reads types from `@ApiProperty()` and `@ApiBody` / `@ApiOkResponse`, or from the
CLI plugin of `nest build`. This repository builds NestJS with `tsc`, so the plugin did not run;
with it the DTO classes would have their properties, and the mixin's bodies and answers, typed
`object` in the factory, would still need `@ApiBody({ type: o.create })` and
`@ApiOkResponse({ type: o.dto })` per handler (inferred from its documentation, not run).

At start NestJS logs every route of the mixin (`Mapped {/rentals/:id, DELETE} route`), 15 lines,
in every environment. Leyyo logs a `route` line per route too, 15 in all, on a developer machine
(`NODE_ENV=development`, where `npm run dev` of `leyyo new` runs; nvl-t1138), and only the number
of routes under the suites (`NODE_ENV=test`, nvl-t135) and on a deployed service, where `leyyo
list routes` reads them from the manifest instead. Its build manifest
(`dist/leyyo.manifest.json`, written by `leyyo-build manifest` from the sources) has the three
controllers with the five routes of the rule each since `@leyyo/cli-manifest` 2.0.110, their
types the rule's own expressions (`"output":"arrayType(toNode(o.dto))"`, `"input":"o.create"`)
and not the DTOs of the area; a controller written by hand in the same build (`patch-keys`) has
its two routes with their DTOs (nvl-t135). Up to 2.0.109 the three had `"routes": []`. Since
`@leyyo/server` 2.0.144 the start also warns once for each list route that answers a plain array
(`leyyo.server.route.output.list`, "answers a plain array"), as these rows do, like NestJS.

## Where NestJS is ahead or equal

- **Equal: the result.** With the mixin written right, validation, output and errors are the same
  for the three entities on both sides (nvl-t125 to nvl-t128).
- **Ahead: lines.** The mixin is 70 lines in one file against 79 in two, and an entity is 26 to 30
  lines against 29 to 33.
- **Equal: a second base.** `GET /bikes/count` of a stacked mixin and of a stacked Leyyo rule both
  answer 200 (nvl-t138). NestJS was ahead up to `@leyyo/server` 2.0.68, whose router handed the
  request to `/bikes/:id`.
- **Equal on a developer machine: the route list.** Both log a line per route at start, 15
  (nvl-t1138); NestJS does so in every environment, Leyyo only in `development` and the count
  elsewhere, and its build manifest lists the routes of a rule typed with the rule's expressions,
  not the DTOs (nvl-t135; no route up to `@leyyo/cli-manifest` 2.0.109). Up to 2026-12-26 this
  row read the suites' `NODE_ENV=test` as Leyyo's only behaviour and was NestJS's.
- **Equal: a partial body.** `PartialType` with `whitelist` gives the handler only the fields that
  were sent, and so does a Leyyo DTO class since `@leyyo/core` 2.0.160; up to 2.0.159 it gave
  every declared field, the missing ones as `undefined` (nvl-t136).
- **Equal: the `PATCH` in the document.** Both list its `id` parameter; Leyyo also lists a body
  with the fields that can be changed, none required, and the 422, also when the input is a type
  expression (`Partial<...>` is a schema of its own since doc-t257; nvl-t134, nvl-t137). Kept equal,
  not Leyyo ahead: @nestjs/swagger lists the body too once the DTO has `@ApiProperty` or the CLI
  plugin, one documented step (the Margin rule). Up to `@leyyo/doc-openapi` 2.0.44 the Leyyo body
  showed only the `id`; NestJS was ahead up to 2.0.30, where the Leyyo operation had no `id`
  parameter and no body.
- **Equal: dropping a route.** One override on both sides; NestJS needs one line less and no
  import (nvl-t130).
- **Community row.** `@dataui/crud` runs on NestJS 12 and gives the same three properties with
  options instead of a base class (nvl-t133); it also gives filtering, sorting, paging and bulk
  create over a query string, which neither hand-written base has and which were not measured.

## Left as it is, on purpose

- **Every DTO names itself with `@Fqn`.** The name is what the wire, the API document and the
  client know the class by, so a class that reaches the wire without one is a developer warning
  (`leyyo.core.fqn.missing`). That is one line per DTO, most of the 3 lines per entity and of the
  6 lines of the base (76 against 70 on the same work).
- **The base declares the 404 of its routes** (`@Throws(NotFoundError)`, 3 lines): the contract
  and the API document name it, where the mixin says nothing of it.

## Not measured

- `@nestjsx/crud` beyond what fails: output, 404, one different rule.
- The community packages with a database (`crud-typeorm`); their query features.
- `@Override()` of the community packages for a changed handler.
- `@nestjs/swagger` with the CLI plugin of `nest build`, and with hand-written `@Api...`
  decorators in the mixin.
- The same on the Express and Fastify providers of Leyyo, and on NestJS's Fastify adapter.
- `rulesOf`, `Preset` and a rule that holds fields of a DTO (a parametric DTO base).
- The rule with its `PATCH` typed by a DTO class per entity instead of `Partial<New...> & Id`, now
  that a DTO class carries only what was sent (nvl-t136); it would also put the fields of the
  `PATCH` body into the API document (nvl-t137).
- `leyyo gen` / `leyyo fill` on a rule's class, and the editor checks of `@leyyo/server` for a
  controller whose base is a call (its README says such a base is not checked).
- Timings of any kind.
