# A unique conflict

What a caller gets when a value that must be unique is taken, on NestJS 12 and on Leyyo (nvl-23):
a customer whose email, phone or card number of a shop exists already, written to a real
PostgreSQL. Seven applications write to one table; each is built with its own compiler settings
and started from `dist/` as a process of its own, and the suite asserts what the process answered
and what it wrote to its log.

```sh
NVL_CONFLICT_PG_HOST=127.0.0.1 NVL_CONFLICT_PG_PORT=35432 NVL_CONFLICT_PG_USER=... \
  NVL_CONFLICT_PG_PASSWORD=... NVL_CONFLICT_PG_DATABASE=... npm test -w @leyyo/nest-vs-leyyo-conflict
```

It needs a PostgreSQL: the five `NVL_CONFLICT_PG_*` variables say where; without
`NVL_CONFLICT_PG_HOST` every test is skipped. The suite creates the schema `nvl_conflict` with one
table and drops it at its end; it touches nothing else of the database. No credential is in the
repository.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-pg`), class-validator 0.15.1;
`@leyyo/core` 2.0.165, `@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/sql` 2.0.37
with `@leyyo/sql-postgres` 2.0.31.

## The table and the rows

```sql
CREATE TABLE nvl_conflict.customers (
  id serial PRIMARY KEY,
  email text NOT NULL, phone text NOT NULL, shop text NOT NULL, card_no text NOT NULL,
  CONSTRAINT uq_customers_email UNIQUE (email),
  CONSTRAINT uq_customers_phone UNIQUE (phone),
  CONSTRAINT uq_customers_shop_card UNIQUE (shop, card_no)
)
```

Both sides have `POST /customers` (`email`, `phone`, `shop`, `cardNo`) and `PATCH /customers/:id`
(`email`). No side checks before it writes: the constraint guards.

| Row                    | Entry point                  | What is written for the conflict                                                                                    |
| ---------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Leyyo, plain           | `leyyo` `main`               | nothing: a repository with `db.execute(...)` of `@leyyo/sql`                                                        |
| Leyyo, README's catch  | `leyyo` `named.main`         | a service that catches `SqlDuplicateError` and throws its own `FieldTakenError`, as the README of `@leyyo/sql` says |
| Leyyo, one mapper      | `leyyo` `mapped.main`        | the plain routes and one `pipeline.mapError(SqlDuplicateError, ...)`, as the README of `@leyyo/core` says           |
| NestJS, TypeORM        | `nest` `main`                | nothing: `@nestjs/typeorm` as the "Database" page sets it up, `repository.save` and `update`                        |
| NestJS, TypeORM filter | `nest` `typeorm-filter.main` | an exception filter for `QueryFailedError` ("Exception filters" page, extending `BaseExceptionFilter`)              |
| NestJS, Prisma         | `nest` `prisma.main`         | nothing: `PrismaService` as the "Prisma" recipe writes it, `create` and `update`                                    |
| NestJS, Prisma filter  | `nest` `prisma-filter.main`  | an exception filter for `Prisma.PrismaClientKnownRequestError` with the code `P2002`                                |

TypeORM is the default row of NestJS (the "Database" page); Prisma is the recipe of the same
documentation and a row of its own.

## A duplicate email on insert

| Row                    | Status | Body                                                                                                                                                                                                                                                                                  | Test     |
| ---------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Leyyo, plain           | 409    | `{"name":"leyyo.sql.SqlDuplicateError","message":"SQL database main rejected the statement: the key is taken (execute)","params":{"connection":"main","driver":"postgres","op":"execute","constraint":"uq_customers_email","table":"customers","fields":["email"]},"status":409,...}` | nvl-t302 |
| Leyyo, README's catch  | 409    | `{"name":"velo.shop.FieldTakenError","message":"The email of the customer is taken","params":{"entity":"customer","field":"email"},"status":409,...}`                                                                                                                                 | nvl-t303 |
| Leyyo, one mapper      | 409    | the same `velo.shop.FieldTakenError`                                                                                                                                                                                                                                                  | nvl-t304 |
| NestJS, TypeORM        | 500    | `{"statusCode":500,"message":"Internal server error"}`                                                                                                                                                                                                                                | nvl-t305 |
| NestJS, TypeORM filter | 409    | `{"statusCode":409,"error":"Conflict","field":"email"}`                                                                                                                                                                                                                               | nvl-t306 |
| NestJS, Prisma         | 500    | `{"statusCode":500,"message":"Internal server error"}`                                                                                                                                                                                                                                | nvl-t307 |
| NestJS, Prisma filter  | 409    | `{"statusCode":409,"error":"Conflict","field":"email"}`                                                                                                                                                                                                                               | nvl-t308 |

`...` of a Leyyo body is `time` and `correlation`, which every error answer of Leyyo has. Until
`@leyyo/core` 2.0.164 it also had `services` (`["nest-vs-leyyo-conflict-leyyo"]`); since 2.0.165 a
caller outside the platform, which a plain HTTP caller is by default, no longer gets that field
(nvl-t302 to nvl-t304 compare the whole body).

What of the database reaches the caller:

| Row                    | Constraint name | Table | Columns   | SQL | Message of pg | The taken value |
| ---------------------- | --------------- | ----- | --------- | --- | ------------- | --------------- |
| Leyyo, plain           | yes             | yes   | yes       | no  | no            | no              |
| Leyyo, README's catch  | no              | no    | the field | no  | no            | no              |
| Leyyo, one mapper      | no              | no    | the field | no  | no            | no              |
| NestJS, TypeORM        | no              | no    | no        | no  | no            | no              |
| NestJS, TypeORM filter | no              | no    | the field | no  | no            | no              |
| NestJS, Prisma         | no              | no    | no        | no  | no            | no              |
| NestJS, Prisma filter  | no              | no    | the field | no  | no            | no              |

- Without code for the conflict Leyyo answers the right status, 409, and NestJS answers 500 with
  both ORMs: the caller of the NestJS rows cannot tell a taken email from a broken server.
- Without code for the conflict Leyyo also sends the name of the constraint
  (`uq_customers_email`), the name of the table (`customers`), the columns of the key and the name
  of the connection (`main`) to the caller, as the params of `SqlDuplicateError` (nvl-t302). The
  default 500 of NestJS sends nothing of the database (nvl-t305, nvl-t307). The README of
  `@leyyo/sql` says a service turns the error into its own error of the field; the answer of the
  todo item, "409 with `{ field }`", is that row (nvl-t303), not the default.
- `FieldTakenError` of the README of `@leyyo/sql` is no class of a Leyyo package: the application
  writes it (4 lines).
- No row sends the taken value, the SQL or the message of pg.

## What is logged

| Row                                   | Lines for one conflict                                                                                                                                                                                                                                                                                                                                                        | Test     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Leyyo, all three rows (default level) | none                                                                                                                                                                                                                                                                                                                                                                          | nvl-t309 |
| NestJS with a filter, both ORMs       | none                                                                                                                                                                                                                                                                                                                                                                          | nvl-t309 |
| NestJS, TypeORM, no filter            | `ERROR [ExceptionsHandler] QueryFailedError: duplicate key value violates unique constraint "uq_customers_email"` with the stack, `query: 'INSERT INTO "nvl_conflict"."customers"(...)`, `parameters: [...]` (the email, the phone and the card number of the request), `detail: 'Key (email)=(<the taken email>) already exists.'`, the schema, the table and the constraint | nvl-t310 |
| NestJS, Prisma, no filter             | `ERROR [ExceptionsHandler] PrismaClientKnownRequestError: ... Unique constraint failed on the constraint: `uq_customers_email`` with the stack, `code: 'P2002'`, `originalMessage` of pg, `constraint: { index: 'uq_customers_email' }`, `table: 'customers'`; no SQL and no value of the request                                                                             | nvl-t311 |
| Leyyo, plain, `LOG_LEVEL=debug`       | a `sql statement` line of `leyyo.sql.SqlStatements` with the SQL, `"error":"SqlDuplicateError"` and `"params":["[Redacted]","*********0030","north","card-0030"]`; a `handler refused the call` line with the error, its params, its stack and `Caused by: error: duplicate key value violates unique constraint "uq_customers_email"`; no line with the taken email          | nvl-t312 |

- The default error log of NestJS with TypeORM writes the personal data of the request (the
  email and the phone) and the taken email of another customer to the log, at the default level
  (nvl-t310). Prisma's error carries no value (nvl-t311).
- Leyyo writes nothing for a 409 at its default level, so an operator sees a conflict only in the
  answers; with the debug lines on, the statement log masks the email and the phone by their shape
  (nvl-t312).

## Which key is named

| Scenario                                  | Leyyo, plain                                           | Rows with their own code (4) | NestJS without a filter (2) | Test     |
| ----------------------------------------- | ------------------------------------------------------ | ---------------------------- | --------------------------- | -------- |
| a taken phone (the second unique column)  | `uq_customers_phone`, `fields: ["phone"]`              | `phone`                      | the same 500                | nvl-t313 |
| an email and a phone taken in one request | `uq_customers_email`, `fields: ["email"]`              | `email`, never both          | the same 500                | nvl-t314 |
| a composite key, `(shop, card_no)`        | `uq_customers_shop_card`, `fields: ["shop","card_no"]` | `cardNo`                     | the same 500                | nvl-t315 |
| the same card number in another shop      | 201                                                    | 201                          | 201                         | nvl-t315 |

- PostgreSQL reports one violated key per statement, so no row can answer "email and phone" at
  once (nvl-t314); a form that wants every taken field in one answer needs a read before the
  write on every side.
- `fields` of `SqlDuplicateError` are the columns of the table (`card_no`), not the properties of
  the DTO (`cardNo`): every row that names a field maps the column to the property itself
  (`taken-fields.ts` on both sides, nvl-t315).
- TypeORM gives the filter pg's error (`driverError.detail`, `Key (email)=(...) already exists.`):
  the filter reads the columns out of that text with a regular expression. `@leyyo/sql` does the
  same reading inside the driver and hands over `error.fields`.
- Prisma 7 with `@prisma/adapter-pg` names the constraint only
  (`meta.driverAdapterError.cause.constraint.index`), neither its columns nor its fields
  (nvl-t311): the filter keeps a table from constraint name to field, which has to follow every
  new unique key.

## A race and an update

| Scenario                                   | Rows that handle the conflict (5)  | NestJS without a filter (2) | Test     |
| ------------------------------------------ | ---------------------------------- | --------------------------- | -------- |
| 8 inserts of one email at once             | one 201, seven 409; one row stored | one 201, seven 500; one row | nvl-t316 |
| `PATCH` to a taken email                   | 409, as for the insert             | 500                         | nvl-t317 |
| the customer after the refused `PATCH`     | keeps its email                    | keeps its email             | nvl-t317 |
| a new customer after 12 conflicts in a row | 201                                | 201                         | nvl-t318 |

The constraint decides the race on every side; no row stores a second customer (nvl-t316). The
rows differ only in what the seven losers are told.

## Code counted

Lines without blank lines and comments. "The application" is everything the row runs from its
`src/` (the Leyyo rows include `shop/`, 28 lines for the server and its port; the NestJS rows call
the shared `bootstrap` of `workspaces/shared`, 17 lines, not counted; the Prisma rows include
`prisma/schema.prisma`, 18 lines, and not the generated client).

| Row                    | The application    | For the conflict                                                                                   |
| ---------------------- | ------------------ | -------------------------------------------------------------------------------------------------- |
| Leyyo, plain           | 8 files, 125 lines | nothing                                                                                            |
| Leyyo, README's catch  | 11 files, 163      | 3 files, 38 lines: the service with the catch (29), `FieldTakenError` (4), the column table (5)    |
| Leyyo, one mapper      | 11 files, 145      | 3 files, 20 lines: the mapper (10), `FieldTakenError` (4), the column table (5), its import (1)    |
| NestJS, TypeORM        | 8 files, 106 lines | nothing                                                                                            |
| NestJS, TypeORM filter | 10 files, 136      | 2 files, 30 lines: the filter (21), the column table (5), registering it in the entry point (4)    |
| NestJS, Prisma         | 9 files, 99 lines  | nothing                                                                                            |
| NestJS, Prisma filter  | 10 files, 129      | 1 file, 30 lines: the filter with its constraint table (26), registering it in the entry point (4) |

The Leyyo repository writes its two statements as SQL (24 lines); TypeORM and Prisma write none.
`@leyyo/sql` runs statements; an ORM is another package.

## Where NestJS is ahead or equal

- **Ahead: nothing of the schema on the wire by default.** The default 500 of NestJS names no
  constraint, table or column (nvl-t305, nvl-t307); the default 409 of Leyyo names all three and
  the connection (nvl-t302).
- **Ahead: less code for the application.** The NestJS rows are 106 and 99 lines against 125: an
  ORM writes the statements.
- **Equal: the handled answer.** With a filter both ORMs answer 409 with the field, for the
  insert, the second column, the composite key, the race and the update, like the two Leyyo rows
  with their own code (nvl-t306, nvl-t308, nvl-t313 to nvl-t317).
- **Equal: the cost of handling it.** 30 lines for a filter, 20 for Leyyo's mapper, 38 for the
  catch of the README in a service.
- **Equal: one place for every route.** An exception filter and `pipeline.mapError` both cover
  routes that know nothing of the conflict (nvl-t304, nvl-t306, nvl-t308).
- **Equal: the race.** The constraint decides on every side (nvl-t316).
- **Equal: the pools.** Every row stores a new customer after the conflicts (nvl-t318).
- **Ahead for an operator, with a cost: the default log.** NestJS logs every unhandled conflict
  as an ERROR with the constraint; Leyyo logs nothing for a 409 at its default level (nvl-t309).
  With TypeORM that line also holds personal data (nvl-t310).

## Findings against Leyyo

1. The default answer discloses the schema: `"params":{"connection":"main","driver":"postgres","op":"execute","constraint":"uq_customers_email","table":"customers","fields":["email"]}`
   (nvl-t302, also for the update, nvl-t317). The README of `@leyyo/sql` documents the params and
   says they never carry the values, which holds (nvl-t302); it does not say they go to the caller.
2. "409 with `{ field }`" needs application code: `FieldTakenError` is the application's class and
   the catch (or the mapper) is the application's. Out of the box the body has `fields`, an
   array of columns, not `field`.
3. `fields` are columns, not DTO properties (`card_no` for `cardNo`, nvl-t315).
4. Nothing is logged for the conflict at the default level (nvl-t309).

## Not measured

- **TypeORM's `synchronize: true`**, which the "Database" page shows: the suite creates the table
  for every row, so the constraint names are the ones above. With `synchronize` TypeORM names a
  unique constraint itself (`UQ_` and a hash), which only changes what the default log shows; the
  filter of this topic reads the columns, not the name. Read, not run.
- **nestjs-prisma**, the community package with a ready `PrismaClientExceptionFilter`: version
  0.27.0 declares `@nestjs/common` up to 11 as its peer and imports from `@prisma/client`, where
  the `prisma-client` generator of Prisma 7 no longer puts the client. Not installed; read from
  its package metadata.
- **Prisma's query engine without a driver adapter** (Prisma 6 and earlier), where P2002 carries
  `meta.target` with the fields: Prisma 7 runs on the adapter only.
- **Other databases.** The README of `@leyyo/sql` says MySQL and SQL Server need `.uniques(...)`
  for `fields`; only PostgreSQL ran here.
- **A unique index over an expression** (`lower(email)`), for which the README of `@leyyo/sql`
  says `fields` is empty unless declared.
- **A conflict inside a transaction** (`@Transactional`, TypeORM's `transaction`, Prisma's
  `$transaction`) and a conflict in a batch.
- **A missing id on `PATCH`**: seen while probing (Leyyo 204 from this topic's own `undefined`
  output, TypeORM 200 with an empty body, Prisma 500 for `P2025`), not asserted; it is another
  topic.
- Timings.
