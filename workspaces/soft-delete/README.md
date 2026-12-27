# Soft delete and restore

A bike of the Velo web shop is deleted, read, listed, filtered, joined, restored, deleted twice
and deleted for good, on NestJS 12 and on Leyyo, in a real PostgreSQL (nvl-54). For each step:
what the framework or its ORM does by itself, what a team writes, and what shows or changes a
deleted row when a step is forgotten. Every row of the tables is an application built with its own
compiler settings and started from `dist/` as a process of its own; the suite asserts what the
process answered and what PostgreSQL holds afterwards.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... \
  SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-soft-delete
```

It needs the container `ly-postgres` of the leyyo catalog; without `SQL_POSTGRES_HOST` every test
is skipped. The suite creates the schemas `nvl_soft_delete_leyyo` and `nvl_soft_delete_nest`,
each application makes its own tables in its schema at its start, and the suite drops both
schemas at its end; it touches nothing else of the database. No credential is in the repository.

## On the versions of 2026-12-24: no restore, no trash list

Since `@leyyo/entity` 2.0.136 the entity layer keeps no trash of its own (prd.11.5: a product
that keeps deleted records does it): `repo.recover`, `repo.listTrash` and the route names
`'trash'` and `'recover'` of `EntityApi` are gone, and a soft-deleted record is purged after 5
minutes. The sample lost its two route names and the entry point `staff.main.ts` with its
security provider. What the suite asserts now on Leyyo:

| Step                                 | Leyyo on `@leyyo/entity` 2.0.138, `@leyyo/entity-http` 2.0.74               | Test     |
| ------------------------------------ | --------------------------------------------------------------------------- | -------- |
| restore                              | `POST /bikes/:id/recover` 404; the bike stays deleted                       | nvl-t627 |
| restoring a live bike / a missing id | no route; the delete of a missing id is 404                                 | nvl-t629 |
| restoring into a taken SKU           | cannot be asked (nvl-t631 removed); the SKU of a deleted bike is still free | nvl-t630 |
| listing the deleted bikes            | `GET /bikes/trash` 404; a filter on `_trashId` 422                          | nvl-t632 |
| who deleted, and when                | not served; the NestJS rows as below                                        | nvl-t633 |
| tables of the schema step            | `bikes` only (`outbox` and `trashes` before)                                | nvl-t641 |
| code of the Leyyo row                | 19 files, 194 lines                                                         | nvl-t639 |

The sections below keep the measurements of 2026-12-04 to 2026-12-23, when Leyyo had the trash;
the findings at the end are those of today.

Tested (2026-12-04, macOS, UTC+3): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
`@nestjs/mapped-types` 12.0.1, class-validator 0.15.1, `@dataui/crud` and `@dataui/crud-typeorm`
5.3.4; `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22,
`@leyyo/common-http` 2.0.67, `@leyyo/entity` 2.0.73, `@leyyo/entity-http` 2.0.46,
`@leyyo/entity-postgres` 2.0.28 on `@leyyo/entity-sql` 2.0.26, `@leyyo/sql` 2.0.37 with
`@leyyo/sql-postgres` 2.0.31, `@leyyo/security` 2.0.31.
Re-run (2026-12-07) after the record stores moved out of `@leyyo/entity`: `@leyyo/record-postgres` 0.1.0
on `@leyyo/record-sql` 0.1.0 in place of `@leyyo/entity-postgres` and `@leyyo/entity-sql`,
`@leyyo/entity` 2.0.75; every test passed as before.

## The rows

| Row                    | What it is                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                  | `@Entity` classes in the record store on PostgreSQL (`@leyyo/record-postgres`: one table per collection, `key`, `value jsonb`, `cas`), served by the standard routes of `@leyyo/entity-http`. An entity has a trash by default.   |
| NestJS                 | `@nestjs/typeorm` as the "Database" page sets it up, a `@DeleteDateColumn` on the entity as TypeORM documents it, and a service and a controller written by hand around `softDelete`, `restore` and `find({ withDeleted })`.      |
| NestJS, `@dataui/crud` | the community row: the routes of `@dataui/crud` over `TypeOrmCrudService` of `@dataui/crud-typeorm` with `query: { softDelete: true }`, on the same entity and table. The last release of the package is 5.3.4 of April 2024.     |
| NestJS, partial index  | the NestJS row after the migration a team would write for the unique SKU: the unique constraint replaced by a unique index `WHERE deleted_at IS NULL` (in the entity: `@Index(['sku'], { unique: true, where: ... })`). One test. |

Leyyo's SQL path without the entity layer has no soft delete: `@leyyo/sql` runs the statements a
team writes, and the READMEs of orm-mono (`@leyyo/orm-typeorm`, `-prisma`, ...) name none of their
own. With `@leyyo/sql` alone a team writes the `deleted_at` column and its `IS NULL` into every
statement, as with any SQL client; on `@leyyo/orm-typeorm` it is TypeORM's soft delete, the NestJS
row below. The Leyyo row is therefore the entity layer, which stores records as JSON documents in
PostgreSQL, not as typed columns.

Both sides name the caller with a `User-Id` header, a stand-in for the subject of a token.

The Leyyo application has a second entry point, `staff.main.ts`: the same application with a
security provider in which the caller `staff` holds the permission `velo.shop.Bike:trash`. The
suite starts it next to the Leyyo row, on the same schema, to read the trash list (nvl-t632,
nvl-t633); every other step runs on the row without a security provider.

## Delete, read, list, restore

| Step                                           | Leyyo                                                                                      | NestJS                                                               | NestJS, `@dataui/crud`                                       | Test     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------ | -------- |
| `DELETE /bikes/:id`                            | 204; the record stays with a `_trashId`                                                    | 200; the row stays with `deleted_at`                                 | 200; the same                                                | nvl-t622 |
| `GET /bikes/:id` afterwards                    | 404 `leyyo.entity.RecordNotFoundError`                                                     | 404 `Bike 7 not found` (the service's own `NotFoundException`)       | 404 `Bike not found`                                         | nvl-t622 |
| The list and the count                         | hidden; `pagination.total` one less                                                        | hidden; `count()` one less                                           | hidden                                                       | nvl-t623 |
| A filter by price                              | hidden (`POST /bikes/filter`)                                                              | hidden (`find({ where: { price: LessThan(...) } })`)                 | hidden (`?filter=price\|\|$lt\|\|500`)                       | nvl-t624 |
| The rentals of the bike (a relation)           | the bike is named `{ id, name: '?{id}' }`, as a gone one; no field of it leaves            | `bike: null`, with `relations: { bike: true }` and with a QB join    | not built                                                    | nvl-t625 |
| A new rental of the deleted bike               | 422 `leyyo.entity.RelationNotFoundError`                                                   | **201**: the foreign key is satisfied by the deleted row             | not built                                                    | nvl-t626 |
| Restore                                        | `POST /bikes/:id/recover` 204; read and list have it again                                 | `POST /bikes/:id/restore` 201 (the route is the team's)              | `PATCH /bikes/:id/recover` 200 with the bike                 | nvl-t627 |
| Deleting twice                                 | 404                                                                                        | **200**; `deleted_at` keeps the time of the first delete             | 404                                                          | nvl-t628 |
| Restoring a bike that is not deleted           | 404                                                                                        | **201**                                                              | **200** with the bike                                        | nvl-t629 |
| Restoring or deleting an id that never existed | 404, 404                                                                                   | **201**, **200**                                                     | 404, 404                                                     | nvl-t629 |
| Deleting for good                              | `repo.remove(id)` in a route of the team, 204; the row is gone                             | `repository.delete(id)` in a route of the team, 200; the row is gone | no route: with `softDelete`, `DELETE` is the soft one (read) | nvl-t634 |
| Deleting for good a bike that has a rental     | 204; the rental names the bike `?{id}` from then on (`onDelete` of the relation is `keep`) | 500, PostgreSQL's foreign key refuses it; the row stays              | not built                                                    | nvl-t634 |

The answers of the NestJS row to a second delete, to a restore of a live bike and to a missing id
come from the service as the "Database" page writes its `remove`:
`await this.bikes.softDelete(id)` and nothing about the result. `softDelete` and `restore` return
an `UpdateResult` whose `affected` a team can read to answer 404; that is three lines per method,
not written here. `@dataui/crud` reads the row first and answers 404 for both; its `recover` of a
bike that is not deleted answers 200 (nvl-t629).

Leyyo's 404, the same body for a deleted bike, a missing one and a restore of a live one, apart
from the id (nvl-t622, nvl-t628, nvl-t629):

```json
{
  "name": "leyyo.entity.RecordNotFoundError",
  "message": "velo.shop.Bike 01a23d2a-824c-7113-a0de-497fbaefb101 was not found",
  "params": { "entity": "velo.shop.Bike", "id": "01a23d2a-824c-7113-a0de-497fbaefb101" },
  "status": 404
}
```

The body also has `time` and `correlation`. Since `@leyyo/core` 2.0.165 it has no `services` for
a plain HTTP caller (with 2.0.163: `"services": ["nest-vs-leyyo-soft-delete-leyyo"]`); the 422 and
the 409 of this page lost the field the same way (nvl-t626, nvl-t631, nvl-t632).

## A unique value of a deleted bike

`sku` is unique: `@Unique()` on Leyyo, `@Column({ unique: true })` on NestJS.

| Step                                        | Leyyo                                                                                    | NestJS and `@dataui/crud`                                                                              | NestJS, partial index                                              | Test               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------ |
| A new bike with the SKU of a deleted one    | 201: the unique index covers live records only                                           | **500** `Internal server error`; the log has `duplicate key value violates unique constraint "UQ_..."` | 201                                                                | nvl-t630, nvl-t638 |
| A second live bike with that SKU            | not run                                                                                  | 500                                                                                                    | 500                                                                | nvl-t638           |
| Restoring the first bike, its SKU taken now | 409 `leyyo.entity.UniqueConflictError` with `params.field: 'sku'`; it stays in the trash | cannot arise: the second bike was refused                                                              | **500**; the log names `uq_bikes_sku_live`; the bike stays deleted | nvl-t631, nvl-t638 |
| The same restore once the SKU is free again | 204                                                                                      | –                                                                                                      | not run                                                            | nvl-t631           |

The index the Leyyo application made at its start (nvl-t630):

```sql
CREATE UNIQUE INDEX ux_bikes_sku ON nvl_soft_delete_leyyo.bikes
  USING btree (((value #> '{sku}'::text[]))) WHERE ((value #> '{_trashId}'::text[]) IS NULL)
```

A 500 of NestJS for a taken value becomes a 409 with an exception filter of about 30 lines, as
`../conflict` measures (nvl-t306); it is the same filter here and is not built again.

## The trash: which bikes, who, when

| Step                      | Leyyo                                                                                                                                                                                                                                                                                                                                            | NestJS                                                                                                                                  | NestJS, `@dataui/crud`                                                 | Test     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| Listing the deleted bikes | `GET /bikes/trash` (`'trash'` in the route list; on `@leyyo/entity-http` 2.0.46, 2.0.44 had none): a page of the deleted ones only, the last deleted first, with `limit`, `offset` and `fields`. It needs the permission `velo.shop.Bike:trash`: **403** `leyyo.entity.TrashDeniedError` without a security provider and for a caller without it | `find({ withDeleted: true, where: { deletedAt: Not(IsNull()) } })`, 7 lines in the service and a route; open to every caller as written | `GET /bikes?include_deleted=1`: the deleted and the live ones together | nvl-t632 |
| When it was deleted       | `deletedAt` of the item of the trash list                                                                                                                                                                                                                                                                                                        | `deletedAt` of the row; read back **shifted by the machine's offset from UTC** (three hours early on this machine)                      | the same column                                                        | nvl-t633 |
| Who deleted it            | `deletedBy` of the item: `{ kind: 'http', user: { id: 'bob', name: 'bob' }, source: 'DELETE /bikes/:id' }`                                                                                                                                                                                                                                       | **no feature**: `@DeleteDateColumn` is a date                                                                                           | no feature                                                             | nvl-t633 |
| Who restored it           | `updatedBy` of the record, in every answer: the user and `POST /bikes/:id/recover`                                                                                                                                                                                                                                                               | no feature                                                                                                                              | no feature                                                             | nvl-t633 |

- **Leyyo's trash can be listed on `@leyyo/entity` 2.0.73 with `@leyyo/entity-http` 2.0.46**
  (nvl-t632). On 2.0.72 with 2.0.44, the versions measured before, `repo.trash`, `repo.recover`, `repo.findTrashId` and
  `repo.purgeTrash` existed and a list did not: the sample read the trash in SQL on the tables of
  the entity store, 16 lines of a method and a route that depended on the layout of the store.
  Now `repo.listTrash` and the route `trash` of `EntityApi` do it, and the SQL was removed from
  the sample. An item is `{ trashId, deletedAt, deletedBy, isCascaded, record }`; the answer is
  `{ items, pagination: { limit, offset, total } }`, `?fields=sku` cuts the record to its `id`
  and `sku`, a live bike is never in it and a recovered one leaves it.
- **The trash list always asks for a permission, and so for a security provider.** `listTrash`
  asks for `velo.shop.Bike:trash` with no fallback. The Leyyo row, whose routes are `@Public()`
  and which attaches no security provider (nvl-t640), answers 403
  `Listing the trash of velo.shop.Bike needs the permission velo.shop.Bike:trash` to every call.
  To serve the list a team attaches a provider whose caller holds the permission: here
  `src/staff/staff-security.ts`, 16 lines of a `PlainSecurityProvider` with one scheme over the
  `User-Id` header, and its import in the entry point. With it a call without the header and a
  caller without the permission are still 403, and `staff` gets the list; the other routes stay
  public. The NestJS route is open to whoever calls it until a guard is written. A filter on
  `_trashId` in `POST /bikes/filter` is still 422 `velo.shop.Bike cannot filter by _trashId`:
  the trash is read only through its own route.
- **TypeORM's date.** `@DeleteDateColumn()` makes a `timestamp without time zone` column on
  PostgreSQL (nvl-t633). `softDelete` lets the database write its own time, UTC in the container,
  and pg reads the value back as local time of the Node.js process, so `deletedAt` in the answer is
  off by the offset of the machine: the test asserts that the difference is
  `new Date().getTimezoneOffset()` minutes, which is 0 on a machine in UTC and -180 on this one
  (nvl-t633). `@DeleteDateColumn({ type: 'timestamptz' })` is the column a team wants; read, not
  run.
- **Who deleted, on NestJS**: a `deletedBy` column, the user from the request in the service, and
  both writes in one statement or transaction (`update(id, { deletedBy })` then `softDelete(id)`,
  or a subscriber on `beforeSoftRemove`, which by TypeORM's documentation fires for `softRemove(entity)`, not for
  `softDelete(id)`). Read, not built.

## A step forgotten

The routes of `src/later/` on both sides are written as a team would add them months later,
without a thought of deleted rows.

| What was written                                      | Leyyo                                                                          | NestJS                                                                                           | Test     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------- |
| SQL by hand on the table                              | **shows the deleted bike** (`@leyyo/sql` on `bikes` of the entity store)       | **shows the deleted bike** (`dataSource.query`)                                                  | nvl-t635 |
| A new list through the repository                     | hidden (`repo.list`)                                                           | hidden (`createQueryBuilder('bike').where(...)`)                                                 | nvl-t636 |
| A read by the unique value                            | hidden (`repo.findBy('sku', ...)`)                                             | hidden (`findOneBy({ sku })`)                                                                    | nvl-t636 |
| A sum                                                 | not built: `repo.report` adds "not trashed" by its README (read)               | hidden (`createQueryBuilder('bike').select('SUM(bike.price)')`, `getRawOne`)                     | nvl-t636 |
| A join                                                | no joins: a relation is read through the target's repository                   | hidden: `leftJoinAndSelect('rental.bike', 'bike')` answers `bike: null`                          | nvl-t625 |
| `PATCH /bikes/:id` of a deleted bike                  | 404; the record is as it was                                                   | 404, **and the deleted row has the new price**: `repository.update(id, dto)` wrote it first      | nvl-t637 |
| A bulk update with the query builder                  | no bulk update in the repository                                               | **changes the deleted row**: `createQueryBuilder().update(Bike).set(...).where(...)`             | nvl-t637 |
| A new rental of a deleted bike                        | 422                                                                            | **201**                                                                                          | nvl-t626 |
| `delete(id)` written where `softDelete(id)` was meant | another method name too: `remove` deletes for good, `trash` moves to the trash | the row is gone for good, with nothing said (read, not run as a mistake; nvl-t634 runs `delete`) | –        |

What is checked without a line written: on Leyyo every read and write of the repository, the
relations of other entities to the record, and the unique index; on TypeORM 1.1.4 every `find*`
and `count` of the repository and every `SELECT` of the query builder, joined entities included.
What is not: SQL by hand on both sides; on TypeORM also `update`, `delete` and the query
builder's `UPDATE`, the unique constraint, and a foreign key to a deleted row.

`@dataui/crud` answers 404 for the `PATCH` and leaves the row as it was (nvl-t637): it reads the
row before it writes.

## The start of the Leyyo row

Two starts failed while the row was first written (`@leyyo/entity` 2.0.63, `@leyyo/entity-http`
2.0.41); `@leyyo/entity` 2.0.72 with `@leyyo/entity-http` 2.0.44 answers both.

- **No security provider for routes that are all public** (nvl-t640). `EntityController` puts
  `@Authenticate()` on its ref routes. The sample serves none of them (`routes: [...]` of
  `EntityApi`) and its controller is `@Public()`. With `@leyyo/entity-http` 2.0.41 the start
  failed with `leyyo.security.provider.none: BikeController uses security, but no security
provider is attached`, and the row carried a provider of 16 lines that no call reached. Since
  2.0.44 the ref routes are secured only when they are served: the row attaches no security
  provider (the providers its start logs are `{"http-server":"node"}`), starts, and answers the
  create, the read, the delete and the recover of a call without credentials. The provider was
  removed from the sample. `GET /bikes/trash` is the one route of the row that needs a provider
  (see "The trash"); `staff.main.ts` attaches one for it.
- **`@Injectable()` on the repository: fixed, for the tables in `@leyyo/entity` 2.0.92 and for a
  start as production in 2.0.95** (nvl-t641). The repository registers when it is created, and the
  container creates an `@Injectable()` class at its first use. Up to 2.0.91 every start of an
  entry point that imports the repository's module failed with `leyyo.entity.no-repository:
velo.shop.Bike has no repository` (with 2.0.63 the fix named only the import that was already
  there; since 2.0.72 it named `@Injectable({ eager: true })` and creating it at import). Since
  2.0.92 the plan of the schema makes every declared repository first, so the schema task and a
  start as development worked and a start as production, which plans nothing, still stopped.
  Since 2.0.95 every start makes the declared repositories once the stores are open, before the
  entity controllers are checked. `lazy.main.ts`, whose repository is `@Injectable()` without
  `eager` and is injected by nothing, now gives:
  - the deploy step `leyyo run entity.schema` as production, on the empty schema: exit 0, the
    tables `bikes`, `outbox` and `trashes` made;
  - a start with `DEPLOY_ENV=production`, which plans no table: it starts and `GET /bikes`
    answers 200 on the tables of the task;
  - a start with `DEPLOY_ENV=development`, which plans the tables at the start: it starts and
    `GET /bikes` answers 200.

  The row carried `@Injectable({ eager: true })` on both repositories as the workaround; they are
  plain `@Injectable()` now, and the row's line counts did not change. `lazy.main.ts` stays as the
  entry that would fail again if a start stopped making the repositories.

A third start failure came first and its message was enough: `leyyo.entity.missing-mode:
velo.shop.Rental.bike: a relation or enum needs a mode`.

## What each row writes

Lines are code lines: no blank lines, no comments, as Prettier lays them out (nvl-t639). The
Leyyo entry point of nvl-t641 (`lazy.main.ts`, `lazy/`) is not counted; the entry
point with the security provider is its own line.

| Part                                       | Leyyo                                                                                                   | NestJS                                                                              | NestJS, `@dataui/crud`                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The bikes: entity, DTOs, routes            | 4 files, 41 lines (entity 17, repository 9, API 7, controller 8)                                        | 6 files, 150 lines (entity 14, DTOs 11 and 3, service 52, controller 59, module 11) | 7 files, 69 lines (the same entity and DTOs 28, controller 15, service 11, module 12, entry 3) |
| The rentals                                | 4 files, 36 lines                                                                                       | 5 files, 67 lines                                                                   | not built                                                                                      |
| The start: database, server, the caller    | 8 files, 54 lines                                                                                       | 3 files, 25 lines                                                                   | `database.ts`, 12 lines                                                                        |
| The routes added later                     | 3 files, 63 lines                                                                                       | 3 files, 102 lines                                                                  | –                                                                                              |
| **All**                                    | **20 files, 207 lines**                                                                                 | **17 files, 344 lines**                                                             | **8 files, 81 lines**, bikes only                                                              |
| The entry point that serves the trash list | 2 files, 27 lines: the security provider 16, `staff.main.ts` 11 (the lines of `main.ts` and one import) | –                                                                                   | –                                                                                              |

The routes added later were 79 lines on Leyyo, and the row 223, on `@leyyo/entity-http` 2.0.44:
16 were the trash read in SQL by hand.

The lines that are there for the soft delete, read from the sources:

| Step                         | Leyyo                                                                                                                                                                                     | NestJS                                                         | NestJS, `@dataui/crud`                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------ |
| Delete that can be undone    | 0: `'remove'` in the route list; an entity has a trash unless `softDelete: false`                                                                                                         | 9: the column 2, `remove` of the service 3, the route 4        | 3: the column 2, `query: { softDelete: true }` 1 |
| Restore                      | 0: `'recover'` in the route list                                                                                                                                                          | 7: `restore` of the service 3, the route 4                     | 0                                                |
| Hiding deleted rows in reads | 0                                                                                                                                                                                         | 0                                                              | 0                                                |
| The list of the trash        | 0: `'trash'` in the route list; and a security provider that grants `velo.shop.Bike:trash`, 16 lines and an import in the sample (on 2.0.44: 16 by hand in SQL, with no permission asked) | 11: `trash` of the service 7, the route 4; no permission asked | 0: `include_deleted=1`                           |
| Who and when                 | when: 0; who: the reader of the caller's user, 1 line of `entityContext.use` over the 17 lines of the stand-in header                                                                     | when: 0; who: not there                                        | the same                                         |
| Delete for good              | 7: the route                                                                                                                                                                              | 7: `purge` of the service 3, the route 4                       | not there                                        |
| A SKU free again on delete   | 0                                                                                                                                                                                         | the migration: 2 statements, or 1 line of `@Index` (nvl-t638)  | the same                                         |

On the same work the start is about even, 31 lines against 30: the Leyyo start keeps the caller's
user for `createdBy`, `updatedBy` and the trash (23 lines: its context field 8, its enricher 9 and
6 in `store.ts`), which the NestJS row does not keep, and the NestJS entry point calls the shared
bootstrap, whose 5 more lines (`NestFactory.create`, the `ValidationPipe`, the shutdown hooks,
`listen` and their imports) a NestJS application writes in its `main.ts` (nvl-t639).

The community row is measured on the bikes alone. On the same work, the bikes and their start
without the caller's user, Leyyo takes 69 lines (the bikes 41, the start 28 without the 3 imports
of the rentals and the routes added later) and `@dataui/crud` 86 (81 and the 5 of the shared
bootstrap); in those lines `@dataui/crud` also serves the restore and the list with the deleted
ones, which Leyyo leaves to a product. The 194 lines of Leyyo in the table above are the whole
row: the rentals and the routes added later too.

As written, the start of the Leyyo row is the larger one, 54 lines against 25: the server setup every Leyyo
sample has (9 since `@leyyo/server` 2.0.112 reads the port itself; 22 with the config class it
needed before) and the stand-in for the caller's user (17 with its context field) are the larger
parts. It was 84 lines before `@leyyo/entity-http` 2.0.44: 17 were a
security provider and its import, which the row no longer needs to start (nvl-t640).

## Where NestJS is ahead or equal

- **By design, not a gap: the deleted rows are listed and restored by what a product attaches**
  (nvl-t627, nvl-t629, nvl-t632, nvl-t633). Since `@leyyo/entity` 2.0.136 the framework keeps
  no trash and no restore (prd.11.5); a product attaches them later through the entity hooks, as
  it attaches a history. Out of the box `find({ withDeleted: true })` with `Not(IsNull())` and
  `restore` are documented API of TypeORM, and `@dataui/crud` has `include_deleted=1` and its
  recover route; Leyyo has neither and purges a soft-deleted record after 5 minutes. From
  `@leyyo/entity-http` 2.0.46 to 2.0.73 the list was equal, behind the permission
  `velo.shop.Bike:trash` and so a security provider.
- **Ahead: a permanent delete of a referenced row is refused.** PostgreSQL's foreign key stops
  `repository.delete` of a bike that has a rental (nvl-t634); the answer is an unhandled 500, and
  the data stays whole. Leyyo deletes the bike and the rental keeps a reference it names `?{id}`:
  `onDelete` of a relation is `keep` unless it is set to `mark` or `cascade`.
- **Ahead: typed columns.** The NestJS rows keep a bike in a table with a column per field and a
  real foreign key; the Leyyo entity store keeps a JSON document per record, so SQL by hand on it
  reads `value->>'sku'`.
- **Equal on the same work: the start.** 31 lines against 30; as written 54 against 25, with the
  caller's user only on the Leyyo side and the shared bootstrap on the NestJS side (nvl-t639).
- **Equal: no security provider for routes without security.** Since `@leyyo/entity-http` 2.0.44
  the Leyyo row starts without one, like the NestJS rows (nvl-t640); before, it needed one.
- **Ahead, the community row: the least code.** `@dataui/crud` serves the soft delete, the
  recover route, 404 for a second delete and for a missing id, and the list with the deleted ones
  from one option (nvl-t622, nvl-t627 to nvl-t629, nvl-t632, nvl-t637), in 81 lines for the bikes.
- **Equal: reads hide deleted rows.** By id, the list, the count, a filter, a query builder
  select and sum, a read by the unique value (nvl-t622 to nvl-t624, nvl-t636).
- **Equal: a relation does not leak the deleted row.** TypeORM answers `bike: null` with
  `relations` and with a query builder join, Leyyo `?{id}` (nvl-t625).
- **Equal: SQL by hand shows deleted rows on both sides** (nvl-t635).

## Where Leyyo is ahead

- A second delete and a delete of a missing id are 404 without a line written (nvl-t628,
  nvl-t629); the documented NestJS row answers 200.
- A write to a deleted record is refused; on TypeORM `repository.update` and the query builder's
  `UPDATE` change the deleted row (nvl-t637).
- The SKU of a deleted bike is free (nvl-t630); on TypeORM a new bike with it is a 500, before
  and after the partial index (nvl-t630, nvl-t638).
- A new rental of a deleted bike is refused (nvl-t626).
- Who deleted, through which route, and who restored were recorded up to `@leyyo/entity` 2.0.135
  (nvl-t633); since 2.0.136 no deleted record is served.
- The time of the delete does not depend on the machine's time zone (nvl-t633).

## Not measured

- **The purge of old trash.** `EntityWorker` removes trashed records once they waited
  `TrashSettings.retentionMs` (5 minutes) or the entity's `trashRetentionMs`; TypeORM has nothing of
  the kind, a team writes a cron job with `delete({ deletedAt: LessThan(...) })`. Read from the
  README of `@leyyo/entity`, not run.
- **`onDelete: 'mark'` and `'cascade'` of a Leyyo relation**, which mark or trash the owners of a
  deleted record and bring them back with it: they need `EntityWorker` and the outbox relay
  running. TypeORM's counterpart is `cascade: ['soft-remove', 'recover']` with `softRemove(entity)`.
  Neither was run.
- **`softRemove(entity)` and `recover(entity)` of TypeORM**, the entity forms that fire
  subscribers and cascades; the rows use `softDelete(id)` and `restore(id)`.
- **`repo.raw(id)`** of Leyyo, which reads a trashed record with the permission `raw`; the
  provider of `staff.main.ts` grants only `trash`.
- **A filter, a sort and `isCascaded: true` in the trash list**: `repo.listTrash(request)` takes
  the filter and the sort of `list`, the route was called without them, and the sample has no
  cascading relation.
- **A delete under a stale revision** (`If-Match`, `?revision`) and **the record cache**
  (`cache: 'main'` of a repository) after a delete and a recover: the sample has no cache.
- **The lifecycle events** (`velo.shop.bike.record-trashed`, `.record-recovered`,
  `.record-removed`) the Leyyo row writes to its outbox with every step: nothing relays them here.
- **A search text** (`query`) and a deleted record: it needs a search hook.
- **`@leyyo/orm-typeorm` with TypeORM's soft delete** on the Leyyo side: by its README it is
  TypeORM's own behaviour, the NestJS row; not run.
- **Prisma and MikroORM**, the other ORMs the NestJS documentation names: Prisma has no soft
  delete of its own (a client extension), MikroORM has filters. Read, not built.
- **`@nestjsx/crud`**, the original of `@dataui/crud`: `../rules` found its `:id` routes failing on
  NestJS 12 (nvl-t132).
- **MySQL, SQL Server, Oracle.** The README of `@leyyo/entity` says SQL Server keeps unique values
  as key documents instead of a partial index; only PostgreSQL was run.
- **The root `npm run check` and `npx knip` of the whole repository**: other topics were being
  written in the same checkout.

## Left as it is, on purpose

- **No trash, no restore, no list of the deleted records out of the box.** Since `@leyyo/entity`
  2.0.136 the framework hides a deleted record and purges it after 5 minutes; a product that keeps
  deleted records attaches the trash, the restore and its list through the entity hooks, as it
  attaches a history. TypeORM's `withDeleted` and `restore`, and `@dataui/crud`'s recover route,
  serve them in the framework.
- **A permanent delete of a referenced record is not refused, and the columns are not typed.** The
  entity store keeps a JSON document per record, without a foreign key: the trade-off of
  `document-entities`. `onDelete` of a relation (`keep`, `mark`, `cascade`) says what happens to a
  reference, and SQL by hand reads `value->>'sku'`.
