# A 500 in production

Whether one log line leads to the cause of a 500, on NestJS 12 and on Leyyo (nvl-50). A checkout
fails because the stock server is down: the store gets `ECONNREFUSED` from `node:net` and wraps
it, the service wraps the store's error, and the handler lets it through. The suite reads what
each side logged for that request and what its caller got: the cause chain, the correlation id,
the handler and the route, the personal data in the line, and what is lost when a step is
forgotten. Every entry point is built with its application's compiler settings and started from
`dist/` as a process of its own, with `NODE_ENV=production`.

```sh
npm test -w @leyyo/nest-vs-leyyo-trace
```

It needs no container: the stock server is a TCP port of the suite, closed in every scenario but
the first.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common`
12.6.3 on Express, class-validator 0.15.1, class-transformer 0.5.1, and as rows of their own
nestjs-pino 5.3.2 (pino 10.4.0, pino-http 11.0.0) and nestjs-cls 7.1.0; `@leyyo/core` 2.0.165,
`@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/security` 2.0.31,
`@leyyo/common-http` 2.0.67. Run again on 2026-12-11 with `@leyyo/core` 2.0.194 and
`@leyyo/server` 2.0.96 on `@leyyo/server-node` 2.0.27: the fields and the frame of the root error
are in Leyyo's line now (nvl-t485); the rest is as it was.

The NestJS side has five columns:

- **default**: the logger and the exception filter of `NestFactory.create`, as the docs start.
- **`json: true`**: `ConsoleLogger({ json: true })`, which the "Logger" page shows for production.
- **nestjs-pino**: the community logger as its README sets it up (`LoggerModule.forRoot()`,
  `app.useLogger`, `LoggerErrorInterceptor`).
- **nestjs-pino, tuned**: with `genReqId` as the README of pino-http writes it, reading the
  caller's `Correlation-Id`, and four `redact` paths.
- **nestjs-cls and a filter**: what a team builds on the built-in JSON logger to get the id, the
  handler and the route into the line and the id into the answer: nestjs-cls for the id of the
  call, an interceptor and an exception filter of the application (`nest/src/cls/`).

The Leyyo side writes nothing for any of it: the JSON log is its default, and `email` and `notify`
of the DTO are marked `@Pii()`.

`workspaces/secrets` measured where a personal field shows up in a log and in a chain of errors,
path by path (nvl-t222 to nvl-t232), and `workspaces/mistakes` a secret in a log call and an
answer that cannot be serialized (nvl-t115, nvl-t116); those rows are not repeated here.

## The failure

```text
POST /orders/o-1001/checkout?notify=grace%40velo.example
Correlation-Id: nvl-corr-482
{"sku":"bike-7","quantity":1,"email":"ada@velo.example"}
```

```ts
// NestJS: the store, then the service
throw new StockUnavailableError({ sku, quantity }, { cause: error });
throw new CheckoutFailedError({ orderId, notify, customer: order }, { cause: error });

// Leyyo: the store, then the service
throw StockUnavailableError.from(e, { sku, quantity });
throw CheckoutFailedError.from(e, { orderId: order.orderId, customer: order });
```

The service also logs a line of its own, `reserving stock`, before it calls the store.

## What the log has

| What the reader of the 500 needs                 | NestJS, default             | NestJS, `json: true`                             | nestjs-pino                                          | nestjs-pino, tuned              | nestjs-cls and a filter              | Leyyo                                  | Test                       |
| ------------------------------------------------ | --------------------------- | ------------------------------------------------ | ---------------------------------------------------- | ------------------------------- | ------------------------------------ | -------------------------------------- | -------------------------- |
| The failure is                                   | one record of 34 text lines | one JSON line                                    | two JSON lines, level 50 and `request errored` at 30 | the same                        | one JSON line                        | one JSON line                          | nvl-t484, t493, t495       |
| The names and messages of the three errors       | yes                         | yes, nested as `cause`                           | the messages joined into one, the names in the stack | the same                        | yes, inside one inspected text       | yes, `error` and `causes`              | nvl-t485, t493, t496, t501 |
| The frames of the store and the service          | yes                         | yes, a stack per error                           | yes, one stack                                       | the same                        | yes, in the text                     | yes, one stack                         | nvl-t485, t493, t496       |
| `code`, `errno`, `syscall` of the root error     | yes                         | yes                                              | no, the message only                                 | the same                        | yes, in the text                     | yes, `fields` of its `causes` entry    | nvl-t485, t493, t496, t501 |
| The params of the service's error (the order id) | yes                         | no; the primitive ones as own fields (nvl-t1130) | yes                                                  | yes                             | yes, in the text                     | yes                                    | nvl-t486, t493, t496       |
| The params of the store's error                  | yes                         | no; as own fields, yes (nvl-t1130)               | no                                                   | no                              | yes, in the text                     | yes                                    | nvl-t486, t493, t496, t501 |
| The handler                                      | no (12.7; 12.6: a frame)    | no (12.7; 12.6: a frame)                         | no                                                   | no                              | `handler`                            | `fields.target`, `code.function.name`  | nvl-t487, t494, t495, t501 |
| The method and the path                          | no                          | no                                               | yes, the URL with its query                          | the method; the URL is redacted | the method                           | the method, the path without its query | nvl-t487, t494, t495, t499 |
| The route as its template                        | no                          | no                                               | no                                                   | no                              | `/orders/:orderId/checkout`          | `/orders/:orderId/checkout`            | nvl-t487, t495, t501       |
| The caller's `Correlation-Id`                    | no                          | no                                               | among the logged headers; `req.id` is a counter      | `req.id`                        | `correlation`                        | `context.correlationId`                | nvl-t488, t494, t495, t499 |
| An id when the caller sent none                  | no                          | no                                               | the counter: 1, 2, … from the start of the process   | a UUID                          | a UUID                               | a UUID                                 | nvl-t489, t495, t499, t501 |
| The id on the service's own line                 | no                          | no                                               | the counter                                          | yes                             | no                                   | yes                                    | nvl-t482, t488, t493, t499 |
| An id of 2,000 characters, or with `"` and `<`   | no id                       | no id                                            | no id                                                | taken as it is                  | taken as it is                       | replaced by a new UUID                 | nvl-t500, t501             |
| The two emails                                   | clear, in the params        | not logged (no params)                           | clear: URL, query and params, in all three lines     | `[Redacted]` at the four paths  | clear, inside a text no path reaches | masked: `a***@velo.example`            | nvl-t486, t493, t497, t499 |
| The cause forgotten in the service               | the service's error only    | the same                                         | the same                                             | the same                        | the same                             | the service's error only               | nvl-t491, t494, t498, t501 |
| The failure thrown as an HTTP error of 500, 503  | **not logged**              | **not logged**                                   | one line at level 30 (`info`), none at 50            | the same                        | logged                               | logged at `error`, with the chain      | nvl-t492, t494, t498, t501 |

## What the caller gets

| What                                       | NestJS, default, `json: true`, nestjs-pino                                              | nestjs-pino, tuned | nestjs-cls and a filter                         | Leyyo                                                                                                                                      | Test                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| The body of the 500                        | `{"statusCode":500,"message":"Internal server error"}`                                  | the same           | the same and `"correlation"`                    | `name`, `message`, `params: {}`, `status`, `time`, `correlation`                                                                           | nvl-t483, t499, t501       |
| Anything of the failure in it              | no                                                                                      | no                 | no                                              | no                                                                                                                                         | nvl-t483, t499, t501       |
| The id as a header                         | no                                                                                      | `Correlation-Id`   | `Correlation-Id`                                | `Correlation-Id`                                                                                                                           | nvl-t488, t499, t501       |
| The id in the body                         | no                                                                                      | no                 | yes                                             | yes                                                                                                                                        | nvl-t488, t499, t501       |
| An HTTP error of status 500 from a service | the message the service wrote: `"Checkout failed: the stock store is unreachable"`      | the same           | `"Internal server error"` (the filter hides it) | `leyyo.core.InternalError`, `"Internal error"`                                                                                             | nvl-t492, t498, t501       |
| An HTTP error of status 503 from a service | `"Checkout is paused: the stock store is unreachable"`, `"error":"Service Unavailable"` | the same           | status 503, `"Internal server error"`           | status 503, `velo.shop.CheckoutPausedError` and its message (`isShown`, since 2026-12-26; `leyyo.core.ServiceUnavailableError` without it) | nvl-t492, t494, t498, t501 |

The answer of the default row carries `X-Powered-By: Express`; Leyyo's has no such header, and
its status line is `500 leyyo.core.InternalError` (nvl-t483). Until `@leyyo/core` 2.0.165 Leyyo's
body also had `services`, the name of the service; now only a caller the service is told to trust
gets it (`SERVER_IS_BAGGAGE_TRUSTED=true`, or `http` among `PROPAGATION_TRUSTED_KINDS`), and with
the first of them set the body ends with `"services":["nest-vs-leyyo-trace-leyyo"]` (nvl-t483). The
same holds between two services: a hop over HTTP is untrusted by default, so the service that calls
this one gets no `services` either until the hop is marked with one of the two variables
(`workspaces/sdk`, nvl-t366).

## The lines

NestJS, default: one call of the logger, 34 lines (shortened here), as Node.js inspects the error.

```text
[Nest] 54175  - 12/03/2026, 8:57:56 PM   ERROR [ExceptionsHandler] CheckoutFailedError: Checkout failed
    at OrderService.place (…/dist/orders/order.service.js:28:19)
    at async file:///…/@nestjs/core/router/router-execution-context.js:135:66
    at async file:///…/@nestjs/core/router/router-proxy.js:6:17 {
  params: {
    orderId: 'o-1001',
    notify: 'grace@velo.example',
    customer: CheckoutDto {
      sku: 'bike-7',
      quantity: 1,
      email: 'ada@velo.example'
    }
  },
  [cause]: StockUnavailableError: The stock store is unavailable
      at StockStore.reserve (…/dist/orders/stock.store.js:18:19)
      at async OrderService.place (…/dist/orders/order.service.js:25:13) {
    params: {
      sku: 'bike-7',
      quantity: 1
    },
    [cause]: Error: connect ECONNREFUSED 127.0.0.1:47699
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2083:16) {
      errno: -61,
      code: 'ECONNREFUSED',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 47699
    }
  }
}
```

NestJS, `json: true`: every key of the line; the errors keep their name, message, stack and plain
values, not their `params`.

```text
{"level":"error","pid":44003,"timestamp":1796320365059,"message":"Checkout failed","context":"ExceptionsHandler",
 "error":{"name":"CheckoutFailedError","message":"Checkout failed","stack":"…",
  "cause":{"name":"StockUnavailableError","message":"The stock store is unavailable","stack":"…",
   "cause":{"name":"Error","message":"connect ECONNREFUSED 127.0.0.1:47699","stack":"…",
    "errno":-61,"code":"ECONNREFUSED","syscall":"connect","address":"127.0.0.1","port":47699}}}}
```

nestjs-pino: the line of the exception filter; `request errored` repeats `req` and `err` and adds
`res`.

```text
{"level":50,"time":1796320378565,"pid":44311,"hostname":"…",
 "req":{"id":1,"method":"POST","url":"/orders/o-1001/checkout?notify=grace%40velo.example",
  "query":{"notify":"grace@velo.example"},"params":{"splat":["orders","o-1001","checkout"]},
  "headers":{…,"correlation-id":"nvl-corr-482",…},"remoteAddress":"127.0.0.1","remotePort":59740},
 "context":"ExceptionsHandler",
 "err":{"type":"CheckoutFailedError",
  "message":"Checkout failed: The stock store is unavailable: connect ECONNREFUSED 127.0.0.1:47699",
  "stack":"CheckoutFailedError: Checkout failed\n    at OrderService.place (…)\ncaused by: StockUnavailableError: …\ncaused by: Error: connect ECONNREFUSED 127.0.0.1:47699\n    at TCPConnectWrap.afterConnect …",
  "params":{"orderId":"o-1001","notify":"grace@velo.example","customer":{"sku":"bike-7","quantity":1,"email":"ada@velo.example"}},
  "name":"CheckoutFailedError"},
 "msg":"Checkout failed"}
```

Leyyo: the one line of the failure.

```text
{"time":"2026-12-03T17:52:24.439Z","level":"error","logger":"OrdersController","message":"handler failed",
 "fields":{"context":"http","target":"OrdersController.checkout","status":500},
 "error":{"name":"velo.shop.CheckoutFailedError","message":"Checkout failed",
  "params":{"orderId":"o-1001","customer":{"orderId":"o-1001","notify":"g***@velo.example","sku":"bike-7","quantity":1,"email":"a***@velo.example"}},
  "stack":"CheckoutFailedError: Checkout failed\n    at OrderService.place (…)\nCaused by: StockUnavailableError: The stock store is unavailable\n    at StockStore.reserve (…)\n    at async OrderService.place (…)\n    ... 7 more\nCaused by: Error: connect ECONNREFUSED 127.0.0.1:47699\n    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:…)",
  "causes":[{"name":"velo.shop.StockUnavailableError","message":"The stock store is unavailable","params":{"sku":"bike-7","quantity":1}},
            {"name":"Error","message":"connect ECONNREFUSED 127.0.0.1:47699",
             "fields":{"code":"ECONNREFUSED","errno":-61,"syscall":"connect","address":"127.0.0.1","port":47699}}]},
 "context":{"kind":"http","contextId":2,"correlationId":"nvl-corr-482"},
 "attributes":{"code.function.name":"OrdersController.checkout","error.type":"velo.shop.CheckoutFailedError",
  "http.request.method":"POST","http.route":"/orders/:orderId/checkout","url.path":"/orders/o-1001/checkout"}}
```

and its answer:

```text
HTTP/1.1 500 leyyo.core.InternalError
Correlation-Id: nvl-corr-482

{"name":"leyyo.core.InternalError","message":"Internal error","params":{},"status":500,"time":1796320344440,"correlation":"nvl-corr-482"}
```

## What the rows show

- **The cause is in the log on every row that logs the error.** The default logger of NestJS
  prints the whole chain with every own property, the `code` of the root error included
  (nvl-t485); so does `json: true`, as nested `cause` objects with a stack each (nvl-t493).
  Leyyo's line has the three names and messages, the params of both of its own errors, the
  `code`, `errno`, `syscall`, `address` and `port` of the root error as the `fields` of its entry
  in `causes`, and one stack with a `Caused by` section per level, the frame of the root error
  included (nvl-t485, nvl-t486).
- **Which request it was is another matter.** The record of the default logger and the line of
  `json: true` have no method, no path, no route and no id: two failing checkouts differ only in
  their time (nvl-t487, nvl-t490, nvl-t494). Up to NestJS 12.6 the handler was there as the last
  frame of the stack, `at async OrdersController.checkout (…router-proxy.js)`; the router proxy of
  12.7 is an anonymous function, so the stack names no handler at all, only the service that threw
  and two files of NestJS (measured 2026-12-25 on 12.7.6). Leyyo's line names the handler, the
  method, the route as its template, the path without its query, and the id of the call
  (nvl-t487, nvl-t488).
- **The correlation id costs nothing on Leyyo and is not there on NestJS.** Leyyo reads
  `Correlation-Id`, makes a UUID without one, and writes the id into the service's own line, the
  line of the failure, the header and the body of the answer (nvl-t482, nvl-t488, nvl-t489).
  NestJS has no such feature: the caller's header is ignored (nvl-t488). nestjs-pino as its
  README sets it up numbers the requests of a process 1, 2, …, and the caller's id is only in the
  dump of the request's headers (nvl-t495); `genReqId` (6 lines) makes it the id of every line of
  the request and a header of the answer (nvl-t499). The id in the body of the answer takes an
  exception filter (nvl-t501).
- **The JSON logger of NestJS drops the params of an error kept as an object.** It keeps `name`,
  `message`, `stack` and the primitive own fields such as `code`, so with the params in one
  `params` object the line of the 500 says neither which order failed nor which bike; it also has
  no email (nvl-t493). Errors that keep their params as their own fields close most of it: the
  order id, the sku and the quantity are in the line at both levels, and so is the `notify` email,
  in clear; the customer, an object, is still dropped (nvl-t1130, `SHOP_ERROR_FLAT=true`). No
  option of the logger changes this; it is how the errors are written. So the gap is the params
  that are objects, and the masking, not the params as such.
- **nestjs-pino flattens the chain.** The messages are joined into `err.message` and the stacks
  into `err.stack`; the params of the outer error are logged, the params of its cause and the
  `code` of the root error are not (nvl-t496). The line carries the request (method, URL, query,
  headers, address), so the email of the query is in all three lines of the request in clear,
  twice each, until `redact` names `req.url` and `req.query.notify`; with `req.url` redacted the
  path is left only as `req.params.splat` (nvl-t497, nvl-t499).
- **An HTTP exception of status 500 or 503 is the silent case on NestJS.** The docs wrap a caught
  error as `new HttpException(…, { cause })`; done with `InternalServerErrorException` or
  `ServiceUnavailableException` the default filter answers and logs nothing, in text and in JSON
  (nvl-t492, nvl-t494), and the caller gets the message the service wrote. With nestjs-pino and
  its `LoggerErrorInterceptor` the same request is one line at level 30, `info`, and none at
  level 50 (nvl-t498). Leyyo logs the HTTP error of a service like any other failure, at `error`
  with its chain, and answers the name of the status with no message of the application:
  `leyyo.core.InternalError` for the 500 and, since `@leyyo/core` 2.0.165,
  `leyyo.core.ServiceUnavailableError` for a 503; the sample's 503 is marked `isShown` since
  2026-12-26 and answers its own name and message (nvl-t492, nvl-1037).
- **Leyyo checks the id it is given.** An id of 2,000 characters and one with quotes and angle
  brackets are replaced by a new UUID; `genReqId` and the `idGenerator` of nestjs-cls, written as
  their READMEs write them, put both into the log and the answer as they came (nvl-t500,
  nvl-t501).
- **The built row gets there with 77 lines more.** nestjs-cls, an interceptor and a filter put
  the id, the handler, the method and the route into the line and the id into the answer, and log
  an HTTP exception of status 500 (nvl-t501). What it does not do: the service's own line still
  has no id (the built-in logger does not read the store), and the error is one text as Node.js
  inspects it, so both emails are in it in clear and no `redact` path could reach them.

## What is checked, and what breaks silently when forgotten

| Step                                                         | NestJS                                                                     | Leyyo                                                 | Test               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------ |
| Passing the caught error on (`{ cause }`, `.from(e)`)        | not checked; without it the log has the outer error only                   | the same                                              | nvl-t491           |
| Throwing a plain error, not an HTTP exception, for a failure | not checked; an HTTP exception of 5xx is not logged at all                 | nothing to choose: a 5xx is logged whatever its class | nvl-t492, nvl-t494 |
| An id per request                                            | nothing by default; with nestjs-pino a counter until `genReqId` is written | nothing to write                                      | nvl-t489, nvl-t495 |
| Sending the id back                                          | `res.setHeader` in `genReqId`; a filter for the body                       | nothing to write                                      | nvl-t488, nvl-t499 |
| The handler and the route in the line                        | nothing by default; an interceptor and a filter                            | nothing to write                                      | nvl-t487, nvl-t501 |
| Masking a personal field                                     | a `redact` path per place on nestjs-pino; a missing path is in clear       | `@Pii()` on the field of the DTO                      | nvl-t486, nvl-t497 |

Nothing on either side fails a build or a start for any of these; `workspaces/secrets` has what a
missing `@Pii()` or a missing path leaves in clear.

## Code

Lines without blank lines and comments.

| What                                                        | NestJS                                                              | Leyyo               |
| ----------------------------------------------------------- | ------------------------------------------------------------------- | ------------------- |
| The application (controller, service, store, errors, start) | 161 lines, 9 files (and 17 of the shared bootstrap)                 | 185 lines, 13 files |
| The id read, made and answered                              | default: no feature; nestjs-pino: 6 lines (`genReqId`), header only | 0                   |
| The handler and the route in the line of the 500            | default: no feature; built: 91 lines, 4 files, 1 package            | 0                   |
| The two emails masked in the log                            | nestjs-pino: 4 paths, 1 line                                        | 2 lines (`@Pii()`)  |
| nestjs-pino set up                                          | 15 lines, 2 files, 3 packages (the default start is 14 lines)       | no counterpart      |
| nestjs-pino tuned (`genReqId`, `redact`)                    | 12 lines more, 1 file                                               | no counterpart      |

The Leyyo application is longer as a whole: an error class per kind (four files of four lines), a
DTO for the answer, a config section for the stock server and the three files of `shop/`.

## Where NestJS is ahead or equal

- **The cause chain itself**: equal. The default logger and `json: true` print every level with
  its stack (nvl-t485, nvl-t493).
- **The fields of the root error**: equal (NestJS was ahead up to `@leyyo/core` 2.0.193).
  `code: 'ECONNREFUSED'`, `errno`, `syscall`, `address` and `port` are printed by the default
  logger and by `json: true`; Leyyo's line has the same five as the `fields` of the error's entry
  in `causes` (nvl-t485, nvl-t493). NestJS prints every own property of the error; Leyyo writes
  those five and `hostname` and keeps the others (`path`, a driver's `query`, ...) out of the
  line, as the README of `@leyyo/core` lists them.
- **A stack per error**: `json: true` gives each error of the chain its own `stack` field; Leyyo
  has one stack with `Caused by` sections (nvl-t485, nvl-t493). Both show the frame of the root
  error, `at TCPConnectWrap.afterConnect`.
- **What the caller of a 500 gets**: equal, nothing of the failure (nvl-t483). NestJS's body is
  two fields; Leyyo's adds the id and the time. Since `@leyyo/core` 2.0.165 it no longer names the
  service to a caller outside the platform (`services` is left out by default).
- **A 503 meant for the caller**: equal since 2026-12-26 (nvl-1037).
  `ServiceUnavailableException('Checkout is paused: …')` reaches the caller with its message and
  `"error":"Service Unavailable"`; the Leyyo sample's `CheckoutPausedError` says the same with one
  option, `@ErrorDef({ …, isShown: true })`, and reaches the caller as
  `velo.shop.CheckoutPausedError` with its message and its params (`orderId`), nothing of its
  cause (nvl-t492). Without `isShown` a 5xx answers by its status only
  (`leyyo.core.ServiceUnavailableError`, `"Service unavailable"`, since `@leyyo/core` 2.0.165), so
  a message written for the log never reaches a caller by mistake; up to 2026-12-26 the sample had
  no `isShown` and this row was NestJS's.
- **The cause forgotten**: equal, lost on both sides without a warning (nvl-t491).
- **No email in the line without marking anything**: `json: true` has none, because it has no
  params (nvl-t493).
- **The request in the line**: nestjs-pino logs the method, the URL, the query, the headers and
  the address of the caller with every line of a request (nvl-t495); Leyyo's line has the method,
  the route and the path. Kept so on purpose (2026-12-26, nvl-1037): the headers carry the
  token and the cookies, the query and the address are personal data under the GDPR, and every
  line of a request would repeat them; the route template and the correlation id find the
  request's lines, and a value a team needs goes on the line through the schema (`to.field`,
  `to.label` of `@leyyo/log-ecs`).
- **Lines of the application**: NestJS writes fewer (161 against 185; 198 in 14 files until `PORT` took the place of the config file `prj.config.ts`, `@leyyo/server` 2.0.112).

## Findings on the Leyyo side

1. Fixed in `@leyyo/core` 2.0.194 (measured; 2.0.193 did not have it): the own fields of an
   error that is not a Leyyo error (`code`, `errno`, `syscall`, `address`, `port` of the
   `node:net` error) are in the log line, as the `fields` of its entry in `causes` (nvl-t485).
   The README of `@leyyo/core` lists which fields are written and which stay out.
2. Fixed in part in `@leyyo/core` 2.0.165: a `ServiceUnavailableError` of the application answers
   `HTTP/1.1 503 leyyo.core.ServiceUnavailableError` and
   `{"name":"leyyo.core.ServiceUnavailableError","message":"Service unavailable","params":{},"status":503,…}`
   (`leyyo.core.InternalError` and `"Internal error"` before), so a caller reads "try again" from
   the name; the message and the params of the application's error stay hidden unless the class
   says `isShown: true`, which the sample's 503 does since 2026-12-26 (nvl-t492, nvl-1037). The
   README of `@leyyo/core` says so; the README of `@leyyo/server` 2.0.75 still says that a 5xx
   answers `leyyo.core.InternalError`.
3. Fixed in `@leyyo/core` 2.0.165: the answer of a 500 no longer names the service to every
   caller. `services` is in the body only for a caller the service trusts
   (`SERVER_IS_BAGGAGE_TRUSTED=true` or `http` among `PROPAGATION_TRUSTED_KINDS`; nothing is
   trusted by default), measured with the first (nvl-t483). The README of `@leyyo/server` 2.0.75
   still lists `services` among the fields of every error body without that condition.
4. A `Correlation-Id` that is not well-formed (2,000 characters; `nvl "482" <b>`) is replaced by
   a new UUID and no line says so: the caller's own id is in no line and in no answer
   (nvl-t501). What counts as well-formed is not in the README of `@leyyo/core`.
5. Fixed in `@leyyo/core` 2.0.194 (measured): the root error of the chain has its frame in
   Leyyo's stack (`Caused by: Error: connect ECONNREFUSED 127.0.0.1:…` is followed by
   `at TCPConnectWrap.afterConnect`), as the default logger of NestJS prints it (nvl-t485).

## Not measured

- The Fastify adapter; `nest build`, SWC; `--enable-source-maps` (both sides log the lines of the
  built `.js` files).
- The text log of Leyyo on a developer machine, and `DEPLOY_ENV`; `SERVER_SHOULD_LOG_ACCESS`, the
  access line of Leyyo; error filters of Leyyo (`problemJsonFilter`).
- nestjs-pino without its `LoggerErrorInterceptor`, with `customProps`, `customLogLevel`,
  `quietReqLogger` or serializers of its own.
- nestjs-cls with a logger of the application that reads its store, which would put the id on the
  service's own line; winston and other loggers.
- OpenTelemetry on either side: trace ids, spans and the error recorded on a span.
- The id sent on to another service and through a broker (`workspaces/sdk`, nvl-t371, nvl-t372,
  and the samples of the root README have those rows).
- An error thrown outside a handler: in a guard, a pipe or an interceptor, after the answer, in a
  timer or an unhandled rejection; a value thrown that is no error.
- A validation error of the input (a 400) and what it logs; the body of the request in the log
  (no row logs it).
- Personal data in other places of a line (`workspaces/secrets`) and the `Authorization` header
  in the request dump of nestjs-pino (`workspaces/mistakes`).
- What `well-formed` means for a correlation id on Leyyo beyond the two ids sent, and an id sent
  as `X-Correlation-Id` or `X-Request-Id`.

## Left as it is, on purpose

Decided 2026-12-27 (nvl-1037, by the session that works the nvl items):

- **The lines of the application** (185 against 161). The 24 lines are:
  - the answer as a DTO class next to its interface, with `@Output` on each of the four handlers.
    An object literal where an instance of a class is expected is refused by
    `@typescript-eslint/no-unsafe-class-instance-assignment`, so the handler returns the
    interface, and `@Output` checks the shape (as in `workspaces/secrets`);
  - the place of each field (`@Path`, `@Query`), which NestJS writes as parameters of the
    handler;
  - `@Pii()` on the two addresses, which nestjs-pino writes as `redact` paths;
  - the package guard, the namespace and the `@Fqn` of each DTO;
  - an error class per kind: four files of 4 lines against two of 12.

  Each is a design choice of Leyyo that the other topics measure apart: the answer checked
  against its type, personal data masked where it is declared, one class per kind of error.
  Leyyo's lines are not cut by giving any of them up.
