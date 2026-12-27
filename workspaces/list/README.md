# A list endpoint: paging, filters, sort

The customers of the Velo bike shop as a list (nvl-41): a page of them, a filter, a sort. Are only
the allowed fields and operators accepted, what happens to a window outside the range, and does
the OpenAPI document say what the route really takes? Every row is a process built and started
from `dist/`; the suite sends it requests and reads its document and its log.

```sh
npm test -w @leyyo/nest-vs-leyyo-list
```

The rows need no container: the 25 customers are kept in memory (`src/shop/customer-store.ts`, the
same file on both sides); the `nestjs-paginate` row keeps them in SQLite in memory (sql.js). The
entity row of "A list of an entity" (nvl-t1134) needs `ly-postgres` and its `SQL_POSTGRES_*`
variables; without `SQL_POSTGRES_HOST` it is skipped.

Tested (2026-12-03): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/swagger` 12.1.3, class-validator 0.15.1, class-transformer 0.5.1,
nestjs-paginate 16.0.2 on `@nestjs/typeorm` 12.0.3, TypeORM 1.1.4 and sql.js 1.17.0; `@leyyo/core`
2.0.160, `@leyyo/server` 2.0.69 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.65,
`@leyyo/doc-openapi` 2.0.30, `@leyyo/security` 2.0.31. The suite ran again on 2026-12-10
(Node.js 24.22.1) with `@leyyo/core` 2.0.176, `@leyyo/server` 2.0.86 and `@leyyo/common-http`
2.0.68: the group of conditions joined with OR in the filter (nvl-t400) is of that version of
`@leyyo/common-http`; up to 2.0.67 `where` took conditions only. Again the same day with
`@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87 and `@leyyo/common-http` 2.0.69: the group's `or` has
`minItems: 2` in the document, and a group of one condition is a 422 (a 400 on 2.0.68). On
2026-12-11 with `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96 and `@leyyo/common-http` 2.0.71: the
envelope of the answer has an optional `actions` in the document (nvl-t400); nothing else changed.
On 2026-12-25 with `@leyyo/core` 2.0.295, `@leyyo/server` 2.0.153 on `@leyyo/server-node` 2.0.43,
`@leyyo/common-http` 2.0.89, `@leyyo/doc-openapi` 2.0.44 and `@leyyo/security` 2.0.55, built with
`leyyo gen` (nvl-1031):

- since `@leyyo/common-http` 2.0.88 a refused filter is a 422 `ValidationError` with one item
  per refusal at its path of the body (`$.where[0].name`), and a refused name, operator or
  direction names the allowed ones; up to 2.0.87 it was a 400 `BadRequestError` of the first
  refusal with `params: { field: "where.0.name", value }` (nvl-t388 to nvl-t394, nvl-t400). The
  contract no longer declares `@Throws(BadRequestError)`, so it is two lines shorter (nvl-t401);
- since `@leyyo/common-http` 2.0.89 the document has `limit` and `offset` optional with their
  defaults (20 and 0), and the `x-leyyo` pipes are gone from it; up to 2.0.88 both were marked
  required with no default (nvl-t398, nvl-t399).

On 2026-12-26 with `@leyyo/core` 2.0.298, `@leyyo/server` 2.0.155 and `@leyyo/common-http` 2.0.94
(nvl-1031): the contract declares its filter with `httpListFilter.requestOf(FQN.of('CustomerFilter'),
{ givenName: { type: 'text' }, ... })`, so the document lists the names, operators and directions
as enums (nvl-t400); the filter answers as before (nvl-t388 to nvl-t394), and the contract is 9
lines longer (nvl-t401).

## The rows

A stored customer has `id`, `givenName`, `email`, `address` (`city`, `country`), `points`,
`isMember`, `joinedAt`, and two fields that never leave the shop: `passwordHash` and
`internalNote`. The list may be filtered and sorted by `givenName`, `address.city`,
`address.country`, `points`, `isMember` and `joinedAt`; `email` is answered but not filtered.

| Row                     | Entry point            | What it is                                                                                                                                                                                                                 |
| ----------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                   | `leyyo` `main`         | `GET /customers` with `PageQuery`, `POST /customers/filter` with `HttpFilterRequest`, served by `httpListFilter` of `@leyyo/common-http` and a map of the allowed fields; `HttpList` as the answer                         |
| NestJS                  | `nest` `main`          | the same two routes by hand: a query DTO and a filter DTO with class-validator (`@IsIn` of the allowed names), a service that checks operator and values against the field's type, a service that filters, sorts and pages |
| NestJS, as first        | `nest` `naive.main`    | the same routes as a first version: `DefaultValuePipe` and `ParseIntPipe` of the "Pipes" chapter for the window, field names that are any text, no check of an operator against a field                                    |
| `nestjs-paginate`       | `nest` `paginate.main` | the community package on TypeORM: one `GET /customers?page&limit&sortBy&search&filter.<column>`, one config object with its defaults                                                                                       |
| `nestjs-paginate`, 400s | the same entry         | the same with `throwOnInvalidFilter: true` (`PAGINATE_THROW=true`)                                                                                                                                                         |

NestJS has no list helper of its own: its documentation shows a query DTO and the two pipes, and
leaves the filter to the team or to a package. So the NestJS row is a hand-written counterpart of
what `httpListFilter` does, with the same operators, and its size is part of the result. "As
first" is that row without the three things a team has to think of (the range of the window, the
allow-list, the check per type); it shows what each of them is for. It is the trap, not a scoring row:
no verdict below rests on it, and where its answer differs, the row that scores is the
hand-written NestJS row (or `nestjs-paginate`), as a team writes it after the documentation. The CRUD packages
(`@nestjsx/crud`, `@dataui/crud`) are measured in `../rules` (nvl-t132, nvl-t133) and not built
again: `@nestjsx/crud` fails on NestJS 12, and the query features of `@dataui/crud` need its
TypeORM service, which that topic did not run.

`HttpFilterRequest` and `httpListFilter` are exports of `@leyyo/common-http` with JSDoc, used by
the playbook application and named by the README of `@leyyo/entity`; the README of
`@leyyo/common-http` itself describes `PageQuery` and `HttpList` only.

## Results

### The window

| What                                    | Leyyo                                                                                   | NestJS                                         | NestJS, as first                                                                                | `nestjs-paginate`                                                                                   | Test     |
| --------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------- |
| A page                                  | `{ items, pagination: { limit, offset, total } }`; `Link` header with `next` and `prev` | the same body, written by hand; no links       | the same                                                                                        | `{ data, meta, links }`: `itemsPerPage`, `totalItems`, `currentPage`, `totalPages`; five page links | nvl-t382 |
| Hidden fields in the answer             | none; a warning per request names the two dropped fields                                | none (mapped by hand)                          | none                                                                                            | none (`select: false` on the columns)                                                               | nvl-t382 |
| `limit` 0, 1000, −3; `offset` −5        | **corrected** to 1, 100, 1 and 0; the answer says what was used                         | **400**, `limit must not be greater than 100`  | **runs**: `limit=-3` answers 22 customers, `limit=1000` all, `limit=101&offset=-1` the last one | 1000 becomes 100; `limit=0` answers no record; **`limit=-3` answers all 25 and `totalPages: -8`**   | nvl-t383 |
| `limit=abc`                             | 422, `Expected leyyo.core.Integer at $.limit, got string`                               | 400, `limit must be an integer number`         | **200 with the default**, nothing said                                                          | **200 with the default**, nothing said                                                              | nvl-t384 |
| `limit=1.5`                             | 422                                                                                     | 400                                            | 400, `Validation failed (numeric string is expected)`                                           | 200, one record per page                                                                            | nvl-t384 |
| A page beyond the end                   | empty, `total: 25`; an offset above 2³¹ − 1 is answered as 2147483647                   | empty, `total: 25`; no upper bound on `offset` | the same                                                                                        | empty, `currentPage: 3` of 3 for `page=4`                                                           | nvl-t385 |
| `?city=Berlin` on the plain list        | dropped, the whole list; a warning names `city`                                         | dropped, the whole list; nothing logged        | the same                                                                                        | dropped, the whole list                                                                             | nvl-t386 |
| `limit` and `offset` in the filter body | ignored, nothing logged                                                                 | ignored, nothing logged                        | the same                                                                                        | –                                                                                                   | nvl-t386 |

### The filter and the sort

| What                                                            | Leyyo                                                                                                                                                                                                                         | NestJS                                                                         | NestJS, as first                                        | `nestjs-paginate`                                                                                                         | Test                |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Eight filters with sort and window                              | the same customers and totals                                                                                                                                                                                                 | the same                                                                       | the same                                                | the same for the six with a counterpart                                                                                   | nvl-t387            |
| An unknown field (`nickname`)                                   | 422, an item `leyyo.core.ChoiceMismatchError` at `$.where[0].name`, its message lists the six allowed names                                                                                                                   | 400, the message lists the six allowed names                                   | **200, empty list**                                     | **200, all customers** (the filter is ignored); 400 with `throwOnInvalidFilter`                                           | nvl-t388            |
| A stored field that is not allowed (`passwordHash`)             | 422, the same body as for an unknown field                                                                                                                                                                                    | 400, the same message as for an unknown field                                  | **200: the customer whose hash starts with the letter** | 200, all customers; 400 `Column 'passwordHash' is not filterable` with the option                                         | nvl-t389            |
| An operator the type does not take (`points starts`)            | 422, `ChoiceMismatchError` at `$.where[0].op`, the operators of `points`                                                                                                                                                      | 400, `where.0: points takes no starts` (the hand-written check)                | **200: 11 customers** (the number read as text)         | 200, all customers; 400 `Filter operator '$sw' is not allowed for column 'points'`                                        | nvl-t390            |
| A value of the wrong type (`points gt "5"`)                     | 422, `TypeMismatchError` at `$.where[0].values`, `gt of points takes 1 values of type number`                                                                                                                                 | 400, `where.0: gt of points takes 1 values of type number`                     | **200: 5 customers** (compared as texts)                | `filter.points=ten`: 200, empty list, with and without the option                                                         | nvl-t391            |
| `between` with one value                                        | 422                                                                                                                                                                                                                           | 400                                                                            | **200: 24 customers**                                   | `$btw:10`: 200, empty list                                                                                                | nvl-t391            |
| `__proto__`, `constructor`, `toString` as a field               | 422, no field                                                                                                                                                                                                                 | 400, no field                                                                  | 200, empty list                                         | **500** for `filter.__proto__=x` (`TypeError: (filter[column] \|\| []) is not iterable`)                                  | nvl-t392            |
| A quote or an object as a value                                 | 200 empty; 422 for the object                                                                                                                                                                                                 | 200 empty; 400 for the object                                                  | 200 empty                                               | bound as a parameter: 200 empty                                                                                           | nvl-t392            |
| Sort by `passwordHash`                                          | 422, `$.orderBy[0].name`                                                                                                                                                                                                      | 400, the allowed names                                                         | **200, sorted by the hash**                             | 200, the default sort, **also with `throwOnInvalidFilter`**                                                               | nvl-t393            |
| Sort direction `down`                                           | 422, `$.orderBy[0].direction`                                                                                                                                                                                                 | 400, `must be one of the following values: asc, desc`                          | 200, sorted ascending                                   | 200, the default sort                                                                                                     | nvl-t393            |
| A nested field (`address.city`)                                 | filtered and sorted; `address`, `address.zip` are 422                                                                                                                                                                         | the same                                                                       | filtered; any path is read                              | filtered and sorted; `address.zip` is ignored or 400                                                                      | nvl-t394            |
| The total                                                       | the customers the filter found, also beyond the last page                                                                                                                                                                     | the same                                                                       | the same                                                | the same; a `COUNT` statement next to every `SELECT`                                                                      | nvl-t395            |
| Free-text search                                                | in the allowed text fields: a city is found, a hash or an email is not                                                                                                                                                        | the same (the list of searched fields is written)                              | the same                                                | in `searchableColumns`; `searchBy=passwordHash` is dropped and the search with it                                         | nvl-t396            |
| A filter of 1500 conditions                                     | 422 `Must have at most 100 items` at `$.where` (since `@leyyo/common-http` 2.0.90; 100 run)                                                                                                                                   | runs                                                                           | –                                                       | –                                                                                                                         | nvl-t397            |
| A filter of 20 000 conditions                                   | 422, as for 1500 (up to common-http 2.0.89: `more than 10000 items`, the input limits of `@leyyo/core`)                                                                                                                       | 413 `request entity too large` (the 100 kB body limit of Express)              | –                                                       | –                                                                                                                         | nvl-t397            |
| A group of conditions joined with OR, `where: [{ or: [a, b] }]` | **runs** since `@leyyo/common-http` 2.0.68: one of them holds, next to the other conditions; 422 for a group of one (since 2.0.69, with `minItems: 2` in the document; 400 `where.0.or` on 2.0.68) and for a group in a group | 400: no such thing in the hand-written DTO (`where.0.name must be one of ...`) | 400, `where.0.name must be a string`                    | `$or`, listed in its document, **not parsed by 16.0.2**: 200 with no customer, no error, also with `throwOnInvalidFilter` | nvl-t400, nvl-t1129 |

### The OpenAPI document next to the route

Leyyo: `OpenApiProvider.create().openapi({}).attach()`, nothing written per route (`@Throws(BadRequestError)`
up to `@leyyo/common-http` 2.0.87, when the filter answered 400). NestJS: `@ApiProperty` / `@ApiPropertyOptional` on every DTO field
(27 lines), a decorator for the generic envelope as the "Operations" page writes it (18 lines),
`@ApiBadRequestResponse()`; this repository builds with `tsc`, so the CLI plugin did not run.
`nestjs-paginate`: its `@PaginatedSwaggerDocs(CustomerEntity, config)` and `@ApiProperty` on the
entity.

| In the document                          | Leyyo (`/infra/openapi.json`, 3.1)                                                                                                                                                                                                                                                                                                  | NestJS (`/docs-json`, 3.0)                                                            | `nestjs-paginate`                                                               | Test     |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------- |
| `limit`, `offset`                        | integers with `minimum`, `maximum`, `default`; optional (since `@leyyo/common-http` 2.0.89; `required: true` and no `default` before)                                                                                                                                                                                               | integers with `minimum`, `maximum`, `default`; optional                               | `page` and `limit` as `number`; default and maximum in the description          | nvl-t398 |
| The route without them                   | answers with 20 and 0, as documented (the document was wrong about `required` up to 2.0.88)                                                                                                                                                                                                                                         | answers with 20 and 0, as documented                                                  | answers the first page, as described                                            | nvl-t399 |
| `limit=101`                              | answers with 100: above the documented `maximum`, corrected, and since 2.0.89 nothing in the document says so (the `pipes` of an `x-leyyo` extension did before)                                                                                                                                                                    | 400, as documented                                                                    | answers with 100, as described                                                  | nvl-t399 |
| The filter body                          | `query`, `where`, `orderBy` typed; `name`, `op` and `direction` are enums of the list's fields, the operators of their types and `asc` / `desc` (since `@leyyo/common-http` 2.0.94, `requestOf`; any text before); an item of `where` is `oneOf` a condition and a group `{ or: [conditions] }` (since `@leyyo/common-http` 2.0.68) | `query`, `where` (conditions only), `orderBy`; `name`, `op` and `direction` are enums | one query parameter per allowed column, its operators listed in the description | nvl-t400 |
| The body is optional                     | yes, and the document says so                                                                                                                                                                                                                                                                                                       | yes; **the document says `required: true`**                                           | –                                                                               | nvl-t399 |
| Which operator a field takes             | not there                                                                                                                                                                                                                                                                                                                           | not there                                                                             | per column, in prose                                                            | nvl-t400 |
| The document's own example of the filter | a condition the route takes: `givenName starts a`, sorted by it (since `@leyyo/common-http` 2.0.98 and `@leyyo/doc-openapi` 2.0.47; up to then the names and operators paired at random, `between` with `false`, answered 422, and random texts up to 2.0.93)                                                                       | none                                                                                  | `filter.points=$btw:John Doe`                                                   | nvl-t400 |
| The answer                               | `items` of `velo.shop.CustomerDto` and `pagination` (`limit`, `offset`, `total`, `more`, and `nextPageToken` since `@leyyo/common-http` 2.0.87), by `$ref`; an optional `actions` (any texts; on `@leyyo/common-http` 2.0.71, not on 2.0.69), which this route never sends                                                          | the same by `allOf`, from the hand-written decorator                                  | `data`, `meta`, `links`, by `allOf`                                             | nvl-t400 |
| The errors                               | 422 `leyyo.core.ValidationError`, with its schema (and 400 `leyyo.core.BadRequestError` up to 2.0.87)                                                                                                                                                                                                                               | 400 without a schema                                                                  | none, also with `throwOnInvalidFilter`                                          | nvl-t400 |

### Code

Lines are code lines: no blank lines, no comments, as Prettier lays them out (nvl-t401). The
store, the Leyyo setup (`shop/`) and the NestJS `main.ts` are in no row.

| Part                                   | Leyyo                                           | NestJS                                               | `nestjs-paginate`               |
| -------------------------------------- | ----------------------------------------------- | ---------------------------------------------------- | ------------------------------- |
| The answer                             | 2 files, 31 lines (`CustomerDto`, `AddressDto`) | 4 files, 41 lines (with the envelope and its paging) | the entity and its embed        |
| The input                              | – (`PageQuery`, `HttpFilterRequest`)            | 4 files, 67 lines (the query DTO, three filter DTOs) | – (`@Paginate()`)               |
| The allowed fields and their operators | 8 lines of the contract (`requestOf`)           | 1 file, 19 lines                                     | the config, 33 lines of the 117 |
| Filter, sort and page                  | – (`httpListFilter`)                            | 1 file, 85 lines                                     | – (`paginate()`)                |
| Operator and values against the type   | – (`httpListFilter`)                            | 1 file, 33 lines                                     | – (the config)                  |
| Contract, controller, service, module  | 2 files, 60 lines (contract 39, controller 21)  | 3 files, 74 lines                                    | controller and module           |
| The envelope in the document           | –                                               | 1 file, 18 lines                                     | –                               |
| **The list**                           | **4 files, 91 lines**                           | **15 files, 337 lines**                              | **5 files, 117 lines**          |
| Document setup                         | 1 file, 9 lines                                 | 1 file, 6 lines                                      | the same file                   |

Of the 337 NestJS lines, 27 are `@Api...` decorators and 18 the envelope decorator; without the
document the row is 292 lines. "As first" is 5 files and 99 lines of its own on top of the
answer, the envelope, the filter service and the customer service of the NestJS row: it leaves
out the 33 lines of the check and the `@IsIn`, `@Min` and `@Max` lines. The `nestjs-paginate`
count leaves out the 15-line service that fills the in-memory database.

## What each side answers

### A window outside the range (nvl-t383)

`GET /customers?limit=1000&offset=-5`.

Leyyo, 200, all 25 customers:

```json
{ "items": ["..."], "pagination": { "limit": 100, "offset": 0, "total": 25 } }
```

NestJS, 400:

```json
{
  "message": ["limit must not be greater than 100", "offset must not be less than 0"],
  "error": "Bad Request",
  "statusCode": 400
}
```

NestJS as first written, 200, with the last five customers and
`"pagination": { "limit": 1000, "offset": -5, "total": 25 }`: `slice(offset, offset + limit)` with
the numbers as they came. `ParseIntPipe` checks that the text is a number, nothing else. A word
does not reach it: the global `ValidationPipe({ transform: true })` turns `limit=abc` into `NaN`
first, `DefaultValuePipe` takes `NaN` for a missing value, and the answer is the default page
with a 200 (nvl-t384).

Correcting and refusing are two designs, and each row says what it did: Leyyo in `pagination`,
NestJS in the 400. The rows that say nothing are the first-written one and `nestjs-paginate` for
`limit=abc`, and `nestjs-paginate` for a negative limit:

```text
GET /customers?limit=-3   200, 25 records, "itemsPerPage": -3, "totalPages": -8
```

### A field that is not allowed (nvl-t388, nvl-t389)

`POST /customers/filter` with `{ "where": [{ "name": "passwordHash", "op": "starts", "values": ["c"] }] }`.

Leyyo, 422 (since `@leyyo/common-http` 2.0.88; a 400 `BadRequestError` with
`params: { field: "where.0.name", value: "passwordHash" }` and no list up to 2.0.87):

```json
{
  "name": "leyyo.core.ValidationError",
  "message": "Input is not valid",
  "params": {},
  "items": [
    {
      "name": "leyyo.core.ChoiceMismatchError",
      "message": "Expected one of givenName, address.city, address.country, points, isMember, joinedAt at $.where[0].name (field of the list)",
      "params": {
        "allowed": [
          "givenName",
          "address.city",
          "address.country",
          "points",
          "isMember",
          "joinedAt"
        ],
        "path": "$.where[0].name",
        "expected": "field of the list",
        "actual": "string"
      }
    }
  ],
  "status": 422
}
```

Every refusal of one body is an item of the same answer: a wrong field and a wrong sort direction
are two items (nvl-t388).

NestJS, 400:

```json
{
  "message": [
    "where.0.name must be one of the following values: givenName, address.city, address.country, points, isMember, joinedAt"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

Both answer the same for `nickname`, which no customer has, so neither tells a caller that
`passwordHash` exists. NestJS as first written, 200:

```json
{
  "items": [{ "id": "customer-03", "...": "..." }],
  "pagination": { "limit": 20, "offset": 0, "total": 1 }
}
```

The hash is in no answer, and a caller still reads it letter by letter from which customers a
`starts` filter finds; `internalNote eq "pays late"` lists the five customers with that note, and
a sort by `passwordHash` orders the list by it (nvl-t393). Nothing in the build, the start log or
the document of that row differs from the checked one in a way a reviewer would see: the two
`@IsString()` where `@IsIn(...)` should be.

`nestjs-paginate` with its defaults answers every customer for `filter.passwordHash=$sw:c`: the
filter is dropped without a word, and so is a mistyped `filter.nickname`, so a caller takes the
whole list for the filtered one. With `throwOnInvalidFilter: true`:

```json
{ "message": "Column 'passwordHash' is not filterable", "error": "Bad Request", "statusCode": 400 }
```

A sort by a column that is not in `sortableColumns` falls back to the default sort with a 200 on
both `nestjs-paginate` rows (nvl-t393).

### An operator or a value of the wrong type (nvl-t390, nvl-t391)

| Filter                   | Leyyo                                          | NestJS                                                              | NestJS, as first                                |
| ------------------------ | ---------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------- |
| `points starts "1"`      | 422 `ChoiceMismatchError` at `$.where[0].op`   | 400 `where.0: points takes no starts`                               | 200, the 11 customers whose points start with 1 |
| `isMember gt true`       | 422 `ChoiceMismatchError` at `$.where[0].op`   | 400 `where.0: isMember takes no gt`                                 | 200, empty                                      |
| `givenName matches "A*"` | 422 `ChoiceMismatchError` at `$.where[0].op`   | 400, the message lists the 20 operators                             | 200, empty                                      |
| `points eq "ten"`        | 422 `TypeMismatchError` at `$.where[0].values` | 400 `where.0: eq of points takes 1 values of type number`           | 200, empty                                      |
| `points gt "5"`          | 422                                            | 400                                                                 | 200, the 5 customers with 50 to 90 points       |
| `points between [10]`    | 422 `TypeMismatchError` at `$.where[0].values` | 400 `where.0: between of points takes 2 values of type number`      | 200, 24 customers                               |
| `points in []`           | 422                                            | 400 `where.0: in of points takes one or more values of type number` | 200, empty                                      |
| `{ "where": "points" }`  | 422 `leyyo.core.ValidationError`, `$.where`    | 400 `where must be an array`                                        | the same 400                                    |

On Leyyo these checks are `httpListFilter.apply`, with nothing written. On NestJS the lists
of names, operators and directions are class-validator (`@IsIn`); which
operator a type takes and how many values of which type is `FilterCheckService`, 33 lines by
hand, and its messages are the row's own. A Leyyo filter error has one form since
`@leyyo/common-http` 2.0.88: a 422 with an item at `$.where[0].op`, from the input check and from
the filter alike; up to 2.0.87 the filter answered 400 with `where.0.op`.

### Injection-shaped input (nvl-t392)

No row runs caller text as code or as SQL. The memory rows differ in how a name is looked up:
Leyyo's helper asks `Object.hasOwn` of the field map and the NestJS DTO compares with a list, so
`__proto__`, `constructor` and `toString` are no fields (422 on Leyyo, 400 on NestJS); the first-written row reads them
from the record and finds nobody. `nestjs-paginate` binds values as parameters
(`filter.givenName=$in:Ada,Bora') OR ('1'='1` finds Ada), ignores a sort column that is not
listed, and fails on one name:

```text
GET /customers?filter.__proto__=x   500 {"statusCode":500,"message":"Internal server error"}
ERROR [ExceptionsHandler] TypeError: (filter[column] || []) is not iterable
    at parseFilter (.../node_modules/nestjs-paginate/lib/filter.js:440:54)
```

### The total (nvl-t395)

On the memory rows the total is the length of the filtered list, counted before the page is cut;
it stays the same beyond the last page. Neither helper measures what it costs on a database.
`nestjs-paginate` shows the usual price: two statements per list,

```text
query: SELECT ... FROM "customers" "__root" WHERE ... ORDER BY "__root"."id" ASC LIMIT 2
query: SELECT COUNT(1) AS "cnt" FROM "customers" "__root" WHERE ...
```

`HttpList.of(items, { more })` is Leyyo's form for a list that does not count its records, and
`nestjs-paginate` has a cursor mode; neither was run.

### The documents (nvl-t398 to nvl-t400)

The Leyyo document, the `limit` of both routes, since `@leyyo/common-http` 2.0.89:

```json
{
  "name": "limit",
  "in": "query",
  "required": false,
  "schema": { "type": "integer", "minimum": 1, "maximum": 100, "default": 20 }
}
```

Up to 2.0.88 it said `"required": true` with no `default`, and named the range pipe in
`x-leyyo`: a client generated from it had to send both parameters. Now the route and the document
agree on the missing value (20); `limit=101` is still answered with 100, and nothing in the
document says so any more. The NestJS document says `"required": false` and
`{ "minimum": 1, "maximum": 100, "default": 20, "type": "integer" }`, and the route does exactly
that, `limit=101` included (400); each of the four facts is written twice there, once as a validator and once in
`@ApiPropertyOptional({ ... })`, and nothing compares the two.

The filter body in the Leyyo document is the shape of `HttpFilterRequest`:

```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string", "minLength": 1 },
    "op": { "type": "string", "minLength": 1 },
    "values": { "type": "array", "items": {} }
  },
  "required": ["name", "op"]
}
```

Since `@leyyo/common-http` 2.0.68 an item of `where` is `oneOf` that condition and a group,
`leyyo.http.HttpFilterGroup` (up to 2.0.67 the items were the `$ref` of the condition alone;
`minItems` since 2.0.69):

```json
{
  "type": "object",
  "properties": {
    "or": {
      "type": "array",
      "items": { "$ref": "#/components/schemas/leyyo.http.HttpFilterCondition" },
      "minItems": 2
    }
  },
  "required": ["or"]
}
```

The route of the sample takes it without a changed line (nvl-t400): `{ "where": [{ "or": [city is
Berlin, points from 200] }] }` answers the nine customers of the two conditions, and with
`isMember` next to the group the four members among them. A wrong operator in a group is a 400
with its place (`where.0.or.1.op`); a group of one condition and a group in a group are a 422
`leyyo.core.ValidationError`. That a group needs two conditions is in the document since
`@leyyo/common-http` 2.0.69 (`minItems: 2` on `or`); on 2.0.68 it was not, and a group of one was
a 400 (`params: { field: "where.0.or", count: 1 }`). The NestJS rows were written for conditions only and answer the group
as a wrong condition, with a 400; an OR there would be more lines of the DTO and of the service,
which were not written.

Since `@leyyo/common-http` 2.0.94 the contract names the allowed fields with the types of their
values (`httpListFilter.requestOf`), and the document lists them, the operators of those types and
`asc` / `desc` as enums. Since `@leyyo/common-http` 2.0.100 the controller writes them no more:
`apply` without fields reads each field of the request by its dotted name (common-t2285); up to
2.0.99 it was given the same names with their readers, so a name was written twice, as on the
NestJS row (the constants and the service). The values are
read as text and refused by `apply`, so a refusal is the same `ChoiceMismatchError` as before.
The example of the body is one the route takes since `@leyyo/common-http` 2.0.98 and
`@leyyo/doc-openapi` 2.0.47 (`httpListFilter.exampleOf`: a condition on the first field with an
operator of its type, and a sort by it); before, it took the names and operators from the enums
but paired them at random, and the route answered it with a 422. Up to 2.0.93 the names were only in the controller's
map and the contract's JSDoc, and the example had random texts. The NestJS document has
`"enum": ["givenName", "address.city", ...]` for `name`, the 20 operators for `op` and
`["asc", "desc"]` for `direction`, because the row passes the same constants to `@IsIn` and to
`@ApiProperty({ enum })`. It says `requestBody.required: true` for a body the route does not
need, and its 400 has no schema. What the Leyyo document has and the NestJS one has not: the
schema of both error answers, and the answer envelope without a decorator written for it.

On `@leyyo/common-http` 2.0.71 (not on 2.0.69) that envelope has a third, optional property in the document,
`actions` (`{ "type": "array", "items": { "type": "string", "minLength": 1 } }`): what the caller
may do with the list itself, `['create']`, which a route fills with the third argument of
`HttpList.of` when the call asks for it with `actions=true`. The route of the sample does not
fill it: its answer has `items` and `pagination` only, with `actions=true` in the query too, and
the document has no `actions` parameter. The values it may hold are any texts in the document,
like the filter's names. The NestJS envelope describes what its route answers and nothing more.

## What is checked, and what happens when it is forgotten

| Step                                      | Leyyo                                                                                                 | NestJS                                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| The range of the window                   | in `PageQuery`; nothing to write                                                                      | `@IsInt`, `@Min`, `@Max`, `@Type` per parameter; without `@Min` and `@Max` the slice runs with any number (nvl-t383) |
| The window the answer reports             | `httpListFilter.page` writes what it used                                                             | written by hand                                                                                                      |
| The allowed fields                        | the third argument of `httpListFilter.apply`: a call without it does not compile (read from its type) | `@IsIn(names)` on two DTOs; with `@IsString()` any stored field is filtered and sorted by (nvl-t389, nvl-t393)       |
| Operator and values against the type      | in `httpListFilter`                                                                                   | a service by hand; without it a number is compared as text (nvl-t390, nvl-t391)                                      |
| Hidden fields in the answer               | `@Output` drops them and logs a warning                                                               | a mapping by hand; a spread of the record would send them (not run here; `../rules`, nvl-t127)                       |
| The document of the window and the filter | from the classes; wrong about `required` up to `@leyyo/common-http` 2.0.88 (nvl-t399)                 | a second decorator per field; a forgotten one is missing from the document (`../crud`, nvl-t352)                     |
| A field listed by mistake                 | filterable; nothing warns                                                                             | filterable; nothing warns                                                                                            |

`nestjs-paginate` checks the allow-lists of its config and, by default, ignores what is not in
them; one option turns the filters into 400s, none the sort.

## Where NestJS is ahead or equal

- **Equal: the result.** The hand-written NestJS row finds the same customers for the same
  filters and refuses the same fields, operators, values and sorts as Leyyo (nvl-t387 to
  nvl-t394).
- **Equal (was ahead up to `@leyyo/common-http` 2.0.87): the message of a refused field.**
  `where.0.name must be one of the following values: givenName, address.city, ...` names what is
  allowed, and since 2.0.88 so does Leyyo's `Expected one of givenName, address.city, ... at
$.where[0].name (field of the list)`, with the list in `params.allowed` too; before, Leyyo
  answered `"message": "Bad Request"` with `params: { field, value }` and no list (nvl-t388). The
  operator and value messages of the NestJS row (`points takes no starts`) are the row's own text.
- **Equal (was ahead up to `@leyyo/common-http` 2.0.88): the document of the paging parameters.**
  Optional with their defaults, as the route behaves, on both sides; before 2.0.89 the Leyyo
  document marked `limit` and `offset` required and had no default (nvl-t398, nvl-t399).
- **Equal since 2026-12-26 (was ahead): the enums of the filter.** Fields, operators and
  directions are enums in both documents (Leyyo since `@leyyo/common-http` 2.0.94, nvl-t400).
  Leyyo's example of the body is one its route takes since `@leyyo/doc-openapi` 2.0.47; the NestJS
  document has no example.
- **Equal (was ahead up to `@leyyo/common-http` 2.0.87): one error form.** Every refusal of the
  NestJS row is a 400 with `message`; every refusal of Leyyo's is a 422 with an item at its path
  (`$.where[0].op`), for the shape and for the filter alike; up to 2.0.87 the filter answered 400
  with `where.0.op` (nvl-t391).
- **Equal: what is no parameter.** `?city=Berlin` on the plain list and `limit` in the filter
  body are dropped on both sides and the whole list is answered (nvl-t386); Leyyo logs the first.
- **A different design, each said aloud:** NestJS refuses a window outside the range, Leyyo
  corrects it and reports it (nvl-t383).
- **Community row.** `nestjs-paginate` 16.0.2 runs on NestJS 12 and gives paging, sort, search,
  filters with an allow-list per column and operator, page links and the document of all of it
  from one config, in 117 lines against Leyyo's 96, and it runs the filter in the database, which
  `httpListFilter` (a filter over an array) does not. With `throwOnInvalidFilter` it refuses
  unknown and not allowed filters by name (nvl-t388 to nvl-t390).

## Where Leyyo is weaker than expected

1. Fixed in `@leyyo/common-http` 2.0.89: the document has `limit` and `offset` optional with
   their defaults; up to 2.0.88 it marked them `required: true` with no default while the route
   answered without them (nvl-t398, nvl-t399).
2. The document's `maximum: 100` is not what the route refuses: `limit=101` is answered with 100.
   Up to 2.0.88 the `pipes` of the `x-leyyo` extension hinted at it; since 2.0.89 they are no
   longer in the document, so nothing there says it (nvl-t398, nvl-t399).
3. Fixed in part in `@leyyo/common-http` 2.0.94: the filter's `name`, `op` and `direction` are
   enums in the document when the contract declares its filter with `httpListFilter.requestOf`;
   up to 2.0.93 they were plain texts and the allowed fields were in it nowhere. The example of
   the body is one the route takes since `@leyyo/common-http` 2.0.98 and `@leyyo/doc-openapi`
   2.0.47. The field names are written once, in the contract, since `@leyyo/common-http` 2.0.100;
   up to 2.0.99 the controller gave them again with their readers (nvl-t400, nvl-t401).
4. Fixed in `@leyyo/common-http` 2.0.88: a refused filter names the allowed fields, operators or
   directions; up to 2.0.87 it said `"message": "Bad Request"` with no list (nvl-t388,
   nvl-t390).
5. Fixed in `@leyyo/common-http` 2.0.88: one status and one path notation for a bad filter, 422
   `$.where[0].op`, as `@leyyo/entity` answers its filter errors; up to 2.0.87 the filter itself
   answered 400 `where.0.op` (nvl-t391).
6. `limit` and `offset` sent in the body of the filter are ignored without the warning that an
   unknown field gets (nvl-t386).
7. A handler that returns its stored records, as the playbook application does, logs
   `undeclared output fields were dropped` on every request (nvl-t382).
8. The README of `@leyyo/common-http` does not describe `HttpFilterRequest` and `httpListFilter`.
9. Fixed in `@leyyo/common-http` 2.0.69: the document says that a group needs two conditions
   (`minItems: 2`), and a group of one is a 422 like every body the document refuses (nvl-t400);
   on 2.0.68 it had no `minItems` and a group of one was a 400. The README of 2.0.69 describes
   the group (two conditions at least, no group in a group); on 2.0.68 the changelog line was
   the only text about it.

## Where Leyyo is ahead

- The list is 4 files and 91 lines against 15 files and 337 (104 up to `@leyyo/common-http` 2.0.99); the 118 lines that filter, sort,
  page and check are not written (nvl-t401).
- The three things the first-written NestJS row leaves out cannot be left out: the range is in
  `PageQuery`, the field map is an argument of the helper, the check per type is inside it
  (nvl-t383, nvl-t389 to nvl-t391).
- Nothing is silent: a corrected window is reported, a refused filter is a 422 with every refusal of the body, a dropped
  parameter is a log line. `nestjs-paginate` with its defaults ignores a filter it does not allow
  and answers the whole list (nvl-t388, nvl-t389), and answers a negative limit with all records
  (nvl-t383).
- `Link` headers of the neighbour pages on the plain list (nvl-t382); the schema of the error
  answers and of the envelope in the document without a decorator (nvl-t400); a cap on the size
  of the filter: at most 100 conditions, 10 orders and 1000 values per condition since `@leyyo/common-http` 2.0.90, also in
  the document (`maxItems`), where NestJS runs 1500 and only the body limit of Express stops one of
  20 000 (nvl-t397).
- Since `@leyyo/common-http` 2.0.68 the filter takes groups of conditions joined with OR, in the
  route and in the document, after an update of the package and no change of the sample
  (nvl-t400); the hand-written NestJS rows have no OR, and the `$or` of `nestjs-paginate` 16.0.2,
  though its document lists it among the operations of every column, is not parsed: its
  `parseFilterToken` stops at `$or`, so `filter.points=$or:$gte:200` is an `$eq` with the value
  `$or:$gte:200` and the list is empty, with a 200 and no error, also with
  `throwOnInvalidFilter` (nvl-t1129).

## A list of an entity (nvl-t1134)

The same 25 customers as an entity of `@leyyo/entity` on PostgreSQL (`ly-postgres`, schema
`nvl_list_leyyo`), started from `leyyo/src/entity.main.ts`: `@Filterable` and `@Sortable` on the
fields of the list, `EntityApi(ListedCustomer, { routes: ['filter', 'list'] })` and
`EntityController` of `@leyyo/entity-http` for `GET /customers` and `POST /customers/filter`, the
store `PostgresRecordStore`, the 25 records written at the start (`ids: 'given'`, so they keep
`customer-01` to `customer-25`). The filter, the sort and the count run in the database.

- Every filter of nvl-t387, the sort with a window, and the OR group of nvl-t1129 find the same
  customers and the same total as the hand-written Leyyo row.
- `passwordHash` and `internalNote` (not fields of the entity), `email` (a field without
  `@Filterable`) and an unknown name are 422 `leyyo.entity.FilterFieldError`, as the
  hand-written row refuses them with 422.
- The answer carries the entity's own fields besides the customer: `createdAt`, `createdBy`,
  `updatedAt`, `updatedBy`, `_revision`.
- Code: the entity, its embed, the repository with the seed, the API, the controller and the
  store, 6 files and 78 lines (`leyyo/src/entity/`, the seed 21 of them); no DTO of the answer and no field map of the filter, as
  both are read from the entity.

## Not measured

- **The entity row against `nestjs-paginate` on PostgreSQL**, and what either costs on a large
  table: nvl-t1134 holds the entity row to the hand-written Leyyo row only.
- `@dataui/crud` and `@nestjsx/crud` with their query features (see `../rules`).
- `nestjs-paginate` on PostgreSQL or MySQL, its cursor mode, its `filter=` expressions beyond one
  refusal seen by hand (`filter=passwordHash=$sw:a` is a 400 also without the option), relations.
- `nestjs-paginate` with `select` in its config: with it the embedded `address` was missing from
  every answer on TypeORM 1.1.4 and sql.js (seen while writing the row, no scenario); the row
  hides the two columns with `select: false` instead.
- `filter.isMember=true` on `nestjs-paginate` finds nobody on SQLite, where a boolean is stored
  as 1 (seen by hand); the scenarios send `1` and `0`.
- The CLI plugin of `@nestjs/swagger` (see `../crud`, nvl-t352): it would write the plain
  `@ApiProperty()` lines, not the enums, the ranges or the envelope.
- The Leyyo document with `@Example`, `@Summary` or a subclass of `HttpFilterRequest` that types
  `name` as a literal; whether `@Throws` left out removes the 400 from the document.
- That a call of `httpListFilter.apply` without its field map does not compile: read from its
  type, not run.
- An OR on the hand-written NestJS rows: they have none.
- `more` instead of `total`, and what a total costs on a real table.
- The Express and Fastify providers of Leyyo, NestJS's Fastify adapter.
- Timings of any kind.
