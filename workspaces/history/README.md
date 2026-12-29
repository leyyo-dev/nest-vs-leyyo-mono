# The history of a record

"Who changed this record, and when?" on NestJS 12 and on Leyyo (nvl-55): two signed-in users of
the Velo shop create a bike, change it twice and delete it, on a real PostgreSQL, and
`GET /bikes/:id/history` is asked what happened. Five applications are built with their own
compiler settings and started from `dist/` as processes of their own; the suite asserts what each
answered and what it wrote to the database.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... \
  SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/vs-nest-history
```

It needs a PostgreSQL: the five `SQL_POSTGRES_*` variables say where; without `SQL_POSTGRES_HOST`
every test is skipped. The suite creates the schema `nvl_history` and drops it at its end; it
touches nothing else of the database. No credential is in the repository; the token secret and
the master key of a run are random.

Tested (2026-12-03, macOS): Node.js 26.12.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
`@nestjs/jwt` 12.0.5, `nestjs-cls` 7.1.0, `@nest-toolbox/typeorm-audit-log` 1.8.3; `@leyyo/core`
2.0.163, `@leyyo/server` 2.0.73 on `@leyyo/server-node` 2.0.22, `@leyyo/entity` 2.0.72 with
`@leyyo/entity-postgres` 2.0.28, `@leyyo/protect` 2.0.18 with `@leyyo/protect-entity` 2.0.8,
`@leyyo/security-jwt` 2.0.19, `@leyyo/sql` 2.0.37 with `@leyyo/sql-postgres` 2.0.31.
Re-run (2026-12-07) after the record stores moved out of `@leyyo/entity`: `@leyyo/record-postgres` 0.1.0
in place of `@leyyo/entity-postgres`, `@leyyo/entity` 2.0.75, `@leyyo/protect-entity` 2.0.9; every
test passed as before.
Re-run (2026-12-11, Node.js 24.22.1) with `@leyyo/core` 2.0.191, `@leyyo/entity` 2.0.92,
`@leyyo/outbox` 2.0.7, `@leyyo/protect` 2.0.20 and `@leyyo/protect-entity` 2.0.11. The set-up in
`main.ts` moved to the new names (`EntityOutbox.create().configure({ handlers }).attach()` of
`@leyyo/entity/outbox` for `new OutboxRelay({ handlers })`,
`ProtectEntity.create().configure({ store: 'main' }).attach()` for `dataProtection.configure`), and
`BikeRepo` lost its `eager: true`. One result changed: the schema task now makes the table of the
key ring (nvl-t657). The other seventeen tests passed unchanged.
Re-run (2026-12-11, later) with `@leyyo/core` 2.0.194, `@leyyo/entity` 2.0.94, `@leyyo/protect`
2.0.21 and `@leyyo/protect-entity` 2.0.12: the dry run of the schema task on an empty schema shows
the plan and exits 0, where it exited 1 (nvl-t657). Nothing else changed; `EntityOutbox.create()`
with no name is the outbox `main`, as the README of `@leyyo/entity` now says.
Re-run (2026-12-29, Node.js 24.22.1, PostgreSQL 16.15) with `@nestjs/core` 12.7.6, `@nestjs/typeorm`
12.0.4, `@nestjs/jwt` 12.0.6; `@leyyo/core` 2.0.323, `@leyyo/entity` 2.0.163, `@leyyo/outbox` 2.0.19,
`@leyyo/record-postgres` 0.1.17, `@leyyo/protect` 2.0.35 and `@leyyo/protect-entity` 2.0.18. The swap of
the Leyyo row now runs in `repositories.transaction`, so its first write is rolled back when the second
fails (nvl-t647), and a new test shows both writes committed when both succeed (nvl-t1151). The other
seventeen tests passed unchanged.

## The rows

| Row                | Application                                        | What it is                                                                                                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS, documented | `nest/dist/main.js`                                | `@nestjs/typeorm` with `@CreateDateColumn`, `@UpdateDateColumn`, `@VersionColumn`. The navigation of docs.nestjs.com has no page on a history or an audit log; there is no such feature to switch on                                                                               |
| NestJS, subscriber | `nest/dist/subscriber.main.js`                     | a hand-written TypeORM subscriber (`afterInsert`, `afterUpdate`, `afterRemove`) that writes a row of `nest_bike_history` with the manager of the event; the user comes from `nestjs-cls`                                                                                           |
| NestJS, package    | `nest/dist/audit.main.js`, `audit-patched.main.js` | the community package `@nest-toolbox/typeorm-audit-log` 1.8.3 (published 2026-11-15, peers NestJS 12, TypeORM 1.1): `@Auditable()`, `@AuditMask()`, `AuditLogService.findByEntity`                                                                                                 |
| Leyyo              | `leyyo/dist/main.js`                               | `@leyyo/entity` on `@leyyo/record-postgres`: system fields on every record, every field in the history unless `@IgnoreHistory`, `@Pii` on fields, record events in the transactional outbox. A hand-written outbox handler keeps them as rows, and a hand-written route reads them |

What Leyyo does not have here, said plainly: the store and the reader of the history.
`@leyyo/history-service` of history-mono is an application (private, 0.1.19, not on the registry)
that consumes the record events from a broker (Kafka, NATS or RabbitMQ); only its contracts and
types are packages. With PostgreSQL alone there is nothing to install that keeps or answers a
history, so the Leyyo row writes those two parts itself (`history-keeper.ts`,
`history.controller.ts`, and the table `histories`). What the framework gives is the event: who,
when, which fields, their values. Since `@leyyo/entity` of 2026-12-23 (prd.11) a write leaves an
event only for a declared reader, so the entry point names the history as one:
`entities.hook({ lifecycle: { hasValues: true } }, { models: [Bike] })` (and an import); without
that line every write of the row leaves no event and the history stays empty. This is the design: Leyyo keeps no history itself;
the history is a reader a product attaches through the entity hooks, and the framework writes
events only for an attached reader.

## Results

`yes` and `no` are what the built process did. "The package" is the patched entry point; see
"The community package" for why.

| What is asked                            | NestJS, documented                           | NestJS, subscriber                                                  | NestJS, package                                                                                                                 | Leyyo                                                                                                                                                   | Test               |
| ---------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| The record itself                        | `createdAt`, `updatedAt`, `version`; no user | the same                                                            | the same                                                                                                                        | `createdAt`, `updatedAt`, `_revision`, and `createdBy`, `updatedBy` as `{ user, kind: 'http', source: 'PATCH /bikes/:id' }`, with no code on the entity | nvl-t642           |
| `GET /bikes/:id/history`                 | 404 `Cannot GET /bikes/1/history`            | four entries                                                        | three entries                                                                                                                   | four entries                                                                                                                                            | nvl-t642, nvl-t643 |
| Create, two changes, delete by two users | –                                            | created, updated, updated, deleted; the right user and time on each | created, updated, updated with the right user; the delete is filed under the id `unknown` and is not in the history of the bike | `record-created`, `record-updated`, `record-updated`, `record-trashed`; the right user and time on each                                                 | nvl-t643, nvl-t658 |
| What changed                             | –                                            | `price: 1200 → 1100`, only the changed column                       | `price`, plus `updatedAt` and `version` in every change                                                                         | `price: 1200 → 1100`, only the changed field                                                                                                            | nvl-t644           |
| A field not marked for the history       | –                                            | every column is kept                                                | every column is kept                                                                                                            | the change names the field (`fields: ['frameNo']`) and keeps neither value; the created entry leaves the field out                                      | nvl-t645           |
| A job with no user                       | –                                            | entries with `userId: null`                                         | entries with `userId: null`                                                                                                     | entries with `by: { kind: 'app', source: 'ready' }` and no user                                                                                         | nvl-t646           |
| Two writes together, the second fails    | –                                            | both rolled back, no entry                                          | both rolled back, and an entry `price: 1200 → 0` of the change that did not happen                                              | both rolled back (`repositories.transaction`), no entry, no event left in the outbox                                                                    | nvl-t647           |
| A write the database refuses             | –                                            | 500, no entry                                                       | 500, no entry                                                                                                                   | 409, no entry, no event left in the outbox                                                                                                              | nvl-t648           |
| A price for every bike of a model        | –                                            | `repository.update(criteria)`: both bikes changed, no entry         | the same, no entry                                                                                                              | a loop over `update`, an entry per bike                                                                                                                 | nvl-t649           |
| A method added later writes by id        | –                                            | `repository.update(id, …)`: no entry, `version` 2                   | no entry                                                                                                                        | an entry, with the route it came from                                                                                                                   | nvl-t650           |
| A delete by id                           | –                                            | `repository.delete(id)`: no entry                                   | no entry                                                                                                                        | `record-removed` with the user                                                                                                                          | nvl-t651           |
| A statement of the service's own         | –                                            | no entry; `version` stays 1                                         | no entry                                                                                                                        | no entry; `_revision` and `updatedBy` stay; the next entry says `price: 1 → 900`, a value the history did not see                                       | nvl-t652           |
| The owner's email in the history         | –                                            | in clear, in the change and in the snapshot                         | masked in `oldValues`/`newValues` (`ada@***mple`), in clear in `diff`                                                           | a protected payload (`isProtected: true`), no clear value in the entry, the table or the outbox                                                         | nvl-t653           |
| The bike as it was at a past time        | –                                            | no read for it; each entry holds the whole row of its time          | no read for it; `newValues` holds the whole row                                                                                 | no read for it; the entries hold every field but `frameNo` (`@IgnoreHistory`): `model`, `price`, `ownerEmail`                                           | nvl-t654           |
| When the entry is there                  | –                                            | in the transaction of the change; the next read has it              | on a connection of its own, after the write                                                                                     | the event in the transaction of the change; the entry when the relay passes (within its interval)                                                       | nvl-t655, nvl-t647 |
| A change that changes nothing            | –                                            | no write, no entry, `version` stays                                 | no entry                                                                                                                        | no write, no event, no entry; `_revision` and `updatedBy` stay (since `@leyyo/entity` 2.0.72)                                                           | nvl-t659           |

## What silently breaks

On NestJS the history hangs on the way a write is written. The subscriber and the package both
see only writes that load the entity and `save` or `remove` it. Four ordinary TypeORM calls change
or delete a bike and leave no entry, with no error and no warning in either row:
`repository.update(criteria, …)` (nvl-t649), `repository.update(id, …)` (nvl-t650),
`repository.delete(id)` (nvl-t651) and `repository.query(…)` (nvl-t652). TypeORM does call
`afterUpdate` for the first three, with neither the entity nor the row of the database, so a
subscriber has nothing to compare. A reviewer has to know which repository methods are allowed.

On Leyyo the repository has one way to write a record, and every one of them leaves its event:
the later `update` by id (nvl-t650) and the `remove` (nvl-t651) are in the history with their
user and route. What gets past it is a statement written with `@leyyo/sql` on the table of the
store (nvl-t652): no entry, and the record's own `_revision` and `updatedBy` do not move either.
That is the same on every row: nobody's history sees SQL it did not run.

## Two writes that must happen together

`POST /later/swaps` sets the price of one bike to 0 and then changes a bike that does not exist.

- NestJS wraps both in `manager.transaction`; the first write is rolled back. The subscriber
  writes with the manager of the event, so its entry is rolled back with it (nvl-t647).
- The package writes its entry on a connection of its own: the bike keeps its price of 1200 and
  the history says `price: 1200 → 0` by Jürgen (nvl-t647).
- Leyyo wraps both in `repositories.transaction`; the first write is rolled back, and the event of
  it with it: the bike keeps its price and its revision, nothing waits in the outbox and the
  history has no entry (nvl-t647). Up to the run of 2026-12-11 the sample had no transaction: the
  first write stayed, the bike cost 0, and the history said so truthfully. A single write and its
  own event are one transaction without it: a refused write leaves no event (nvl-t648).

The transaction is the developer's line on both sides; two writes without it are two writes on
either. When both bikes exist, every row commits both and keeps one entry for each (nvl-t1151).

## Secrets and personal data

`ownerEmail` is `@Pii` on Leyyo, and in the history as every field without `@IgnoreHistory`. The entity store keeps it as a protected value,
and the event carries that payload, `{ isProtected: true, before: '<protected>', after:
'<protected>' }`: no clear address is in the entry, in the table of the handler or in the outbox
(nvl-t653). It takes `@leyyo/protect` with a key ring (`PROTECT_MASTER_KEYS`, one line of
`ProtectEntity` in `main.ts`) and one table, `protection_keys`, which the schema task makes and
its `--dry-run` shows before the deploy (nvl-t657).

The subscriber as written keeps every column in clear; masking is more code in it. The package has
`@AuditMask()`: `oldValues` and `newValues` hold `ada@***mple` and `grac***mple`, and the `diff`
column of the same row holds both addresses in clear (nvl-t653).

## The community package

`@nest-toolbox/typeorm-audit-log` 1.8.3 installs on NestJS 12 with TypeORM 1.1. Set up as its README says (`AuditLogModule.forRoot()`, `AuditContextMiddleware`), the
application stops at start (nvl-t656):

```text
Nest can't resolve dependencies of the AuditLogModule (?, AuditLogSubscriber, AuditLogService). Please make sure that the argument Function at index [0] is available in the AuditLogModule module.
```

The published build names its `DataSource` parameter as `Function`. `audit-patched.main.js` adds
what it took to run it: a global module that provides `DataSource` under the token `Function`
(8 lines), and `createAuditContextMiddleware(() => ({}))` instead of the README's
`AuditContextMiddleware`, which answered every request with `TypeError: this.extractor is not a
function`. Every package result of the table is of that patched entry point.

Checked again on 2026-12-25: 1.8.3 is still the latest version. The delete filed under `unknown`
(nvl-t643, nvl-t658) is the package's too: its `afterRemove` reads the id from the entity, and
TypeORM clears the id of an entity once `remove` has deleted it; the `entityId` of TypeORM's
`RemoveEvent` still has it. No option of the package changes this, and `repository.delete(id)`,
the form of the "Database" chapter of the NestJS documentation, runs no subscriber at all. So
both rows of this package stay as measured: the package as its README sets it up does not start,
and patched it files the delete under `unknown`.

## Code counted

Lines without blanks and comments. The shop every NestJS row shares (`nest/src/shop/`) is 12
files and 259 lines; the Leyyo application is 13 files and 326 lines in all (321 before the reader of 2026-12-24, 323 before the transaction of
2026-12-29).

| Row                | What a team writes for the history                                                                                                                                                                                       | Files | Lines |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----- |
| NestJS, documented | three decorated columns on the entity                                                                                                                                                                                    | 0     | 6     |
| NestJS, subscriber | the history entity (24), the subscriber (72), the CLS store type (5), a guard that fills it (23), the route (15), `ClsModule` and the providers in the module (10 more than the documented module)                       | 5     | 149   |
| NestJS, package    | `@Auditable()` and `@AuditMask()` on the entity (3), a guard that sets the user (15), the route (10), the module set-up (19 more than the documented module), the token module the build needs (8)                       | 3     | 55    |
| Leyyo              | `@IgnoreHistory` on one field and `@Pii` on one (2), `entityContext.use`, the key ring, the reader and the outbox in `main.ts` (7), the outbox handler (36), the route (31), and the table `histories` (12 lines of SQL) | 2     | 88    |

The package row of this repository has more files than that (`audited-bike.entity.ts`,
`audited-bikes.service.ts`, two modules): the audited entity is a copy, so that the other rows run
without the package.

## Where NestJS is ahead or equal

- **A history in the transaction of the change.** The subscriber's entry is written with the
  manager of the event: it is there at the next read (nvl-t655) and gone with a rollback
  (nvl-t647). On Leyyo the event is in that transaction and the entry follows when the relay
  passes.
- **One statement for many records.** `repository.update(criteria)` changes them in one statement,
  without an entry (nvl-t649). `@leyyo/entity` has `updateMany` since, a write and an event per
  record; the sample still loops over `update`, so it is not run here.
- **The whole row in every entry.** Both NestJS rows keep every column, so the bike of a past time
  can be read from one entry (nvl-t654). Leyyo keeps the values of every declared field but those with `@IgnoreHistory`; such a
  field is named and its values are gone (nvl-t645). Up to `@leyyo/entity` 2.0.152 a field had to
  be marked `@InHistory` to be kept.
- **A package with the store and the reader.** After the patch the community package brings the
  table, the query service and the masking decorator in 55 lines of the team's own; Leyyo has no
  package for the store or the reader on PostgreSQL alone.
- **Equal, two writes in one transaction** (NestJS was ahead up to the run of 2026-12-29):
  `manager.transaction` and `repositories.transaction` both roll the first write back when the
  second fails, with the entry of the subscriber and the event of Leyyo (nvl-t647).
- **Equal:** no row needs a table of the framework made by hand: `synchronize` makes the NestJS
  tables, and with `@leyyo/protect-entity` 2.0.11 `leyyo run entity.schema` makes the table of
  the key ring with those of the entities (nvl-t657; before, the task failed until that table was
  made by hand, and NestJS was ahead). Since `@leyyo/protect` 2.0.21 with `@leyyo/protect-entity`
  2.0.12 its `--dry-run` prints that plan on an empty schema and makes nothing. The tables of the history itself are another matter: the
  subscriber's and the package's come from `synchronize`, Leyyo's `histories` is 12 lines of SQL
  of the team's own. A change that changes nothing writes nothing and leaves no entry on any row, since
  `@leyyo/entity` 2.0.72 (nvl-t659; before, Leyyo wrote a revision and an entry with no field);
  no row sees a statement of the service's own (nvl-t652); no row has a read of a
  record at a past time (nvl-t654); a job's entries carry no user on every row (nvl-t646); the
  history outlives the bike on every row that kept the delete (nvl-t658); a refused write leaves
  no entry on any row (nvl-t648).

## Findings against Leyyo

1. **No history store or reader as a package** (read from history-mono, not run):
   `@leyyo/history-service` is a private application behind a broker. The handler, the table and
   the route of this topic are hand-written.
2. **Fixed, seen with `@leyyo/protect-entity` 2.0.11: the schema task makes the key table**
   (nvl-t657). With `ProtectEntity.create().configure({ store: 'main' }).attach()`,
   `LEYYO_TASK=entity.schema` on an empty schema exits 0, prints `collection protection_keys
[leyyo.protect.ProtectionKey]` next to `bikes` and `outbox`, and leaves the tables `bikes`,
   `outbox` and `protection_keys` (`trashes` too up to `@leyyo/entity` 2.0.135); a second run exits 0 too. Before, it ended with
   `"message":"task failed"` until the table was made by hand. **Fixed in `@leyyo/protect` 2.0.21
   with `@leyyo/protect-entity` 2.0.12: the dry run** (nvl-t657). `LEYYO_TASK_ARGS='["--dry-run"]'`
   on the empty schema exits 0, prints `entity.schema --dry-run: nothing changed` and the same
   plan as the step itself (`protection_keys`, `outbox`, `bikes` with their indexes; `trashes` too up to 2.0.135),
   and makes no table. With 2.0.20 and 2.0.11 it exited 1 with `bootstrap hook ProtectionHost.load
failed … relation "nvl_history.protection_keys" does not exist`, so the plan of a first deploy
   could not be read before the deploy. The task also warned `a plain text field ends with Id; is
it a relation?` for `ProtectionKey.masterId`, a field of the package; no run of the task says
   so now.
3. **No longer seen with `@leyyo/entity` 2.0.92: a repository nobody injected yet had no table**
   (no test of its own). `entity.schema` used to plan only `outbox` and `protection_keys` until
   `BikeRepo` became `@Injectable({ eager: true })`. Without `eager` the task now plans `bikes`
   too and every test passes, so the sample dropped it. Started by hand with
   `DEPLOY_ENV=production` after the schema task (`@leyyo/entity` 2.0.94), the application
   listens and logs no error: `BikeRepo` is injected by a plain `@Controller`, not by an entity
   controller. `workspaces/soft-delete` has the case of a repository that nothing injects behind
   an entity controller, which starts as production too since `@leyyo/entity` 2.0.95 (nvl-t641).
4. **Fixed in `@leyyo/entity` 2.0.72: a change that changes nothing is no change** (nvl-t659).
   `PATCH` with the price the bike has answers 200 and leaves the record as it was (`_revision`
   1, `updatedBy` and `updatedAt` of its creation) with no event and no entry. With 2.0.63 it
   raised `_revision` to 2, set `updatedBy` and wrote a `record-updated` event with `fields: []`.
5. Closed, seen with `@leyyo/entity` 2.0.163: **no transaction over two writes** (nvl-t647).
   `repositories.transaction` puts the writes of several records and their outbox events into one.
   The other half of the finding, no write for many records (nvl-t649), has an answer in the same
   version, `updateMany`, which this topic does not run.
6. **A field with `@IgnoreHistory` is named and not kept** (nvl-t645; a field without `@InHistory`
   up to `@leyyo/entity` 2.0.152): `fields: ['frameNo']`, no
   values, and the created entry holds no frame number, so the history alone cannot say what it
   was.
7. **`container.get`, not `registry.get` or `inject()`**, hands a handler to
   `EntityOutbox.create().configure({ handlers })` in `main.ts`: `inject()` there throws `DeveloperError: inject() can only be used
while the container creates an instance` (seen while building).

## Left as it is, on purpose

- **The entry follows the change through the outbox.** The event of a change is written in the
  transaction of the change, and the entry when the relay passes; a history store that is down or
  slow never fails or slows the write; the event waits in the outbox until it is delivered (nvl-t655).
- **An entry holds what changed, not the whole row.** Each entry names the changed fields with
  their values before and after, so the state at a time is the entries laid over each other
  (nvl-t654); a field marked `@IgnoreHistory` is named without its values (nvl-t645).
- **No history store or reader in the framework.** `@leyyo/entity` hands the entries to the hooks;
  the product that keeps a history attaches its store and its reader there, as it attaches a
  trash.

## Not measured

- `@leyyo/history-service` itself: it needs a broker, and this batch runs on PostgreSQL alone.
- The transactional outbox chapter of the NestJS documentation (the navigation lists one) as a way
  to carry a history; the rows here are the columns, a subscriber and a package.
- The text of the TypeORM chapter of docs.nestjs.com could not be read from this machine (the
  page renders in the browser); that the documentation has no history feature rests on its
  navigation, which was read, and on the installed packages.
- A `@Pii` field in the history without a key ring configured.
- The package's `timestamp` column has no time zone and read three hours off on this UTC+3
  machine; seen, not asserted.
- The relay after a crash between the write and the handler, and two relays at a time; the handler
  drops a second copy by the key of its table, which no test forces.
- Other packages (`typeorm-revisions`, `typeorm-history`, Prisma extensions): one package was the
  task.
- Timings: the machine was busy with other suites.
