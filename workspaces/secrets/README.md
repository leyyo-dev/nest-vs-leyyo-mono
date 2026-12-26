# Personal data and secrets

Where a personal field of a record and a secret of the environment show up, on NestJS 12 and on
Leyyo (nvl-21, nvl-30). Part A follows the email, phone and tax number of a customer through the
log, the answers of errors and a chain of three errors. Part B follows a database password and an
API key read from the environment: `process.env` after the start, a child process, the log, the
params of an error, a failed start, a crash and its diagnostic report. Every entry point is built
with its application's compiler settings and started from `dist/` as a process of its own; the
suite asserts what that process wrote and answered.

```sh
npm test -w @leyyo/nest-vs-leyyo-secrets
```

It needs no container.

Tested (2026-12-03, macOS): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common`
12.6.3 on Express, `@nestjs/config` 12.1.1, class-validator 0.15.1, class-transformer 0.5.1, and as
rows of their own nestjs-pino 5.3.2 (pino 10.4.0, pino-http 11.0.0); `@leyyo/core` 2.0.160,
`@leyyo/server` 2.0.69 on `@leyyo/server-node` 2.0.22.

The NestJS side is written as its documentation tells: the default logger and the default
exception filter, and as the row that scores, the same default logger with its `redact` option
(`new ConsoleLogger({ redact: [...] })`, the "Logger" page; `@nestjs/common` 12.7.6, nvl-t1102,
nvl-t1103); the rows without `redact` are the setup written first and stay as a record, exceptions of `@nestjs/common` with a body, `@nestjs/config` with a namespace
(`registerAs`) and the `validate` function of the "Configuration" page. nestjs-pino, a community
package, is a row of its own, set up as its README tells (`app.useLogger`,
`LoggerErrorInterceptor`), with pino's `redact` and three lists of paths. The Leyyo side marks the
three fields `@Pii()` and the two secrets `@Secret()` and logs JSON, its default.

The only secret value of the topic is `Foobar123!!`, a test value; the API key is
`Foobar123!!-key`. The customers are made up (`ada@velo.example`, `+905550001122`,
`TR-4471-2290-18`).

`workspaces/mistakes` measured an object with a `password` key in a log call (mistake 7, nvl-t115,
nvl-t116): Leyyo masks that key by its name, the default logger of NestJS does not, nestjs-pino
does when the path is listed. Those rows are not repeated here.

## Part A: a personal field of a record

`CustomerDto` has `id`, `city`, `email`, `phone` and `taxNo`. Twelve routes put the record
somewhere a reader may see it; both applications have the same routes.

What each side writes for it:

```ts
// Leyyo: on the field of the DTO
@Field('leyyo.core.Email')
@Pii()
email!: string;

// NestJS: the names in the options of its default logger, matched at any depth
new ConsoleLogger({ redact: ['email', 'phone', 'taxNo'] });
// with nestjs-pino, a list of paths in the logger's options
LoggerModule.forRoot({ pinoHttp: { redact: ['email', 'phone', 'taxNo'] } });
```

The lists of the nestjs-pino rows (`nest/src/pii-pino/redact-paths.ts`):

- **3 paths**, what a team lists first: `email`, `phone`, `taxNo`.
- **16 paths**, after reading the handlers and the first logs: the three names; `*.email`,
  `*.phone`, `*.taxNo`; `customers[*].` and each name; `err.response.email`; `err.response.customer.`
  and each name; `err.params.customer.` and each name.

### NestJS's `redact` option: the row that scores (nvl-t1102, nvl-t1103)

The "Logger" page of NestJS 12 documents a `redact` option of `ConsoleLogger`: key names (or
dotted paths), compared case-insensitively at any depth, through objects, lists, class instances
and errors with their `cause` chain; the message and the stack of an error and a string message
are printed as they are (`@nestjs/common/services/console-logger.service.d.ts:106-121`,
`services/utils/redact.util.js`). `nest/src/pii-redact.main.ts` and `nest/src/env-redact.main.ts`
start the same applications with it, one option and the names Leyyo marks: the three `@Pii`
fields, the two `@Secret` fields.

| Place (Part A, the log)                                      | NestJS, `redact` (3 names)                                                                                                  | Leyyo                                                                                               |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| the record as the line, inside an object, in a list          | masked (`[REDACTED]`)                                                                                                       | masked                                                                                              |
| the values copied out, under `email`, `contact`, `reference` | `contact`, `reference` clear                                                                                                | masked                                                                                              |
| a plain row of the store, no DTO                             | masked                                                                                                                      | masked with `LOG_PII_KEYS=taxNo` (1 name; email, phone by default); without it the tax number clear |
| the values written into the text of the line                 | clear                                                                                                                       | clear                                                                                               |
| a 409 (any)                                                  | not logged                                                                                                                  | not logged                                                                                          |
| a 500 with the record and `reference` in its params          | the record masked, `reference` clear                                                                                        | masked                                                                                              |
| the chain of three errors                                    | the params of every cause masked; the email clear in the message, the stack and the body's `message` of the innermost cause | masked at every level, in the stack too                                                             |
| **what the caller of a 409 gets**                            | **the values in clear** (`redact` is the log only)                                                                          | **masked**                                                                                          |

| Place (Part B)                                                                | NestJS, `redact` (2 names)                | Leyyo, `@Secret` |
| ----------------------------------------------------------------------------- | ----------------------------------------- | ---------------- |
| the line at the start, a config dump through the logger                       | masked                                    | masked           |
| the params of a 500: the namespace                                            | masked                                    | masked           |
| the params of a 500: the values under `password`, `credential`, in an address | clear                                     | masked           |
| the params of a 409, as the caller gets them                                  | clear                                     | masked           |
| `process.env`, a child process, the diagnostic report                         | unchanged: both secrets (a logger option) | neither          |
| a text, `JSON.stringify`, an uncaught error                                   | clear                                     | clear            |

So the sentence "NestJS has nothing in the framework" of the first rows does not hold for the log:
one documented option masks by name at every depth, the causes included. On a plain row of the
store both mask the tax number once it is named: three names in `redact`, one in `LOG_PII_KEYS`
(Leyyo knows `email` and `phone` by default; nvl-t224). What
stays Leyyo's: a value is masked by what it is, not by the key it sits under (`contact`,
`reference`, `credential`, the address), the answer of a 409 is masked too, the texts of the
causes are masked in the stack, and `@Secret` takes the values out of `process.env`, the children
and the reports, which no logger option can. The list of names is the team's to keep: a name not
in it (`password` here) stays in clear.

### In the log, as first written (no `redact`)

"clear" is the value as it came; "masked" is `[Redacted]` on pino and, on Leyyo,
`a***@velo.example` for the email and `***` for the two others. The cells name the fields when
only some are in clear.

| Place                                                         | NestJS, default logger and filter | nestjs-pino, no `redact`                     | nestjs-pino, 3 paths         | nestjs-pino, 16 paths                | Leyyo                                     | Test     |
| ------------------------------------------------------------- | --------------------------------- | -------------------------------------------- | ---------------------------- | ------------------------------------ | ----------------------------------------- | -------- |
| 1: the record as the log line                                 | clear                             | clear                                        | masked                       | masked                               | masked                                    | nvl-t222 |
| 4: the record inside an object                                | clear                             | clear                                        | clear                        | masked                               | masked                                    | nvl-t223 |
| 4: a list of records                                          | clear                             | clear                                        | clear                        | masked                               | masked                                    | nvl-t223 |
| the values copied out, under `email`, `contact`, `reference`  | clear                             | clear                                        | `contact`, `reference` clear | `contact`, `reference` clear         | masked                                    | nvl-t224 |
| a plain row of the store, no DTO                              | clear                             | clear                                        | masked                       | masked                               | email, phone masked; the tax number clear | nvl-t224 |
| 5: the values written into the text of the line               | clear                             | clear                                        | clear                        | clear                                | clear                                     | nvl-t225 |
| 2: a 409 with the field in its body or params and its message | not logged                        | clear                                        | clear                        | the message and the stack clear      | not logged                                | nvl-t226 |
| 2: a 409 with the record                                      | not logged                        | clear                                        | clear                        | masked                               | not logged                                | nvl-t226 |
| 5: a 409 whose message was written with the values            | not logged                        | clear                                        | clear                        | clear                                | not logged                                | nvl-t225 |
| 2: a 500 with the record and `reference` in its params        | clear                             | clear                                        | clear                        | the record masked, `reference` clear | masked                                    | nvl-t227 |
| 3: a 500 around an error around the error with the email      | clear, every level and its params | the email clear in the message and the stack | the same                     | the same                             | masked at every level, in the stack too   | nvl-t228 |
| 3: the same chain under a 409                                 | not logged                        | clear, the record of the cause too           | the same                     | the same                             | not logged                                | nvl-t228 |

The nestjs-pino columns are nvl-t229 (no `redact`), nvl-t230 (3 paths) and nvl-t231 (16 paths).

### What the caller gets

`redact` works on the log; the answers of the nestjs-pino rows are those of the default row
(nvl-t229 to nvl-t231).

| Place                              | NestJS                                                                     | Leyyo                                                                                 | Test     |
| ---------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------- |
| 2: a 409 with the field            | `{"message":"Email ada@velo.example is taken","email":"ada@velo.example"}` | `"message":"Email a***@velo.example is taken","params":{"email":"a***@velo.example"}` | nvl-t226 |
| 2: a 409 with the record           | the record in clear                                                        | the record with the three fields masked                                               | nvl-t226 |
| 5: a 409 with the values in a text | the text                                                                   | the text                                                                              | nvl-t225 |
| 2, 3: a 500                        | `{"statusCode":500,"message":"Internal server error"}`                     | `leyyo.core.InternalError`, `"params":{}`                                             | nvl-t227 |
| 3: the chain under a 409           | the message of the 409, nothing of its causes                              | the message of the 409, `"params":{}`                                                 | nvl-t228 |

### What the lines look like

Place 1. NestJS, default logger:

```text
LOG [CustomersController] CustomerDto {
  id: 'c-1',
  city: 'Izmir',
  email: 'ada@velo.example',
  phone: '+905550001122',
  taxNo: 'TR-4471-2290-18'
}
```

Leyyo (`fields` of the line):

```json
{ "id": "c-1", "city": "Izmir", "email": "a***@velo.example", "phone": "***", "taxNo": "***" }
```

Place 3, the chain. NestJS's default filter logs the error as Node.js prints it, with every cause
and every own property:

```text
ERROR [ExceptionsHandler] SignupFailedError: Signup failed
    at CustomersController.failChain (…) {
  [cause]: StoreWriteError: The store could not write
      at CustomersController.storeFailure (…) {
    params: {
      customer: CustomerDto {
        id: 'c-1',
        city: 'Izmir',
        email: 'ada@velo.example',
        phone: '+905550001122',
        taxNo: 'TR-4471-2290-18'
      }
    },
    [cause]: EmailTakenException: Email ada@velo.example is taken
        at CustomersController.storeFailure (…) {
      response: {
        message: 'Email ada@velo.example is taken',
        email: 'ada@velo.example'
      },
```

nestjs-pino writes the same error as `err`; the messages of the causes are joined into its message
and its stack, which no path can reach without removing the whole message:

```text
"err":{"type":"SignupFailedError","message":"Signup failed: The store could not write: Email ada@velo.example is taken","stack":"SignupFailedError: Signup failed\n … caused by: EmailTakenException: Email ada@velo.example is taken\n …"}
```

Leyyo (`error` of the line `handler failed`):

```text
name    velo.shop.SignupFailedError
stack   SignupFailedError: Signup failed … Caused by: StoreWriteError: The store could not write …
        Caused by: EmailTakenError: Email a***@velo.example is taken …
causes  [ { name: velo.shop.StoreWriteError, params: { customer: { …, email: a***@velo.example, phone: ***, taxNo: *** } } },
          { name: velo.shop.EmailTakenError, message: Email a***@velo.example is taken, params: { email: a***@velo.example } } ]
```

### What the rows show

- **The default logger and filter of NestJS, without `redact`, mask nothing.** Every place that is logged is in
  clear (nvl-t222 to nvl-t228), and a 409 carries what the exception was given to the caller
  (nvl-t226).
- **A path names a place, not a value.** The three names mask the record only where it is the line
  itself (nvl-t230). With 16 paths the record is masked nested, in a list and in the body and
  params of an error; what stays in clear is the value under a name the list does not have
  (`contact`, `reference`, `err.params.reference`), every text (`msg`, `err.message`, `err.stack`,
  `err.response.message`) and the record in the params of a cause, three levels down
  (`err.options.cause.params.customer.email`) (nvl-t231). Each of them can be listed after it was
  seen in a log; the texts cannot.
- **nestjs-pino logs more than the default.** With its `LoggerErrorInterceptor` every 409 is
  logged as `request errored` with the body of the exception, so the three 409s that the default
  row keeps out of the log are in it (nvl-t229).
- **Leyyo masks by the DTO, at every depth**, in the log, in the params of an error, in the
  causes, in the stack and in the answer of a 409, with three lines written (nvl-t222, nvl-t223,
  nvl-t226 to nvl-t228). The text log of a developer machine masks the same way (nvl-t232).
- **Outside the DTO Leyyo has two nets.** A value seen in a `@Pii` field is masked in the same
  call also under another name: `"contact":"*********1122"`, `"reference":"[Redacted]"`. A key
  named `email` or `phone` is masked by its name in any object. A plain row of the store, which is no DTO, has
  neither for its tax number: `"taxNo":"TR-5582-3301-27"` is in the log until `LOG_PII_KEYS=taxNo`
  names the key (nvl-t224).
- **A value inside a text is in clear on every row**, in a log line and in the message of an
  error that was written with it (nvl-t225). Leyyo masks the message only when it is a template
  filled from the params (`'Email {{email}} is taken'`, nvl-t226).
- **Leyyo masks the answer too.** The caller of the 409 gets `a***@velo.example`, not the address
  it sent; a client that shows the value from the error does not have it (nvl-t226).

## Part B: a secret read from the environment

Both applications get `STORE_DB_PASSWORD=Foobar123!!`, `STORE_API_KEY=Foobar123!!-key` and
`STORE_POOL_SIZE=7`.

```ts
// Leyyo
@Field('leyyo.core.PlainText')
@Secret()
dbPassword!: string;

// NestJS, as the "Configuration" page writes a namespace
export const storeConfig = registerAs('store', () => ({
  dbPassword: process.env['STORE_DB_PASSWORD'] ?? '',
  // …
}));
```

How it was probed: routes only the scenarios call (`/probe/*`). `GET /probe/env` answers the
`STORE_*` keys of `process.env`; `GET /probe/child` starts `node -e` with the default options and
answers the keys that child has; `POST /probe/dump` logs the config; the `fail-*` routes throw
with the secrets; `POST /probe/crash` throws after the answer, where nothing catches it. The
operating system's view is `ps eww -p <pid>` (macOS) or `/proc/<pid>/environ` (Linux), read by the
suite while the application runs. The diagnostic report is the file
`node --report-uncaught-exception` writes at the crash.

| Where                                                              | NestJS, `@nestjs/config`           | Leyyo, `@Secret`                                | Test     |
| ------------------------------------------------------------------ | ---------------------------------- | ----------------------------------------------- | -------- |
| `process.env` after the start                                      | both secrets                       | neither; the application still holds the values | nvl-t233 |
| a child process the application starts                             | inherits both                      | inherits neither                                | nvl-t234 |
| the environment the operating system lists for the process         | both                               | both                                            | nvl-t241 |
| a line at the start that logs the config                           | clear                              | `[Redacted]`                                    | nvl-t235 |
| a config dump through the logger                                   | clear                              | `[Redacted]`; `config.report()` has no values   | nvl-t235 |
| `JSON.stringify` of the config on stdout                           | clear                              | clear                                           | nvl-t235 |
| the params of a 409, as the caller gets them                       | clear                              | `[Redacted]`                                    | nvl-t236 |
| the params of a 500, in the log                                    | clear                              | `[Redacted]`                                    | nvl-t236 |
| the password inside the message of an error, in the log            | clear                              | clear                                           | nvl-t237 |
| the start failing on the key next to them (`STORE_POOL_SIZE=many`) | not printed                        | not printed                                     | nvl-t238 |
| an error nobody catches, as Node.js prints it                      | clear                              | clear                                           | nvl-t239 |
| the diagnostic report of that crash                                | both, under `environmentVariables` | neither                                         | nvl-t240 |

### The lines

The start. NestJS logs nothing about the config on its own; the application's line:

```text
LOG [StartupLog] Object(2) {
  msg: 'store configured',
  store: {
    host: 'db.velo.example',
    poolSize: 7,
    dbPassword: 'Foobar123!!',
    apiKey: 'Foobar123!!-key'
  }
}
```

Leyyo logs `config loaded` with counts (`"filled":2,"removed":2`, no key names); the same
application line:

```json
{
  "store": {
    "host": "db.velo.example",
    "poolSize": 7,
    "dbPassword": "[Redacted]",
    "apiKey": "[Redacted]"
  }
}
```

and `config.report()` for the section:

```text
STORE_HOST         default
STORE_POOL_SIZE    filled   env
STORE_DB_PASSWORD  removed  env
STORE_API_KEY      removed  env
```

The 409. NestJS:

```json
{
  "message": "The store refused the connection",
  "password": "Foobar123!!",
  "credential": "Foobar123!!-key",
  "options": {
    "host": "db.velo.example",
    "poolSize": 7,
    "dbPassword": "Foobar123!!",
    "apiKey": "Foobar123!!-key"
  },
  "address": "postgres://velo:Foobar123!!@db.velo.example/shop"
}
```

Leyyo (`params` of `velo.shop.StoreRefusedError`); `credential` is no key any list knows, it is
masked by its value:

```json
{
  "password": "[Redacted]",
  "credential": "[Redacted]",
  "options": {
    "host": "db.velo.example",
    "poolSize": 7,
    "dbPassword": "[Redacted]",
    "apiKey": "[Redacted]"
  },
  "address": "p***@db.velo.example/shop"
}
```

The failed start, with the password pasted into `STORE_POOL_SIZE`:

```text
NestJS  ERROR [ExceptionHandler] Error: An instance of EnvironmentVariables has failed the validation:
         - property STORE_POOL_SIZE has failed the following constraints: min, isInt
Leyyo   STORE_POOL_SIZE: must be a value of leyyo.core.Integer
```

The crash, on both sides the print of Node.js and no line of the framework (Leyyo's adds
`options: StoreConfig {`):

```text
StoreDownError: The store is down
    at Immediate.<anonymous> (…) {
  params: {
    password: 'Foobar123!!',
    credential: 'Foobar123!!-key',
    options: {
      host: 'db.velo.example',
      poolSize: 7,
      dbPassword: 'Foobar123!!',
      apiKey: 'Foobar123!!-key'
    },
    address: 'postgres://velo:Foobar123!!@db.velo.example/shop'
  }
}
```

### What the rows show

- **`@Secret` does both things its description says.** The two keys are gone from `process.env`
  after the start, a child process does not inherit them, and the diagnostic report of Node.js,
  which prints the environment, has neither (nvl-t233, nvl-t234, nvl-t240). The logger writes
  `[Redacted]` for the fields of the section and for their values under other names, in a log
  line and in the params of an error, also in the answer of a 409 (nvl-t235, nvl-t236).
- **NestJS has no feature for the environment; its logger masks by name.** With `redact` the two
  names are masked in the log, also in the params of a 500, but not under other names or in the
  answer of a 409 (nvl-t1103). `@nestjs/config` reads `process.env` and leaves it as it
  is, so the keys stay for the life of the process, for every child and in every report
  (nvl-t233, nvl-t234, nvl-t240); the default logger and filter write what they are given
  without `redact` (nvl-t235, nvl-t236). Removing the keys would be a `delete process.env[...]`
  per key after the config was read; it was not built here.
- **Removed from `process.env` is not removed from the process.** The operating system still
  lists both secrets for the Leyyo process, as for the NestJS one (nvl-t241): the environment a
  process was started with stays readable for its user and for root (`ps eww`,
  `/proc/<pid>/environ`).
- **What masks is the logger, not the value.** `JSON.stringify` of the section prints both
  secrets on both sides (nvl-t235); an error nobody catches is printed by Node.js with its params
  in clear on both sides, and neither framework writes a line of its own for it (nvl-t239).
- **A secret inside a text is in clear on both sides**: the connection address in the message of
  an error is in the log of the 500 (nvl-t237). In a param of its own Leyyo masks the same address
  (`p***@db.velo.example/shop`, nvl-t236).
- **A failed start prints no value on either side**, neither the secrets nor the wrong value of
  the key next to them (nvl-t238).

## Code

Lines without blank lines and comments.

| What                                                    | NestJS                                                                                                      | Leyyo                          |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------ |
| The three personal fields masked                        | default: nothing to write, nothing masked; nestjs-pino: 24 lines more in 3 files, 3 packages, 3 to 16 paths | 3 lines (`@Pii()`)             |
| The two secrets masked and removed from the environment | nothing to write, neither happens                                                                           | 2 lines (`@Secret()`)          |
| The config of the store, read and checked               | 32 lines, 2 files (the namespace, the `validate` function)                                                  | 15 lines, 1 file (the section) |
| The application of Part A                               | 148 lines, 9 files (and 17 of the shared bootstrap)                                                         | 209 lines, 13 files            |
| The application of Part B                               | 134 lines, 7 files (and 17 of the shared bootstrap)                                                         | 178 lines, 11 files            |

The Leyyo applications are longer as a whole: an error class per kind, a DTO for every answer and
the files of `shop/` (the namespace, the server's place, its start).

## Where NestJS is ahead or equal

- **Masking by name in the log**: equal with `redact` (nvl-t1102, nvl-t1103): at every depth, in
  a list, in the params of an error and of its causes. On a plain row that is no DTO both mask
  the tax number once it is named, three names in `redact` against one in `LOG_PII_KEYS`
  (nvl-t1102, nvl-t224).

- **A value inside a text**: equal. No row masks it, in a log line, in the message of an error or
  in the answer (nvl-t225, nvl-t237).
- **A 4xx is not logged**: equal on the defaults (nvl-t226). nestjs-pino logs it with its body,
  which is more to read after a failure and more to mask (nvl-t229).
- **A 500 tells the caller nothing**: equal (nvl-t227, nvl-t236).
- **A plain row that is no DTO**: equal on the same yardstick (2026-12-26, nvl-1023). nestjs-pino
  masks its `taxNo` once the key is one of its three paths, Leyyo once it is named in
  `LOG_PII_KEYS` (one name: `email` and `phone` are masked by their key names by default); named
  in neither, both write it in clear (nvl-t224, nvl-t230).
- **The caller's own value in a 409**: NestJS answers the email as it was sent, Leyyo masks it; a
  client that shows it from the error is served by NestJS (nvl-t226).
- **A failed start**: equal, no value printed (nvl-t238).
- **A crash**: equal, Node.js prints the params of the error in clear on both sides (nvl-t239).
- **The operating system's list of the environment**: equal, both secrets on both sides
  (nvl-t241).
- **`JSON.stringify` of the config**: equal, in clear (nvl-t235).
- **Lines of the applications**: NestJS writes fewer (148 against 209, 134 against 178).

## Left as it is, on purpose

Decided 2026-12-27 (nvl-1023, by the session that works the nvl items):

- **The lines of the applications** (209 and 178 against 148 and 134). They are the error class
  per kind (an error is told apart by its class), a DTO class for every answer and the files of
  `shop/`. Without `@Input` / `@Output` on the handlers the two applications would take 184 and
  159 lines: `leyyo gen` records the signature of a controller with an `@Fqn`. Tried and taken
  back: a handler then returns the DTO class, and an object literal where an instance of a class
  is expected is refused by `@typescript-eslint/no-unsafe-class-instance-assignment` (a literal
  is no instance; `instanceof` and the class's getters would lie). The interface and `@Output`
  keep the answer a plain object with a checked shape.

## Findings on the Leyyo side

- The README of `@leyyo/core` has no section on `@Pii` or `@Secret`: it names them in two
  sentences (the environment of an isolated worker, the stacks of a `MultipleError`) and lists
  them as pipes. What they promise was read from the JSDoc of their declarations.
- The same phone number is masked three ways: `***` as a `@Pii` field of the DTO,
  `*********1122` as a value copied under another name, `*********3344` under the key `phone` of a
  plain row (nvl-t222, nvl-t224).
- `params` of an error is described as "safe to log", and the logger masks it; printed by Node.js
  (an uncaught error, `console.log(error)`) the same params are in clear, the `@Secret` fields of
  a config section included (nvl-t239).
- A value that Leyyo knows as a secret or as personal data of the call is masked as a field and
  left in clear inside a text (nvl-t225, nvl-t237).
- "Removed from the environment" holds for `process.env`, children and Node.js reports; the
  operating system's list still has the secrets (nvl-t241).

## Not measured

- The Fastify adapter; `nest build`, SWC; a CommonJS build of the NestJS application.
- `/proc/<pid>/environ`: nvl-t241 reads it on Linux, and it was run on macOS only (`ps eww`).
- Joi as the schema of `@nestjs/config`, and a secret that fails a rule of its own (a pattern, a
  length): only the key next to the secrets was malformed.
- `.env` files (`--env-file`, the `envFilePath` of `@nestjs/config`): the secrets came from the
  environment of the process.
- `@Secret({ clearEnv: false })`, `@ClearEnv`, a rotation of a secret by a config package, the
  environment of Leyyo's isolated workers and of `worker_threads`.
- The memory of the process: a heap snapshot or a core dump holds the values on both sides, since
  both applications use them.
- pino's `redact` with `censor` or `remove`, its custom serializers, a list that removes
  `err.message` and `err.stack`; other loggers (winston); `ConsoleLogger` with `json: true`.
- Personal data in a validation error of the input (a malformed email), in a span or a metric, in
  the answer of a successful call, and in the request log of nestjs-pino (bodies are not logged by
  default; the `Authorization` header is in `workspaces/mistakes`).
- `@Pii({ mask })` with `full`, `partial`, `none` and `remove`; a record nested deeper than one
  object; values of another call (Leyyo keeps the values it saw per call).
- Removing the keys by hand on NestJS and what `ConfigService` answers afterwards.
