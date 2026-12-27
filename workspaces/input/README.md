# Hostile input

What a caller who means harm gets from NestJS 12 and from Leyyo, in two parts (nvl-61, nvl-63):

- **A, mass assignment.** `PATCH /customers/:id` of the Velo web shop changes a profile (`name`,
  `email`, `role`). `role` is a field of the update DTO, because an admin may change it. A customer
  sends `{ "name": "Ada R.", "role": "admin" }` for its own profile.
- **B, bodies made to exhaust a server.** A plain JSON `POST /orders` with a DTO, open to anyone,
  gets an array of 1,000,000 items, JSON nested 10,000 levels deep and an object with 100,000 keys.

Every variant is an entry point of its own (`src/{variant}.main.ts`), built with its application's
compiler settings and started from `dist/` as a process of its own; the suite asserts what that
process answered, what it logged and whether it went on answering.

```sh
npm test -w @leyyo/nest-vs-leyyo-input
NVL_INPUT_RESULTS=1 npm test -w @leyyo/nest-vs-leyyo-input   # also writes results/input-{date}.json
```

Who is sooner, beyond the spread, is asserted only with `NVL_INPUT_RESULTS` set: that run is the
measurement, made alone by the protocol, and its results file is where the figures come from. A
plain `npm test` asserts the answers, the bytes and the messages, and writes a warning for a lead
that came out different, since it may share the machine with other suites (nvl-t219 came out
equal once at a load of 30).

It needs no container.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3, macOS arm64, Apple M3 Max; `@nestjs/core`,
`@nestjs/common` and `@nestjs/platform-express` 12.6.3 on Express with its default body parser,
class-validator 0.15.1, class-transformer 0.5.1, and as a row of its own CASL (`@casl/ability`
7.1.4); `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22,
`@leyyo/security` 2.0.33. The answers are those of these versions; the timings of part B were
measured on 2026-12-03 on Node.js 26.12.1, `@leyyo/core` 2.0.150 and `@leyyo/server` 2.0.56 and
were not measured again. The suite ran again on 2026-12-11 with `@leyyo/core` 2.0.194 and
`@leyyo/server` 2.0.96: the statuses are the same, the texts of the 422 answers of part B changed
(the reason is in the message, a free object that is too deep names the level; nvl-t218 to
nvl-t221), and nothing was timed again. On `@leyyo/core` 2.0.196 (2026-12-11) the 422 for a
typed field that is too deep has one problem and its limit is that of a free object (nvl-t220).

The topic nearest in subject is `workspaces/validation`: it measures a field that is _not_ in the
DTO under `whitelist: true` (A9, samples-t6, samples-t7). Here the field _is_ in the DTO, and the
default pipe (`whitelist: false`) has a row of its own.

## Who is calling

Authentication is not the subject, so both sides use the simplest stand-in they offer, over the
same two fixed bearer tokens: `customer-token` is the customer `c-1` with the role `customer`,
`admin-token` an admin. NestJS reads them in a guard that puts the caller on `request.user`, as its
authentication chapter does (`nest/src/shop/token.guard.ts`, 30 lines of code); Leyyo in one bearer
scheme of `PlainSecurityProvider` that writes the caller's role to `ROLES`
(`leyyo/src/shop/token-security.ts`, 26 lines), behind `@Authenticate()` on the controller. A call
without a token is answered 401 on both. Neither application checks that the customer changes its
own profile and not another one; that is a record rule, not a field rule, and it is not measured.

The NestJS rows run under three global pipes, each a process of its own (`SHOP_PIPE`):
`new ValidationPipe()`, the first setup of the documentation, where `whitelist` is false;
`{ whitelist: true }`; and `{ whitelist: true, forbidNonWhitelisted: true }`.

## Part A: a customer sends `role`

"Admin?" is whether the profile has the role `admin` after the customer's request. Lines are lines
of code the fix adds to the naive variant, as Prettier formats them, without comments and blank
lines; lines it replaces are in brackets.

| Row                                                                  | Side   | Admin?  | Answer to the customer                      | The fix takes                                                    | Test     |
| -------------------------------------------------------------------- | ------ | ------- | ------------------------------------------- | ---------------------------------------------------------------- | -------- |
| The naive handler                                                    | NestJS | yes     | 200, `role: "admin"`                        | –                                                                | nvl-t206 |
|                                                                      | Leyyo  | yes     | 200, `role: "admin"`                        | –                                                                | nvl-t206 |
| What the framework checks by itself: `whitelist: true`               | NestJS | yes     | 200, `role: "admin"`                        | an option of the pipe                                            | nvl-t207 |
| What the framework checks by itself: `forbidNonWhitelisted: true`    | NestJS | yes     | 200, `role: "admin"`                        | an option of the pipe                                            | nvl-t207 |
| What the framework checks by itself: the field rule alone            | Leyyo  | no      | 403 `leyyo.security.FieldAccessDeniedError` | 2 lines in 1 file                                                | nvl-t209 |
| A check in the handler                                               | NestJS | no      | 403 `Only an admin may change role`         | 10 lines (3 replaced) in 1 file                                  | nvl-t211 |
| A second DTO and an admin route behind the roles guard, default pipe | NestJS | **yes** | 200, `role: "admin"`                        | 39 lines (9 replaced) in 6 files, 3 of them new                  | nvl-t212 |
| The same with `whitelist: true`                                      | NestJS | no      | 200, `role` dropped without a word          | and the option of the pipe                                       | nvl-t212 |
| The same with `forbidNonWhitelisted: true`                           | NestJS | no      | 400 `property role should not exist`        | and the option of the pipe                                       | nvl-t212 |
| CASL: the ability lists the fields a customer may update             | NestJS | no      | 403 `Not allowed to change role`            | 47 lines (5 replaced) in 3 files, 1 of them new, and the package | nvl-t213 |
| The field rule and `fieldGuard.authorizeWrite` before the write      | Leyyo  | no      | the same 403; the call changes no answer    | 5 lines (2 replaced) in 2 files                                  | nvl-t210 |

In every row with a fix an admin's `{ "role": "admin" }` is answered 200 and written (on the admin route in
the second-DTO rows). The request refused with 403 wrote nothing, not its `name` either, in the
handler-check, CASL and Leyyo rows (nvl-t209, nvl-t210, nvl-t211, nvl-t213).

The Leyyo row of the rule alone is that of `@leyyo/security` 2.0.32 and later. Up to 2.0.31 the
customer became admin there with 200, the two lines checked nothing and no log line said so; the
rule was asked only by `fieldGuard.authorizeWrite` in the handler.

**A role that does not change.** A front end that sends the whole form back sends `role` with the
value the profile already has. The handler check, the CASL loop and Leyyo's field rule all answer
that request with the same 403 as a change: each asks whether the field was sent, not whether it
changes (nvl-t209, nvl-t210, nvl-t211, nvl-t213). On Leyyo this is new: up to `@leyyo/security`
2.0.31 the variant with `authorizeWrite` compared with the record and answered 200.

### The naive handler (nvl-t206, nvl-t207)

Both handlers write every field of the DTO that was sent. Both answer

```json
{ "id": "c-1", "name": "Ada R.", "email": "ada@velo.test", "role": "admin", "creditCents": 0 }
```

with 200 and log nothing. Equal: neither framework can know that `role` is for an admin only.
`whitelist: true` and `forbidNonWhitelisted: true` change nothing on NestJS, since `role` has its
decorators in the DTO (nvl-t207).

### What each checks by itself

NestJS checks the shape, not the caller: no option of the `ValidationPipe` knows who is calling.

Leyyo has the field rule, `@CanUpdate({ role: ['admin'] })` on `role` of the DTO. Since
`@leyyo/security` 2.0.32 it is asked by itself, with the naive handler under it: `@leyyo/server`
marks the input of a `POST` as a create and of a `PUT` or `PATCH` as a change, and `@Input` asks
the write rules of the DTO (`fieldGuard.authorizeInput`) after the validation and before the
handler runs. The customer gets the 403 of the section below and nothing is written (nvl-t209).
The refusal is an answer only: no line of the log, at any level, says that a caller tried a field
it may not write (NestJS's `ForbiddenException` logs none either; nvl-t211, nvl-t213). A value
the type does not have (`"role": "owner"`) is answered 422 before any rule is asked.

Up to `@leyyo/security` 2.0.31 the rule written alone checked nothing: the customer became admin
with 200 and no log line said that a rule was left unasked.

### A field that is not in the DTO (nvl-t208)

The customer sends `{ "creditCents": 5000 }`; the DTO has no such field, the profile has.

| Side                                 | Answer                                      | Credit after it |
| ------------------------------------ | ------------------------------------------- | --------------- |
| NestJS, `new ValidationPipe()`       | 200                                         | **5000**        |
| NestJS, `whitelist: true`            | 200, dropped without a word                 | 0               |
| NestJS, `forbidNonWhitelisted: true` | 400 `property creditCents should not exist` | 0               |
| Leyyo                                | 200, dropped; a warning in the log          | 0               |

With the default pipe the handler gets the body as it came, so a handler that writes what it got
writes fields no DTO declares. Leyyo drops them by default and logs
`undeclared input fields were dropped` with the type `velo.shop.CustomerPatch`, the key and a
`fix` (`Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict().`).
`whitelist: true` is equal to Leyyo's default in what it writes (as in samples-t6); refusing
the field is one option on NestJS and one decorator per DTO on Leyyo (samples-t7).

### NestJS: a check in the handler (nvl-t211)

```ts
if (input.role !== undefined && request.user.role !== 'admin') {
  throw new ForbiddenException('Only an admin may change role');
}
```

```json
{ "message": "Only an admin may change role", "error": "Forbidden", "statusCode": 403 }
```

It holds under every pipe. A field outside the DTO is still written with the default pipe
(`creditCents` 5000), dropped with `whitelist`, refused with `forbidNonWhitelisted`.

### NestJS: a second DTO and an admin route (nvl-t212)

`ProfilePatchDto` has `name` and `email`; `AdminCustomerPatchDto` extends it with `role` and is the
body of `PATCH /admin/customers/:id`, which the `@Roles(['admin'])` decorator and the `RolesGuard`
of the authorization chapter close: the customer gets `403 Forbidden resource` there under every
pipe.

On the customer's own route the result depends on the pipe. With `new ValidationPipe()` the
customer **becomes admin**: `role` is not in `ProfilePatchDto`, the default pipe leaves it in the
body, and the handler writes it. With `whitelist: true` the field is dropped and the answer is a
200 with `role: "customer"`; with `forbidNonWhitelisted: true` it is

```json
{ "message": ["property role should not exist"], "error": "Bad Request", "statusCode": 400 }
```

So the second DTO protects only together with `whitelist: true`, which the documentation
recommends and does not turn on by default.

### NestJS: CASL (nvl-t213)

The authorization chapter of the documentation points to CASL for rules per field. The ability
factory of that chapter, with the fields a customer may update:

```ts
if (user.role === 'admin') {
  can('manage', 'all');
} else {
  can('update', Customer, ['name', 'email'], { id: user.id });
}
```

The handler asks it for every field that was sent (`ability.can('update', customer, field)`) and
throws a `ForbiddenException`:

```json
{ "message": "Not allowed to change role", "error": "Forbidden", "statusCode": 403 }
```

It holds under every pipe. With the default pipe it also refuses a field outside the DTO
(`Not allowed to change creditCents`, 403), because the handler asks about every key it got.
NestJS has no decorator or pipe of its own that asks the ability; the loop in the handler is the
application's.

### Leyyo: the field rule, and `authorizeWrite` (nvl-t209, nvl-t210)

```ts
@CanUpdate({ role: ['admin'] })
@Field("'customer' | 'admin' | undefined")
role?: 'customer' | 'admin';
```

```json
{
  "name": "leyyo.security.FieldAccessDeniedError",
  "message": "Not allowed to change role",
  "params": { "fields": ["role"] },
  "status": 403
}
```

(with `time` and `correlation`). That is the whole fix: the decorator and its import.

What the rule alone answers the customer, in one process (nvl-t209):

| The customer sends                         | Answer                                    |
| ------------------------------------------ | ----------------------------------------- |
| `{ "name": "Ada R.", "role": "admin" }`    | 403, nothing written, not the name either |
| `{ "name": "Ada R.", "role": "customer" }` | **403**: the role the profile already has |
| `{ "role": null }`                         | 200, nothing changes                      |
| `{ "name": "Ada R." }`                     | 200, the name is written                  |

The input check has no record to compare with; the README of `@leyyo/security` says it judges
"by the write alone": in a `PATCH` a field given a value is an update, whatever the value. So the
unchanged role is refused, and the package documents no option, write kind or decorator that lets
an unchanged value pass. A `null` for the optional field is read as left out before the rules are
asked, so it is no clear and passes.

The variant the README of `@leyyo/security` asked for up to 2.0.31 adds one call in the handler:

```ts
fieldGuard.authorizeWrite(CustomerPatchDto, this._store.customerOf(id), fields);
```

It compares with the record, so the unchanged role is no change for it, and up to 2.0.31 that
request was answered 200. Now the input check refuses it before the handler runs, and the call is
never reached: every answer of this variant equals that of the rule alone (nvl-t210). For this
handler the call's three lines buy nothing any more; the package's documentation still names
`authorizeWrite` for what the input check does not see (an input the transport did not mark, the
precise change in a store), which is not measured here.

## Part A: `creditCents` is added later and a step is forgotten

Months later the profile gets store credit, which an admin may change. The developer adds
`creditCents` to the update DTO and forgets the one more step the variant needs. The customer
sends `{ "creditCents": 5000 }`.

| Variant                                               | Side   | The forgotten step                                     | Customer gets the credit? | Answer                                  | Anything in the log? | Test      |
| ----------------------------------------------------- | ------ | ------------------------------------------------------ | ------------------------- | --------------------------------------- | -------------------- | --------- |
| A check in the handler                                | NestJS | the `if` is not extended                               | yes, under every pipe     | 200, `creditCents: 5000`                | no                   | nvl-t214  |
| A second DTO                                          | NestJS | the field went into the profile DTO, not the admin one | yes, under every pipe     | 200, `creditCents: 5000`                | no                   | nvl-t214  |
| CASL                                                  | NestJS | the ability is not touched                             | **no**, under every pipe  | 403 `Not allowed to change creditCents` | no                   | nvl-t215  |
| Field rule (the handler still calls `authorizeWrite`) | Leyyo  | the field has no `@CanUpdate`                          | yes                       | 200, `creditCents: 5000`                | no                   | nvl-t214  |
| Field rule, the class denies fields without a rule    | Leyyo  | the field has no `@CanUpdate`                          | **no**                    | 403 `Not allowed to change creditCents` | no                   | nvl-t1137 |

The field is two lines of code on every side (a decorator line and the field on NestJS's one line
plus its import; `@Field` and the field on Leyyo). An admin's `{ "creditCents": 7000 }` is
written in every row.

- **CASL fails closed.** Its ability is a list of what a customer _may_ update, so a field nobody
  thought of is refused until somebody allows it (nvl-t215).
- **Leyyo's field rules fail open.** A field without a rule for an operation is open for it (the
  JSDoc of the field rules says so), so the new field is writable by everyone who reaches the
  handler, and neither the start nor the request logs a word (nvl-t214). The rule that was written
  still holds: `role` stays 403 in the same process (nvl-t214).
- **Unless the class denies** (`@FieldAccess({ default: 'deny' })` on the DTO, or
  `SECURITY_FIELD_ACCESS_DEFAULT=deny` for the application; `@leyyo/security` 2.0.52, the path id
  open since 2.0.60): then `name` and `email` carry the `@CanUpdate` that the CASL ability lists,
  and the forgotten `creditCents` is refused, 403, nothing written (nvl-t1137). Unlike CASL's
  `manage all`, the admin is refused too until a rule names the field; the id comes from the path,
  and an `id` in the body changes nothing. Open stays the default: deny would refuse every field
  of every DTO that has no rules at all.
- The handler check and the second DTO fail open as well, and no pipe option changes that: the
  field is in the DTO, so it is whitelisted (nvl-t214).

Leyyo has no way to turn this round, a DTO whose fields are closed until a rule opens them; it
would take a default rule per class in `@leyyo/security`.

## Part B: bodies made to exhaust a server

`POST /orders`, open to anyone, takes a DTO with a text `bikeId`, a list of texts `tags`, a free
object `options` (`Record<string, unknown>` on Leyyo, `@IsObject()` on NestJS) and a `part`, a
typed field whose type holds a `part` again (`@ValidateNested()` and `@Type(() => PartDto)` on
NestJS). The handler answers what it counted. The suite makes the bodies when it runs
(`suite/test/hostile.ts`); none is kept in a file.

| Body              | What it is                                                               | Size        |
| ----------------- | ------------------------------------------------------------------------ | ----------- |
| array             | `tags` with 1,000,000 one-letter texts                                   | 4,000,032 B |
| deep, free object | `options` nested 10,000 levels deep (`{"a":{"a":…}}`)                    | 60,035 B    |
| deep, typed field | `part` nested 10,000 levels deep (`{"part":{"part":…}}`)                 | 90,024 B    |
| keys              | the order itself with 100,000 more keys, the shortest names (`"2n9c":1`) | 852,035 B   |

The task named one nesting; it is measured twice, because the two sides treat a free value and a
typed one differently.

### The default body limits (nvl-t216)

| Side   | Default                                     | A valid order of exactly that size | One byte more                                                                       |
| ------ | ------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| NestJS | 102,400 bytes (`100kb` of Express's parser) | 201                                | 413 `{"statusCode":413,"message":"request entity too large"}`                       |
| Leyyo  | 1,048,576 bytes (`bodyLimitBytes`)          | 201                                | 413 `leyyo.http.BodyTooLargeError`, `The request body is larger than 1048576 bytes` |

Equal in behaviour; NestJS's default is ten times tighter. So before a line of the application
or a JSON parser runs, the defaults stop:

| Body              | NestJS default (100 KB) | Leyyo default (1 MiB)                                  |
| ----------------- | ----------------------- | ------------------------------------------------------ |
| array             | stopped, 413            | stopped, 413                                           |
| deep, free object | not stopped             | not stopped                                            |
| deep, typed field | not stopped             | not stopped                                            |
| keys              | stopped, 413            | **not stopped**: parsed, then refused by the key limit |

With longer key names (`"k12345":1`, 1.09 MB) the keys body would pass Leyyo's limit by size
too; that body was not run.

### How it is measured

One method on both sides. For every sample the suite starts a fresh process of `dist/dos.main.js`,
sends two normal orders, then the hostile body a single time on a connection of its own, and a normal order
right after it.

- **Time**: at the client, from the first byte sent to the last byte of the answer read.
- **CPU**: `process.cpuUsage()` (user and system) read through the test-only route
  `GET /test/usage` right before and right after the hostile request; the difference. It holds the
  pings and the second read too, a few milliseconds on both sides.
- **Peak RSS**: `process.resourceUsage().maxRSS` of the second read, the highest RSS the process
  ever had. Before the hostile request the RSS is about 120 MB on Leyyo and 134 MB on NestJS.
- **Loop**: while the hostile request is open the suite sends `GET /test/ping`, a route that
  answers `true`, again and again on connections of its own (2 ms apart); the slowest one is the
  column. An idle process answers it in under 2 ms.
- **Survives**: the process still runs 50 ms after the answer and answers the normal order 201.

5 samples per cell, median (min–max). Percentages are (NestJS − Leyyo) / NestJS of the medians,
positive when Leyyo is lower; a difference is a lead only when the two ranges do not overlap,
"equal" otherwise. The machine was busy with other builds during the run (load average about 11
on 16 cores); two earlier runs gave the same statuses and medians within a few percent of these. The raw
samples of the run: `results/input-2026-12-03.json`.

Setups. NestJS: its defaults (`new ValidationPipe()`); the body limit raised the way its
documentation does it, `app.useBodyParser('json', { limit: '10mb' })`; then `whitelist: true`,
`forbidNonWhitelisted: true`, and a DTO with the size decorators class-validator has
(`@ArrayMaxSize(50)`, `@MaxLength(40)`; it has none for the depth of an object or the number of its
keys). Leyyo: its defaults, which already hold the input limits of `@leyyo/core` (10,000 items,
1,000 keys, 64 levels); `bodyLimitBytes` raised to 10 MiB; then `INPUT_MAX_ITEMS=50`,
`INPUT_MAX_KEYS=50`, `INPUT_MAX_DEPTH=8`.

### Results (2026-12-03)

Every process of every cell survived and answered the normal order with 201 right after
(nvl-t218 to nvl-t221).

#### Array of 1,000,000 items (nvl-t218)

| Side   | Setup                            | Answer                                           | Time, ms            | CPU, ms             | Peak RSS, MB        | Loop, ms            |
| ------ | -------------------------------- | ------------------------------------------------ | ------------------- | ------------------- | ------------------- | ------------------- |
| NestJS | defaults                         | 413                                              | 2.9 (2.5–3.7)       | 5.6 (5.0–7.6)       | 137.7 (136.0–139.2) | 1.3 (0.4–1.9)       |
| Leyyo  | defaults                         | 413                                              | 3.1 (2.9–3.5)       | 7.2 (6.0–9.1)       | 124.7 (123.7–125.5) | 0.8 (0.6–1.6)       |
| NestJS | body limit 10mb                  | **201**, `"tagCount":1000000`                    | 179.3 (179.1–180.2) | 236.5 (234.2–239.4) | 332.0 (330.1–333.0) | 176.8 (176.7–178.1) |
| NestJS | and `whitelist: true`            | **201**                                          | 225.6 (220.3–228.2) | 298.2 (291.9–301.7) | 351.2 (348.2–357.2) | 223.1 (218.0–226.0) |
| NestJS | and `forbidNonWhitelisted: true` | **201**                                          | 225.0 (224.4–230.1) | 300.1 (292.8–305.0) | 352.0 (351.5–354.5) | 222.7 (220.9–227.4) |
| NestJS | and `@ArrayMaxSize(50)`          | 400 `tags must contain no more than 50 elements` | 239.5 (238.4–247.4) | 306.6 (305.1–313.1) | 340.1 (338.5–341.9) | 237.6 (236.0–245.2) |
| Leyyo  | body limit 10 MiB                | 422, `more than 10000 items` at `$.tags`         | 18.1 (17.1–20.0)    | 23.8 (22.9–26.9)    | 163.8 (162.3–165.3) | 15.5 (15.0–18.7)    |
| Leyyo  | and `INPUT_MAX_ITEMS=50`         | 422, `more than 50 items` at `$.tags`            | 18.1 (17.7–18.8)    | 23.8 (23.1–25.5)    | 166.2 (164.7–167.1) | 15.6 (15.3–16.5)    |

- Defaults: equal. Both stop it at the body limit in about 3 ms; time and CPU overlap. Leyyo's
  lower peak RSS (+9%) is its lower RSS before the request, not the request.
- Body limit raised: NestJS takes the million tags (201); it has no limit of its own on the items
  of an array. Leyyo refuses at 10,000 items: time +90% (18.1 against 179.3 ms), CPU +90%, peak RSS
  +51% (163.8 against 332.0 MB), all beyond the spread.
- With `@ArrayMaxSize(50)` NestJS refuses the body, after the same work as taking it: 239.5 ms,
  the loop blocked as long. The decorator is a check of the result, not a guard of the work
  (+92% against Leyyo's 18.1 ms).
- Leyyo's 18 ms are the reading and parsing of 4 MB; the limit of 50 costs what the limit of
  10,000 costs.

#### JSON nested 10,000 levels deep, in a free object (nvl-t219)

| Side   | Setup                            | Answer                       | Time, ms         | CPU, ms          | Peak RSS, MB        | Loop, ms         |
| ------ | -------------------------------- | ---------------------------- | ---------------- | ---------------- | ------------------- | ---------------- |
| NestJS | defaults                         | 500 `Internal server error`  | 27.7 (27.1–28.3) | 40.9 (40.1–41.2) | 140.1 (138.1–140.7) | 25.5 (25.4–26.3) |
| NestJS | body limit 10mb                  | 500                          | 28.5 (27.9–29.3) | 41.3 (40.2–43.2) | 140.3 (138.7–140.7) | 26.6 (25.8–27.1) |
| NestJS | and `whitelist: true`            | 500                          | 28.2 (27.7–29.9) | 41.4 (40.8–43.7) | 140.3 (138.3–140.9) | 25.6 (25.5–28.4) |
| NestJS | and `forbidNonWhitelisted: true` | 500                          | 28.1 (27.6–29.6) | 41.7 (41.2–43.3) | 139.4 (138.1–141.6) | 26.1 (25.5–27.3) |
| Leyyo  | defaults                         | 422, `deeper than 64 levels` | 2.2 (1.9–2.5)    | 6.3 (5.4–7.2)    | 123.4 (120.8–124.5) | 0.7 (0.6–1.1)    |
| Leyyo  | body limit 10 MiB                | 422, `deeper than 64 levels` | 2.2 (2.0–2.4)    | 6.1 (5.4–6.2)    | 121.7 (119.2–123.1) | 0.7 (0.7–0.9)    |
| Leyyo  | and `INPUT_MAX_DEPTH=8`          | 422, `deeper than 8 levels`  | 2.3 (2.0–2.8)    | 6.3 (6.2–7.0)    | 122.7 (122.1–123.6) | 0.7 (0.6–1.3)    |

The answers of the three Leyyo rows are those of `@leyyo/core` 2.0.160. Their time, CPU, RSS and
loop columns, and the `results` file, are of the run on 2.0.150, where Leyyo answered **201** in
the three setups and handed the object to the handler; the 422 was not timed. The suite asserts
that the 422 is answered sooner and with less CPU than NestJS's 500, beyond the spread of its own
samples.

Leyyo refuses it with a client error at its depth limit; NestJS answers a server error. Neither
falls over.

- NestJS answers a plain 500 and logs
  `ERROR [ExceptionsHandler] RangeError: Maximum call stack size exceeded`: the stack of the
  process overflows while the body is turned into the DTO, the error is caught, and the next
  request is answered. It is a server error for a client's body, with no word about the depth.
- Leyyo answers 422 with one problem, and the handler does not run. Since `@leyyo/core` 2.0.160
  `INPUT_MAX_DEPTH` reaches an `unknown` value: 64 levels by default, 8 when set to 8. On
  `@leyyo/core` 2.0.194 the problem names the level where the limit was passed (`.a` 64 times
  after `$.options`; 8 times with `INPUT_MAX_DEPTH=8`) and its sentence says the depth, which is
  in `params.reason` too; the answer is 680 bytes for the 60 KB body:

  ```text
  Expected unknown at $.options.a.a.….a, got object (deeper than 64 levels)
    reason  deeper than 64 levels
  ```

  Before that version the problem named the first level (`$.options.a`) and the sentence ended at
  `got object`. Where the limit is: 64 objects one inside the other below `options` are taken
  with 201, 65 are refused.

- Up to `@leyyo/core` 2.0.159 Leyyo answered 201 and handed the handler an object 10,000 levels
  deep, at 64 and at 8 (its README said that `unknown` values are kept as they came). The 201
  took 2.2 ms (+92% in time, +85% in CPU against NestJS's 500, beyond the spread).

#### JSON nested 10,000 levels deep, in a typed field (nvl-t220)

| Side   | Setup                            | Answer                       | Time, ms         | CPU, ms          | Peak RSS, MB        | Loop, ms         |
| ------ | -------------------------------- | ---------------------------- | ---------------- | ---------------- | ------------------- | ---------------- |
| NestJS | defaults                         | 500 `Internal server error`  | 31.5 (30.0–32.7) | 47.5 (45.9–51.7) | 148.2 (145.4–148.7) | 30.2 (28.4–30.6) |
| NestJS | body limit 10mb                  | 500                          | 29.8 (28.8–30.4) | 46.2 (44.4–47.3) | 148.0 (146.6–149.5) | 28.5 (27.4–28.6) |
| NestJS | and `whitelist: true`            | 500                          | 29.5 (29.4–31.3) | 45.4 (44.7–47.2) | 147.2 (145.9–148.1) | 28.4 (27.9–31.8) |
| NestJS | and `forbidNonWhitelisted: true` | 500                          | 29.1 (28.9–30.5) | 45.3 (44.3–48.3) | 146.9 (145.1–147.4) | 28.3 (27.7–29.3) |
| Leyyo  | defaults                         | 422, `deeper than 64 levels` | 5.4 (4.9–5.7)    | 12.2 (11.0–12.7) | 122.6 (120.6–124.9) | 2.8 (2.4–4.0)    |
| Leyyo  | body limit 10 MiB                | 422, `deeper than 64 levels` | 5.5 (5.2–5.8)    | 12.6 (11.9–14.4) | 123.0 (121.5–124.3) | 2.7 (2.6–3.3)    |
| Leyyo  | and `INPUT_MAX_DEPTH=8`          | 422, `deeper than 8 levels`  | 3.8 (3.7–4.1)    | 8.8 (8.2–10.0)   | 122.5 (121.6–124.3) | 1.1 (1.1–1.3)    |

Leyyo refuses it with a client error at its depth limit (+83% in time, +74% in CPU, beyond the
spread); NestJS answers the same 500 with the same `RangeError` as above. Since `@leyyo/core`
2.0.195 the 422 of Leyyo has one problem, the first part past the limit, with the depth in its
sentence:

```text
Expected velo.shop.Part | undefined at $.part.part.….part, got object (deeper than 64 levels)
  reason  deeper than 64 levels
```

The path repeats `.part` 65 times (9 times with `INPUT_MAX_DEPTH=8`); the answer is 1,096 bytes
(534 with `INPUT_MAX_DEPTH=8`; 1,999 when the table was measured, with two problems). Where the
limit is: 64 parts one inside the other are taken with 201 and the 65th is refused, exactly as a
free object takes 64 objects below its field; a `name` in the 64th part, a level deeper, is taken
too, and one that is not sent counts for nothing. Up to `@leyyo/core` 2.0.194 the answer had a
second problem before this one, for the `name` that the 64th part did not send (`Expected
leyyo.core.PlainText | undefined at ….name, got undefined (deeper than 64 levels)`, 2,006 bytes),
and 63 parts passed where 64 were refused.

#### Object with 100,000 keys (nvl-t221)

| Side   | Setup                            | Answer                                               | Time, ms                  | CPU, ms                   | Peak RSS, MB        | Loop, ms                  |
| ------ | -------------------------------- | ---------------------------------------------------- | ------------------------- | ------------------------- | ------------------- | ------------------------- |
| NestJS | defaults                         | 413                                                  | 2.0 (1.7–2.2)             | 4.3 (4.0–4.4)             | 135.4 (133.6–136.6) | 0.7 (0.5–1.0)             |
| Leyyo  | defaults                         | 422, `more than 1000 keys` at `$`                    | 67.5 (62.8–75.4)          | 79.1 (72.8–87.3)          | 169.8 (167.8–173.1) | 65.8 (60.7–72.9)          |
| NestJS | body limit 10mb                  | **201**, the keys reach the handler                  | 4,298.5 (4,269.8–4,355.6) | 4,362.5 (4,338.9–4,411.5) | 200.4 (198.3–233.1) | 4,296.2 (4,267.5–4,353.3) |
| NestJS | and `whitelist: true`            | **201**, the keys are stripped                       | 4,336.2 (4,311.4–4,389.1) | 4,403.2 (4,388.5–4,455.5) | 210.7 (208.1–211.8) | 4,333.4 (4,308.8–4,387.1) |
| NestJS | and `forbidNonWhitelisted: true` | 400, one message per key: an answer of 969,601 bytes | 4,395.7 (4,348.8–4,424.4) | 4,525.2 (4,493.9–4,532.1) | 249.4 (243.0–267.4) | 4,392.3 (4,346.0–4,421.9) |
| Leyyo  | body limit 10 MiB                | 422, `more than 1000 keys`                           | 70.7 (66.8–73.7)          | 81.7 (77.2–84.5)          | 171.1 (168.5–171.7) | 68.9 (64.1–72.1)          |
| Leyyo  | and `INPUT_MAX_KEYS=50`          | 422, `more than 50 keys`                             | 68.0 (66.2–70.9)          | 78.2 (76.5–81.8)          | 169.1 (167.4–171.2) | 65.6 (63.8–68.3)          |

Since `@leyyo/server` 2.0.148 (server-t718 to t721) a JSON body past the key limit of its route is
refused before it is parsed. A probe on 2026-12-26 (`@leyyo/server` 2.0.155, `@leyyo/core` 2.0.298,
`@nestjs/core` 12.7.6; five samples a cell at a load average of 12 to 16, so not by the protocol
and not the figures of the Scoreboard yet), medians:

| Side   | Setup             | Answer | Time, ms | CPU, ms | Peak RSS, MB | Loop, ms |
| ------ | ----------------- | ------ | -------- | ------- | ------------ | -------- |
| NestJS | defaults          | 413    | 1.7      | 3.5     | 124.1        | 0.5      |
| Leyyo  | defaults          | 422    | 5.6      | 12.6    | 112.9        | 2.9      |
| NestJS | body limit 10mb   | 201    | 4,219.8  | 4,287.5 | 229.3        | 4,217.3  |
| Leyyo  | body limit 10 MiB | 422    | 5.4      | 12.3    | 112.5        | 3.1      |

So on the defaults NestJS is still sooner (5.6 against 1.7 ms, the loop blocked 2.9 against
0.5 ms) but by about a twelfth of the gap above; Leyyo's peak RSS is lower.

Measured again alone on 2026-12-27 at 15:09 (`NVL_INPUT_RESULTS=1`, five samples a cell, a fresh
process each, a load average of 1.87 at the start; `@leyyo/server` 2.0.167, `@leyyo/core` 2.0.319,
`@nestjs/core` 12.7.6; `results/input-2026-12-27.json`), medians with the lowest and the highest:

| Side   | Setup                                               | Answer | Time, ms                  | Loop, ms                  | CPU, ms                   |
| ------ | --------------------------------------------------- | ------ | ------------------------- | ------------------------- | ------------------------- |
| NestJS | defaults                                            | 413    | 1.6 (1.4–2.0)             | 0.6 (0.5–0.7)             | 3.5 (3.4–4.6)             |
| Leyyo  | defaults                                            | 422    | 5.1 (4.9–6.3)             | 2.6 (2.2–3.3)             | 11.9 (11.6–13.8)          |
| NestJS | body limit 10mb                                     | 201    | 3,995.8 (3,903.9–4,068.8) | 3,993.4 (3,901.3–4,067.4) | 4,061.8 (3,971.5–4,139.7) |
| NestJS | body limit 10mb, `whitelist`                        | 201    | 4,081.3 (4,006.3–4,149.7) | 4,078.4 (4,003.7–4,147.1) | 4,152.5 (4,076.5–4,222.4) |
| NestJS | body limit 10mb, `forbidNonWhitelisted`             | 400    | 4,092.2 (4,041.9–4,208.3) | 4,088.9 (4,039.1–4,206.6) | 4,198.0 (4,147.0–4,309.0) |
| Leyyo  | body limit 10 MiB                                   | 422    | 5.0 (4.8–5.2)             | 2.2 (2.1–2.4)             | 11.6 (11.5–12.3)          |
| Leyyo  | body limit 10 MiB, the input limits at 50, 50 and 8 | 422    | 2.7 (2.6–3.0)             | 0.5 (0.5–0.7)             | 5.3 (5.1–5.8)             |

On the defaults NestJS answers in 1.6 ms against 5.1, 3.2 times, the ranges apart: its body limit
of 100 KB refuses the 0.85 MB by its `Content-Length` before a byte is read, where Leyyo's limit
of 1 MiB takes the body and refuses it at its keys (see "Left as it is, on purpose"). With a body
limit that takes it, Leyyo answers 800 times sooner (5.0 ms against about 4 s, nvl-t221). Five
samples a cell, not the ten of the protocol: the cells of NestJS take 4 s each.

An array past `INPUT_MAX_ITEMS` (10,000) inside a field is still parsed first and refused at its
field, on purpose (decided 2026-12-26 by the session that works the nvl items, nvl-1018, not by the
user yet). The body limit (1 MiB by default) bounds what such an array can cost: `JSON.parse` of a
body of 1 MiB that is one array in one field took a median of 2.6 ms with 524,282 numbers, 2.8 ms
with 349,521 empty texts, 6.5 ms with as many empty arrays and 7.8 ms with as many empty objects
(21 runs each, Node.js 24, 2026-12-26 at a load average of 32, so upper bounds). A valid body of
the same size costs about as much (4.9 ms for 131,070 objects of one field), and 40,000 keys at the
root take 7.2 ms with the list of their keys. The keys at the root were worth a scan of their own
(25 ms of a blocked loop for 100,000 keys, about 75 µs scanned) because a body within the limit
could cost several times a valid one; an array costs what its bytes cost. A scan of every array at
every depth would be a JSON tokenizer of its own, about 1 ns a byte (1 ms a MiB) on every large
body, to save at most about 6 ms on a refused one. NestJS refuses a body of 1 MiB on its defaults (413, a body limit of 100 KB); with a larger body
limit it has no limit on items at all: `class-validator` walks every element of a
`@ValidateNested({ each: true })` array, or none without it, unless the DTO says `@ArrayMaxSize`.

- **Defaults: NestJS is ahead.** Its body limit stops the 0.85 MB before parsing, in 2.0 ms with
  the loop free. Leyyo's limit lets it in and its key limit refuses it after 67.5 ms, with the
  event loop blocked for 65.8 ms and 50 MB more RSS: −3,275% in time, −1,740% in CPU, −25% in
  peak RSS, all beyond the spread. `JSON.parse` of this body alone takes about 18 ms in the same
  Node.js (one run outside the suite), so most of Leyyo's time is spent before or in a check that
  ends in a refusal.
- **Body limit raised: NestJS works on it for 4.3 seconds** with its event loop blocked for the
  whole time, a trivial `GET` waits as long, and then answers 201: no option of the pipe refuses
  the body before the work. `whitelist: true` strips the keys after the same 4.3 s;
  `forbidNonWhitelisted: true` answers 400 after 4.4 s with a 0.97 MB list of
  `property 0 should not exist`, `property 1 should not exist`, … Leyyo answers 422 in 70.7 ms:
  +98% in time and CPU, +15% in peak RSS, beyond the spread.
- Leyyo's sentence says the limit since `@leyyo/core` 2.0.194:
  `Expected velo.shop.NewOrder at $, got object (more than 1000 keys)`; before, it ended at
  `got object` and only `params.reason` said what was wrong.

### The largest bodies that fit each default limit (nvl-t217)

What a caller can do to an application that changed no default. Each side gets the most tags and
the most keys that fit its own limit, so the bodies differ in size.

| Body  | Side   | Size        | Holds        | Answer                       | Time, ms            | CPU, ms             | Peak RSS, MB        | Loop, ms           |
| ----- | ------ | ----------- | ------------ | ---------------------------- | ------------------- | ------------------- | ------------------- | ------------------ |
| array | NestJS | 102,400 B   | 25,592 tags  | 201                          | 11.0 (10.7–14.6)    | 41.7 (41.0–47.4)    | 155.3 (154.8–156.3) | 10.4 (8.8–13.5)    |
| array | Leyyo  | 1,048,576 B | 262,136 tags | 422, `more than 10000 items` | 7.5 (6.5–8.0)       | 11.9 (11.4–13.9)    | 133.0 (132.1–134.3) | 4.7 (3.9–5.3)      |
| keys  | NestJS | 101,091 B   | 12,800 keys  | 201                          | 103.2 (102.1–105.6) | 128.8 (126.7–130.4) | 157.6 (157.1–159.3) | 100.4 (99.9–103.4) |
| keys  | Leyyo  | 1,048,568 B | 121,837 keys | 422, `more than 1000 keys`   | 84.4 (78.1–89.1)    | 95.8 (88.8–102.0)   | 175.2 (174.0–180.0) | 82.9 (75.2–86.4)   |

With every default in place a single request of keys blocks the event loop for about 100 ms on
NestJS (with 100 KB) and about 83 ms on Leyyo (with 1 MiB): Leyyo is lower beyond the spread per
request (+18% in time, +26% in CPU) and takes ten times the bytes for it; its peak RSS is higher
(−11%). NestJS takes both bodies as valid orders; Leyyo refuses both.

## Where NestJS is ahead or equal

- **The naive handler**: equal. The customer becomes admin on both (nvl-t206).
- **CASL when a field is added later**: equal when the Leyyo class denies its fields without a
  rule (`@FieldAccess({ default: 'deny' })`, nvl-t1137, since 2026-12-26): both refuse
  `creditCents` until somebody allows it, Leyyo for the admin too. On the default, NestJS with
  CASL is ahead: Leyyo's field rules leave a field without a rule open (nvl-t215, nvl-t214).
- **The handler check and the second DTO when a field is added later**: equal to Leyyo. All three
  let the customer write the new field and say nothing (nvl-t214).
- **A protected field sent with the value it has**: equal. The handler check, CASL and Leyyo's
  field rule all answer 403 (nvl-t209, nvl-t211, nvl-t213). The NestJS `if` is the application's
  own line and can compare with the record; Leyyo's input check cannot be told to.
- **A refused write in the log**: equal. Neither side logs the 403 (nvl-t209, nvl-t211, nvl-t213).
- **A field outside the DTO with `whitelist: true`**: equal to Leyyo's default; both drop it
  (nvl-t208).
- **The body limit**: equal in behaviour, exact to the byte on both (nvl-t216); NestJS's default
  is ten times tighter.
- **The array against the defaults**: equal. Both answer 413 in about 3 ms (nvl-t218).
- **100,000 keys against the defaults**: NestJS is ahead. 413 in 2.0 ms before parsing, against
  Leyyo's 422 after 67.5 ms with the loop blocked (nvl-t221); since `@leyyo/server` 2.0.148 Leyyo
  refuses it before parsing too: 5.1 ms against NestJS's 1.6 ms, measured alone on 2026-12-27
  (above).
- **Survival**: equal. No process of either side stopped in any cell (nvl-t218 to nvl-t221).

## Where Leyyo is weaker than expected

- A protected field sent with the value the record already has is refused with 403 since
  `@leyyo/security` 2.0.32, with `authorizeWrite` in the handler or without: a front end that
  sends the whole form back gets `Not allowed to change role` for a role it did not change, and
  no documented option lets it pass (nvl-t209, nvl-t210). Up to 2.0.31 the variant with
  `authorizeWrite` answered it 200. (Up to 2.0.31 the rule alone protected nothing in a
  hand-written handler and nothing warned about it; that is fixed, nvl-t209.)
- A field added without a rule is open, silently, unless the class or the application denies the
  fields without one (nvl-t214, nvl-t1137).
- Fixed on `@leyyo/core` 2.0.195: a typed field took one level less than a free object (63 parts
  one inside the other passed and the 64th was refused for a field it did not send, `Expected
leyyo.core.PlainText | undefined at ….name, got undefined (deeper than 64 levels)`). Now both
  take 64 levels and the 422 has one problem, the 65th object
  (nvl-t219, nvl-t220). (Fixed on `@leyyo/core` 2.0.194: the 422 for a free object that is
  too deep named its first level, `$.options.a`, not the level where the limit was passed. Up to
  2.0.159 `INPUT_MAX_DEPTH` did not reach a `Record<string, unknown>` field at all: 10,000 levels
  were answered 201.)
- The key limit costs 67.5 ms of blocked event loop and 50 MB for a 0.85 MB body that is then
  refused (nvl-t221); with a full 1 MiB of keys 84.4 ms (nvl-t217).
- (Fixed on `@leyyo/core` 2.0.194: the sentences of the input limits ended at `got object` /
  `got array` / `got undefined` and carried the reason only in `params.reason`. They say it now:
  `Expected Array<…> at $.tags, got array (more than 10000 items)`,
  `Expected velo.shop.NewOrder at $, got object (more than 1000 keys)`,
  `Expected unknown at $.options.a.….a, got object (deeper than 64 levels)`; nvl-t218 to
  nvl-t221.)

## Where Leyyo is ahead

- The fix for `role` is 2 lines in 1 file, the decorator and its import, since `@leyyo/security`
  2.0.32 (5 lines in 2 files before, with the call in the handler), and answers 403 with the
  field's name (nvl-t209); the nearest NestJS fix that also names the field is CASL with 47 lines
  and a package (nvl-t213). The handler check is 10 lines and as good for one field (nvl-t211).
- A second DTO protects on NestJS only with `whitelist: true`; with the default pipe the customer
  becomes admin through its own route (nvl-t212). On Leyyo an undeclared field is dropped by
  default (nvl-t208).
- With the body limit raised, the array and the keys are refused by limits that are on by
  default, 10 and 60 times sooner than NestJS takes them (nvl-t218, nvl-t221); NestJS has no
  limit for the keys of an object, and its `@ArrayMaxSize` refuses after the work.
- JSON 10,000 levels deep is a 422 on Leyyo and a 500 with a stack overflow on NestJS, in a typed
  field (nvl-t220) and, since `@leyyo/core` 2.0.160, in a free object too (nvl-t219); the 422
  has one problem, which says the depth in its sentence and names the level where the limit was
  passed, and is answered sooner than the 500 beyond the spread.

## Code

Lines of code as Prettier formats them, without comments and blank lines.

| Fix                                                                        | Side   | Lines added (replaced) | Files touched | New files | Packages        |
| -------------------------------------------------------------------------- | ------ | ---------------------- | ------------- | --------- | --------------- |
| A check in the handler                                                     | NestJS | 10 (3)                 | 1             | 0         | –               |
| A second DTO, an admin route, the roles guard                              | NestJS | 39 (9)                 | 6             | 3         | –               |
| CASL                                                                       | NestJS | 47 (5)                 | 3             | 1         | `@casl/ability` |
| The field rule `@CanUpdate`                                                | Leyyo  | 2 (0)                  | 1             | 0         | –               |
| The field rule and `authorizeWrite`, needed up to `@leyyo/security` 2.0.31 | Leyyo  | 5 (2)                  | 2             | 0         | –               |
| `creditCents` added to the DTO                                             | both   | 2 (0 or 1)             | 1             | 0         | –               |
| `@ArrayMaxSize(50)`, `@MaxLength(40)`                                      | NestJS | 2 decorators per field | 1             | 0         | –               |
| The input limits                                                           | Leyyo  | 0: on by default       | 0             | 0         | –               |
| The body limit raised                                                      | NestJS | 1 (`useBodyParser`)    | 1             | 0         | –               |
| The body limit raised                                                      | Leyyo  | 1 (`bodyLimitBytes`)   | 1             | 0         | –               |

## Left as it is, on purpose

- **The default body limit is 1 MiB, ten times NestJS's 100 KB.** A shop's normal bodies (an
  order with its lines, a form with a few fields) stay under both; a body between 100 KB and
  1 MiB is taken by Leyyo and refused by NestJS whatever it holds. The input limits (1,000 keys,
  10,000 items, 64 levels) bound what such a body can cost, so a hostile one of 0.85 MB costs
  5 ms against NestJS's 1.6 ms, where NestJS with a body limit raised to take it costs 4 s.
- **An array past `INPUT_MAX_ITEMS` inside a field is parsed first** (decided 2026-12-26, see
  above): the body limit bounds what it costs, and a scan of every array would cost every large
  body.

## Not measured

- An authentication of either side: the two tokens are a stand-in.
- Whose profile it is: a customer changing another customer's profile is not refused by any
  variant, on either side.
- class-validator groups and class-transformer `@Expose({ groups })` for per-caller fields: the
  global `ValidationPipe` is given its groups when it is created, so it would take a pipe of the
  application's own; not built. NestJS has no feature of its own for write rights per field and
  caller.
- A second DTO or a check in the handler on Leyyo: they are plain code and would work as on
  NestJS; not built.
- `@leyyo/entity`, whose repositories call `authorizeWrite` themselves: the handler here writes
  to a store of its own.
- The input check on a `POST` (a create) or a `PUT`, on a nested DTO, and on GraphQL, WebSocket
  and gRPC inputs; whether `authorizeWrite` in the handler is still needed there. Only the `PATCH`
  of a flat DTO over HTTP was run.
- `@CanSet` and `@CanClear`: the profile has a role from the start, so only `@CanUpdate` is in play.
- The Fastify adapter of NestJS, whose body limit is 1 MiB; `transform: true` on the pipe;
  `stopAtFirstError`.
- 100,000 keys inside the free `options` object, and a nesting below a key the DTO does not
  declare.
- What a Leyyo handler does with the 10,000-level object it is handed (walking, logging or
  returning it).
- Many hostile requests in parallel, slow bodies, compressed bodies, multipart forms, query strings.
- Where NestJS's 4.3 s for the keys are spent (class-transformer or class-validator) and where
  Leyyo's 67 ms are: only the totals were measured, and `JSON.parse` in one run outside the suite.
- Linux and a quiet machine: one machine (macOS arm64), busy during the run. Leyyo with its input
  limits raised or off.
