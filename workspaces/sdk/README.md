# SDK

Two microservices, one using the SDK of the other, on NestJS 12 and on Leyyo (nvl-35), told from
the seat of the developer of the calling service. The `inventory` service of the Velo bike shop
publishes a package; the `orders` service installs it and calls `inventory` through it. Part A
is the first version: what each side writes, what a failure of `inventory` is in the `catch` of
`orders`, and what travels with the call. Part B lets `inventory` move on while `orders` keeps
the old package.

```sh
npm test -w @leyyo/nest-vs-leyyo-sdk
```

It needs no container.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/axios` 12.0.2 (axios 1.22.0, rxjs 7.8.2), class-validator 0.15.1,
class-transformer 0.5.1; `@nestia/core`, `@nestia/sdk` and `@nestia/fetcher` 14.4.0 with typia
15.5.0, built by ttsc 0.39.1 on TypeScript 7.0.2; `@leyyo/core` 2.0.165, `@leyyo/common-http`
2.0.67, `@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/http` 2.0.50 on
`@leyyo/http-fetch` 2.0.27, `@leyyo/caller-language` 2.0.12, `@leyyo/security` 2.0.31.

`workspaces/contract` (nvl-15, nvl-18) measured one API and its client inside one workspace: a
moved route, a field made required, a second error of a known status. This topic does not run
those again; it adds the package between two services, the error as a class, a third service,
the language, the time limit and the correlation id. Where both measured the same thing (a
renamed answer field, nvl-t153 there and nvl-t376 here) the results agree.

## The rows

| Row    | The package `inventory` publishes                                                                | How `orders` calls                                           |
| ------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Leyyo  | the contract: `InventoryApi` (`@HttpApi`), its DTOs, its error classes                           | `@Remote` on an empty class that extends the contract        |
| NestJS | a shared library: the DTO, the answer types, the exception classes and a client on `HttpService` | `InventoryClient` of the library, registered with its module |
| nestia | the SDK `@nestia/sdk` generates from the running `inventory`, with the types its functions name  | the functions of the SDK, on `fetch`                         |

nestia is a community package and a row of its own, next to the documented NestJS row, not
instead of it.

Each side is three workspaces, installed into each other as workspace dependencies (nothing is
published to a registry): `{leyyo,nest}/inventory-sdk`, `{leyyo,nest}/inventory`,
`{leyyo,nest}/orders`. The nestia row lives in `src/assets/nestia` of the two NestJS services
(built by ttsc on TypeScript 7, as CommonJS, for the reasons `workspaces/contract` gives); its
generated SDK is packed into `nest/inventory-sdk` and exported as `./nestia`.

`inventory` has two routes, `GET /inventory/:sku` and `POST /inventory/reservations`, and two
errors: an unknown article (404) and `OutOfStockError` (409) with `{ sku, available }`. It has
four versions, each an entry point of its own and a version of the package:

| Version     | What `inventory` changed                                      |
| ----------- | ------------------------------------------------------------- |
| `v1`        | nothing: the service as first published                       |
| `added`     | the stock answer gains `warehouse`                            |
| `renamed`   | `available` of the stock answer becomes `inStock`             |
| `new-error` | reservations answer a retired article with a new error, a 410 |

`orders` is built against `v1` only. It has three routes: `POST /orders` reserves and turns
"out of stock" into an answer; `GET /orders/availability/:sku` asks and catches nothing; `POST
/orders/probe` tries a reservation and answers what its `catch` held (the class of the value,
whether it is `instanceof` the out-of-stock class of the package, what can be read from it). A
third service, the regional inventory (`regional.main` of `orders`), serves the routes of
`inventory` and calls the central one through the same package, catching nothing.

## Part A: the caller's seat

### What the developer of `orders` writes for one call

Leyyo. The client, once:

```ts
@Remote({ baseUrl: () => config.get(InventoryRemoteConfig).baseUrl })
export class InventoryRemote extends InventoryApi {}
```

The call and its error:

```ts
import { OutOfStockError } from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk';

try {
  const reservation = await this._inventory.reserve({ sku: input.sku, quantity: input.quantity });
  return { result: 'placed', reservationId: reservation.reservationId };
} catch (e) {
  if (e instanceof OutOfStockError) {
    return { result: 'sold-out', sku: e.sku, available: e.available };
  }
  throw e;
}
```

NestJS. The client is in the library; `orders` registers it:

```ts
InventoryClientModule.register({
  baseUrl: process.env['INVENTORY_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
  timeoutMs: Number(process.env['INVENTORY_REMOTE_TIMEOUT_MS'] ?? 3000),
}),
```

```ts
import { InventoryClient, type OutOfStockBody } from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk';

try {
  const reservation = await this.inventory.reserve({ sku: body.sku, quantity: body.quantity });
  return { result: 'placed', reservationId: reservation.reservationId };
} catch (e) {
  if (isAxiosError<OutOfStockBody>(e) && e.response?.status === 409) {
    return { result: 'sold-out', sku: e.response.data.sku, available: e.response.data.available };
  }
  throw e;
}
```

nestia. No client object; a connection per call, with the time limit in it:

```ts
import api from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk/nestia';

private get connection(): api.IConnection {
  return {
    host: process.env['INVENTORY_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
    options: {
      signal: AbortSignal.timeout(Number(process.env['INVENTORY_REMOTE_TIMEOUT_MS'] ?? 3000)),
    },
  };
}
```

```ts
try {
  const reservation = await api.functional.inventory.reservations.reserve(this.connection, {
    sku: body.sku,
    quantity: body.quantity,
  });
  return { result: 'placed', reservationId: reservation.reservationId };
} catch (e) {
  if (e instanceof api.HttpError && e.status === 409) {
    const answer = e.toJSON<OutOfStockBody>().message;
    return { result: 'sold-out', sku: answer.sku, available: answer.available };
  }
  throw e;
}
```

`OutOfStockBody` is written again in `orders` on the nestia row: the SDK names the 409 in a
comment of the function (`@throws 409`) and exports no type for its body.

All three place an order and answer a sold-out article alike (nvl-t362):
`{"result":"sold-out","sku":"city-e","available":0}`.

### The code, per package

Files and lines without blanks and comments, for the first version (nvl-t363). Not counted, the
same work on every row: the stock rows, the routes of `orders`, the entry points and the
bootstrap.

| Row    | The package (the SDK author)                                                                    | `inventory`, to serve it                                     | `orders`, to call it                                                                     | Written in all                         |
| ------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------------- |
| Leyyo  | 10 files, 106 lines: the contract, four DTOs, two errors, namespace, guard, entry               | the controller: 1 file, 39 lines                             | the remote (6 lines), its config, the provider setup: 3 files, 26 lines                  | 14 files, 171 lines                    |
| NestJS | 7 files, 95 lines: DTO, types, two exceptions, entry; the client and its module are 38          | controller and module: 2 files, 39 lines                     | the registration, in the module of the application: 1 file, 13 lines                     | 10 files, 147 lines                    |
| nestia | 2 files, 32 lines written (`nestia.config.ts`, the packing script); 9 files, 88 lines generated | controller, types, two exceptions, module: 5 files, 88 lines | no file: the connection (8 lines) and the body type of the 409 (5 lines) inside `orders` | 7 files, 120 lines, and 13 in `orders` |

Leyyo writes the most. Each of its four DTO files holds the class and an interface of the same
fields, because the form its READMEs show does not pass the lint of this repository (see "Where
Leyyo is weaker than expected"); the NestJS library does the same for its one DTO, for the same
rule. `nestia.config.ts` and the packing script serve all four versions.

On the same work the order stays. In the form the READMEs show, a class without the interface of
the same fields, Leyyo writes 155 lines: the four interfaces are 16. With one entry in
`nestia.config.ts` (8 lines, not the 20 of four versions) nestia writes 108 and 13 in `orders`.
The documented NestJS row keeps its interfaces, since its client is typed by them; it stays
at 147.

### A failure of `inventory` in the `catch` of `orders`

What `POST /orders/probe` answered, the row's own `catch` describing what it held.

| Case                               | Leyyo                                                                                        | NestJS                                                                                | nestia                                                                          | Test     |
| ---------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------- |
| out of stock (409)                 | `OutOfStockError`, the class of the package: `instanceof` holds, `e.sku`, `e.available`, 409 | `AxiosError`; `instanceof OutOfStockException` is false; status and body read by hand | `HttpError` of `@nestia/fetcher`; status, the body as JSON text in `message`    | nvl-t364 |
| the same through a third service   | the same class, the same params                                                              | `AxiosError` of a 500: the third service answered its own error                       | `HttpError` 409 whose body is the first body as a string inside another         | nvl-t365 |
| a failure inside `inventory` (500) | `InternalServerError`, no detail                                                             | `AxiosError` 500, no detail                                                           | `HttpError` 500, no detail                                                      | nvl-t368 |
| no answer in time                  | `HttpClientTimeoutError` (504): `POST {url} did not answer within 400 ms`                    | `AxiosError`, code `ECONNABORTED`: `timeout of 400ms exceeded`                        | `DOMException`, name `TimeoutError`: `The operation was aborted due to timeout` | nvl-t369 |
| `inventory` is not there           | `HttpClientNetworkError` (502): `POST {url} could not reach the server`                      | `AxiosError`, code `ECONNREFUSED`: `connect ECONNREFUSED 127.0.0.1:{port}`            | `TypeError`: `fetch failed`                                                     | nvl-t370 |

The shared library of NestJS exports `OutOfStockException`, `inventory` throws it and `orders`
imports it, and still the `catch` of `orders` holds an `AxiosError` (nvl-t364): an exception
class is not sent, its status and body are. To get the class back the author of the library
would catch the `AxiosError` in `InventoryClient` and build the exception again from the status
and the body, per error; that mapping was not written here (see "Not measured").

Through the regional inventory (C → B → A, nvl-t365) `POST /orders` for the sold-out article
answers:

| Row    | The caller of `orders` gets                                                                      |
| ------ | ------------------------------------------------------------------------------------------------ |
| Leyyo  | `201 {"result":"sold-out","sku":"city-e","available":0}`, as without the third service           |
| NestJS | `500 {"statusCode":500,"message":"Internal server error"}`                                       |
| nestia | `201 {"result":"sold-out"}`: the status passed, the article and the count are one level too deep |

### An error `orders` does not catch

`POST /orders` for an article the shop does not sell (nvl-t366):

| Row    | The caller of `orders` gets                                                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo  | the same 404: `velo.inventory.SkuNotFoundError`, `Article ghost is not sold here`, `sku` in its params; no `services` (see below)                  |
| NestJS | a 500 `{"statusCode":500,"message":"Internal server error"}`; an `AxiosError` is no `HttpException`                                                |
| nestia | a 404 `{"path":"/inventory/reservations","message":"{\"message\":\"Article ghost is not sold here\",\"error\":\"Not Found\",\"statusCode\":404}"}` |

Until `@leyyo/core` 2.0.165 the Leyyo body also named the services the error went through,
`"services":["nest-vs-leyyo-sdk-leyyo-inventory","nest-vs-leyyo-sdk-leyyo-orders"]`. Now that list
is only for a caller inside the platform, and nothing is trusted by default: the caller of
`orders` is outside, and so is `orders` for `inventory`, because a hop over HTTP is untrusted too.
Each service has to be told to trust its HTTP callers, with `SERVER_IS_BAGGAGE_TRUSTED=true` or
with `http` among `PROPAGATION_TRUSTED_KINDS` (nvl-t366):

| Set on                        | `services` in the 404 the caller of `orders` gets |
| ----------------------------- | ------------------------------------------------- |
| neither service (the default) | none                                              |
| `inventory` only              | none                                              |
| `orders` only                 | `orders`                                          |
| both                          | `inventory`, `orders`                             |

When `inventory` does not answer in time or is not there, `orders` on Leyyo answers its caller
a 504 or a 502 with a hidden body: `leyyo.core.GatewayTimeoutError`, `Gateway timeout` for the 504
since `@leyyo/core` 2.0.165 (`leyyo.core.InternalError` before) and `leyyo.core.InternalError` for
the 502; both NestJS rows answer a 500 (nvl-t369, nvl-t370). Every `orders` starts without `inventory` (nvl-t370) and next to every
version of it (nvl-t374, nvl-t376, nvl-t378): no row compares the package with the service at
start, as `workspaces/contract` found (nvl-t159).

### The language of the caller

`orders` is called with `Accept-Language: tr`; the Leyyo `inventory` has Turkish error texts
(`errorTexts.use(...)`) and reads the language with `@leyyo/caller-language`, as `orders` does
(nvl-t367).

| Row    | What happens                                                                                                                                                                                                                                                                                                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo  | `orders` sends the language on, in the `baggage` header (nvl-t371). `inventory` reads it only from callers it trusts: as started, the message in the `catch` is English, `Only 0 of city-e left`. With `SERVER_IS_BAGGAGE_TRUSTED=true` on `inventory` it is `city-e ürününden yalnızca 0 adet kaldı`, and an error that passes through `orders` reaches its caller in Turkish too |
| NestJS | nothing is sent (nvl-t371); the message is the English text of the exception. NestJS has no language of a call; `nestjs-i18n` (a community package, measured in `workspaces/live`) translates inside one service, and the header to the next service is the client's to write                                                                                                      |
| nestia | the same as NestJS                                                                                                                                                                                                                                                                                                                                                                 |

### A 5xx

`inventory` fails while reading a file that is not there (nvl-t368). On every row the wire has no
detail and the log of `inventory` has the cause, `ENOENT: no such file or directory, open
'/var/lib/velo/ledger-lost.json'`:

| Row    | `inventory` answers                                                                  | `orders` answers its caller                                                                                    |
| ------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Leyyo  | `500 {"name":"leyyo.core.InternalError","message":"Internal error","params":{},...}` | the same body                                                                                                  |
| NestJS | `500 {"statusCode":500,"message":"Internal server error"}`                           | the same body                                                                                                  |
| nestia | the same as NestJS                                                                   | `500 {"path":"/inventory/ledger-lost","message":"{\"statusCode\":500,\"message\":\"Internal server error\"}"}` |

### What travels with the call, without code

The headers a stand-in for `inventory` received when `orders` was called with `Correlation-Id:
nvl-corr-371` and `Accept-Language: tr` (nvl-t371):

| Header            | Leyyo                                                           | NestJS | nestia |
| ----------------- | --------------------------------------------------------------- | ------ | ------ |
| `correlation-id`  | `nvl-corr-371`                                                  | none   | none   |
| `baggage`         | the language and the locale of the call and of the caller, `tr` | none   | none   |
| `request-timeout` | `3`: the seconds the call still waits                           | none   | none   |
| `via`             | `1.1 nest-vs-leyyo-sdk-leyyo-orders`                            | none   | none   |

The id a caller gave `orders` is in the log line the Leyyo `inventory` wrote for the reservation
(`"context":{"kind":"http",...,"correlationId":"nvl-corr-372"}`) and in the error `orders`
answered; on the NestJS rows it is in neither service's output (nvl-t372). NestJS has no
correlation id of its own: a team writes a middleware that reads the header, keeps it for the
request (`AsyncLocalStorage`, or the community package `nestjs-cls`) and an interceptor of the
`HttpService` that sends it; that was not built here.

## Part B: `inventory` moves on, `orders` keeps the old package

"Compile" is the unchanged source of `orders` type-checked against the new version of the
package, what a team sees when it installs the new version and changes nothing
(`tsconfig.sdk-{version}.json`, `tsconfig.nestia.sdk-{version}.json`; a condition of `exports`
names the version). "Run" is `orders` built against `v1`, called while the new `inventory` runs.

| Change                  | Row    | Compile, on the new package               | Run, with the old package                                                                                  | Test               |
| ----------------------- | ------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------ |
| an answer gains a field | Leyyo  | passes                                    | answers as before; one warning in its log, `undeclared input fields were dropped`, `keys: ["warehouse"]`   | nvl-t373, nvl-t374 |
|                         | NestJS | passes                                    | answers as before; nothing in its log                                                                      | nvl-t373, nvl-t374 |
|                         | nestia | passes                                    | answers as before; nothing in its log                                                                      | nvl-t373, nvl-t374 |
| an answer field renamed | Leyyo  | fails: TS2339, `available` not on `Stock` | visible: the caller gets a 502 `leyyo.core.InternalError`; the log names `inStock` and `$.available`       | nvl-t375, nvl-t376 |
|                         | NestJS | fails: TS2339, `available` not on `Stock` | silent: a 200 without the number, `{"sku":"gravel-one"}`; nothing in the log                               | nvl-t375, nvl-t376 |
|                         | nestia | fails: TS2339, `available` not on `Stock` | visible: `orders`' own `TypedRoute` refuses its answer; a 500 that names `$input.available`                | nvl-t375, nvl-t376 |
| a route gains an error  | Leyyo  | passes                                    | the `catch` holds `GoneError`, the class of the status, with the name, message and params of the new error | nvl-t377, nvl-t378 |
|                         | NestJS | passes                                    | the `catch` holds an `AxiosError` of a 410                                                                 | nvl-t377, nvl-t378 |
|                         | nestia | passes                                    | the `catch` holds an `HttpError` of a 410                                                                  | nvl-t377, nvl-t378 |

The shared library gives the documented NestJS row what `workspaces/contract` found it lacked
with a client written on the other side: the renamed field stops the compile of `orders`, on the
same line as on the other two rows (nvl-t375). At run time it changes nothing: the old `orders`
still answers a 200 without the number (nvl-t376).

The Leyyo warning for the new field is written once for three calls (nvl-t374).

### A new error

With the old package, the reservation of the retired article (nvl-t378):

| Row    | The `catch` of `orders`                                                                                               | The caller of `orders`, the error not caught                                           |
| ------ | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Leyyo  | `GoneError`; its public name `velo.inventory.SkuRetiredError`, its message, 410, `sku` and `replacedBy` in its params | the 410 as `velo.inventory.SkuRetiredError` with its message and params; no `services` |
| NestJS | `AxiosError`, `Request failed with status code 410`; the body under `e.response.data`                                 | a 500 `Internal server error`                                                          |
| nestia | `HttpError` 410; the body as JSON text in `message`                                                                   | a 410 around the body of `inventory` as a string                                       |

On no row is it taken for `OutOfStockError` (`isOutOfStock` is false on all three), and on no row
does the compiler tell the caller that the route has a new error (nvl-t377): TypeScript has no
checked exceptions, as `workspaces/contract` found (nvl-t156).

Once the new package is installed, with no line of `orders` changed (the same build, started
with `--conditions=sdk-new-error`), the `catch` of the Leyyo row holds `SkuRetiredError` itself;
the NestJS rows hold the `AxiosError` and the `HttpError` they held before (nvl-t379).

### What a change touches

Read from the sources of the versions, not run.

| Change                  | Leyyo                                                                                                                 | NestJS                                                                                                               | nestia                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| an answer gains a field | package: the field in the DTO class and in its interface; `inventory`: the answer; `orders`: nothing                  | package: the field in the answer type; `inventory`: the answer; `orders`: nothing                                    | `inventory`: the field in its type, the answer, a generation; `orders`: nothing                                                              |
| an answer field renamed | package: the two places above; `inventory`: the answer; `orders`: every read, each a compile error                    | package: the answer type; `inventory`: the answer; `orders`: every read, each a compile error                        | `inventory`: its type, the answer, a generation; `orders`: every read, each a compile error                                                  |
| a route gains an error  | package: the error class, `@Throws`, the entry; `inventory`: the `throw`; `orders`: an `instanceof`, if it handles it | package: the exception class, the entry; `inventory`: the `throw`; `orders`: a status check and the type of the body | `inventory`: the exception, its body type, `@TypedException`, a generation; `orders`: a status check and the type of the body, written again |

A moved route and a field made required are in `workspaces/contract` (nvl-t148, nvl-t149,
nvl-t154, nvl-t155).

## Where NestJS is ahead or equal

- **Less code: both NestJS rows.** nestia writes 7 files and 120 lines and 13 lines in `orders`,
  the documented row 10 files and 147 lines, Leyyo 14 files and 171 lines (nvl-t363).
- **The least for the caller: the shared library.** `orders` registers a module, 7 lines inside
  its own; the client is the library author's. On Leyyo `orders` writes the remote, its config
  and the provider setup, 3 files and 26 lines (nvl-t363).
- **Equal at compile time: all three.** A renamed answer field stops the unchanged `orders` on
  every row, the shared library included (nvl-t375); a new field passes on every row (nvl-t373).
- **Equal on a new error at compile time: all three.** None notices (nvl-t377).
- **Equal on a new field at run time: all three** answer as before (nvl-t374).
- **Equal on a 5xx: all three.** Nothing of the cause on the wire, the cause in the log of the
  service that failed (nvl-t368).
- **Equal at start: all three.** No `orders` checks its package against `inventory`, and each
  starts without it (nvl-t370).
- **Equal in the happy path and in the `if`: all three.** One `if` in the `catch` tells "out of
  stock" on every row, and the three answers are the same (nvl-t362).
- **The renamed field at run time: nestia tells the caller more.** Its 500 names the field;
  Leyyo's 502 says `Internal error` and keeps the field for the log (nvl-t376); in `development`
  its `chain` names the field since `@leyyo/core` 2.0.305 (as nvl-t1135 of `workspaces/contract`
  shows; this sample runs in production), as in
  `workspaces/contract`.
- **Equal under the lint of this repository: Leyyo and the shared library.** Both pass a plain
  object where their package names a DTO class, both got
  `@typescript-eslint/no-unsafe-class-instance-assignment`, and both now have an interface next
  to the class.

## Where Leyyo is weaker than expected

- **The most code** (nvl-t363), a fifth of the package because of the lint: the READMEs of Leyyo
  call a remote with a plain object where the contract names a DTO class
  (`orders.one({ orderId: 7 })`), and `strictTypeChecked` of typescript-eslint 8.72 reports it
  (`This object literal is used where an instance of class ... is expected`). The contract here
  takes and answers interfaces (`one(input: Sku): Promise<Stock>`), so every DTO is written
  twice, and a new field is two edits.
- **The language does not pass as started** (nvl-t367). The README of `@leyyo/caller-language`
  says "outgoing calls pass it on"; the language is sent, and the service that receives it
  ignores it until `SERVER_IS_BAGGAGE_TRUSTED=true` (or `.http({ isBaggageTrusted: true })`),
  which the README of `@leyyo/server` documents. One key, on every internal service.
- **`timeoutMs` of `@Remote` takes no function**, while `baseUrl` does: `error TS2322: Type '()
=> number' is not assignable to type 'number'` (seen while writing, not by the suite). A time
  limit from the config goes on the provider, for every client of the service, or into
  `HTTP_CLIENT_TIMEOUT_MS`.
- **The renamed field** costs the caller of `orders` a 502 without a detail outside
  `development` (nvl-t376); in `development` the answer's `chain` names it.
- **The services an error went through do not pass as started** (nvl-t366), since `@leyyo/core`
  2.0.165. Before it every error body listed them, to every caller; now a body has `services` only
  for a caller the service trusts, and a service does not trust the service that calls it over
  HTTP either. The chain `inventory`, `orders` is back with `SERVER_IS_BAGGAGE_TRUSTED=true` (or
  `http` among `PROPAGATION_TRUSTED_KINDS`) on both services: the same key as for the language,
  on every internal service. The correlation id still passes (nvl-t372), and the chain is in the
  logs under it.

## Where Leyyo is ahead

- The error of `inventory` is its class in `orders`, with its params and status (nvl-t364), also
  through a third service that catches nothing (nvl-t365), and an error `orders` does not catch
  reaches its caller as itself, its params unchanged (nvl-t366, nvl-t378). Until `@leyyo/http`
  2.0.49 the params gained `durationMs` and `durationKind` of the outgoing call; since 2.0.50 (on `@leyyo/core` 2.0.160) the
  time of the call is not in the answer.
- An error class the installed package does not have still arrives with its name, message and
  params under the class of its status (nvl-t378), and installing the new package is enough for
  its own class (nvl-t379).
- A timeout and an unreachable service are classes of their own with a 504 and a 502
  (nvl-t369, nvl-t370); the NestJS rows answer a 500 for both. Since `@leyyo/core` 2.0.165 the
  504 that `orders` passes on is named `leyyo.core.GatewayTimeoutError`, so its caller can tell a
  timeout from a failure by name; the 502 stays `leyyo.core.InternalError`.
- The correlation id, the language, the time left and the hops are sent without code
  (nvl-t371, nvl-t372).
- A renamed field is not silent (nvl-t376), and a new field is said once in the log (nvl-t374).

## Left as it is, on purpose

- **A renamed field is a 502 whose detail stays in the log outside `development`**, as in the
  contract topic (decided by the user, after CWE-209); nestia's 500 names it to the caller.
- **The 16 lines of interfaces next to the DTO classes** are for `no-unsafe-class-instance-assignment`
  of `strictTypeChecked`, which this repository lints with; an application made by `leyyo new`
  lints with `recommendedTypeChecked` and does not need them (see the contract topic).

## Not measured

- A shared library whose client maps the `AxiosError` back to its exception classes, and one
  that tells errors apart by a code in the body. Both are code the library's author writes per
  error; `instanceof` would then hold in `orders` for the errors it maps.
- `propagate: true` of nestia (failures as typed values by status), which types the body of a
  known status for the caller; `nestia`'s own `distribute` for the SDK package (the SDK here is
  packed by a script of this repository).
- A correlation id and a forwarded language on NestJS (`nestjs-cls`, `nestjs-i18n`, an
  interceptor of `HttpService`): no documented default exists to measure.
- A Leyyo SDK that ships the `@Remote` class or a `@RemoteService` of `@leyyo/util-remote`, so
  the caller writes less; the error texts shipped inside the package (`@leyyo/common-i18n`), so
  `orders` could translate without asking `inventory`.
- A moved route and a field made required: `workspaces/contract` has them.
- A package from a registry: the three packages of a side are workspaces of one repository, and
  a condition of `exports` stands for the installed version.
- Retries and the circuit breaker of `@leyyo/http`, and what `orders` does while `inventory` is
  slow under load.
- "What a change touches" is read from the sources.
- The `TS2322` of `timeoutMs` was seen with `tsc` while writing the topic, not by the suite.
