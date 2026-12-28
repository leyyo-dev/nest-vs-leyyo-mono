# Mistakes

What a developer sees after a mistake, on NestJS 12 and on Leyyo: ten everyday mistakes of the
Velo web shop, each an entry point of its own (`src/{mistake}.main.ts`), and one application per
side with five mistakes at once (nvl-37, nvl-25). Every entry point is built with its
application's compiler settings and started from `dist/` as a process of its own; the suite
asserts what that process printed, how it ended, what it answered over HTTP and what it wrote to
`.TODO.md`.

```sh
npm test -w @leyyo/vs-nest-mistakes
```

It needs no container.

Tested (2026-12-12): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/config` 12.1.1, class-validator 0.15.1, class-transformer 0.5.1, and as rows
of their own Joi 18.3.2 and nestjs-pino 5.3.2 (pino 10.4.0, pino-http 11.0.0); `@leyyo/core`
2.0.216, `@leyyo/server` 2.0.105 on `@leyyo/server-node` 2.0.27. The suite ran again on
2026-12-25 with `@leyyo/core` 2.0.295, `@leyyo/server` 2.0.153 and `@leyyo/cli` 2.0.170, the
Leyyo build running `leyyo extract` first; what changed (nvl-t121, nvl-t122, nvl-t124) says so.

The NestJS side is written as its documentation tells: `@nestjs/config` with the `validate`
function of the "Configuration" page, the global `ValidationPipe` (`whitelist`, `transform`), the
`ClassSerializerInterceptor` of the "Serialization" page, the default logger. Joi (the other form
of the "Configuration" page) and nestjs-pino (a community package) are rows of their own. The
Leyyo side logs JSON, its default; the text form of a developer machine (`IS_LOCAL=true`) is a
scenario of its own (nvl-t121).

The only secret value of the topic is `Foobar123!!`, a test value.

## How to read the tables

| Column     | Says                                                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| When       | the first moment the mistake shows: compile (`tsc`), build (a build step after `tsc`), import, start, first request, never |
| Where      | yes: the output names the class, member, route or environment key of the application to change                             |
| Line       | yes: the output names a line of the application's source                                                                   |
| Why        | yes: the output says what is wrong with it                                                                                 |
| Fix        | yes: the output says what to write instead                                                                                 |
| Key        | yes: the output has a stable identifier of this kind of error that is not its sentence (a code, an address)                |
| Client     | what a caller gets over HTTP: `–` when the process does not listen                                                         |
| `.TODO.md` | yes: with `IS_LOCAL=true` the process wrote the mistake to `.TODO.md` in its folder (nvl-t122)                             |

"Import" is the moment Node.js loads the compiled files, before a line of the framework's start
runs; "start" is the framework's own start. Both end the process with exit code 1 before it
listens. Lint is not in the list: with the configuration of this repository no mistake of the
checked sources shows at lint on either side (`npx eslint workspaces/mistakes` passes with them
in).

## The ten mistakes

| Mistake                                            | Side                              | When          | Where | Line | Why | Fix | Key | Client                    | `.TODO.md` | Test               |
| -------------------------------------------------- | --------------------------------- | ------------- | ----- | ---- | --- | --- | --- | ------------------------- | ---------- | ------------------ |
| 1: a provider nobody registered                    | NestJS                            | start         | yes   | no   | yes | yes | no  | –                         | no         | nvl-t106           |
|                                                    | Leyyo                             | start         | yes   | no   | yes | yes | yes | –                         | yes        | nvl-t106, nvl-t122 |
| 2: `@Get` on the class                             | NestJS                            | compile       | yes   | yes  | yes | no  | yes | –                         | no         | nvl-t107           |
|                                                    | Leyyo                             | compile       | yes   | yes  | yes | yes | yes | –                         | no         | nvl-t107           |
| 3: two sources on one input                        | NestJS                            | never         | –     | –    | –   | –   | –   | 201, the path wins        | no         | nvl-t108           |
|                                                    | Leyyo                             | import        | yes   | yes  | yes | yes | yes | –                         | no         | nvl-t108           |
| 4: a field of the input with no decorator          | NestJS                            | never         | –     | –    | –   | –   | –   | 201, the value is dropped | no         | nvl-t110           |
|                                                    | Leyyo                             | first request | yes   | no   | yes | yes | yes | 201, the value is dropped | no         | nvl-t110           |
| 5: a route declared twice                          | NestJS                            | never         | –     | –    | –   | –   | –   | 200, the first handler    | no         | nvl-t112           |
|                                                    | Leyyo                             | start         | yes   | no   | yes | yes | yes | 200, the first handler    | yes        | nvl-t112, nvl-t122 |
| 6: an environment key missing, one malformed       | NestJS, class-validator           | start         | yes   | no   | yes | no  | no  | –                         | no         | nvl-t113, nvl-t114 |
|                                                    | NestJS, Joi                       | start         | yes   | no   | yes | no  | no  | –                         | no         | nvl-t113, nvl-t114 |
|                                                    | Leyyo                             | start         | yes   | no   | yes | yes | no  | –                         | no         | nvl-t113, nvl-t114 |
| 7: a secret in a log call, as a field of an object | NestJS, default logger            | never         | –     | –    | –   | –   | –   | 201                       | no         | nvl-t115           |
|                                                    | NestJS, nestjs-pino               | never         | –     | –    | –   | –   | –   | 201                       | no         | nvl-t116           |
|                                                    | NestJS, nestjs-pino with `redact` | never         | –     | –    | –   | –   | –   | 201                       | no         | nvl-t116           |
|                                                    | Leyyo                             | never         | –     | –    | –   | –   | –   | 201                       | no         | nvl-t115           |
| 8: the handler returns a field its type has not    | NestJS                            | never         | –     | –    | –   | –   | –   | 200 with the field        | no         | nvl-t117           |
|                                                    | Leyyo                             | first request | yes   | no   | yes | yes | yes | 200 without the field     | no         | nvl-t117           |
| 9: the answer holds itself                         | NestJS                            | first request | yes   | no   | yes | no  | no  | a plain 500               | no         | nvl-t118           |
|                                                    | NestJS, serializer                | first request | no    | no   | no  | no  | no  | a plain 500               | no         | nvl-t119           |
|                                                    | Leyyo, `@Output`                  | first request | yes   | no   | yes | yes | yes | a plain 500               | yes        | nvl-t118, nvl-t122 |
|                                                    | Leyyo, `@RawOutput()`             | first request | yes   | no   | yes | yes | yes | a plain 500               | yes        | nvl-t119, nvl-t122 |
| 10: a second copy of the framework in a plugin     | NestJS                            | never         | –     | –    | –   | –   | –   | 500 for the plugin's 404  | no         | nvl-t120           |
|                                                    | Leyyo                             | import        | yes   | no   | yes | yes | yes | –                         | no         | nvl-t120           |

Mistake 7 has no message on any row; what differs there is what reaches the log, see below.

### 1: a provider nobody registered

`BikesController` takes `StockService`; on NestJS the service is in no `providers` (and, as a
second entry point, in a module the controller's module does not import), on Leyyo the class has
no `@Injectable()`. Both fail the start with exit code 1 (nvl-t106).

NestJS (stderr, default logger):

```text
ERROR [ExceptionHandler] UnknownDependenciesException [Error]: Nest can't resolve dependencies of the BikesController (?). Please make sure that the argument StockService at index [0] is available in the AppModule module.

Potential solutions:
- Is AppModule a valid NestJS module?
- If StockService is a provider, is it part of the current AppModule?
- If StockService is exported from a separate @Module, is that module imported within AppModule?
```

and the address `https://docs.nestjs.com/faq/common-errors`. With the module not imported the
same message names `BikesModule`.

Leyyo (stdout, one JSON line `application start failed`; its `error`):

```text
name     leyyo.core.DeveloperError
code     leyyo.core.di.no-provider
message  No provider for StockService, required by the @Inject accessor BikesController._stock
fix      Mark the class @Injectable(), or provide the key before start:
         container.provide(StockService, { useValue: ... })
address  https://leyyo.dev/e-leyyo.core.di.no-provider/
```

Equal on where, why and fix; neither names a file. NestJS adds the module to look in and a page
for all such errors; Leyyo adds a key of this error and the member that asked. On a developer
machine Leyyo's error also has a `where`, the line of the accessor in the source, read through the
source map (`src/provider/bikes.controller.ts:14`), and is written to `.TODO.md` (nvl-t121,
nvl-t122); the JSON log of the table has no `where`, so its "Line" stays no.

### 2: a decorator on the wrong target

`@Get('bikes')` on the controller class instead of a method (nvl-t107).

NestJS: the project does not compile, so the mistake shows before anything runs.

```text
bikes.controller.ts(4,1): error TS1238: Unable to resolve signature of class decorator when called as an expression.
  The runtime will invoke the decorator with 1 arguments, but the decorator expects 3.
```

`tsc` emits the files all the same; started, they stop at the import with
`TypeError: Cannot read properties of undefined (reading 'value')` in
`@nestjs/common/decorators/http/request-mapping.decorator.js`, with no line of NestJS.

Leyyo: the project does not compile either, since `@leyyo/core` 2.0.313, `@leyyo/common-http` 2.0.99 and `@leyyo/server` 2.0.167 (nvl-1039): a
route decorator is typed as a method decorator. Before, `tsc` passed, as a standard decorator had
one signature for every target.

```text
bikes.controller.ts(10,2): error TS1238: Unable to resolve signature of class decorator when called as an expression.
  Argument of type 'ClassDecoratorContext<typeof BikesController>' is not assignable to parameter of type 'ClassMethodDecoratorContext<unknown, (this: unknown, ...args: any) => any>'.
```

Emitted all the same (the build emits this file with `--noCheck` to run it), the import stops, as
Node.js prints an uncaught error (no log line of Leyyo):

```text
DeveloperError: @leyyo.http.Get cannot be used on a class (BikesController); allowed: method
  hint: 'A decorator is defined for some kinds of targets only; elsewhere its work would not fit.'
  fix: 'Move @leyyo.http.Get to a method, or use a decorator meant for a class.'
  '$code': 'leyyo.core.decorator.invalid-target'
  where: 'src/assets/unbuilt/wrong-target/bikes.controller.ts:12'
```

The lint config a `leyyo new` project gets (`leyyo.configs.recommended` of `@leyyo/cli-eslint`)
finds it before the build: `@Get of @leyyo/common-http is for: method; here it is on the class`,
on line 10 of the file, in the editor too (nvl-t1098, 2026-12-25). This repository turns Leyyo's
lint rules on for every Leyyo application (nvl-1071); only the layout and naming rules stay off, so
the apps keep the layout their line counts were measured on, and this one file, wrong on purpose.

Since `@leyyo/cli` 2.0.178 `leyyo extract`, the first step of `npm run build`, refuses it too, with
the decorator, the class, the file and the line (`../build-cost`, nvl-t978). So the file sits in
`src/assets/unbuilt/wrong-target`, out of the build, as NestJS's does; the build compiles it alone
with the `tsconfig.json` beside it, and the run above is of what that emits.

Without the lint, NestJS is ahead on the moment: compile time against import; with it, both find
it before anything runs, NestJS in `tsc`, Leyyo in ESLint. Since `@leyyo/core` 2.0.313, `@leyyo/common-http` 2.0.99 and `@leyyo/server` 2.0.167 a
Leyyo route decorator is typed by its target too, so `tsc` refuses it as well (measured
2026-12-26, nvl-t107): both find it at compile time, and only Leyyo's import names a fix. Both name the file and the line of
the source: since `@leyyo/core` 2.0.202 Leyyo's `where` is read through the source map, the line
of the class the decorator was put on (`export class BikesController`, line 12); before, it was
a line of the emitted file in `dist/`.

### 3: two decorators that contradict each other

One input read from two places: `@Param('id') @Body('id') id` on NestJS, `@Path()` and `@Body()`
on one field of the input DTO on Leyyo (nvl-t108).

NestJS starts and logs nothing about it. `POST /bikes/gravel-one/reviews` with `{ "id": "from-body",
"comment": "fast" }` answers 201 with `bikeId: 'gravel-one'`: the path wins, silently.

Leyyo refuses to start (since `@leyyo/core` 2.0.302 the conflict waits for the start's checks,
nvl-1016; before, the import stopped on it alone):

```text
application start failed
  leyyo.core.DeveloperError: @leyyo.http.Path and @leyyo.http.Body cannot be used together: velo.shop.NewReview.id
  code: leyyo.core.decorator.conflict
  fix: Remove @leyyo.http.Path or @leyyo.http.Body from velo.shop.NewReview.id; an inherited one is cleared with @ClearProto.
  where: src/conflict/review.dto.ts:7
```

with a `hint`; `where` is the line of the source, the class `NewReviewDto` (a line of the emitted
file before `@leyyo/core` 2.0.202). The check of the class, made when its class decorator links
it, names the class and the field (`velo.shop.NewReview.id`). From `@leyyo/core` 2.0.160 to
2.0.301 the conflict was refused when the second decorator was applied, before the class had its
name: the message named the field alone (`id`) and `where` the field's line (11). Since 2.0.302
it is held and comes with the start's other problems, in one error (see "Five mistakes in one
application"); since 2.0.315 a class with no class decorator is named too
(`InvoicePrinter.monthlyInvoices`, decorators nvl-t174).

A second pair, `@Get` and `@Post` on one handler, is a mistake only on NestJS: it maps the GET,
answers `Cannot POST /bikes/gravel-one` (404) and logs no warning; Leyyo mounts both routes and
answers both (nvl-t109).

### 4: a DTO field without a type or a validation decorator

The input class has `comment` with no decorator (nvl-t110). On both sides the value is dropped
before the handler and the answer is 201 with `{ "bikeId": "gravel-one" }`: NestJS by
`whitelist: true`, Leyyo by its strip mode.

NestJS prints nothing. Leyyo logs a warning at the request, logger `leyyo.core.Dto`:

```text
undeclared input fields were dropped
  type  velo.shop.NewReview
  keys  ["comment"]
  fix   Declare the fields, or mark the DTO @AllowExtraProperties() or @Strict().
```

Since `@leyyo/core` 2.0.160 the warning has a key as a field, `leyyo.core.dto.input.dropped`
(no address). Nothing shows at the start.

Leyyo has a second form with no NestJS counterpart: `@Field()` with nothing in it, whose type the
build fills in (nvl-t111). `tsc` passes; the build step `leyyo-build manifest` fails with

```text
src/review.dto.ts:11 @Field() of NewReviewDto.comment has no type; run leyyo fill
```

Started without that step, the import stops with `DeveloperError: @Field() of comment has no type
yet` (`leyyo.core.dto.no-type`, fix: `Run leyyo fill in the project, or write the TypeScript type
of comment as the argument: @Field('string') for a string, @Field('number[]') for a list,
@Field(AddressDto) for a DTO.`). That runtime message names the field and not the class; its fix
gives three forms of the argument without reading the type of the field (the first, a string, is
the one here), and its `where` is line 57 of the emitted file, the line that applies the
decorators of the field.

### 5: a route declared twice

Two handlers with `@Get(':id')` in one controller (nvl-t112). Both sides start and the first
handler answers.

NestJS logs `Mapped {/bikes/:id, GET} route` twice and no warning.

Leyyo logs a warning at the start, `leyyo.core.DeveloperWarning` with the code
`leyyo.server.route.duplicate`:

```text
GET /bikes/:id is served by both BikesController.one and BikesController.detail; BikesController.detail is closed
```

with a `hint`, a `fix` and its address; one route is mounted. On a developer machine the problem
is written to `.TODO.md` once, under the key of the warning; its JSON names the error it carries
(`"error": "leyyo.http.duplicate-route"`) and its fix line is there once (nvl-t122). Up to
`@leyyo/server` 2.0.102 the error was a second entry under its own key.

### 6: an environment key missing, and one malformed

`SHOP_CURRENCY` (a text) and `SHOP_MAX_ITEMS` (an integer of at least 1), both required. All
three rows fail the start with exit code 1 and name the key (nvl-t113, nvl-t114).

| Row                     | `SHOP_CURRENCY` missing                                                   | `SHOP_MAX_ITEMS=many`                                                        |
| ----------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| NestJS, class-validator | `- property SHOP_CURRENCY has failed the following constraints: isString` | `- property SHOP_MAX_ITEMS has failed the following constraints: min, isInt` |
| NestJS, Joi             | `Config validation error: SHOP_CURRENCY: "SHOP_CURRENCY" is required`     | `"SHOP_MAX_ITEMS" must be a number`                                          |
| Leyyo                   | `SHOP_CURRENCY: required, not set (a value of leyyo.core.PlainText)`      | `SHOP_MAX_ITEMS: must be a value of leyyo.core.Integer`                      |

The class-validator row starts with `ERROR [ExceptionHandler] Error: An instance of
EnvironmentVariables has failed the validation:`. Leyyo's error is `leyyo.core.ConfigLoadError`,
"Config could not be loaded", with the count of the keys, the lines above in its `fix`, and per
key a `leyyo.core.ConfigValueError` with the key, the section (`velo.shop.ShopConfig`) and

```text
Set SHOP_CURRENCY to a value of leyyo.core.PlainText.
```

- Joi's sentences say most plainly what is wrong ("is required", "must be a number");
  class-validator gives the names of the constraints; Leyyo gives its type names.
- Only Leyyo adds a fix. Since `@leyyo/core` 2.0.160 it no longer offers "the field's default"
  for a field that has none.
- No row shows the wrong value (nvl-t114).
- No row has a key of the error: Leyyo's has its class name and no `code` and no address
  (nvl-t113).

### 7: a secret in a log call

`POST /logins` logs the login as an object, `{ user, password }`, and `POST /logins/text` logs it
inside a sentence. Nothing warns on any row; the table says what is in the log (nvl-t115,
nvl-t116).

| Row                               | `password` of the logged object | `Authorization` header of the request log | The secret inside the text |
| --------------------------------- | ------------------------------- | ----------------------------------------- | -------------------------- |
| NestJS, default logger            | clear                           | not logged                                | clear                      |
| NestJS, nestjs-pino               | clear                           | clear                                     | clear                      |
| NestJS, nestjs-pino with `redact` | `[Redacted]`                    | `[Redacted]`                              | clear                      |
| Leyyo                             | `[Redacted]`                    | not logged                                | clear                      |

The default logger prints `password: 'Foobar123!!'`. nestjs-pino logs every request with its
headers, so out of the box it adds the bearer token of the caller to the log; with
`redact: ['password', 'req.headers.authorization']` both are masked. Leyyo masks the field by its
name with nothing configured. A secret written into the sentence stays clear on every row: no
logger can know it.

### 8: a handler returns a field its type does not declare

The handler's return type is the bike without its cost; the value is the stock row, which has
`costCents` (nvl-t117).

NestJS with the global `ClassSerializerInterceptor` answers 200 with `costCents: 41200`, also with
`@SerializeOptions({ type: BikeDto })`, and logs nothing. The field is left out only when every
field of the class has `@Expose()` and the options say `excludeExtraneousValues: true`.

Leyyo answers 200 without the field and logs a warning, logger `leyyo.core.Dto`:

```text
undeclared output fields were dropped
  type  velo.shop.Bike
  keys  ["costCents"]
  fix   Declare the fields in the DTO of the answer, or leave them out of what the handler returns.
```

with the handler in its attributes (`BikesController.one`) and, since `@leyyo/core` 2.0.160, the
key `leyyo.core.dto.output.dropped` as a field.

### 9: a circular response

The bike holds its set and the set holds the bike. Every row answers a 500 with nothing of the
cause in it; the cause is in the log (nvl-t118, nvl-t119).

| Row    | The client gets                                                                |
| ------ | ------------------------------------------------------------------------------ |
| NestJS | `{"statusCode":500,"message":"Internal server error"}`                         |
| Leyyo  | `{"name":"leyyo.core.InternalError","message":"Internal error","params":{},…}` |

NestJS (the error of `JSON.stringify`, as Node.js writes it):

```text
ERROR [ExceptionsHandler] TypeError: Converting circular structure to JSON
    --> starting at object with constructor 'Object'
    |     property 'set' -> object with constructor 'Object'
    |     property 'bikes' -> object with constructor 'Array'
    --- index 0 closes the circle
```

Up to NestJS 12.6 the handler showed as the last frame of the stack, `at async
BikesController.one`, in a file of NestJS; the router proxy of 12.7 is an anonymous function, so
the log of 12.7.6 names no handler at all (nvl-t118, measured 2026-12-25). Under the `ClassSerializerInterceptor` the same answer is logged as `RangeError: Maximum
call stack size exceeded` in class-transformer, with no word of a circle or of the handler.

Leyyo with `@Output(BikeWithSetDto)`: `handler failed`, target `BikesController.one`, the code
`leyyo.core.handler.circular-output` and

```text
Output has a circular reference: $.set.bikes[0] is $ again
  path  $.set.bikes[0]
  target  $
  fix   Return a tree without back references (e.g. an id instead of the parent object), or declare an @Output DTO that leaves the back reference out.
```

with a hint. Since `@leyyo/core` 2.0.213 the answer of a typed handler is written in one pass
that keeps the objects it walks, so the circle is found where it closes. On 2.0.196 the cast
walked the circle 21 times round and reported `leyyo.core.handler.invalid-output`, one type
mismatch of the 65th nested part, with no word of a circle. Both sides now name the circle and
its path; Leyyo adds a fix and a key, NestJS a stack with the handler as its last frame.

Leyyo with `@RawOutput()`: the code `leyyo.core.handler.circular-output`, "Output has a circular
reference: $.set.bikes[0] is $ again", with a hint, a fix and its address; since `@leyyo/core`
2.0.160 it names the path of the circle (`path: '$.set.bikes[0]'`, `target: '$'`): the same
error as the typed handler now.

### 10: a second copy of the framework

Each build copies the installed framework package into `dist/second-copy/plugin/node_modules/`
(`@nestjs/common`, `@leyyo/core`), so the plugin's files load their own copy (nvl-t120).

NestJS starts and prints nothing about it. `GET /discounts/nope`, where the plugin throws its
`NotFoundException`, answers 500 and logs `ERROR [ExceptionsHandler] NotFoundException: Bike nope
not found`; the same exception thrown from the application's own copy answers 404. The class of
the second copy is another class, so the filter does not know it.

Leyyo stops at the import:

```text
DeveloperError: A second copy of @leyyo/core was loaded from …/dist/second-copy/plugin/node_modules/@leyyo/core/dist/; force one version with overrides
  first: '…/node_modules/@leyyo/core/dist/'
  second: '…/dist/second-copy/plugin/node_modules/@leyyo/core/dist/'
  '$code': 'leyyo.core.package.duplicate'
  fix: 'Find the copies with npm ls @leyyo/core and force one version with overrides in package.json…'
  where: undefined
```

Since `@leyyo/core` 2.0.160 the message names the folder of the second copy and the params the
folders of both (`first`, `second`), which is the "where" of this row; before, the path was only
in the stack.

## On a developer machine

With `IS_LOCAL=true` Leyyo writes the same errors as text; the start of mistake 1 (nvl-t121):

```text
ERROR  leyyo.core.Lifecycle  application start failed
  leyyo.core.DeveloperError [leyyo.core.di.no-provider, developer]: No provider for StockService, required by the @Inject accessor BikesController._stock (src/provider/bikes.controller.ts:14)
    where: src/provider/bikes.controller.ts:14
    hint:  An @Inject accessor reads its key on first use; …
    fix:   Mark the class @Injectable(), or provide the key before start:
           container.provide(StockService, { useValue: ... })  // or useClass / useFactory
           Check that the file defining it is imported somewhere, or remove the accessor _stock from BikesController.
    docs:  https://leyyo.dev/e-leyyo.core.di.no-provider/
```

The error has a `where:` line on a developer machine only, the line of the accessor in the
source (`private accessor _stock`, line 14, read through the source map since `@leyyo/core`
2.0.202; a line of `dist/` before), and the line that said `why:` on `@leyyo/core`
2.0.160 says `hint:`. NestJS's output does not change with the machine.

The build of the Leyyo application runs `leyyo extract` first, as the build of a `leyyo new` project
does, so `dist/assets/leyyo/types.json` is there and no entry point warns of missing records
(nvl-t121, nvl-t122). Up to 2026-12-24 the build had no `leyyo extract`: four files of the variant
folders (`conflict/`, `dto-field/`, `many/naive/`, `many/fixed-conflict/`) each declared the
`Review` interface, that is the shape `velo.shop.Review` four times, and `leyyo extract` ended with
`leyyo.cli.gen.open` ("3 types cannot be written"). The interface is now declared once, in
`src/shop/review.ts`, and the four files re-export it; nothing else of a mistake changed. Without
the records every entry point warned of them on a developer machine, in the log and in
`.TODO.md`, and since `@leyyo/core` 2.0.295 a start in production without them fails
(`leyyo.core.di.records.missing`; see `workspaces/cycles`, nvl-t101).

`.TODO.md` (nvl-t122), by the keys of the entries each entry point leaves:

| Mistake                               | Leyyo writes                                                                           |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| 1: a provider nobody registered       | `leyyo.core.di.no-provider`                                                            |
| 2, 10 (stopped at the import)         | nothing, and no warning either: the import stops before anything can write             |
| 3: two decorators that contradict     | `leyyo.core.decorator.conflict` (since `@leyyo/core` 2.0.302; at the import before)    |
| 4: a field with no decorator          | nothing                                                                                |
| 5: a route declared twice             | `leyyo.server.route.duplicate`, one entry; its JSON names `leyyo.http.duplicate-route` |
| 6: the environment                    | nothing, and no warning either: the config fails to load first                         |
| 7: a secret in a log call             | nothing                                                                                |
| 8: a field the type has not           | nothing                                                                                |
| 9: the answer holds itself, `@Output` | `leyyo.core.handler.circular-output`                                                   |
| 9: the same with `@RawOutput()`       | `leyyo.core.handler.circular-output`                                                   |
| Five at once, the conflict fixed      | nothing: the config fails to load first                                                |

Five of the ten mistakes reach the file (1, 3, 5 and both rows of 9); on `@leyyo/core` 2.0.160 only
the route declared twice did, and up to 2.0.301 mistake 3 stopped the import before the file was
written. The two warnings at a request (mistakes 4 and 8) and the wrong
environment are still log lines only. NestJS writes no such file for mistakes 1 and 3 to 10; its
mistake 2 does not compile.

## Five mistakes in one application

One application per side with five mistakes that show at the start on at least one side: three
wrong environment keys (`SHOP_CURRENCY` missing, `SHOP_MAX_ITEMS=many`, `SHOP_STOCK_PORT=99999`),
the provider of mistake 1 and the conflict of mistake 3. After every start the suite fixes what
that start reported and starts again (nvl-t123, nvl-t124).

| Start                | NestJS (class-validator and Joi alike)     | Leyyo                                                    |
| -------------------- | ------------------------------------------ | -------------------------------------------------------- |
| 1                    | the three keys, in the order of the schema | the three keys, the conflict and the provider, one error |
| 2                    | the provider                               | runs                                                     |
| 3                    | runs                                       |                                                          |
| Reported             | 4 of 5; the conflict is still in it        | 5 of 5                                                   |
| In start 1           | 3                                          | 5 (1 before `@leyyo/core` 2.0.302)                       |
| Starts until it runs | 3                                          | 2 (3 before 2.0.302, 4 before 2.0.295)                   |

Both report all wrong keys of the environment in one start:

```text
SHOP_CURRENCY: "SHOP_CURRENCY" is required
SHOP_MAX_ITEMS: "SHOP_MAX_ITEMS" must be a number
SHOP_STOCK_PORT: "SHOP_STOCK_PORT" must be a valid port
```

(Joi) and

```text
SHOP_CURRENCY: required, not set (a value of leyyo.core.PlainText)
SHOP_MAX_ITEMS: must be a value of leyyo.core.Integer
SHOP_STOCK_PORT: Must be a port number (1-65535)
```

(Leyyo, count 3). NestJS stops at the first kind that fails. Since `@leyyo/core` 2.0.302 the
Leyyo start reports all five in one `leyyo.core.StartCheckError` ("The start found 3 problems":
the `ConfigLoadError` with the three keys, `leyyo.core.decorator.conflict` for
`velo.shop.NewReview.id`, then `leyyo.core.di.no-provider` for `StockService`), and the fixed
application runs at the second start. A conflict of decorators is found at the import, but it is
held until the start's checks, which report it with the others (nvl-1016). Up to 2.0.301 the
conflict stopped the import alone, and the rest came in a second start (since 2.0.295 in one
`StartCheckError`; on 2.0.216 the provider took a start of its own). Leyyo is now ahead on every
row: 5 against 3 on the first start, 2 starts against 3, and the fifth mistake, which NestJS runs
with (the path wins, as in mistake 3).

## Code

Lines without blank lines and comments.

| What                                                | NestJS                                              | Leyyo                           |
| --------------------------------------------------- | --------------------------------------------------- | ------------------------------- |
| The application with no mistake (`baseline`)        | 67 lines, 6 files (17 of them the shared bootstrap) | 97 lines, 9 files               |
| Two required environment keys, checked at the start | 19 lines (class-validator), 16 (the module, Joi)    | 9 lines                         |
| The password masked in the log                      | 11 lines more (nestjs-pino, its paths)              | none                            |
| The undeclared field kept out of the answer         | 14 lines (`@Expose`, the interceptor, the options)  | none besides the DTO (17 lines) |

## Not measured

- The Fastify adapter of NestJS; `nest build` and `nest start` of the Nest CLI, and SWC. Both
  applications are built with `tsc`.
- A CommonJS build of the NestJS application.
- ESLint on the two projects that are kept out of the checked sources
  (`src/assets/unbuilt/`); editor diagnostics.
- `leyyo fill` and `leyyo doctor`: only `leyyo-build manifest`, the step of the build, was run.
- What `leyyo extract` itself says about mistakes 2 to 4 (it runs in the build and passes; its output
  is not asserted).
- A second copy of `@nestjs/core`, or two different versions of one package: the second copy is
  `@nestjs/common` and `@leyyo/core`, the same version as the first.
- The pages behind the addresses in the messages (`https://leyyo.dev/e-…/`,
  `https://docs.nestjs.com/faq/common-errors`) were not opened.
- nestjs-pino with `bufferLogs`, and other loggers (winston).
- How often a warning repeats: mistakes 4 and 8 were measured with one request each.
- A secret in a thrown error, in a URL or in a header on Leyyo's side beyond the two log calls.
