# Contract

One HTTP API and the service that calls it, on NestJS 12 and on Leyyo (nvl-15, nvl-18): the
stock service of the Velo bike shop with three routes (a `GET` with a path parameter, a `POST`
with a body, a list with query parameters) and the sales desk, a second service that calls them
over HTTP on localhost. Part A counts what each side writes for the API and its client and what
a change costs. Part B changes the server three ways and leaves the client as it was built.

```sh
npm test -w @leyyo/nest-vs-leyyo-contract
```

It needs no container.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/axios` 12.0.2 (axios 1.22.0, rxjs 7.8.2), class-validator 0.15.1,
class-transformer 0.5.1; `@nestia/core`, `@nestia/sdk` and `@nestia/fetcher` 14.4.0 with typia
15.5.0, built by ttsc 0.39.1 on TypeScript 7.0.2; `@leyyo/core` 2.0.165, `@leyyo/common-http`
2.0.67, `@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/http` 2.0.50 on
`@leyyo/http-fetch` 2.0.27.

## The rows

| Row    | Server                                                                       | Client                                                              |
| ------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Leyyo  | a `@Controller()` class that extends the `@HttpApi` contract (`StockApi`)    | `@Remote` on an empty class that extends the same contract          |
| NestJS | a `@Controller('stock')` with class-validator DTOs, as the documentation has | a hand-written `StockClient` on `HttpService` of `@nestjs/axios`    |
| nestia | the same controller on `@TypedRoute`, `@TypedBody`, `@TypedQuery`            | the SDK `@nestia/sdk` generates from the running module, on `fetch` |

nestia is a community package and a row of its own, next to the documented NestJS row, not
instead of it. `leyyo/` holds the Leyyo row, `nest/src` the NestJS row and
`nest/src/assets/nestia` the nestia row.

Each row has five servers, one per state of the stock service, and one desk:

| State       | What the server changed                                                                   |
| ----------- | ----------------------------------------------------------------------------------------- |
| `v1`        | nothing: the API as first written                                                         |
| `moved`     | `POST /stock/reservations` moved to `POST /stock/holds`                                   |
| `renamed`   | `quantity` of the stock answer renamed to `available`                                     |
| `required`  | `branch` of the reservation body, optional before, is required                            |
| `new-error` | two new errors: a 423 on `GET /stock/:bikeId`, a second 409 on `POST /stock/reservations` |

Every state is an entry point of its own (`server.{state}.main`), built and started as a
process (nvl-t160). The desk of a row is built against `v1` only. "The client on the new
contract" is the same desk source type-checked against the contract of another state: on Leyyo
`#stock-api` of `package.json` names the installed contract and a condition picks another
(`tsconfig.contract-{state}.json`); on nestia `#stock-sdk` names the generated SDK the same way
(`tsconfig.nestia.sdk-{state}.json`). The hand-written NestJS client shares no code with its
server, so it has no such check.

The desk has three routes of its own. `GET /desk/bikes/:bikeId` asks for a bike and catches
nothing. `POST /desk/reservations` holds a bike back and turns "bike not found" and "out of
stock" into answers (`unknown-bike`, `sold-out` with the count that is left). `GET
/desk/branches/:branch` lists the first two bikes of a branch.

## nestia on NestJS 12

It installs on NestJS 12 (`@nestjs/common` and `@nestjs/core` `>=11.0.0` are its peers) and it
generates, with two conditions that shaped the row:

- nestia 14 compiles through ttsc on TypeScript 7. With the TypeScript 6.0.3 of this repository
  `ttsc` stops with `ttsc: native TypeScript 7 or newer is required.` (seen outside the suite).
  The row has TypeScript 7 as the alias `native-typescript` of `nest/package.json`, which ttsc picks
  up, and is built by `ttsc -p tsconfig.nestia.json`; its sources are in `src/assets/nestia`,
  outside the TypeScript 6 type check and the lint of the rest.
- The generated SDK imports its own files without extensions (`export * as functional from
"./functional/index"`). In an ES module project (`module: nodenext`), as every other
  application here is, it does not compile: `error TS2835: Relative import paths need explicit
file extensions in ECMAScript imports` (seen outside the suite). The row is therefore built as
  CommonJS (`src/assets/nestia/package.json`), the module kind of `nest new`.

On TypeScript 7 as CommonJS it works as its documentation says: `nestia-sdk sdk` writes one SDK
per state into `src/assets/nestia/sdk/` at build (not committed).

## Part A: the code

Files and lines without blanks and comments, for the three routes, their DTOs and errors and
the client that calls them (nvl-t147). Not counted, the same work on every row: the stock book
(the rows and the two checks), the desk and the entry points.

| Row    | Shared by both sides                   | Server only                                                                                        | Client only                                                                     | Written in all      |
| ------ | -------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------- |
| Leyyo  | the contract: 9 files, 94 lines        | the controller: 1 file, 31 lines                                                                   | the remote, its config, the provider setup: 3 files, 22 lines (the remote is 6) | 13 files, 147 lines |
| NestJS | nothing                                | controller, two DTOs, answer types, two exceptions, module: 7 files, 92 lines                      | client, the types written again, module: 3 files, 66 lines                      | 10 files, 158 lines |
| nestia | the SDK, generated: 9 files, 128 lines | controller, types, two exceptions, module: 5 files, 83 lines; `nestia.config.ts`: 1 file, 22 lines | nothing written                                                                 | 6 files, 105 lines  |

On the same work nestia is further ahead, 94 lines against 147. `nestia.config.ts` lists the
five states of this topic in 22 lines; one service writes one entry, 8 lines (the two imports of
`@nestia/sdk` and `NestFactory`, its module, `input`, `output` and the export). The address of
the stock service is 3 lines of the desk controller on nestia (`connection`, `host`), not
counted, and 7 of `StockRemoteConfig` on Leyyo, counted; with them nestia writes 83 + 8 + 3.

The contract of Leyyo is one class per file (five DTOs, two errors, the API, the entry of the
package). `nestia.config.ts` here lists five states; one state is one entry of it.

The Leyyo client in full:

```ts
@Remote({ baseUrl: () => config.get(StockRemoteConfig).baseUrl, timeoutMs: 3000 })
export class StockRemote extends StockApi {}
```

One method of the hand-written NestJS client, of three:

```ts
async one(bikeId: string): Promise<Stock> {
  const { data } = await firstValueFrom(
    this.http.get<Stock>(`/stock/${encodeURIComponent(bikeId)}`),
  );
  return data;
}
```

The three stock services answer the three routes alike (nvl-t145), and so do the three desks
through their clients (nvl-t146).

### What a change touches

| Change              | Leyyo                                               | NestJS                                                                           | nestia                                                                              |
| ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| the path of a route | 1 place: the `@Post(...)` of the contract           | 2 places: the `@Post(...)` of the controller, the URL in `StockClient`           | 1 place and a generation: the `@TypedRoute.Post(...)`; then every call of the route |
| a DTO gains a field | 1 place: the field of the DTO class in the contract | 2 places: the server's DTO or answer type, the client's copy in `stock.types.ts` | 1 place and a generation: the field of the server's type                            |

The path row is run. After the move the Leyyo desk source compiles against the new contract
unchanged and, started on it, reserves again (nvl-t149). nestia names the SDK function of a route
after its path (`api.functional.stock.reservations.reserve` becomes `stock.holds.reserve`), so
the desk stops compiling at the call: `error TS2339: Property 'reservations' does not exist on
type 'typeof import(".../sdk/moved/functional/stock/index")'` (nvl-t149). The hand-written client
compiles either way; someone has to know the URL changed.

The desk that was not rebuilt (nvl-t148): Leyyo's server answers the old address with a 405 (its
`GET /stock/:bikeId` still matches the path), `leyyo.core.MethodNotAllowedError` is no error the
desk catches, and the caller of the desk gets that 405. The NestJS servers answer a 404; both
NestJS desks tell "bike not found" by that status and answer `{"result":"unknown-bike"}` for a
bike that is in stock.

The DTO row is read from the sources, not run: the `renamed` and `required` states changed
exactly these places on the server side.

## Part B: the server changes, the client does not

"Compile" is the desk source type-checked against the contract of the new state; "run" is the
desk built against `v1`, called while the changed server runs. No row checks anything at start:
every desk starts next to every state, and without a stock service at all (nvl-t159).

| Change                            | Row    | Compile, on the new contract                | Run, the client not rebuilt                                                                                   | Test               |
| --------------------------------- | ------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------ |
| an answer field renamed           | Leyyo  | fails: TS2339, `quantity` not on `StockDto` | visible: the remote refuses the answer; the caller gets a 502, the log names both fields                      | nvl-t152, nvl-t153 |
|                                   | NestJS | nothing to compile against                  | silent: a 200 without the quantity, `{"bikeId":"gravel-one"}`; nothing in the log                             | nvl-t153           |
|                                   | nestia | fails: TS2339, `quantity` not on `Stock`    | visible: the SDK hands `undefined` on, the desk's own `TypedRoute` refuses its answer; a 500 naming the field | nvl-t152, nvl-t153 |
| a request field made required     | Leyyo  | fails: TS2345, `branch` is missing          | visible: the server's 422 is revived and answered again, its item names `$.branch`                            | nvl-t154, nvl-t155 |
|                                   | NestJS | nothing to compile against                  | visible, vague: a 500 `Internal server error`; the log has `AxiosError: Request failed with status code 400`  | nvl-t155           |
|                                   | nestia | fails: TS2741, `branch` is missing          | visible: a 400 around the server's body as a string, which names `$input.branch`                              | nvl-t154, nvl-t155 |
| a new error, a new status (423)   | Leyyo  | passes                                      | the 423 passes through with its name, message and params                                                      | nvl-t156, nvl-t157 |
|                                   | NestJS | nothing to compile against                  | a 500 `Internal server error`                                                                                 | nvl-t157           |
|                                   | nestia | passes                                      | a 423 around the server's body as a string                                                                    | nvl-t156, nvl-t157 |
| a new error, a known status (409) | Leyyo  | passes                                      | it is no `OutOfStockError`: the 409 passes through as `velo.shop.BikeRecalledError`                           | nvl-t156, nvl-t158 |
|                                   | NestJS | nothing to compile against                  | silent, wrong: `{"result":"sold-out"}` without a count, for a bike that is in stock                           | nvl-t158           |
|                                   | nestia | passes                                      | silent, wrong: `{"result":"sold-out"}` without a count                                                        | nvl-t156, nvl-t158 |

A new error is seen at compile time on no row: TypeScript has no checked exceptions, and
`@Throws` of Leyyo and `@TypedException` of nestia describe the route without typing the `catch`
of its caller (nvl-t156).

### The messages, as shown

Renamed, Leyyo (nvl-t153). The caller of the desk:

```json
{ "name": "leyyo.core.InternalError", "message": "Internal error", "params": {}, "status": 502 }
```

The log of the desk, a warning and the error (shortened):

```text
"message":"undeclared input fields were dropped","fields":{"key":"leyyo.core.dto.input.dropped","type":"velo.shop.Stock","keys":["available"],"fix":"Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict()."}
"name":"leyyo.http.HttpClientBodyError","group":"connection","message":"GET http://127.0.0.1:60436/stock/gravel-one answered a body that cannot be read"
Caused by: ValidationError: Input is not valid
    Suppressed: TypeMismatchError: Expected leyyo.core.Integer at $.quantity, got undefined
```

Renamed, nestia (nvl-t153), to the caller of the desk:

```json
{
  "path": "$input.quantity",
  "reason": "Error on TypedRoute.Get(): invalid type on $input.quantity, expect to be number",
  "expected": "number",
  "message": "Response body data is not following the promised type."
}
```

Required, Leyyo (nvl-t155), to the caller of the desk, status 422:

```json
{
  "name": "leyyo.core.ValidationError",
  "message": "Input is not valid",
  "params": { "type": "velo.shop.Reserve" },
  "items": [
    {
      "name": "leyyo.core.TypeMismatchError",
      "message": "Expected leyyo.core.PlainText at $.branch, got undefined",
      "params": { "path": "$.branch", "expected": "leyyo.core.PlainText", "actual": "undefined" }
    }
  ]
}
```

Required, nestia (nvl-t155), status 400:

```json
{
  "path": "/stock/reservations",
  "message": "{\"errors\":[{\"path\":\"$input.branch\",\"expected\":\"string\",\"description\":\"The value at this path is `undefined`.\\n\\nPlease fill the `string` typed value next time.\"}],\"message\":\"Request body data is not following the promised type.\"}"
}
```

### Errors across the two services

What each desk writes to tell "bike not found" from "out of stock" (nvl-t150).

Leyyo, by class, the count from the params of the revived error:

```ts
} catch (e) {
  if (e instanceof BikeNotFoundError) {
    return { result: 'unknown-bike' };
  }
  if (e instanceof OutOfStockError) {
    return { result: 'sold-out', available: e.params['available'] as number };
  }
  throw e;
}
```

NestJS, by status, the count from the body, whose shape `OutOfStockBody` the client writes
itself:

```ts
} catch (e) {
  if (isAxiosError(e) && e.response?.status === 404) {
    return { result: 'unknown-bike' };
  }
  if (isAxiosError<OutOfStockBody>(e) && e.response?.status === 409) {
    return { result: 'sold-out', available: e.response.data.available };
  }
  throw e;
}
```

nestia, by status, the count from the body the `HttpError` keeps as text:

```ts
} catch (e) {
  if (e instanceof api.HttpError && e.status === 404) {
    return { result: 'unknown-bike' };
  }
  if (e instanceof api.HttpError && e.status === 409) {
    const body = e.toJSON<{ available: number }>().message;
    return { result: 'sold-out', available: body.available };
  }
  throw e;
}
```

All three are two `if`s. The difference shows when the status is not the whole story: a 404 of
a route that is gone reads as "bike not found" (nvl-t148) and a second 409 reads as "out of
stock" (nvl-t158) on both NestJS rows. A NestJS team that puts a code of its own into the body
and checks it in the client avoids both; that convention is its own to write on both sides.

An error the desk does not catch (nvl-t151):

| Row    | The caller of the desk gets                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Leyyo  | the same 404: `velo.shop.BikeNotFoundError`, its message, `bikeId` in its params, `time` and `correlation`; no `services`            |
| NestJS | a 500 `{"statusCode":500,"message":"Internal server error"}`; an `AxiosError` is no `HttpException`. The log has the 404             |
| nestia | a 404 `{"path":"/stock/ghost","message":"{\"message\":\"Bike ghost is not sold here\",\"error\":\"Not Found\",\"statusCode\":404}"}` |

Since `@leyyo/core` 2.0.165 the Leyyo answer no longer lists the services the error went through
(`services`, both services until 2.0.164): the caller of the desk is a plain HTTP caller, the desk
is one for the stock service, and nothing is trusted by default. The caller keeps the correlation
id and finds the chain in the logs with it. With `SERVER_IS_BAGGAGE_TRUSTED=true` on both
processes the same answer carries `"services":["nest-vs-leyyo-contract-leyyo","nest-vs-leyyo-contract-leyyo"]`
again (asserted in nvl-t151; `PROPAGATION_TRUSTED_KINDS=http` gives the same, tried by hand); the
variable then trusts every HTTP caller of that server, so it belongs on services behind a gateway.

An error class the Leyyo desk does not have (the 423 and the second 409 of `new-error`) still
reaches the caller with its name, message and params (nvl-t157, nvl-t158).

## Where NestJS is ahead or equal

- **Least code: nestia.** 6 files and 105 lines written, no client code at all; Leyyo writes 13
  files and 147 lines, the documented NestJS row 10 files and 158 lines (nvl-t147). On the same
  work, one entry of `nestia.config.ts` and the address of the service counted on both sides,
  nestia writes 94. Leyyo has the most files.
- **Equal at compile time: nestia and Leyyo.** Both stop the unchanged client on a renamed
  answer field and on a field made required, with the same TypeScript errors (nvl-t152,
  nvl-t154).
- **Equal at start: all three.** No row compares the client with the server at start (nvl-t159).
- **Equal on a new error at compile time: all three.** None notices (nvl-t156).
- **Equal in the `catch`: all three.** Two `if`s tell the two errors apart on every row
  (nvl-t150).
- **The renamed field at run time: nestia tells the caller more in production.** Its 500 names
  the field; Leyyo's 502 says `Internal error` and keeps the field for the log (nvl-t153). In `development` the 502 names it too since `@leyyo/core` 2.0.305: `chain` lists the hidden error and its causes, down to `Expected leyyo.core.Integer at $.quantity, got undefined` (nvl-t1135); outside `development` it stays without detail, so another service's contract never reaches an outside caller (CWE-209).
- **The NestJS rows lint as written.** The Leyyo sources pass plain objects where the contract
  names a DTO class, as the Leyyo READMEs do (`orders.one({ orderId: 7 })`), and
  `@typescript-eslint/no-unsafe-class-instance-assignment` of this repository's preset reports
  each (`This object literal is used where an instance of class BikeIdDto is expected`). The
  five controllers and the desk carry a file-wide disable of that rule.
- **The hand-written client depends on nothing of its server.** Leyyo and nestia both ask the
  client to install the server's contract or SDK.

## Left as it is, on purpose

- **A renamed answer field is a 502 whose detail stays in the log outside `development`**
  (decided by the user, after CWE-209: an internal name is no business of the caller). In
  `development` the answer carries it as `chain` since `@leyyo/core` 2.0.305; nestia's 500 names
  the field to every caller (nvl-t153, nvl-t1135).

Decided 2026-12-26 (nvl-1020, by the session that works the nvl items):

- **A plain object where a DTO class is named.** The DTO classes of a Leyyo contract are shapes:
  the framework reads and checks the fields and never needs an instance, so its READMEs pass and
  return object literals. `no-unsafe-class-instance-assignment` is only in `strictTypeChecked` of
  typescript-eslint, which this repository uses; the `eslint.config.js` that `leyyo new` writes
  uses `recommendedTypeChecked`, where the rule is off, so a new Leyyo application lints as the
  READMEs write. A team on `strictTypeChecked` turns this one rule off for its controllers and
  remotes with a reason, as the sample does; typing every DTO parameter with a mapped type of its
  own instead would add a type to each call for no check at run time.

## Where Leyyo is weaker than expected

- **Lint**, as above: the documented way to call a remote and to answer from a controller is an
  error of `strictTypeChecked` of typescript-eslint 8.72.
- **The renamed field** costs the caller of the desk a 502 with no detail outside `development`;
  the reason is in the log, as a warning about `available` and a `Suppressed:` line in the stack
  of the error (nvl-t153). In `development` the answer carries it as `chain` (nvl-t1135).

## Where Leyyo is ahead

- The path, the DTOs and the errors of the API are written in one place, and the client is six
  lines (nvl-t147, nvl-t149).
- An error of the server is the same class in the client, with its params (nvl-t150), and
  passes through a service that does not catch it as itself, its params unchanged (nvl-t151,
  nvl-t155). Until `@leyyo/http` 2.0.49 the params gained `durationMs` and `durationKind` of the
  outgoing call; since 2.0.50 (on `@leyyo/core` 2.0.160) the time of the call is not in the answer.
- A moved route and a second error of a known status are not taken for an error the client
  knows (nvl-t148, nvl-t158); against the documented NestJS row, a renamed field is not silent
  (nvl-t153).

## Not measured

- `propagate: true` of nestia (failures as typed values by status) and its `@TypedException`
  beyond the SDK's comments.
- A client generated from OpenAPI (`@nestjs/swagger` with a generator), ts-rest, tRPC.
- A NestJS client that tells errors apart by a code in the body.
- `@Version(2)` of Leyyo, the way its documentation changes a route without breaking old
  clients, and the editor warnings of `@leyyo/cli-ts` for a controller that misses a route.
- A contract published as a package of its own: here both sides are folders of one workspace
  and a condition picks the contract the desk is checked against.
- The DTO row of "What a change touches" is read from the sources.
- nestia on TypeScript 6 and as an ES module: the two errors quoted above were seen in a scratch
  project, not by the suite.
