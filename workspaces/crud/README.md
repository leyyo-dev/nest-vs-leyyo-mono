# A CRUD endpoint, a new field, a renamed field

One story about the `Bike` of the Velo web shop, on NestJS 12 and on Leyyo: the endpoint written
from zero (nvl-38), then `Bike.color` added (nvl-39), then `price` renamed to `priceCents`
(nvl-40). For each step: what a team writes, what a tool checks, and what goes wrong quietly when
a place is forgotten. Every "does not compile" is `tsc` run on a variant with that place
forgotten; every "runs and answers wrong" is that variant started as a process.

```sh
npm test -w @leyyo/vs-nest-crud
```

It needs no container: the bikes are kept in memory on both sides.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/swagger` 12.1.3, `@nestjs/cli` 12.0.15, `@nestjs/schematics` 12.0.17,
`@nestjs/mapped-types` 12.0.1, `@nestjs/axios` 12.0.2 on axios 1.22.0, class-validator 0.15.1,
class-transformer 0.5.1; `@leyyo/core` 2.0.163, `@leyyo/server` 2.0.73 on `@leyyo/server-node`
2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/http` 2.0.50 with `@leyyo/http-fetch` 2.0.27,
`@leyyo/doc-openapi` 2.0.30, `@leyyo/security` 2.0.31, `@leyyo/cli` 2.0.111; `@hey-api/openapi-ts`
0.99.0 for the front-end types.

Re-tested 2026-12-25 on the Leyyo side: `@leyyo/core` 2.0.295, `@leyyo/server` 2.0.153 on
`@leyyo/server-node` 2.0.43, `@leyyo/common-http` 2.0.89, `@leyyo/http` 2.0.69 with
`@leyyo/http-fetch` 2.0.29, `@leyyo/doc-openapi` 2.0.44, `@leyyo/security` 2.0.55, `@leyyo/cli`
2.0.170. The build of the Leyyo application has no `leyyo extract`, and its `npm start` states
`DI_RECORDS_MISSING_REASON`: the five states share their FQNs in one package (see
`leyyo/README.md`).

Re-tested 2026-12-25 on the NestJS side: `@nestjs/core` and `@nestjs/common` 12.7.6, `@nestjs/swagger` 12.2.0, `@nestjs/cli` 12.1.0, `@nestjs/schematics` 12.1.0. `nest g resource` writes the same nine files with the same lines (98) as on 12.0. npm now installs `@nestjs/cli` below `crud/nest` and not at the root, so the suite looks the command up as `npm exec` does: in the application's `node_modules/.bin` first, then in the repository's.

## The rows

| Row            | What it is                                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo          | a contract class (`@HttpApi`, `src/v1/contract`) that the controller and the client both extend; DTOs with `@Field`; `@leyyo/doc-openapi` for the document |
| NestJS         | what `nest g resource` writes, filled in as the documentation shows: class-validator on the DTO, `@ApiProperty()` on every field, a hand-written client    |
| NestJS, plugin | the same service without any `@ApiProperty()`, built by `nest build` with the CLI plugin of `@nestjs/swagger`                                              |

The community CRUD packages (`@nestjsx/crud`, `@dataui/crud`) are measured in `../rules`
(nvl-t125 to nvl-t138) and are not built again here: `@nestjsx/crud` 5.0.0-alpha.3 fails on its
`:id` routes on NestJS 12 (nvl-t132), `@dataui/crud` 5.3.4 serves the five routes with 3 files
and 37 lines per entity over a 63-line base (nvl-t133). They generate routes; the DTO, the entity,
the document and the client of a field are the places of the NestJS row below, so parts B and C
would read the same for them (inferred, not run).

Each state of the bike service is a folder of its own (`v1`, `color`, `cents`, and one per
forgotten place), so every row of the tables is a process that was built and started. The sales
desk (`src/client`) is a second service that calls the bike service; it is built once, against
the first state, and never rebuilt.

## Part A: the endpoint from zero (nvl-38)

### The generators

Both commands were run in an empty project by the suite (nvl-t342), and in a full new project by
hand (`nest new` and `leyyo new`, then the command, then build, start and requests).

|                               | `leyyo g resource Bike --fields model:text,price:integer`                                                                                                                                                                                                                                           | `nest g resource bikes --type rest --crud`                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Files (nvl-t342)              | 10: contract 58 lines, controller 35, DTO 12, client 8, client config 8, five tests 9; and the type records, `src/assets/leyyo/types.json` (30 lines, since `@leyyo/cli` 2.0.111)                                                                                                                   | 8 created: controller 28, service 21, module 8, DTOs 1 and 3, entity 1, two specs 16 and 14    |
| Lines (nvl-t342)              | 169, with the 3 of the updated `main.ts`; 200 with the type records                                                                                                                                                                                                                                 | 98, with the 6 of the updated `app.module.ts`                                                  |
| Registered in the application | yes: `changed file=src/main.ts`, the import of the controller (since `@leyyo/cli` 2.0.110; not before). With no `src/main.ts` a warning names the file to import `where the application starts`, by its path in the project (`import src/bike.controller.ts`) since `@leyyo/cli` 2.0.111 (nvl-t342) | yes: `UPDATE src/app.module.ts` (nvl-t342)                                                     |
| Fields                        | written into the DTOs from `--fields`                                                                                                                                                                                                                                                               | none: `CreateBikeDto` and `Bike` are empty classes                                             |
| Validation                    | there: 422 naming `$.model` on a route that is open (by hand)                                                                                                                                                                                                                                       | none: `POST /bikes {"model":42,"junk":true}` is a 201 (by hand); class-validator not installed |
| Update route                  | `PATCH /bikes/:bikeId` with `PartialType(NewBikeDto)` since `@leyyo/cli` 2.0.185 (nvl-t342); `PUT` with the full body before                                                                                                                                                                        | `PATCH /bikes/:id` with `PartialType(CreateBikeDto)`                                           |
| Handlers                      | throw a "not implemented" developer error (500)                                                                                                                                                                                                                                                     | answer a text: `This action adds a new bike`                                                   |
| Service, repository           | not written (`leyyo g service Bike` is a second command)                                                                                                                                                                                                                                            | the service, with five methods that return text                                                |
| Client                        | `BikeRemote`, 8 lines, and its config                                                                                                                                                                                                                                                               | none                                                                                           |
| Says who may call the routes  | a warning of the command: `the routes of BikeController are closed in production until something says who may call them`, with its flag `--public` (nvl-t342)                                                                                                                                       | nothing                                                                                        |
| Right after the command       | build passes; the five routes are there and answer **500**: closed while `DEPLOY_ENV` is not set, the stub's "not written yet" under `DEPLOY_ENV=development` (by hand)                                                                                                                             | build, the 3 generated tests and lint pass; the five routes answer (by hand)                   |

What is left to do by hand before the generated Leyyo endpoint answers, in the order the tools say
so (steps 1 and 2 by hand on 2026-12-03 with `@leyyo/cli` 2.0.110 and `@leyyo/core` 2.0.162;
step 3 and the check after the command by hand on 2026-12-04 in a project of
`npm create @leyyo`, `@leyyo/cli` 2.0.111 and `@leyyo/core` 2.0.163):

1. `@Public()` on the controller (or `--public` on the command), or an authorization rule:
   without one the routes of the built application answer 500 and the log says
   `leyyo.http.unsecured-route`, `a closed route was called`. The command says so when it runs.
2. The bodies of the five handlers: each rejects with `bikeshop.bike.not-implemented`,
   `BikeController.list is not written yet`, a 500.
3. `npm i @leyyo/http`, as the command's own output says (`add the dependency @leyyo/http`,
   nvl-t342). The line is right: the generated `src/bike.remote.ts` (`BikeRemote`) imports
   `Remote` from `@leyyo/http`, and the new project does not name that package. `npm run check`
   and `npm run build` pass without the step only because the package is in `node_modules`
   anyway, hoisted there as a dependency of the dev dependencies `@leyyo/cli-runner` and
   `@leyyo/test`; `npm ls @leyyo/http --omit=dev` is empty, so an install without the dev
   dependencies has no `@leyyo/http` for that import. With `--no-remote` the command writes no
   client (six files: the client, its config and their two tests are left out) and does not
   print the line.

Three steps of the list of `@leyyo/cli` 2.0.108 are gone. The import of the controller in
`main.ts` is written by the command (nothing said it was missing before: the build passed and the
route was a 404). The start no longer stops with `leyyo.core.handler.untyped-output` for `remove`,
which has no `@Output`: with its body written, `DELETE /bikes/1` answers 204. And since
`@leyyo/cli` 2.0.111 the command writes the type records itself, so `npm run check` passes right
after it with no `npm run dev` running (by hand; `../first-endpoint`, nvl-t509); up to 2.0.110 it
stopped with `leyyo.cli.gen.open` until `leyyo extract` ran.

On the NestJS side the same list is: install class-validator and class-transformer, write the
fields with their validators into the DTO and the entity, write `@ApiProperty()` on each, set up
`SwaggerModule`, write the client. Nothing stops or warns for any of them; the routes answer
either way.

### What is written

Lines are code lines: no blank lines, no comments, as Prettier lays them out (nvl-t347).

| Part                                 | Leyyo                                           | NestJS                  | NestJS, plugin    |
| ------------------------------------ | ----------------------------------------------- | ----------------------- | ----------------- |
| DTOs (and entity)                    | 5 files, 45 lines                               | 3 files, 23 lines       | 3 files, 16       |
| Contract                             | 2 files, 50 lines (`bike.api.ts`, `index.ts`)   | –                       | –                 |
| Controller                           | 1 file, 39 lines                                | 1 file, 38 lines        | 1 file, 33        |
| Service                              | 1 file, 32 lines                                | 1 file, 30 lines        | the same          |
| Repository                           | 2 files, 32 lines (with the record's interface) | 1 file, 27 lines        | the same          |
| Modules                              | –                                               | 2 files, 13 lines       | the same          |
| **The endpoint**                     | **11 files, 198 lines**                         | **8 files, 131 lines**  | **8 files, 119**  |
| Document setup                       | 1 file, 9 lines                                 | 1 file, 6 lines         | the same          |
| Client (class, config, types, setup) | 3 files, 25 lines; the client class is 8        | 3 files, 54 lines       | the same          |
| **All**                              | **15 files, 232 lines**                         | **12 files, 191 lines** | **12 files, 179** |

The plugin row is the documented row minus 13 lines and plus 1: the `@ApiProperty()` of five
fields, the five answer decorators of the controller and their imports (nvl-t347). Its document
has the same schemas (nvl-t346).

### What the endpoint does

| What                                  | Leyyo                                                                                                         | NestJS (both rows)                                                     | Test     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| The five routes                       | 200, 200, 201, 200, 204; the list is `{ items, pagination }`                                                  | 200, 200, 201, 200, 200; the list is an array                          | nvl-t343 |
| A bad body                            | 422 `leyyo.core.ValidationError`, an item per field with its `path` (`$.model`, `$.price`)                    | 400, `["model should not be empty","price must be an integer number"]` | nvl-t344 |
| An unknown field in the body          | dropped, 200; a warning names the DTO and the field                                                           | dropped, 200; nothing logged                                           | nvl-t344 |
| A missing id                          | 404 `leyyo.core.NotFoundError`, `params: { entity: 'bike', id }`                                              | 404, `Bike nope not found`                                             | nvl-t344 |
| A second service through its client   | the five calls answer; a missing id stays a 404 at the desk                                                   | the five calls answer; a missing id is a 500 at the desk               | nvl-t345 |
| OpenAPI: routes, bodies, answers, 404 | all there; `price` is `integer`; 422 documented; the `POST` body a `$ref` (since `@leyyo/doc-openapi` 2.0.36) | all there, with the decorators written; `price` is `number`            | nvl-t346 |

Checked automatically, with nothing written per route: the body against the DTO on both sides;
on Leyyo also the answer against `@Output` and, at the start, that every handler has an output
type. Silent when forgotten: on NestJS a field without a validator (dropped by `whitelist`), a
field without `@ApiProperty()` (not in the document), an answer decorator (the document says
nothing of the answer); on Leyyo the import of a hand-written controller in the entry point (the
generator writes it for its own, nvl-t342).

## Part B: a new field, `Bike.color` (nvl-39)

### The places

Lines changed, from the sources of the `color` state (nvl-t348), where the three rows answer the
field, ask for it on create, take it on update and document it.

| Place                       | Leyyo                                    | NestJS                                                             | NestJS, plugin     |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------ | ------------------ |
| The answer                  | `BikeDto`: 2 lines                       | `Bike` entity: 2 lines (field, `@ApiProperty()`)                   | 1 line             |
| The body of `POST`          | `NewBikeDto`: 2 lines                    | `CreateBikeDto`: 4 lines (field, two validators, `@ApiProperty()`) | 3 lines            |
| The body of `PATCH`         | nothing: `PartialType(NewBikeDto)`       | nothing: `PartialType(CreateBikeDto)`                              | nothing            |
| What the shop stores        | `BikeRecord`: 1 line                     | nothing: the entity class is what is stored                        | nothing            |
| The stored bikes            | 2 lines (the two bikes of the start)     | 2 lines                                                            | 2 lines            |
| Migration                   | not measured                             | not measured                                                       | not measured       |
| OpenAPI                     | nothing                                  | the `@ApiProperty()` lines above                                   | nothing            |
| Client type                 | nothing: the client extends the contract | `bikes.types.ts`: 2 lines by hand (`Bike`, `CreateBike`)           | the same           |
| Front-end type              | generated again from the document        | generated again from the document                                  | the same           |
| **Server, files and lines** | **4 files, +7 −2**                       | **3 files, +8 −2**                                                 | **3 files, +6 −2** |

The NestJS client lines are read from the sources, not run: its desk was not rebuilt for `color`.

### A place forgotten

| Forgotten                                | Leyyo                                                                                                                                                                                                                                                                                                    | NestJS                                                                                                                                                                                                                                                                              | Test                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| The field in the body of `POST`          | does not compile, TS2345                                                                                                                                                                                                                                                                                 | does not compile, TS2345                                                                                                                                                                                                                                                            | nvl-t349            |
| The field in what is stored / the entity | does not compile, TS2416 on the four routes that answer a bike                                                                                                                                                                                                                                           | **compiles and runs**: new bikes answer `color`, the document's `Bike` has none                                                                                                                                                                                                     | nvl-t349, nvl-t352  |
| The field in the answer DTO              | **compiles and runs**: `color` is stored and leaves on no route; a warning names it, once a minute for the DTO                                                                                                                                                                                           | no such place                                                                                                                                                                                                                                                                       | nvl-t350            |
| The decorator of the field in the body   | **compiles and runs**: create answers 500 and stores the bike; reading it, and the list, answer 500 from then on; an error log names `$.color`. `leyyo extract` warns of it since `@leyyo/cli-manifest` 2.0.118: `NewBikeDto.color has no field decorator` (this sample's build runs no `leyyo extract`) | **compiles and runs**: 201, the bike is stored without a color, nothing logged; the document says `color` is required                                                                                                                                                               | nvl-t351            |
| `@ApiProperty()`                         | no such place                                                                                                                                                                                                                                                                                            | **compiles and runs**: the API takes and answers `color`, the document has none                                                                                                                                                                                                     | nvl-t352            |
| `@ApiProperty()`, plugin row             | –                                                                                                                                                                                                                                                                                                        | no such place: the sources have none and the document has `color`                                                                                                                                                                                                                   | nvl-t352            |
| The client's call (the contract changed) | does not compile, TS2741 at the desk's create call                                                                                                                                                                                                                                                       | the hand-written client shares no file with the server; nothing can compare them. With the server's DTO classes shared as a library (`src/client-shared`), does not compile, TS2345 at the same call, the bodies typed `ShapeOf<CreateBikeDto>` as an object literal is no instance | nvl-t353, nvl-t1132 |
| The client not rebuilt, at run           | reads go on; create is a 422 that names `$.color`; the desk warns of the new field, once a minute for the DTO                                                                                                                                                                                            | reads go on; create is a 500 `Internal server error`, the 400 is in the desk's log only                                                                                                                                                                                             | nvl-t354            |
| The front-end types generated again      | the old front end does not compile, TS2741                                                                                                                                                                                                                                                               | the same, both rows; from the document without `@ApiProperty()` it **compiles**, and its form gets a 400                                                                                                                                                                            | nvl-t355            |

### The messages, as shown

Leyyo, `color` not in `NewBikeDto` (nvl-t349):

```text
server/bike.service.ts(29,31): error TS2345: Argument of type 'NewBikeDto' is not assignable to parameter of type 'Omit<BikeRecord, "id">'.
  Property 'color' is missing in type 'NewBikeDto' but required in type 'Omit<BikeRecord, "id">'.
```

Leyyo, `color` not in `BikeRecord` (nvl-t349), once for each of `list`, `one`, `create`, `update`:

```text
server/bike.controller.ts: error TS2416: Property 'one' in type 'BikeController' is not assignable to the same property in base type 'BikeApi'.
  ... Property 'color' is missing in type 'BikeRecord' but required in type 'BikeDto'.
```

NestJS, `color` not in `CreateBikeDto` (nvl-t349):

```text
bikes/bikes.service.ts(14,30): error TS2345: Argument of type 'CreateBikeDto' is not assignable to parameter of type 'Omit<Bike, "id">'.
  Property 'color' is missing in type 'CreateBikeDto' but required in type 'Omit<Bike, "id">'.
```

Both of these come from the repository's `insert(bike: Omit<..., 'id'>)`, a line the team wrote;
neither framework adds it. The Leyyo record check (TS2416) comes from the controller extending
the contract: its handlers must return what the contract's `@Output` type says.

Leyyo, `color` not in `BikeDto` (nvl-t350); the key and the fix are part of the line (the key
since `@leyyo/core` 2.0.160), and it is written once a minute for a DTO, not at each request:

```text
{"level":"warn","logger":"leyyo.core.Dto","message":"undeclared output fields were dropped","fields":{"key":"leyyo.core.dto.output.dropped","type":"velo.shop.BikeDto","keys":["color"],"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns."}, ...}
```

Leyyo, `color!: string` in `NewBikeDto` without `@Field` (nvl-t351). The body's `color` is
dropped with a warning, the handler stores the bike without it, and the answer fails its check:

```text
{"level":"warn","logger":"leyyo.core.Dto","message":"undeclared input fields were dropped","fields":{"key":"leyyo.core.dto.input.dropped","type":"velo.shop.NewBikeDto","keys":["color"], ...
{"level":"error", ... "code":"leyyo.core.handler.invalid-output" ... "velo.shop.BikeController.create returned a value that does not match its @Output","params":{"mismatches":["$.color: expected leyyo.core.PlainText, got undefined"]} ...
```

The caller gets `{"name":"leyyo.core.InternalError","message":"Internal error", "status":500}`.
The bike is in the store by then, so `GET /bikes/bike-3` and `GET /bikes` answer 500 until it is
removed; `GET /bikes/bike-1` still answers 200. The same mistake on NestJS is quieter and costs
data instead: every new bike is stored without a color, with a 201 (the general case is
nvl-t110 of `../mistakes`).

The Leyyo desk compiled against the new contract (nvl-t353):

```text
src/client/desk.controller.ts(46,11): error TS2741: Property 'color' is missing in type '{ model: string; price: number; }' but required in type 'Shape<NewBikeDto>'.
```

The front end against the types generated again (nvl-t355), Leyyo then NestJS:

```text
bike-card.ts: error TS2741: Property 'color' is missing in type '{ model: string; price: number; }' but required in type 'VeloShopNewBikeDto'.
bike-card.ts: error TS2741: Property 'color' is missing in type '{ model: string; price: number; }' but required in type 'CreateBikeDto'.
```

Since `@leyyo/doc-openapi` 2.0.36 a body that is a whole input class is a `$ref` to its schema
(`velo.shop.NewBikeDto`), as on NestJS, so the generated type has a name (`VeloShopNewBikeDto`);
on 2.0.33 the fields were written in place and the message showed them
(`'{ model: string; price: number; color: string; }'`). The same holds for the TS2353 of the
rename (nvl-t357). The verdict does not change: both sides stop the old front end.

Until someone runs the generator again, the front end of both sides compiles against its old
types and its form is refused at run (422 on Leyyo, 400 on NestJS: nvl-t348, nvl-t355).

## Part C: `price` becomes `priceCents` (nvl-40)

### The places

| Place     | Leyyo                                                                         | NestJS                                                                   | Test     |
| --------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------- |
| Server    | 4 files, 5 lines: `BikeDto`, `NewBikeDto`, `BikeRecord`, the two stored bikes | 3 files, 4 lines: `Bike`, `CreateBikeDto`, the two stored bikes          | nvl-t356 |
| Client    | the 4 uses of `price` in the desk, each named by the compiler                 | 2 lines of `bikes.types.ts` and the 4 uses in the desk, named by nothing | nvl-t357 |
| OpenAPI   | nothing                                                                       | nothing more: `@ApiProperty()` is on the renamed field                   | nvl-t356 |
| Front end | generate the types again, then 2 uses                                         | generate the types again, then 2 uses                                    | nvl-t357 |
| Migration | not measured                                                                  | not measured                                                             |          |

The NestJS client row is read from the sources. The plugin row was not built for this state: the
rename touches no `@ApiProperty()` line, so it would read as the NestJS row (inferred).

### What breaks in the client

| The client written for `price`               | Leyyo                                                                              | NestJS                                                                   | Test               |
| -------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------ |
| Compiled against the renamed service         | 4 errors: TS2339 at the two reads, TS2353 at the create and the update call        | compiles: its types are its own copy                                     | nvl-t357, nvl-t353 |
| Front end, types generated again             | 2 errors: TS2339, TS2353                                                           | 2 errors: TS2339, TS2353                                                 | nvl-t357           |
| At run, a read (`GET /desk/labels/bike-1`)   | **502** `leyyo.core.InternalError`; the desk's log names the call and `$.price`    | **200** `{"label":"Gravel One: NaN EUR"}`, nothing logged                | nvl-t358           |
| At run, a count (`GET /desk/count`)          | **502**, though the count needs no price                                           | 200 `{"count":2}`                                                        | nvl-t358           |
| At run, a create                             | 422 that names `$.priceCents`; no bike added; the service logs the dropped `price` | 500 `Internal server error`; no bike added; the 400 is in the desk's log | nvl-t359           |
| At run, a price change                       | 502; the price is unchanged; the service logs the dropped `price`                  | **200 `{}`**; the price is unchanged; nothing logged on either service   | nvl-t360           |
| A caller with no types still sending `price` | 200, nothing changed; a warning names `velo.shop.BikePatchDto` and `price`         | 200, nothing changed; nothing logged                                     | nvl-t361           |

The Leyyo desk compiled against the renamed contract (nvl-t357):

```text
src/client/desk.controller.ts(38,45): error TS2339: Property 'price' does not exist on type 'BikeDto'.
src/client/desk.controller.ts(46,59): error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'Shape<NewBikeDto>'.
src/client/desk.controller.ts(56,63): error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'Shape<BikePatchDto>'.
src/client/desk.controller.ts(58,26): error TS2339: Property 'price' does not exist on type 'BikeDto'.
```

The Leyyo desk at run (nvl-t358). Its client checks the answer against the contract it was built
with, so a bike without `price` is not a bike:

```text
{"level":"error","logger":"velo.shop.DeskController","message":"handler failed","fields":{"context":"http","target":"velo.shop.DeskController.label","status":502},"error":{"name":"leyyo.http.HttpClientBodyError","group":"connection","message":"GET http://127.0.0.1:<port>/bikes/bike-1 answered a body that cannot be read", ...
  Caused by: ValidationError: Input is not valid ... Suppressed: TypeMismatchError: Expected leyyo.core.Integer at $.price, got undefined
```

The caller of the desk gets `{"name":"leyyo.core.InternalError","message":"Internal error","params":{},"status":502}`:
the field is in the log, not in the answer. The NestJS desk reads `bike.price` of an object that
has none, and answers `NaN EUR` with a 200; its price change sends `{"price":5}`, which the
service's `whitelist` drops, and answers `{}` with a 200 (`bike.price` is `undefined`).

## Code as written

The Leyyo READMEs return a DTO from a handler as an object literal (`return { id, model, price }`
for `Promise<BikeDto>`). This repository's lint refuses that on both sides:

```text
error  This object literal is used where an instance of class `BikeDto` is expected  @typescript-eslint/no-unsafe-class-instance-assignment
```

So the Leyyo controller's overrides return `Promise<BikeRecord>` (an interface with the DTO's
fields; the compile checks of part B come from this), and the desk builds its call inputs as
`Shape<NewBikeDto>` (a mapped type of the DTO's fields, `src/shop/shape.ts`). The NestJS
repository keeps the documented form, an entity written as an object literal, with three
`eslint-disable-next-line` comments that say so.

## Where NestJS is ahead or equal

- **Less to write.** The endpoint is 8 files and 131 lines on NestJS against 11 files and 198
  lines on Leyyo; with the document setup and the client, 191 against 232 lines, and 179 with
  the plugin (nvl-t347). Leyyo's contract class (50 lines) is the difference; its client class is
  8 lines against 54 for the hand-written client and types.
- **The generator leaves a running endpoint.** `nest g resource` adds the module to the
  application; build, the generated tests and lint pass and the routes answer. `leyyo g resource`
  registers its controller too since `@leyyo/cli` 2.0.110 (nvl-t342), but its routes answer 500
  until each body is written and something says who may call them; four hand steps before 2.0.110,
  since 2.0.111 one beside the bodies, and the `@leyyo/http` dependency the command asks for
  when it wrote the client (by hand, listed above).
- **Equal since `@leyyo/cli` 2.0.185 (2026-12-27): `PATCH` out of the box.** `nest g resource`
  writes `PATCH` with `PartialType`, and so does `leyyo g resource` now (`BikePatchDto extends
PartialType(NewBikeDto)`, nvl-t342); up to 2.0.184 it wrote `PUT` with the full body.
- **One declaration fewer per field.** The NestJS entity is the answer and the stored class; on
  Leyyo the answer DTO and the stored record are two (nvl-t348). With the plugin the field is 4
  lines against Leyyo's 5.
- **Equal: the body of `POST` forgotten.** Both stop at the same line of the service with TS2345
  (nvl-t349); the check is the team's `Omit<..., 'id'>`, not the framework's.
- **Equal: the front end.** Both documents feed `@hey-api/openapi-ts`, and the old front end
  stops compiling the same way once the types are generated again (nvl-t355, nvl-t357); neither
  side tells anyone to generate them.
- **Equal: a caller with no types.** A `PATCH` that still sends `price` changes nothing and
  answers 200 on both (nvl-t361); only the log differs.
- **A forgotten field decorator fails softer on NestJS.** NestJS stores bikes without a color
  and goes on; Leyyo answers 500 for the create, has stored the bike, and from then on fails the
  list of all bikes (nvl-t351). Since `@leyyo/cli-manifest` 2.0.118 the build says so first:
  `leyyo extract` warns `NewBikeDto.color has no field decorator, where the other fields of
NewBikeDto have @Field` with the file and line (run by hand on this sample, whose build has
  no `leyyo extract`); NestJS says nothing at any step.
- **A rename takes fewer reads down on NestJS.** The NestJS desk's count still answers 200 after
  the rename; the Leyyo desk answers 502 on every read, also the count that needs no price
  (nvl-t358).

## Where Leyyo is weaker than expected

- Fixed since `@leyyo/cli` 2.0.110: `leyyo g resource` imports the new controller in the entry
  point (nvl-t342); before, the route was a 404 `leyyo.http.RouteNotFoundError` with a passing
  build. Fixed too: the generated contract starts although `remove` has no `@Output` (by hand;
  `leyyo.core.handler.untyped-output` before).
- Fixed since `@leyyo/cli` 2.0.111: with no `npm run dev` running, `npm run check` passes right
  after `leyyo g resource`, which writes the type records itself (by hand; `../first-endpoint`,
  nvl-t509); before, it failed until `leyyo extract` had run.
- Fixed since `@leyyo/cli` 2.0.111: the warning of `leyyo g resource` in a project without an
  entry point names the controller by its path in the project, `src/bike.controller.ts`
  (nvl-t342); before, by its absolute path on the developer's machine.
- The client `leyyo g resource` writes imports `@leyyo/http`, which a new project does not name
  as a dependency: the command says so in a warning (nvl-t342), and build and check pass without
  it while the package is hoisted from the dev dependencies (by hand).
- A body field without `@Field` damages stored data and then every read of it: the input is
  dropped with a warning, the handler stores the record, the output check answers 500, and the
  list answers 500 afterwards (nvl-t351). The check that should protect the answer runs after the
  write.
- A field missing from the answer DTO is told only by a warning in the log, once a minute for the
  DTO (nvl-t350); nothing at build or start.
- An added field makes every unchanged Leyyo client log a warning for the answers it reads, once
  a minute for the DTO (`undeclared input fields were dropped`, nvl-t354): a compatible change is
  noisy.
- After a rename the caller of a Leyyo client gets a 502 `Internal error` with empty `params`;
  which field was missing is only in the client's log (nvl-t358).
- The README idiom of returning a DTO as an object literal fails this repository's lint
  ("Code as written").

## Where Leyyo is ahead

- The client is the contract: a new required field or a rename stops the unchanged client at
  compile time, at each use (nvl-t353, nvl-t357), with nothing else to set up. The hand-written
  NestJS client is a second copy that nothing compares; a NestJS desk that takes the server's DTO
  classes as its types, shared as a library of a NestJS monorepo ("Libraries" of the
  documentation), stops at the same places: one error on `color`, four on the rename
  (nvl-t1132, `src/client-shared`, type-checked only). So at compile time the two are equal once
  the DTOs are shared; what stays Leyyo's is the run (below): the shared types are erased, and a
  stale NestJS client still answers `NaN EUR`.
- What is stored cannot fall behind the answer: TS2416 on each route (nvl-t349). The NestJS
  entity without the field compiles and the document is wrong (nvl-t352).
- No document place to forget: fields, bodies, answers, 404 and 422 come from the contract
  (nvl-t346). NestJS needs the plugin row for the same (nvl-t352).
- At run, a stale client fails loudly instead of answering wrong: 502 against `NaN EUR` with a
  200 (nvl-t358), 502 against `{}` with a 200 for a price change that did not happen (nvl-t360),
  and a 422 that names the field against a 500 (nvl-t354, nvl-t359).
- Dropped fields are logged with their DTO (nvl-t344, nvl-t361); NestJS drops them without a
  word.

## Left as it is, on purpose

- **The endpoint has a contract** (`bike.api.ts`, 50 lines): the routes with their inputs,
  answers and errors, which the client imports. It is the difference of the endpoint (198 lines
  against 131) and what makes the client 8 lines against the 54 of the hand-written NestJS client
  and its types (232 against 191 in all).
- **A generated route answers 500 until it is written.** The stub says `<Controller>.<method> is
not written yet` under `DEPLOY_ENV=development` and is closed otherwise; a stub that answered
  200 with an empty body would reach a client unfinished (nvl-38).
- **A stale client gets a 502, not a wrong value.** After the rename the desk's answer from the
  shop no longer fits the contract it was built with, so the call fails and the log names the
  field (`$.price`); NestJS goes on with `NaN EUR` and an update that changes nothing. A count
  that needs no price fails too: the whole answer is checked, not only the fields read (nvl-40).
- **A body field without a decorator is a warning of `leyyo extract`, not a build error.** A class may
  hold a public member that is not part of its input or answer; `leyyo extract` names the field
  (`NewBikeDto.color has no field decorator`), and at run the answer that needs it fails with the
  field's path where NestJS stores and answers without it (nvl-t351).

## Not measured

- **Migration.** The bikes are kept in memory; the "stored bikes" row is the two bikes of the
  start. A real column, its migration and old rows without the field were not run.
- The plugin row for the rename, and the NestJS client changed for either step (read from the
  sources).
- The community CRUD packages in parts B and C (see "The rows").
- A rename done in part (one DTO renamed, the other not): only the full rename and the unchanged
  clients were run.
- The by-hand rows of "The generators" are not in the suite: they need `npm install` in a new
  project. In that project `nest new` of `@nestjs/cli` 12.0.15 also scaffolds an observability
  module with placeholder keys; it was removed before the run.
- `PATCH /bikes/bike-1 {"model":null}`: seen once by hand, Leyyo answered 500 from its output
  check after storing the value, NestJS answered 200 and stored `null`. No test.
- Leyyo's generator with a service and tests (`leyyo g service`, `leyyo g test`): run by hand
  only, not counted.
- Timings of the generators and the builds.
