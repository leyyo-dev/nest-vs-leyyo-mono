# A lost update

Two writers of one record, on NestJS 12 and on Leyyo (nvl-62): two clients read a bike (stock 5,
price 900), each changes something and saves. Is the first change lost without a word, or is the
second writer told (409, 412)? On a real PostgreSQL. One application per side serves every row
under its own path; each is built with its own compiler settings and started from `dist/` as a
process of its own, and the suite asserts what the process answered, what the table holds
afterwards and what went to the log.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... SQL_POSTGRES_DATABASE=... npm test -w @leyyo/nest-vs-leyyo-lost-update
```

It needs a PostgreSQL: the `SQL_POSTGRES_*` keys say where, for the suite and for both
applications; without `SQL_POSTGRES_HOST` every test is skipped. The suite creates the schema
`nvl_lost_update` and drops it at its end; it touches nothing else of the database. No credential
is in the repository.

Tested (2026-12-04, macOS): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
`@nestjs/mapped-types` 12.0.1, class-validator 0.15.1; `@leyyo/core` 2.0.167, `@leyyo/server`
2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/sql` 2.0.37 with `@leyyo/sql-postgres` 2.0.31,
`@leyyo/entity` 2.0.73 with `@leyyo/entity-http` 2.0.46, `@leyyo/entity-postgres` 2.0.28 and
`@leyyo/entity-sql` 2.0.26, `@leyyo/security` 2.0.31.
Re-run (2026-12-07) after the record stores moved out of `@leyyo/entity`: `@leyyo/record-postgres` 0.1.0
on `@leyyo/record-sql` 0.1.0 in place of `@leyyo/entity-postgres` and `@leyyo/entity-sql`,
`@leyyo/entity` 2.0.75; every test passed as before.
Re-run (2026-12-10, Node.js 24.22.1) for nvl-t719, which had said that 20 unconditional entity writes
at once always land and failed twice on a busy machine: `@leyyo/core` 2.0.168, `@leyyo/server`
2.0.78 on `@leyyo/server-node` 2.0.23, `@leyyo/sql` 2.0.38, `@leyyo/entity` 2.0.75 with
`@leyyo/entity-http` 2.0.48, `@leyyo/record` 0.1.2, `@leyyo/security` 2.0.34; the NestJS side,
TypeORM 1.1.4 and pg 8.23.1 as above.

The unique conflict on the same database is `workspaces/conflict` (nvl-t302 to nvl-t318): what a
taken email answers, the race of 8 inserts (nvl-t316) and an update to a taken value (nvl-t317).
This topic does not repeat them; it is about two writes that both fit the constraints.

## The table and the rows

```sql
CREATE TABLE nvl_lost_update.bikes (
  id serial PRIMARY KEY, model text NOT NULL, stock integer NOT NULL, price integer NOT NULL,
  version integer NOT NULL DEFAULT 1
)
```

| Row                                  | Path                             | What is written against a lost update                                                                                          |
| ------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Leyyo, statements                    | `/plain/bikes`                   | nothing: a repository with `db.execute(...)` of `@leyyo/sql`                                                                   |
| Leyyo, check by hand                 | `/checked/bikes`                 | `UPDATE ... WHERE id = $1 AND version = $2`, and `StaleBikeError` (409) when no row came back                                  |
| Leyyo, row lock                      | `/locked/bikes`                  | `@Transactional()` of `@leyyo/sql` around a `SELECT ... FOR UPDATE` and the write                                              |
| Leyyo, entity                        | `/entity/bikes`                  | nothing: `EntityController` of `@leyyo/entity-http` on a `Repo` of `@leyyo/entity`; the client sends `If-Match` or `?revision` |
| NestJS, `save`                       | `/saved/bikes`                   | nothing: `@nestjs/typeorm` as the "Database" page sets it up, `repository.save` and `update`                                   |
| NestJS, `@VersionColumn`             | `/versioned/bikes`               | `@VersionColumn()` on the entity; the version of the client goes into `save`                                                   |
| NestJS, `@VersionColumn`, `update()` | `/versioned/bikes/:id/by-update` | the same entity, written with `repository.update`                                                                              |
| NestJS, optimistic lock on read      | `/versioned/bikes/:id/by-lock`   | `findOneOrFail({ lock: { mode: 'optimistic', version } })`, then `save`                                                        |
| NestJS, check by hand                | `/checked/bikes`                 | `update({ id, version }, fields)`, and `ConflictException` when `affected` is 0                                                |
| NestJS, row lock                     | `/locked/bikes`                  | `dataSource.transaction` with `lock: { mode: 'pessimistic_write' }` and `save`                                                 |

The rows on statements and on TypeORM share the table above. The entity row keeps its bikes in the
record store of `@leyyo/record-postgres` (`entity_bikes (key, value jsonb, cas)` in the same
schema, made by the entity layer at the start), with `_revision` in the record.

## Two clients save the whole record (PUT)

Client A sold a bike and saves `{ stock: 4, price: 900 }`; client B, who read stock 5, changes the
price and saves `{ stock: 5, price: 950 }`.

| Row                                                | A   | B (stale)                                         | Stored afterwards                      | Test     |
| -------------------------------------------------- | --- | ------------------------------------------------- | -------------------------------------- | -------- |
| Leyyo, statements                                  | 200 | 200                                               | stock 5, price 950: A's sale is gone   | nvl-t702 |
| NestJS, `save`                                     | 200 | 200                                               | stock 5, price 950: A's sale is gone   | nvl-t702 |
| NestJS, `@VersionColumn` and `save`                | 200 | 200, although B sent `version: 1`                 | A's sale is gone; `version` is 1 again | nvl-t703 |
| NestJS, `@VersionColumn`, `update()`               | 200 | 200, although B sent `version: 1`                 | A's sale is gone; `version` is 3       | nvl-t704 |
| NestJS, optimistic lock on read                    | 200 | 500 `Internal server error`                       | A's sale stays, `version` 2            | nvl-t705 |
| Leyyo, entity, no revision sent                    | 200 | 200                                               | A's sale is gone; `_revision` 3        | nvl-t706 |
| Leyyo, entity, `If-Match: "rev-1"`                 | 200 | 412 `leyyo.entity.http.RevisionPreconditionError` | A's sale stays, `_revision` 2          | nvl-t707 |
| Leyyo, entity, `?revision=1`                       | 200 | 409 `leyyo.entity.RevisionConflictError`          | A's sale stays                         | nvl-t707 |
| Leyyo, entity, `requireRevision`, no revision sent | –   | 428 `leyyo.entity.RevisionRequiredError`          | nothing written                        | nvl-t706 |
| Leyyo, check by hand                               | 200 | 409 `velo.shop.StaleBikeError`                    | A's sale stays, `version` 2            | nvl-t708 |
| NestJS, check by hand                              | 200 | 409 `Conflict`                                    | A's sale stays, `version` 2            | nvl-t708 |

The bodies of the refused write (`...` of a Leyyo body is `time` and `correlation`; since
`@leyyo/core` 2.0.165 it has no `services` for a plain HTTP caller, with 2.0.163 it had
`"services":["nest-vs-leyyo-lost-update-leyyo"]`):

| Row                             | Body                                                                                                                                                                                                                               | Names the current revision |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Leyyo, entity, `If-Match`       | `{"name":"leyyo.entity.http.RevisionPreconditionError","message":"velo.shop.Bike <id> is not at the revision If-Match names","params":{"entity":"velo.shop.Bike","id":"<id>"},"status":412,...}`                                   | no, and no `ETag` header   |
| Leyyo, entity, `?revision`      | `{"name":"leyyo.entity.RevisionConflictError","message":"velo.shop.Bike <id> changed since it was read","params":{"entity":"velo.shop.Bike","id":"<id>"},"status":409,...}`                                                        | no                         |
| Leyyo, check by hand            | `{"name":"velo.shop.StaleBikeError","message":"The bike 4 is at version 2, not 1","params":{"id":4,"version":1,"current":2},"status":409,...}`                                                                                     | yes: the handler reads it  |
| NestJS, check by hand           | `{"statusCode":409,"error":"Conflict","message":"The bike 5 is at version 2, not 1","current":2}`                                                                                                                                  | yes: the service reads it  |
| NestJS, optimistic lock on read | `{"statusCode":500,"message":"Internal server error"}`; the log has `ERROR [ExceptionsHandler] OptimisticLockVersionMismatchError: The optimistic lock on entity VersionedBike failed, version 1 was expected, but is actually 2.` | only in the log            |

- **Without code both sides lose the update the same way** (nvl-t702): two 200s, and the answer to
  B even shows the stock B sent. A statement that sets every column and `repository.save` of the
  whole record both write what the client had, not what it changed. Neither row reads an
  `If-Match` header: B's `If-Match: "rev-0"` is answered 200 on both (nvl-t702).
- **`@VersionColumn` alone protects nothing** (nvl-t703, nvl-t704). TypeORM moves the column on
  with a write; it compares it with nothing in `save` and in `update()`. With `save` the stale
  `version: 1` of the client is written into the column, so the counter goes back from 2 to 1
  (nvl-t703); with `update()` it counts 1, 2, 3 and the stale write is the third (nvl-t704). The
  gap named for `update()` is real, and `save` has it too.
- **TypeORM's optimistic lock is a check at the read.** One after the other it refuses the stale
  write (nvl-t705), but the error is no HTTP exception: the caller gets 500, like a broken server
  (the same default as for a duplicate key, nvl-t305), and needs an exception filter for a 409.
  With writers at once it does not hold: see nvl-t718 below.
- **The Leyyo entity routes check when the client asks.** `GET`, `POST`, `PUT` and `PATCH` answer
  a strong `ETag: "rev-N"`, and `GET` with `If-None-Match` answers 304 (nvl-t707). A write with
  `If-Match` or `?revision` is compared in the write's own transaction. A write with neither is
  unconditional and loses A's sale like the rows without code (nvl-t706): by default the check is
  opt-in per request.
- **`requireRevision` makes the client send it, on `@leyyo/entity-http` 2.0.46** (nvl-t706).
  On the routes of `EntityApi(Bike, { requireRevision: true })` (`/strict/bikes` here, one line
  of the API class) a `PUT`, a `PATCH` and a `DELETE` without `If-Match` and without `?revision`
  are 428 `leyyo.entity.RevisionRequiredError`, "A write of velo.shop.Bike <id> must name the
  revision it read", and write nothing; `If-Match: *` names no revision and is 428 too, and a
  `_revision` in the body did not count up to `@leyyo/entity-http` 2.0.73 (since 2.0.74 it is a
  condition like `?revision`). A stale `?revision` is still 409, a stale `If-Match`
  412, and the revision that was read passes. `@Entity(fqn, { requireRevision: true })` asks it
  of every route of the entity (read from the README of `@leyyo/entity`, not run). With 2.0.44
  no setting made the revision required. The 428 carries no `ETag` and does not name the current
  revision; up to 2.0.73 the 409 and the 412 did not either.
- **A `_revision` in the body is the check since `@leyyo/entity-http` 2.0.74** (nvl-t706, entity-775).
  A client that sends back the record as it read it, `_revision: 1` included, is answered 409
  `leyyo.entity.RevisionConflictError` with `params.revision: 3`, and the bike stays; with
  `_revision: 3` the same body is written at revision 4. Up to 2.0.73 it was answered 200 at
  revision 3 and the field was dropped as undeclared (a `warn` line, `keys: ["_revision"]`).
- **A weak tag is refused**: `If-Match: W/"rev-2"` for a bike at revision 2 is 412 (nvl-t707), as
  the README of `@leyyo/entity-http` says.
- **The hand-written check is the same on both sides** (nvl-t708): one statement with the version
  in its `WHERE`, 409 when no row matched, and the current version in the body because both read
  the row again to say it. A write without `version` is refused before the handler: 422
  `leyyo.core.ValidationError` (`Expected leyyo.core.Integer at $.version, got undefined`) and 400
  (`version must be an integer number`).

## Each client sends only what it changed (PATCH)

| Row               | `PATCH { stock }` then `PATCH { price }` | Both at once                    | Test     |
| ----------------- | ---------------------------------------- | ------------------------------- | -------- |
| Leyyo, statements | both kept                                | both kept                       | nvl-t709 |
| NestJS, `update`  | both kept                                | both kept                       | nvl-t709 |
| Leyyo, entity     | both kept, `_revision` 3                 | both kept (6 at once: nvl-t719) | nvl-t709 |

A `PATCH` of different fields loses nothing on any row, with no code for it: `update(id, dto)` of
TypeORM and the statement of the Leyyo repository set only the given columns. The Leyyo repository
builds that statement by hand (10 lines); TypeORM writes it.

What a `PATCH { stock: 4 }` sends to PostgreSQL (the statement logs of both sides, nvl-t1140):

| Row              | Statements                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS, `update` | `UPDATE "bikes" SET "stock" = $1 WHERE "id" = $2`, then the `SELECT` of the answer                                                                                                                  |
| Leyyo, entity    | the `SELECT` of the record, then `UPDATE "entity_bikes" SET "value" = $1::jsonb, "cas" = $2 WHERE "cas" = $3 AND "key" = $4`: the whole record (model, price, stock, `_revision`, the audit fields) |

Two statements on each side. TypeORM sends the one column; the entity sends its whole record, read
first, and writes it only where its CAS is still the one read, so a writer that came between is
read again and tried (nvl-t719). PostgreSQL writes a new version of the whole row either way; the
entity sends more bytes for it, and keeps the fields in one `jsonb` value (the `document-entities`
trade-off).

## A delete

| Scenario                                       | Leyyo, entity                           | Check by hand, both sides         | Leyyo, statements      | NestJS, `save`                       | Test     |
| ---------------------------------------------- | --------------------------------------- | --------------------------------- | ---------------------- | ------------------------------------ | -------- |
| `DELETE` with the stale revision               | `If-Match`: 412, the bike stays         | `?version=1`: 409, the bike stays | no check: 204, deleted | no check: 204, deleted               | nvl-t710 |
| `DELETE` with the current revision             | 204                                     | 204                               |                        |                                      | nvl-t710 |
| `DELETE ...?revision=1` (stale), no `If-Match` | 409, the bike stays; `?revision=2`: 204 |                                   |                        |                                      | nvl-t711 |
| `PUT` of a bike another client deleted         | 404 `RecordNotFoundError`               | 409, `current: null`              | 204, nothing written   | **200, stored again under a new id** | nvl-t712 |

- **`?revision` guards the `DELETE` of the entity routes like their `PUT` and `PATCH`**
  (nvl-t711), since `@leyyo/entity-http` 2.0.44: a stale `?revision` without `If-Match` is 409
  `leyyo.entity.RevisionConflictError` and the bike stays; with the current revision the answer
  is 204. With 2.0.41 the parameter was dropped as undeclared and the bike was deleted with 204.
  The route table of the README lists `DELETE /:id?revision` now. `If-Match` guards the delete
  with 412 (nvl-t710).
- **`repository.save` brings a deleted bike back** (nvl-t712): `save` inserts when no row has the
  id, the sequence gives the row a new id, and the answer is 200 with that id. The Leyyo
  repository's `UPDATE` matches no row and the handler answers 204 with no body: nothing is
  written, and the client is not told either.

## 20 sales of one bike at once

The stock is 100; 20 requests sell one bike each.

| Row                                                                     | Answers           | Stock afterwards              | Test     |
| ----------------------------------------------------------------------- | ----------------- | ----------------------------- | -------- |
| Leyyo, statements: read, `stock - 1`, write                             | 20 × 201          | above 80: sales lost          | nvl-t713 |
| NestJS, `findOneBy`, `stock -= 1`, `save`                               | 20 × 200          | above 80: sales lost          | nvl-t713 |
| NestJS, the same with `@VersionColumn`                                  | 20 × 200          | above 80: sales lost          | nvl-t713 |
| Leyyo, one statement, `SET stock = stock - 1`                           | 20 × 201          | 80                            | nvl-t714 |
| NestJS, `repository.decrement`                                          | 20 × 200          | 80                            | nvl-t714 |
| Leyyo, `@Transactional()` and `FOR UPDATE`                              | 20 × 201          | 80                            | nvl-t715 |
| NestJS, `transaction` and `pessimistic_write`                           | 20 × 200          | 80                            | nvl-t715 |
| Leyyo, entity, `repo.get` then `repo.update(..., { revision })`         | 1 × 201, 19 × 409 | 99: one sale, and 19 told so  | nvl-t716 |
| Leyyo, entity, `repo.get` then `repo.update(...)`, no revision          | 20 × 201          | **99: 19 sales lost**         | nvl-t716 |
| Leyyo, entity, `repo.change(id, (bike) => ({ stock: bike.stock - 1 }))` | 6 × 201, 14 × 409 | 94: six sales, and 14 told so | nvl-t716 |

- **Read, compute, write in the handler loses sales on both sides, and every answer is a
  success** (nvl-t713). In the runs here most of the 20 sales were lost on each row (17 and more).
  `@VersionColumn` changes nothing about it.
- **The fix that needs no revision is the same on both sides**: let the database compute
  (nvl-t714, one line on each side) or lock the row (nvl-t715). Under the lock all 20 wait their
  turn and all succeed.
- **With the revision the entity repository of Leyyo refuses instead of waiting.** With the
  revision the handler read, a sale that lost the race is 409 `RevisionConflictError` and the
  stock is right (nvl-t716): of 20 sales that all read stock 100, one is 201, 19 are 409, the
  stock is 99. The handler, or the client, has to try again; a write that names a revision is
  never tried again by the repository.
- **`repo.change` (`@leyyo/entity` 2.0.98) works the sale out from the record as the store
  holds it, and tries again itself** (nvl-t716): on a conflict it reads the record again and runs
  the function again. Two sales that overlap both land (stock 98); six at once, as many as the
  repository has tries for, all land (stock 94); of 20 at once, each holding its try 400 ms, six
  were 201 and fourteen 409 in each of three runs, and the stock was 94: no sale is lost, and the
  ones the tries could not fit are told so. NestJS has no such method; its answers are the
  database's own (nvl-t714, nvl-t715).
- **Forgetting `{ revision }` in such a handler loses the sales, and since `@leyyo/entity` 2.0.73
  every one of them is answered 201** (nvl-t716). Two sales that overlap, the second read made
  before the first write and its write after it: with the revision the second is 409 and the
  stock is 99; without it both answer 201 and the stock is 99, one sale lost, as before. With 20
  at once the answer changed: `repo.update(id, changes)` without a revision is unconditional, and
  the repository now tries it again when another write came first, so all 20 land, each writing
  the 99 it computed from its own read: 20 × 201, stock 99, `_revision` 2 (a write that changes
  nothing moves no revision). With `@leyyo/entity` 2.0.72 the same handler answered 201 to some
  and 409 to the rest, so a caller at least saw that most sales had failed; now the row behaves
  like the statements and the `save` of nvl-t713. `requireRevision` does not reach it: by the
  README of `@leyyo/entity` the repository's own methods do not ask for a revision.

## 20 writers of one bike at once

| Row                                                           | Answers                                                                                                                                                               | Lost without a word                            | Test     |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------- |
| Leyyo, entity, all with `If-Match: "rev-1"`                   | 1 × 200, 19 × 412                                                                                                                                                     | none                                           | nvl-t717 |
| Leyyo, entity, all with `?revision=1`                         | 1 × 200, 19 × 409                                                                                                                                                     | none                                           | nvl-t717 |
| Leyyo, check by hand, all with `version: 1`                   | 1 × 200, 19 × 409                                                                                                                                                     | none                                           | nvl-t717 |
| NestJS, check by hand, all with `version: 1`                  | 1 × 200, 19 × 409                                                                                                                                                     | none                                           | nvl-t717 |
| NestJS, optimistic lock on read, all with `version: 1`        | more than one 200 (20 × 200 in the runs here), the rest 500                                                                                                           | all but the last                               | nvl-t718 |
| Leyyo, statements, `PATCH` without a revision                 | 20 × 200                                                                                                                                                              | last one wins                                  | nvl-t719 |
| NestJS, `update`, `PATCH` without a revision                  | 20 × 200                                                                                                                                                              | last one wins                                  | nvl-t719 |
| Leyyo, entity, `PATCH` or `PUT` without a revision, 6 at once | 6 × 200, `_revision` 7, always: a write has 6 tries and only 5 others can come between                                                                                | last one wins                                  | nvl-t719 |
| The same, 20 at once                                          | each 200 or 409 `RevisionConflictError`; 20 × 200 on a quiet machine, 13 to 19 × 200 beside twelve busy processes (with `@leyyo/entity` 2.0.72: 1 × 200 and 19 × 409) | none: one revision per 200, the last 200 stays | nvl-t719 |
| The same with 100 writers at once                             | Leyyo statements and NestJS `update`: 100 × 200; Leyyo entity: 84 and 88 × 200 on a quiet machine, 11 to 15 × 200 beside twelve busy processes, the rest 409          | entity: none, one revision per 200             | nvl-t719 |

- **A check in the `WHERE` of the write holds under 20 writers on both sides, and no answer is a
  500** (nvl-t717): the entity routes of Leyyo with no code, and both hand-written rows.
- **TypeORM's optimistic lock does not hold under writers at once** (nvl-t718). The version is
  compared when the row is read; `save` then writes without it. Twenty writers that all read
  version 1 all passed in the runs here, each answered 200, and 19 prices were overwritten. The
  stored version afterwards was between 1 and 4, not 21, because each `save` also writes the
  version its entity carries.
- **Up to 6 writers at once that named no revision always land on the entity routes of Leyyo;
  beyond 6 it depends on timing** (nvl-t719). Since `@leyyo/entity` 2.0.73, when another write
  came between the read and the write of a `PATCH` or `PUT` without `If-Match` and without
  `?revision`, the repository reads the record again and tries again, up to 5 more times
  (`RevisionSettings.conflictRetries`), waiting a random time before each (at most 20 ms before
  the first, doubled per try, at most 500 ms). A try fails only when another writer's write
  landed since its read, and every writer lands once, so a writer runs out of its 6 tries only
  when 6 others landed in between: with 6 at once that cannot happen, whatever the timing, and
  the suite asserts 6 × 200 and revision 7. With 7 or more it can.
- **Of 20 at once all were 200 on a quiet machine, and 4 and 5 were refused with 409 in two runs
  on a busy one** (2026-12-07 and 2026-12-10, load average 15 to 35; beside twelve processes
  that only burn CPU, 1 to 7 of 20 were refused in six runs, and 85 to 89 of 100). The random
  wait spreads the writers out only when the machine has time for them. With 2.0.72 one was
  written and 19 refused. What the suite asserts for 20 and for 100 at once is what holds either
  way: each answer is a 200 or the 409 below, every 200 carries a revision of its own (2, 3, ...
  with no gap, in the body and in `ETag`), the record ends at 1 plus the number of 200s with the
  price of the last 200, at least 6 land, and of 100 at least one is refused. Nothing is lost
  without a word: a writer that was not written is told so.
- **The refused caller gets a clear error with a wrong reason.** The body is
  `{"name":"leyyo.entity.RevisionConflictError","message":"velo.shop.Bike <id> changed since it was read","params":{"entity":"velo.shop.Bike","id":"<id>"},"status":409,...}`:
  the name, the entity and the id are there and a client can match on the name and send the
  write again. The message says "changed since it was read" to a caller that read nothing and
  named no revision, and neither the body nor the README of `@leyyo/entity` says that the tries
  ran out or that sending the same request again is safe. The tries are a documented setting:
  `{ "leyyo.entity.RevisionSettings": { "conflictRetries": 5, "retryDelayMs": 20, "maxRetryDelayMs": 500 } }`
  (read from the package, other values not run here); 0 refuses at the first conflict.
- **`update()` of TypeORM and Leyyo's own statements answer 200 to all 20 and all 100, on a busy
  machine too**, because they compare nothing: one `UPDATE` each, queued by the row lock of
  PostgreSQL, the last one wins. That is the same outcome the entity routes reach for the writes
  they accept (the last 200 stays); the difference is that the entity routes read, build the
  record and write it under a revision check, and refuse a writer whose tries ran out instead of
  queueing it. A caller of the entity routes that sends unconditional writes in bursts has to
  expect a 409 and send again; a caller of the other two rows never sees one.
- **The README of `@leyyo/entity` 2.0.75 says more than holds**: "so 20 concurrent `PATCH`es
  without a revision all land, the last one winning (nvl-t716, nvl-t719; entity-t785)". That is
  true for 6; for 20 it is what a quiet machine shows.

## The row is locked by another transaction

The suite holds `SELECT ... FOR UPDATE` on the row in a transaction of its own.

| Scenario                                    | Leyyo                                                                                                                                                                                                                                                                           | NestJS                                                                                                                           | Test     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| a write while the lock is held (1.5 s here) | no answer: statements, the row-lock sale and the entity route all wait                                                                                                                                                                                                          | no answer: `update` and the row-lock sale wait                                                                                   | nvl-t720 |
| a read meanwhile                            | 200                                                                                                                                                                                                                                                                             | 200                                                                                                                              | nvl-t720 |
| the writes once the lock is gone            | all succeed                                                                                                                                                                                                                                                                     | all succeed                                                                                                                      | nvl-t720 |
| with a statement timeout of 1 s             | 504 `{"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout","params":{},"status":504,...}`; in `development` (this sample) with `chain`: `leyyo.sql.SqlTimeoutError` and the driver's `canceling statement due to statement timeout`, since `@leyyo/core` 2.0.305 | 500 `{"statusCode":500,"message":"Internal server error"}`                                                                       | nvl-t721 |
| the log of that timeout                     | an error line naming `leyyo.sql.SqlTimeoutError`                                                                                                                                                                                                                                | `ERROR [ExceptionsHandler] QueryFailedError: canceling statement due to statement timeout`, with the `UPDATE` and its parameters | nvl-t721 |
| the next write after the lock               | 200                                                                                                                                                                                                                                                                             | 200                                                                                                                              | nvl-t721 |

- Both sides wait for a locked row as long as the database lets them. Leyyo's default
  `statementTimeoutMs` is 5 minutes (read from the README of `@leyyo/sql`, not run); TypeORM sets
  none. The timeout is one environment key on Leyyo (`SQL_POSTGRES_STATEMENT_TIMEOUT_MS`) and
  `extra: { statement_timeout }` in the options of TypeORM.
- With it, Leyyo's status and name say what happened (504 `leyyo.core.GatewayTimeoutError`, a
  dependency did not answer in time) and the body still hides the class: not `SqlTimeoutError`.
  With `@leyyo/core` 2.0.163 the name was `leyyo.core.InternalError`. NestJS answers its default 500.

## What Leyyo has for this, and what it has not

- **`@leyyo/entity`**: every record has `_revision`, moved on by every write. `update`, `replace`,
  `trash` and `remove` take `{ revision }` and throw `RevisionConflictError` (409) at another one,
  checked in the write's transaction. A write without a revision is tried again after a conflict
  (`RevisionSettings.conflictRetries`, 5), so up to 6 at once always land and more may be
  refused with 409. Run here: nvl-t716, nvl-t719.
- **`@leyyo/entity-http`**: `ETag: "rev-N"` on every single record, 304 for `If-None-Match`,
  `If-Match` on `PUT`, `PATCH` and `DELETE` (412), `?revision` on `PUT`, `PATCH` and `DELETE`
  (409); `requireRevision` on the API or the entity for 428 without one. Run here: nvl-t706,
  nvl-t707, nvl-t710, nvl-t711, nvl-t717.
- **`@leyyo/sql`**: no revision and no optimistic lock; it runs statements. It has
  `transaction(...)`, `@Transactional()` and the isolation levels with `retries` for a
  serialization failure, so the check in the `WHERE` or the row lock is the application's
  statement (nvl-t708, nvl-t715).
- **`@leyyo/server`**: `etag: true` gives a weak hash `ETag` on GET answers for `If-None-Match`.
  It has nothing for `If-Match`: a handler that is no entity route reads the header itself. Read
  from its README; the option was not turned on here.
- **leyyo/orm-mono** (`@leyyo/orm-typeorm` and the others): its READMEs say nothing of versions or
  locks; the ORM's own behaviour applies, which for TypeORM is the NestJS rows above. Read, not
  run.
- **What loses an update without a word if forgotten**: sending `If-Match` or `?revision` on an
  entity route (nvl-t706); passing `{ revision }` to `repo.update` in a handler that read first
  (nvl-t716); and, on statements, the version in the `WHERE` (nvl-t702) or the lock (nvl-t713).
  `requireRevision` closes the first on the routes (428, nvl-t706); nothing closes the second.

## Code counted

Lines without blank lines and comments. Both applications share their setup among the rows: Leyyo
`shop/` (15 lines: the server, the guard, the namespace) and `main.ts` (14), the DTOs (44) and the repository of statements (59); NestJS
the module (40), the DTOs (18), `database.ts` (9) and `main.ts` (3), and the shared `bootstrap` of
`workspaces/shared` (17 lines, not counted). Totals: Leyyo 20 files, 369 lines (373 before the sale with `change`, 9 lines); NestJS 16 files,
362 lines.

| Row                      | Its own files                                                                                                                                                    | Of that, against a lost update                                                                                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, statements        | the controller (49) on the shared repository and DTOs                                                                                                            | nothing; the atomic sale is one statement (7 lines with its method)                                                                                                                                                                                |
| Leyyo, check by hand     | 3 files, 55 lines: the controller (33), its DTOs (18), `StaleBikeError` (4)                                                                                      | all of it, and `replaceAt` and the version clause of `remove` in the repository (9)                                                                                                                                                                |
| Leyyo, row lock          | 2 files, 32 lines: the service (14), the controller (18)                                                                                                         | `@Transactional()` (1 line) and `FOR UPDATE` in the repository's read (1)                                                                                                                                                                          |
| Leyyo, entity            | 4 files, 41 lines for the five routes: the entity (14), the repository (8), the API (7), the controller without its sales (about 12); in `main.ts` the store (1) | nothing: `ETag`, `If-Match` and `?revision` come with the routes; `{ revision: bike._revision }` in an own handler; `requireRevision: true` (1 line) on the API of `/strict/bikes`, a second API and controller of 2 files, 16 lines and an import |
| NestJS, `save`           | 3 files, 97 lines: the entity (12), the controller (47), the service (38)                                                                                        | nothing; `decrement` is one line                                                                                                                                                                                                                   |
| NestJS, `@VersionColumn` | 3 files, 96 lines: the entity (14), the controller (38), the service (44) with all three ways                                                                    | 2 lines for the column, which protect nothing; about 10 for the optimistic read, which answers 500                                                                                                                                                 |
| NestJS, check by hand    | 2 files, 67 lines: the controller (32), the service (35), on the entity with the version column                                                                  | all of it                                                                                                                                                                                                                                          |
| NestJS, row lock         | 2 files, 32 lines: the service (20), the controller (12)                                                                                                         | the transaction and the lock option (9 lines)                                                                                                                                                                                                      |

The entity row of Leyyo starts without a security provider since `@leyyo/entity-http` 2.0.44:
its five routes are `@Public()` and the ref routes, which carry `@Authenticate()`, are secured
only when they are served. With 2.0.41 the start asked for a provider with a scheme named `jwt`
(14 lines of `main.ts`, removed).

## Where NestJS is ahead or equal

- **Equal: without code both lose the update**, with two 200s (nvl-t702), and both lose sales in a
  handler that reads and writes (nvl-t713).
- **Equal: a `PATCH` of different fields loses nothing** (nvl-t709). **Ahead: TypeORM writes that
  statement**; the Leyyo repository builds it by hand. Of one field TypeORM sends that column, the
  Leyyo entity its whole record under a CAS, two statements each (nvl-t1140, 2026-12-26).
- **Equal: the check written by hand**: the same statement, the same 409 with the current version,
  one winner of 20 and no 500 (nvl-t708, nvl-t717); 67 lines against 64.
- **Equal: the row lock**: 32 lines each, 20 of 20 sales, exactly 80 left (nvl-t715).
- **Equal: the atomic write**: `repository.decrement` and `SET stock = stock - 1`, one line each
  (nvl-t714).
- **Equal: a locked row**: both wait, both go on afterwards, both fail the statement at a timeout
  that is one option (nvl-t720, nvl-t721).
- **Equal: up to 6 writers at once that name no revision are all written** (nvl-t719), since
  `@leyyo/entity` 2.0.73; before, the entity routes of Leyyo answered 409 to all but one.
  **Ahead: past 6 at once** `update` of TypeORM, like Leyyo's own statements, accepts every
  write whatever the load (20 of 20, 100 of 100, the last one wins), and the entity routes
  answer 409 to those whose 5 tries were used: none of 20 on a quiet machine, 4 and 5 of 20 in
  two runs on a busy one (2026-12-07, 2026-12-10), 12 to 16 of 100 quiet and 85 to 89 of 100
  busy.
- **Equal: an entity needs no security provider to start.** The NestJS application starts with
  its module; since `@leyyo/entity-http` 2.0.44 the Leyyo entity row starts without one too
  (before, it needed 13 lines for a scheme no call reached).
- **Ahead: an `ETag` on every JSON answer by default** (nvl-t702): Express adds a weak hash of the
  body. It is a tag for caches, not a revision; nothing compares it on a write.
- **Behind: `@VersionColumn`** gives a counter and no check, in `save` and in `update()`
  (nvl-t703, nvl-t704), and the documented optimistic lock answers 500 and lets writers at once
  through (nvl-t705, nvl-t718). The entity routes of Leyyo give the checked write, the `ETag` and
  the 412 with no code (nvl-t707, nvl-t717), and with `requireRevision` a 428 for a write that
  names no revision (nvl-t706); TypeORM has no such setting.

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1048, by the session that works the nvl items):

- **Past the repository's tries, a write that names no revision is refused, not written last.**
  TypeORM's `update` takes every write and the last one wins, whatever it read: under load that
  is the lost update this topic is about, written without a word. The entity routes try a write
  again as many times as the repository has tries (5) and answer 409 to the ones that could not
  land, so the client knows and can send it again (nvl-t716, nvl-t719). More tries would only
  move the point where the load refuses.
- **No `ETag` on every answer by default.** Express hashes every JSON body for a tag that no write
  compares; Leyyo does work per request only for what somebody reads. The entity routes send the revision as a strong `ETag` and answer `If-None-Match`
  with 304 (nvl-t707); `etag: true` of `@leyyo/server` adds the weak hash for the other GET
  answers.

## Findings against Leyyo

1. **Fixed in `@leyyo/entity-http` 2.0.44: an entity `DELETE` with a stale `?revision` is
   refused** (nvl-t711): 409 `leyyo.entity.RevisionConflictError`, the bike stays, as `PUT` and
   `PATCH` answer (nvl-t707). With 2.0.41 it answered 204 and the bike was gone; the only trace was
   the warning `undeclared input fields were dropped` for `leyyo.entity.http.IfMatchDto`, which
   the run no longer writes.
2. **Fixed in `@leyyo/entity-http` 2.0.74: a `_revision` in the body of an entity `PUT` is
   compared** (nvl-t706): 409 for a body with `_revision: 1` on a bike at revision 3. Up to 2.0.73
   it was dropped and the write passed at revision 3, with the warning
   `"type":"velo.shop.BikeReplace","keys":["_revision"]`.
3. **Fixed in 2.0.74: the 412 and the 409 of the entity routes name the current revision**
   (nvl-t707): `params` are `{ entity, id, revision }`, and the 412 carries the `ETag` of that
   revision. Up to 2.0.73 `params` were `{ entity, id }` with no `ETag`, and the client read the
   record again to learn it; the hand-written rows of both sides say it (`current: 2`, nvl-t708).
   A conflict of the repository's own retry, where the write named no revision, carries none
   (nvl-t716, nvl-t719).
4. **Changed in `@leyyo/entity` 2.0.73: an unconditional entity write is tried again, and is
   refused only past 5 tries** (nvl-t719). Of 6 `PATCH`es at once without a revision all 6 are
   always 200; of 20 all were 200 on a quiet machine (with 2.0.72: 19 answered
   `{"name":"leyyo.entity.RevisionConflictError","message":"velo.shop.Bike <id> changed since it was read",...,"status":409}`)
   and 4 and 5 got that 409 in two runs on a busy one; of 100 at once 12 to 16 got it quiet and
   85 to 89 busy, although the caller read nothing and named no revision. The message does not
   say that the tries ran out, and the README of `@leyyo/entity` 2.0.75 states "20 concurrent
   `PATCH`es without a revision all land" without the condition.
5. **`repo.update(id, changes)` without `{ revision }` in a handler that read first loses the
   update, and since `@leyyo/entity` 2.0.73 it loses more of them without a word** (nvl-t716):
   two overlapping sales are both 201, stock 99, as before; 20 sales at once are now 20 × 201 with
   stock 99, where 2.0.72 answered 409 to most. The retry that makes an unconditional `PATCH`
   land writes the stale value the handler computed. Nothing warns that the handler read a
   revision and wrote without it. `requireRevision` (on `@leyyo/entity-http` 2.0.46; 2.0.44 had no such setting) makes the
   revision required on the routes (428, nvl-t706), not on the repository's methods. Since `@leyyo/entity` 2.0.98 the
   repository has `change(id, (current) => changes)` for such a handler, and its README says that
   `update` without a revision is last-write-wins; a handler that reads first and calls `update`
   still loses sales without a word.
6. **Fixed in `@leyyo/entity-http` 2.0.44: an `EntityController` with five `@Public()` routes
   starts without a security provider.** With 2.0.41 the start failed, first with
   `leyyo.security.provider.none` ("BikeController uses security, but no security provider is
   attached"), then, with a provider without schemes, with `leyyo.security.auth.unknown-scheme`
   ("No scheme is named jwt"), for ref routes the API does not serve
   (`routes: ['create', 'one', 'replace', 'patch', 'remove']`). The application of the topic now
   attaches none and every test of the entity row passes; `workspaces/soft-delete` asserts the
   start (nvl-t640).
7. **Fixed in `@leyyo/entity` 2.0.72: the fix of `leyyo.entity.no-repository` names the missing
   step.** For an `@Injectable()` repository that `main.ts` imports, the message said only "Import
   the module of its repository where the application starts"; it now goes on with "mark it
   @Injectable({ eager: true }) or create it at import (export const bikeRepo = new BikeRepo())".
   The application creates it at import (`export const entityBikes = new EntityBikeRepo()`).
   `workspaces/soft-delete` asserts the message (nvl-t641); no test of this topic does.
8. **Changed in `@leyyo/core` 2.0.165: a statement timeout is answered with the right status and
   a name that says it** (nvl-t721): 504 with
   `"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout"`. With 2.0.163 the name
   was `leyyo.core.InternalError` ("Internal error") and only the status told a timeout from any
   other masked error. The class stays masked: the caller does not learn that it was the
   database; the log names `leyyo.sql.SqlTimeoutError`.
9. **A `PUT` of a missing bike on a hand-written route answers 204** (nvl-t712): the handler
   returns `undefined` for `@Output('velo.shop.BikeRow | undefined')` and Leyyo answers 204 with
   no body, so the client of a deleted bike is told nothing. It is this topic's own handler (the
   same shape as `workspaces/conflict` notes under "Not measured"); a handler that throws
   `RecordNotFoundError` answers 404.

## Not measured

- **Leyyo's default statement timeout** (5 minutes) and a `lock_timeout`: only a statement
  timeout of 1 s ran (nvl-t721).
- **`NOWAIT` and `SKIP LOCKED`** (`pessimistic_write_or_fail`, `pessimistic_partial_write` of
  TypeORM; the same clauses in a Leyyo statement), and a deadlock of two transactions
  (`SqlDeadlockError`, `retries`).
- **`repeatable-read` and `serializable` transactions** as the guard (`@Transactional({ isolation:
'serializable', retries })`, `transaction('SERIALIZABLE', ...)`): PostgreSQL then fails one of
  two writers with a serialization error; not run.
- **An exception filter for `OptimisticLockVersionMismatchError`**: it would turn the 500 of
  nvl-t705 into a 409; it would not close the race of nvl-t718.
- **The `If-Match` inputs of a Leyyo remote** (`ifMatch`, `ifNoneMatch` of `@leyyo/entity-http`)
  and the entity routes over GraphQL.
- **The entity store on other databases** (MongoDB, Couchbase, MySQL, ...) and the memory store:
  only `@leyyo/record-postgres` ran.
- **`etag: true` of `@leyyo/server`** and the 304 of Express for its weak tag: caching, not this
  topic.
- **leyyo/orm-mono**: read, not run.
- **Prisma, MikroORM and Sequelize** on the NestJS side: TypeORM is the documented default; the
  unique conflict with Prisma is in `workspaces/conflict`.
- **How often a race is lost**: the counts "in the runs here" (17 and more lost sales of 20, 12
  to 16 refused entity writes of 100 and none of 20 on a quiet machine, 85 to 89 of 100 and 1 to
  7 of 20 beside twelve busy processes, 20 of 20 passed optimistic reads) are what this machine
  showed; the tests assert only that sales are lost, that at least one of 100 unconditional
  entity writes is refused, that at least 6 of 20 and of 100 land and that more than one
  optimistic read passes (nvl-t713, nvl-t718, nvl-t719). The 20 sales of nvl-t716 and the 6
  writers of nvl-t719 are asserted exactly.
- **`@Entity(fqn, { requireRevision: true })`**, `requireRevision` over GraphQL, and other values
  of `RevisionSettings` (`conflictRetries`, `retryDelayMs`): read, not run.
- Timings.
