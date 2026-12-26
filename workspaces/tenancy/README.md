# Multi-tenancy

Two bike shops of Velo, `north` and `south`, live in one application and one store. The topic
measures the mistakes that let the data of one shop reach the other, each written on Leyyo and
twice on NestJS 12, and each asserted on the built processes (nvl-22):

1. a read added later whose author forgot the tenant condition,
2. a cache key built without the tenant,
3. a write whose body names the other shop,
4. a job that runs outside a request, and a request that names no shop.

```sh
npm test -w @leyyo/nest-vs-leyyo-tenancy
```

It needs no container.

Tested (2026-12-03): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/cache-manager` 12.0.5 on cache-manager 7.2.9, `@mikro-orm/core`,
`@mikro-orm/sqlite` and `@mikro-orm/decorators` 7.2.13 with `@mikro-orm/nestjs` 7.1.0 on
better-sqlite3 13.2.0; `@leyyo/core` 2.0.159, `@leyyo/entity` 2.0.63, `@leyyo/cache` 2.0.29,
`@leyyo/cache-aside` 2.0.20, `@leyyo/server` 2.0.68 on `@leyyo/server-node` 2.0.22.

## The rows

| Row                     | Where the tenant condition lives                                                                                                                                                          | Store                                                           | Entry point               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------- |
| Leyyo                   | `@Entity(..., { isolation: ['tenant'] })`; the repositories read the tenant from the call's context (`entityContext.use`), `@Cacheable` from `context`                                    | the memory entity store and the memory cache (see below)        | `leyyo/src/main.ts`       |
| NestJS, hand-written    | every repository method passes `tenant: this.tenant.id` to its query; the tenant is in an `AsyncLocalStorage`, as the "Async Local Storage" recipe of the NestJS documentation sets it up | MikroORM on SQLite in memory; the memory store of `CacheModule` | `nest/src/main.ts`        |
| NestJS, MikroORM filter | the community row: `@Filter({ name: 'tenant', cond, default: true })` on the entity; a global interceptor gives the filter its parameter per request (`em.setFilterParams`)               | the same                                                        | `nest/src/filter.main.ts` |

On every row the tenant of a call is its `Tenant-Id` header, read by the simplest thing each side
offers (a Leyyo enricher, a NestJS middleware, a NestJS interceptor). It stands in for the claim
of a verified token; no row authenticates anybody, so a caller may name any shop. What is
measured is what happens after the tenant is known, not who may claim it.

Each application has the same routes: `/bikes` (list, read by id, add) is the code written with
care, `/later/*` holds the methods "added later", each written by someone who did not think of
the shop: a list (`/later/sale`), a read by id (`/later/labels/:id`), an import that takes the
body as it came (`/later/imports`) and a cached price list (`/later/quick-prices`, next to the
careful `/later/prices`). Each start seeds both shops and runs two jobs outside any request.

The Leyyo stores are the in-process ones of the packages' testing entries
(`MemoryRecordStore` of `@leyyo/record/testing`, `CacheMemory` of `@leyyo/cache/testing`): every
other entity store of Leyyo needs a database server, and `@leyyo/entity` has no SQLite adapter
(`@leyyo/sql-sqlite` exists, an entity store on it does not). The isolation, the keys and the
record cache are the code of `@leyyo/entity` itself; the memory store only keeps the records.
The NestJS rows run on a real SQL engine in the process.

## Results: does the data of north reach south?

| Mistake                                                         | Leyyo                                                                                        | NestJS, hand-written                                                                                   | NestJS, MikroORM filter                                                                   |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| None: the careful list and read by id                           | no; the other shop's id is 404 `leyyo.entity.RecordNotFoundError` (nvl-t242)                 | no; 404 `Not Found` (nvl-t243)                                                                         | no; 404 `Not Found` (nvl-t244)                                                            |
| 1. A list and a read by id added later, no tenant step          | no: there is no step to forget; south gets its own list and a 204 for north's id (nvl-t245)  | **yes**: 200 with north's bike in the list and `North Gravel: 1200` by id; no log line (nvl-t246)      | no: the filter of the entity applies; south gets its own list and an empty 200 (nvl-t247) |
| 2. A cached answer keyed with the tenant                        | no (`context: [shopCtx.tokens.tenantId]`, nvl-t248)                                          | no (`trackBy` adds the tenant, nvl-t250)                                                               | the same interceptor as the hand-written row                                              |
| 2. A cached answer added later, keyed without it                | **yes**: south, and a caller with no shop, get north's price list, 200 (nvl-t249)            | **yes**: the same, 200 (nvl-t251)                                                                      | **yes**: the filter does not reach the cache (nvl-t252)                                   |
| 3. `tenant` of south in the body of a DTO route                 | no: dropped, the bike lands in north; a `warn` line names the dropped key (nvl-t253)         | no: `whitelist: true` drops it, the bike lands in north; no log line (nvl-t254)                        | no: the same pipe (nvl-t255)                                                              |
| 3. `tenant` of south in a body the handler passes on as it came | no: 201, the bike lands in north, the forged value is replaced without a log line (nvl-t253) | **yes**: 201, the bike lands in south and south lists it (nvl-t254)                                    | **yes**: 201, the bike lands in south; a filter covers no insert (nvl-t255)               |
| 4. A job outside a request that names no shop                   | refused: `IsolationMissingError`, `velo.shop.Bike needs the tenant of the caller` (nvl-t256) | what the team wrote for a missing tenant: here `UnauthorizedException: No tenant` (nvl-t257)           | refused by the ORM: `Error: No arguments provided for filter 'tenant'` (nvl-t258)         |
| 4. The same job inside a named shop                             | `entityContext.runIn({ tenant: 'north' }, ...)` reads north (nvl-t256)                       | `als.run({ tenantId: 'north' }, ...)` reads north (nvl-t257)                                           | `em.setFilterParams('tenant', { tenant: 'north' })` reads north (nvl-t258)                |
| A request that names no shop                                    | 403 `leyyo.entity.IsolationMissingError` on every read, the later ones too (nvl-t259)        | 401 `No tenant` where the method asks; **200 with the bikes of both shops** where it forgot (nvl-t260) | 200 with an empty list, 404 by id: nothing crosses, nothing is refused (nvl-t261)         |

Read by row:

- **Leyyo.** The isolation is declared in one place, on the entity, and every read and write of the
  repository takes it from the context, so the reads and the write added later could not cross.
  A call or a job without a tenant fails closed with one named error. The cache of
  `@leyyo/cache-aside` is a different matter: `@Cacheable` knows nothing of the entity's
  isolation, and a cached method without `context` hands north's answer to south (nvl-t249).
- **NestJS, hand-written.** Safe exactly where the developer remembered: three conditions in the
  repository, one custom cache interceptor. Each of the four methods added later crossed, each
  with a 200 or a 201 and without a log line (nvl-t246, nvl-t251, nvl-t254, nvl-t260).
- **NestJS, MikroORM filter.** As safe as Leyyo for reads and for a job without a tenant; not for
  inserts (the handler sets the tenant by hand, and the import that did not wrote into the other
  shop) and not for the cache.

## What each row wrote to be safe, and what a new method must repeat

Lines without blanks and comments.

| Row                     | Written for all                                                                                                                                                                                    | A new read                                                            | A new insert                                                            | A new cached method                                                                                  | A new job outside a request                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Leyyo                   | 21 lines in 4 files: `shop-ctx.ts` (8), `tenant.enricher.ts` (9), `entityContext.use` and `pipeline.use` with their imports in `main.ts` (4), and the option `isolation: ['tenant']` on the entity | nothing                                                               | nothing                                                                 | `context: [shopCtx.tokens.tenantId]`, else it crosses (nvl-t249)                                     | `entityContext.runIn`, else it is refused (nvl-t256)                 |
| NestJS, hand-written    | 48 lines in 4 files: `als.module.ts` (10), `tenant.context.ts` (14), the middleware in `shop.module.ts` (14), `tenant-cache.interceptor.ts` (10)                                                   | `tenant: this.tenant.id` in its condition, else it crosses (nvl-t246) | `tenant: this.tenant.id`, else the body decides (nvl-t254)              | `@UseInterceptors(TenantCacheInterceptor)` instead of `CacheInterceptor`, else it crosses (nvl-t251) | `als.run`, else what `TenantContext` does without a store (nvl-t257) |
| NestJS, MikroORM filter | 33 lines in 4 files: `@Filter` on the entity (5), `tenant-filter.interceptor.ts` (17), its `APP_INTERCEPTOR` provider (1), and the cache interceptor of the hand-written row (10)                  | nothing                                                               | the tenant by hand (2 lines in `add`), else the body decides (nvl-t255) | the same interceptor, else it crosses (nvl-t252)                                                     | `em.setFilterParams`, else it is refused (nvl-t258)                  |

The whole applications: Leyyo 229 lines in 12 files (242 in 13 until `PORT` took the place of the config file `prj.config.ts`, `@leyyo/server` 2.0.112); NestJS hand-written 259 lines in 11 files;
NestJS with the filter 212 lines in 8 files of its own, plus the DTO and the cache interceptor it
shares with the hand-written row (19 lines).

## Messages

Leyyo, a read without a tenant (nvl-t259), status 403:

```json
{
  "name": "leyyo.entity.IsolationMissingError",
  "message": "velo.shop.Bike needs the tenant of the caller",
  "params": { "entity": "velo.shop.Bike", "isolation": "tenant" },
  "status": 403
}
```

Leyyo, the forged tenant in a DTO body (nvl-t253), a `warn` line of `leyyo.core.Dto`:

```text
"message":"undeclared input fields were dropped","fields":{"type":"velo.shop.NewBike","keys":["tenant"],"fix":"Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict()."}
```

NestJS with the filter, a job that set no parameter (nvl-t258):

```text
Error: No arguments provided for filter 'tenant'
```

NestJS with the filter, the import without a tenant in its body (nvl-t255), a 500 and in the log:

```text
ValidationError: Value for Bike.tenant is required, 'undefined' found
```

## Where NestJS is ahead or equal

- **The cache is equal, and equally unsafe.** A cached method written without the tenant step
  serves north's answer to south on all three rows (nvl-t249, nvl-t251, nvl-t252). Leyyo's
  `@Cacheable` does not know that the method under it reads an isolated entity, and nothing warns.
  The safe form costs one option on Leyyo and one 10-line interceptor on NestJS.
- **The MikroORM filter equals Leyyo on reads and on jobs**: a read added later gets the
  condition without a step (nvl-t247), and a job that set no parameter is refused by name
  (nvl-t258). It is a community package, but one the NestJS documentation has a recipe for.
- **MikroORM's types stop `undefined` in a condition at compile time.** The first form of the
  hand-written row, `em.find(Bike, { tenant: this.tenant.id })` with `id: string | undefined`, did
  not build (`TS2345: Argument of type '{ tenant: string | undefined; }' is not assignable to
parameter of type 'FilterQuery<Bike>'`), so the team has to decide what a missing tenant is
  before the code runs. Leyyo's reader (`() => shopCtx.tenantId`, `string | undefined`) is taken as
  it is and the decision is made at run time by the framework.
- **The forged tenant in a DTO is equal**: both drop it (nvl-t253, nvl-t254). Leyyo logs a
  warning, NestJS's pipe is silent; `forbidNonWhitelisted: true` would refuse it with a 400, which
  the shared setup of this repository does not turn on.
- **A request without a tenant on the filter row answers an empty 200** (nvl-t261): nothing
  crosses, so it is as safe as Leyyo's 403, though it tells the caller nothing.
- **The NestJS rows ran on a real database engine**; the Leyyo row on the memory store of the
  package's testing entry, since no Leyyo entity store runs without a server.

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1024, by the session that works the nvl items):

- **No compile-time check of the tenant.** MikroORM's types stop `{ tenant: string | undefined }`
  because the hand-written row writes the condition at every query, so each one has to decide what
  a missing tenant is. On Leyyo no query names the tenant: the isolation reads it once, from the
  reader (`() => shopCtx.tenantId`), for every read, write and job, and an `undefined` is refused
  there, 403 for a call and an error by name for a job (nvl-t258). There is no call site left for
  tsc to check, and a reader typed `() => string` would only move the same decision into the
  reader, where a job or a public route has no tenant to give.

## Findings against Leyyo

- `@Cacheable` without `context` crosses tenants, 200, no log line (nvl-t249). The README of
  `@leyyo/cache-aside` shows the safe form with `context: [tenant.tokens.id]`; no Leyyo package
  exports a `tenant`, it is the application's own rule set (`defineAslRules`), which the example
  does not say.
- A forged `tenant` in an untyped body is replaced by the caller's without a log line and without
  a refusal (nvl-t253): safe, but a client that sent the wrong shop is not told.
- `repo.insert(input)` with a DTO instance does not compile (`TS2345: Argument of type
'NewBikeDto' is not assignable to parameter of type 'Partial<Bike & EntityDocument>'. Index
signature for type 'string' is missing in type 'NewBikeDto'`), and `{ ...input }` fails the
  repository's lint (`@typescript-eslint/no-misused-spread`); the handler names the three fields.
- Seen while writing, not asserted: an insert without an `id` into a repository with
  `ids: 'given'` answers 422 `leyyo.entity.UnknownFieldError`, `velo.shop.Bike has no fields id`,
  which reads as if `id` were not allowed.

## Not measured

- Updates and deletes by the id of the other shop, and a change of `tenant` in an update.
- Who may claim a tenant: no row authenticates; the header is a stand-in on all of them.
- A database server: Leyyo's isolation on PostgreSQL, Couchbase or another entity store, and
  `repo.across` (the explicit, permission-checked read across isolations).
- Leyyo's record cache beyond nvl-t242 (south asks for north's id after north read it through the
  cache and gets a 404); its keys were not inspected.
- The hand-written row with a cast instead of a throw in `TenantContext`
  (`this.als.getStore()?.tenantId as string`, the form closest to the recipe): run by hand before
  the lint refused the cast, a request and a job without a tenant then answered 200 with an empty
  list (MikroORM reads `undefined` as `null` unless `ignoreUndefinedInQuery` is on). It is not in
  the suite.
- A request-scoped provider instead of the `AsyncLocalStorage`, `nestjs-cls`, a Prisma client
  extension, PostgreSQL row level security, and MikroORM's query builder or raw SQL under the
  filter.
- An event handler: the job of the start stands for all work outside a request.
