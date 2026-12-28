# The IDE experience

What the editor does for a team on NestJS 12 and on Leyyo (nvl-53), measured through the
TypeScript language service: a real `tsserver` of the repository's TypeScript is started on each
application and asked what VS Code and IntelliJ ask it: go to definition, go to implementation,
find all references, rename symbol, completion and the diagnostics of a file. The Velo web shop
has one route, `POST /bikes/:bikeId/reservations`: a controller, a service asked for by its
class, a price list behind an interface asked for by a token, an input DTO with a DTO inside it,
one config value and the OpenAPI document. A rename is not only planned: the suite writes what
tsserver answers into a copy of the application, builds the copy with the application's compiler
settings, starts it from its own `dist/` as a process and sends the request.

```sh
npm test -w @leyyo/vs-nest-ide
```

It needs no container.

Tested (2026-12-03): Node.js 26.12.1, TypeScript 6.0.3 (`typescript/lib/tsserver.js`);
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/config` 12.1.1, `@nestjs/swagger`
12.1.3, class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.160, `@leyyo/server`
2.0.69 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.65, `@leyyo/doc-openapi` 2.0.30,
and as a row of its own the tsserver plugin `@leyyo/cli-ts` 2.0.44.
The suite ran again on 2026-12-11 with `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96 and
`@leyyo/common-http` 2.0.71; the two rows that changed (nvl-t531, nvl-t535) say so. On 2026-12-25
it ran with `@leyyo/core` 2.0.295 and `@leyyo/server` 2.0.153; the row that changed (nvl-t539)
says so.

The NestJS side is written as its documentation tells: constructor injection by class, one
custom provider with a string token (`{ provide: 'PRICE_LIST', useClass }` and
`@Inject('PRICE_LIST')`, "Custom providers"; the page also says to keep such tokens as constants in
a file of their own, and that row, nvl-t1109, is the one that scores for the token), DTO classes with class-validator and
`@ApiProperty()`, a configuration namespace read with `ConfigService.get('shop.currency')`
("Configuration"). The Leyyo side uses what its READMEs and `leyyo generate` write: `@Inject`
accessors by class and by a typed `token<T>(fqn)`, `@Fqn(FQN)` on the DTOs, `@Field('…')` with
the type of the field, a `@Config` section.

Rows where plain TypeScript does the work are the same on both sides and are reported as equal.
`workspaces/mistakes` (nvl-t107) and `workspaces/decorators` (nvl-t171) measured what the build
and the run do with a decorator on the wrong target; this topic adds what the editor shows before
a build.

## Results

| Step                                                                | NestJS                                                                                                                                                                         | Leyyo                                                                                                                                                                        | Ahead  | Test                |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------- |
| **Go to definition**                                                |                                                                                                                                                                                |                                                                                                                                                                              |        |                     |
| From the handler to the service method (service asked for by class) | one hop, the implementation                                                                                                                                                    | one hop, the implementation                                                                                                                                                  | equal  | nvl-t522            |
| A method of the dependency behind a token                           | the interface; the class with "go to implementation"                                                                                                                           | the same                                                                                                                                                                     | equal  | nvl-t523            |
| The token itself                                                    | as documented, a constant: its definition and five references, the provider among them (nvl-t1109); as first written, `'PRICE_LIST'`: no definition, the provider is not found | `PRICE_LIST`: its definition, and five references with `container.provide`                                                                                                   | equal  | nvl-t524, nvl-t1109 |
| From an address to its handler                                      | the route string is no symbol; the handler's name is                                                                                                                           | the same                                                                                                                                                                     | equal  | nvl-t525            |
| **Find all references**                                             |                                                                                                                                                                                |                                                                                                                                                                              |        |                     |
| The input DTO of a route                                            | all 5 uses                                                                                                                                                                     | all 6 uses, `@Input(ReserveBike)` among them                                                                                                                                 | equal  | nvl-t526            |
| A DTO inside another                                                | all 5 uses, `@Type(() => ExtraDto)` and `@ApiProperty({ type: [ExtraDto] })` among them                                                                                        | 3 uses; `@Field('velo.shop.Extra[]')` is a string and is not found; all 4 with `@leyyo/cli-ts` 2.0.48                                                                        | NestJS | nvl-t527            |
| A field of the DTO, a method of the service                         | every use                                                                                                                                                                      | every use                                                                                                                                                                    | equal  | nvl-t528            |
| **Rename symbol, then build and run**                               |                                                                                                                                                                                |                                                                                                                                                                              |        |                     |
| A method of the service                                             | 2 places; answers as before                                                                                                                                                    | 2 places; answers as before                                                                                                                                                  | equal  | nvl-t529            |
| A field of the input DTO                                            | 3 places; the name on the wire and in the OpenAPI document changes, the old body is a 400                                                                                      | 3 places; the same, the old body is a 422                                                                                                                                    | equal  | nvl-t530            |
| The class of the DTO inside another                                 | 5 places; answers as before; the schema `ExtraDto` of the document becomes `AddOnDto`                                                                                          | 3 places; the string keeps the old FQN: the build passes, the start is refused and names the handler, field and FQN; with `@leyyo/cli-ts` 2.0.49 4 places, answers as before | NestJS | nvl-t531            |
| A field of the config                                               | 1 place; `'shop.currency'` is left behind: the currency of the answer is empty, no log                                                                                         | 2 places, every use; the key of the environment moves with the field: the default is answered, a warning at the start                                                        | mixed  | nvl-t532            |
| The path parameter                                                  | `@Param('bikeId')` cannot be renamed; the handler's parameter can, and nothing changes                                                                                         | the `@Path()` field is renamed, `'/:bikeId'` is left behind: a warning at the start, the route answers 500                                                                   | NestJS | nvl-t533            |
| The token                                                           | as a constant: 5 places, answers as before (nvl-t1109); as first written the string cannot be renamed, changed by hand at one place it compiles and stops the start            | 5 places; answers as before                                                                                                                                                  | equal  | nvl-t534, nvl-t1109 |
| A class under `import type`, named in a decorator                   | underlined: TS1361                                                                                                                                                             | nothing underlined (a warning with `@leyyo/cli-ts`); the build passes, the start is refused and says to import the module as a value                                         | NestJS | nvl-t535            |
| **Completion in decorator arguments**                               |                                                                                                                                                                                |                                                                                                                                                                              |        |                     |
| The keys of an options object                                       | completed                                                                                                                                                                      | completed                                                                                                                                                                    | equal  | nvl-t536            |
| A string (token, route, config key, type name)                      | nothing completed; a misspelled one is not underlined                                                                                                                          | the same                                                                                                                                                                     | equal  | nvl-t537            |
| With a tsserver plugin                                              | none in its documentation                                                                                                                                                      | `@leyyo/cli-ts`: the prefix of a config section, the FQN of `@Fqn('…')`, a warning for an FQN off the class name                                                             | Leyyo  | nvl-t538            |
| **Underlined before a build**                                       |                                                                                                                                                                                |                                                                                                                                                                              |        |                     |
| A decorator of the framework on the wrong target                    | five of six cases                                                                                                                                                              | seven of seven cases since core 2.0.313 (five before: all but `@Post` on the class and `@Controller` on a method; two before core 2.0.295)                                   | Leyyo  | nvl-t539            |
| A dependency that does not fit its token                            | nothing                                                                                                                                                                        | the provider (TS2322) and the accessor (TS1270)                                                                                                                              | Leyyo  | nvl-t540            |

Nine of the nineteen rows are plain TypeScript and equal; with the token as the constant the
"Custom providers" page recommends, the two token rows are equal too (nvl-t1109): go to
definition, find all references and rename work on `export const PRICE_LIST = 'PRICE_LIST'` as
on Leyyo's `token<PriceList>(…)`. What a constant does not give NestJS is the type: a provider
that does not fit the token is still not underlined (nvl-t540). The rows that differ follow
one rule on both sides: **what is written as a value (a class, a constant) is found, renamed and
checked by the editor; what is written as a string is not**. NestJS writes the token, the config
key and the route parameter as strings; Leyyo writes the type of a field, the route parameter's
link to its field and (through the field name) the key of the environment as strings.

## Go to definition

Both applications reach the service in one hop (nvl-t522): the constructor parameter of NestJS and
the `@Inject(BikesService)` accessor of Leyyo are typed with the class, so `this.bikesService
.reserve(` and `this._bikes.reserve(` land on the method's implementation in `bikes.service.ts`.

Behind an interface both land on the interface member (`price-list.ts`), and "go to
implementation" answers `StaticPriceList.priceOf` (nvl-t523). Neither framework is involved.

The difference is the key (nvl-t524):

```
NestJS  @Inject('PRICE_LIST')   definition: none          references: this line only
Leyyo   @Inject(PRICE_LIST)     definition: price-list.ts references: bikes.service.ts (2), price-list.ts, main.ts (2)
```

As first written, from `'PRICE_LIST'` in the service the editor does not lead to `{ provide: 'PRICE_LIST', useClass:
StaticPriceList }` in `app.module.ts`, so the class behind the token is a text search. Leyyo has
no string tokens: `token<PriceList>(FQN.of('PriceList'))` is a constant, and its references end at
`container.provide<PriceList>(PRICE_LIST, { useClass: StaticPriceList })`.

"Go to symbol in workspace" finds the handler by its name on both; the address
(`reservations`) is a string on both and is not a symbol (nvl-t525).

## Find all references

The class of the input DTO is found in the handler on both sides: as the type of the `@Body()`
parameter on NestJS, and as `@Input(ReserveBike)` and the parameter type on Leyyo (nvl-t526).

A DTO inside another is where the two differ (nvl-t527). NestJS names the class three times
(`@ApiProperty({ type: [ExtraDto] })`, `@Type(() => ExtraDto)`, `extras: ExtraDto[]`) and all
three are references. Leyyo names it as a type and as a string:

```ts
@Field('velo.shop.Extra[]')
extras!: Extra[];
```

Without the plugin, the string has no definition and no reference but itself. With the tsserver
plugin (`@leyyo/cli-ts` 2.0.48, nvl-1039) a string that names the class's FQN as a whole name, and
`FQN.of('Extra')`, is a reference of the class, and from the string "go to definition" goes to the
class: all 4 uses are found (nvl-t527). Since `@leyyo/cli-ts` 2.0.49 a rename follows it too (nvl-t531). `@Field(Extra)` takes the class for a
single value; the array is written as a type expression, a string (`leyyo fill` writes it from
the TypeScript type).

## Rename symbol

| Renamed                        | NestJS: places                    | Left behind on NestJS          | Leyyo: places           | Left behind on Leyyo               |
| ------------------------------ | --------------------------------- | ------------------------------ | ----------------------- | ---------------------------------- |
| `reserve` of the service       | 2                                 | nothing                        | 2                       | nothing                            |
| `quantity` of the input DTO    | 3                                 | nothing in the code            | 3                       | nothing in the code                |
| the class `ExtraDto` / `Extra` | 5                                 | nothing                        | 3                       | `@Field('velo.shop.Extra[]')`      |
| `currency` of the config       | 1                                 | `get<string>('shop.currency')` | 2                       | `SHOP_CURRENCY` of the environment |
| the path parameter             | 2 (the handler's parameter)       | nothing                        | 3 (the `@Path()` field) | `@Post('/:bikeId/reservations')`   |
| the token                      | "You cannot rename this element." | –                              | 5                       | nothing                            |

**A field of the input DTO** (nvl-t530). Both follow every use, and on both the field is the name
on the wire: after the rename to `count` the old body is refused (NestJS 400 `count must be an
integer number`; Leyyo 422 `Expected leyyo.core.Integer at $.count, got undefined`) and the
OpenAPI document shows `count`. Neither build says a word; `workspaces/contract` measured what
each side has for a changed contract.

**The class of the DTO inside another** (nvl-t531). With the tsserver plugin (`@leyyo/cli-ts`
2.0.49, nvl-1039) Leyyo's rename takes four places, the class name in `'velo.shop.Extra[]'` among
them, and the application answers as before. Without it, as follows. On NestJS the five places follow, the
application answers as before, and the schema of the OpenAPI document changes its name from
`ExtraDto` to `AddOnDto`, as it is the class name. On Leyyo `@Fqn(FQN)` gives the class its FQN
from its name, so the FQN becomes `velo.shop.AddOn` while the string still says
`velo.shop.Extra[]`. `tsc` and `leyyo-build manifest` pass. The start resolves the type names of
every mounted handler, down to the fields of its DTOs, and is refused (exit code 1, no request is
served, no OpenAPI document either):

```
"message":"application start failed"
"code":"leyyo.core.handler.unknown-type"
"message":"BikesController.reserve names a type no loaded module defines: \"velo.shop.Extra\" in the field ReserveBike.extras"
"fix":"Import the module that defines velo.shop.Extra as a value (import { X } from '...', not import type) where BikesController.reserve is defined, or correct the FQN in the field ReserveBike.extras to the one the type has now (a renamed class or namespace); when the name comes from types.json, run leyyo extract again."
```

The error names the handler, the field and the stale FQN; it does not name the class's new FQN
(`velo.shop.AddOn`). Since `@leyyo/core` 2.0.195 it names near types, and the new name decides
whether it is one: a registered type is near when it has the same class name in another
namespace, when it is in the same namespace and one class name holds the other, or when it is
two edits away. `AddOn` shares nothing with `Extra`, so the error is the one above, with no
`near`. Renamed to `BikeExtra` instead, the same start says where the class went:

```
"near":["velo.shop.BikeExtra"]
"fix":"… when the name comes from types.json, run leyyo extract again. Near names registered now: velo.shop.BikeExtra."
```

Until the start made this check the application started, the first request
was answered `500 leyyo.core.InternalError` with `leyyo.core.type.unknown` in the log, and the
OpenAPI document was served with `"items": {}` for `extras`. NestJS is still ahead on this row:
its rename is complete and the application answers as before, where on Leyyo the developer learns
of the place the editor left behind when the application is started, not in the editor and not at
the build.

**A field of the config** (nvl-t532). NestJS: the property of the namespace is renamed and
`this.configService.get<string>('shop.currency')` is left behind; it answers `undefined`, the
currency of the answer is empty and nothing is logged. Leyyo: `config.get(ShopConfig).currency`
follows, but the key of the environment is made from the field name, so the section now reads
`SHOP_CURRENCY_CODE`; with `SHOP_CURRENCY=TRY` still set the answer is the default `EUR`, and the
start logs a developer warning:

```
"code":"leyyo.core.config.unmatched","message":"SHOP_CURRENCY (env) matches no config field"
```

Both answers are wrong after a rename the editor called complete; Leyyo says so at the start while
the old key is still in the environment, NestJS does not.

**The path parameter** (nvl-t533). On NestJS the parameter of the handler and the string of
`@Param('bikeId')` are apart: the parameter is renamed in two places and nothing changes. On
Leyyo the `@Path()` field of the DTO is linked to `:bikeId` of the route by its name; the rename
leaves the route behind, the start logs a warning and the route is closed. With the tsserver
plugin (`@leyyo/cli-ts`) the editor underlines the route decorator as an error before the start,
since `@leyyo/server` 2.0.166:

```
error at @Post('/:bikeId/reservations'): BikesController.reserve reads the path parameter bike, but POST /bikes/:bikeId/reservations has no :bike (it has :bikeId): the start closes the route and it answers 500 (leyyo.http.path-param)
"code":"leyyo.server.route.param.unknown","message":"BikesController.reserve reads the path parameter bike, but POST /bikes/:bikeId/reservations has no :bike"
"message":"a closed route was called"      → 500 leyyo.core.InternalError
```

**The token** (nvl-t534). tsserver refuses to rename the string of NestJS. Changed by hand at the
provider and forgotten at `@Inject`, it compiles, and the start stops with NestJS's own message:

```
Nest can't resolve dependencies of the BikesService (?, ConfigService). Please make sure that the argument "PRICE_LIST" at index [0] is available in the AppModule module.
```

Leyyo's constant is renamed in its five places and the application answers as before; the FQN
inside `token<PriceList>(FQN.of('PriceList'))` is a string of its own and stays. The same holds
for NestJS once the token is the documented constant (nvl-t1109): `PRICE_LIST` is renamed in its
five places (the constant, two imports, the provider, `@Inject`), the copy builds and answers
201 as before; the string `'PRICE_LIST'` inside the constant stays, as Leyyo's FQN does.

**`import type`** (nvl-t535). The repository's ESLint config (`consistent-type-imports`) asks for
`import type` when a class is only used as a type. On NestJS the class is a value in its
decorators, and the editor underlines both uses: `TS1361: 'ExtraDto' cannot be used as a value
because it was imported using 'import type'.` On Leyyo the class is named by a string, so nothing
needs its value: with `import type { Extra }` alone the file compiles and the build passes, and
the start is refused with the same `leyyo.core.handler.unknown-type` as above, because nothing
loaded `extra.ts`; its fix says what to do (`import { X } from '...', not import type`). The
application of this topic imports the file a second time for that (`import './extra.ts';`).
NestJS says it one step earlier, in the editor; Leyyo at the start, where it used to be the first
request. With the tsserver plugin (`@leyyo/cli-ts`) Leyyo says it in the editor too, since
`@leyyo/core` 2.0.312, as a warning at the type name, once no file of the application imports the
module as a value:

```
warning at 'velo.shop.Extra[]': @Field of ReserveBike.extras: the module ./extra.ts of 'velo.shop.Extra' is imported only with import type, so it never runs and the start refuses the type (leyyo.core.handler.unknown-type); add import './extra.ts'; (leyyo.type.unloaded)
```

## Completion

The keys of an options object are completed on both sides, as the options are typed
(`@ValidateNested({ … })`, a provider of `@Module`; `@Controller({ … })`, `@Config(FQN, { … })`,
`container.provide(…, { … })`; nvl-t536).

Inside a string nothing is completed on either side, and a misspelled string is not underlined
(nvl-t537): `@Inject('…')`, `@Param('…')`, `configService.get('…')` on NestJS; `@Field('…')`,
`@Post('…')` on Leyyo. Where the argument is a value, TypeScript lists it: the classes after
`useClass:` on NestJS, `PRICE_LIST` and the classes inside `@Inject(…)` on Leyyo.

Leyyo ships a tsserver plugin, `@leyyo/cli-ts`: one line in `compilerOptions.plugins`, loaded by
tsserver itself, so it is measured here (nvl-t538):

| With the plugin                                               | Answer                                                                                                                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@Config(FQN, { prefix: '…' })`                               | `SHOP`                                                                                                                                                             |
| `@Fqn('…')` on `Extra`                                        | `velo.shop.Extra`                                                                                                                                                  |
| `FQN.of('…')` of the token                                    | `PriceList` and `PRICE_LIST`, the names of the interface and of the constant (`PRICE_LIST` only before 2026-12-24)                                                 |
| `@Fqn(FQN.of('AddOn'))` on `Extra`                            | warning 97000: `the FQN 'AddOn' does not end with the class name Extra (leyyo.fqn.name)`                                                                           |
| `@Field('…')`                                                 | the built-in types, the core's and the application's FQNs (since `@leyyo/cli-ts` of 2026-12-24; nothing before)                                                    |
| `@Field('leyyo.core.Intger')`, `@Field('velo.shop.Extras[]')` | error 97000: `the type 'leyyo.core.Intger' is not defined in leyyo.core (leyyo.type.name)`, the same for `velo.shop.Extras` (nothing underlined before 2026-12-24) |

The documentation of NestJS names no tsserver plugin; its `@nestjs/swagger` plugin is one of the
compiler (the `nest` CLI), not of the editor.

## Underlined before a build

A decorator of the framework on the wrong target (nvl-t539):

| NestJS                         | Editor  | Leyyo                                      | Editor         |
| ------------------------------ | ------- | ------------------------------------------ | -------------- |
| `@Post()` on the class         | TS1238  | `@Post()` on the class                     | nothing        |
| `@Body()` on the class         | TS1238  | `@Input(ReserveBike)` on the class         | TS1238         |
| `@Controller()` on a method    | TS1241  | `@Controller()` on a method                | nothing        |
| `@Injectable()` on a method    | TS1241  | `@Injectable()` on a method                | TS1241         |
| `@Param('bikeId')` on a method | TS1241  | `@Field('…')` on a method                  | TS1241         |
| `@IsInt()` on a method         | nothing | `@Inject(BikesService)` on a method        | TS1241         |
|                                |         | `@Inject(…)` on a field without `accessor` | TS1240, TS1270 |

NestJS's decorators are typed by target (`ClassDecorator`, `MethodDecorator`,
`ParameterDecorator`), so the editor underlines the mistake as it is typed; class-validator's are
`PropertyDecorator`, which a method satisfies. Since `@leyyo/core` 2.0.295 Leyyo types `@Input`
for a method, `@Injectable` for a class and `@Field` for a field, and `@Inject` for an accessor of
the type of its key, as before; since `@leyyo/core` 2.0.313, `@leyyo/common-http` 2.0.99 and `@leyyo/server` 2.0.167 `@Post` (every route
decorator) for a method and `@Controller` for a class too, so all seven are underlined. Before,
those two were typed alike for every target and failed only when the file was loaded
(`workspaces/mistakes`, nvl-t107). Up to core 2.0.282 only `@Inject` was underlined.

The type of what is injected (nvl-t540): with a string token NestJS has nothing to compare, so
another class under the token (`useClass: BikesController`) and another type next to
`@Inject('PRICE_LIST')` are not underlined. Leyyo's token carries the type:

```
container.provide(PRICE_LIST, { useClass: Date })
  TS2322: Type 'DateConstructor' is not assignable to type 'ConcreteType<PriceList> | LazyRef<ConcreteType<PriceList>>'.
@Inject(PRICE_LIST) private accessor _prices!: { priceOf(…): number; vatOf(…): number }
  TS1270: Decorator function return type 'ClassAccessorDecoratorResult<BikesService, PriceList>' is not assignable to type 'void | ClassAccessorDecoratorResult<BikesService, { priceOf(bikeId: string): number; vatOf(bikeId: string): number; }>'.
```

## Code

| What                                                          | NestJS            | Leyyo                                              | Test     |
| ------------------------------------------------------------- | ----------------- | -------------------------------------------------- | -------- |
| The shop: controller, service, price list, three DTOs, config | 93 lines, 8 files | 101 lines, 9 files                                 | nvl-t541 |
| Its start: module and entry point / guard, setup, entry point | 19 lines, 2 files | 23 lines, 3 files                                  | nvl-t541 |
| The tsserver plugin                                           | –                 | 1 line of the tsconfig, 2 development dependencies | –        |

Lines without blanks and comments. The start of NestJS also uses the `bootstrap` of
`workspaces/shared`.

## Where NestJS is ahead or equal

- Equal, plain TypeScript on both: from a handler to its service in one hop (nvl-t522), through
  an interface (nvl-t523), from a name to its handler (nvl-t525), the uses of a DTO, a field and
  a method (nvl-t526, nvl-t528), the rename of a method (nvl-t529) and of a DTO field with the
  same silent change of the wire name (nvl-t530), the keys of options objects (nvl-t536), and
  strings that are neither completed nor checked (nvl-t537).
- A DTO inside another is a class in NestJS's decorators: every use is found (nvl-t527) and
  follows a rename, after which the application answers as before (nvl-t531). Leyyo's
  `@Field('velo.shop.Extra[]')` is found and follows a rename only with the tsserver plugin
  (`@leyyo/cli-ts` 2.0.48 and 2.0.49; then it answers as before); without it the application builds and
  refuses to start, naming the handler, the field and the stale FQN; it names the FQN the class
  has now only when the new name keeps the old one in it (`BikeExtra` yes, `AddOn` no).
- A class under `import type` that a decorator needs is underlined on NestJS (TS1361); on Leyyo
  the string needs no value, nothing is underlined without the tsserver plugin (a warning with
  `@leyyo/cli-ts`), and the same refusal comes at the start (nvl-t535).
- The path parameter of NestJS is not linked to a field name, so a rename cannot break the route
  (nvl-t533); Leyyo's `@Path()` field is, and the renamed field closes the route, with a warning
  at the start.
- A decorator of the framework on the wrong target is underlined in five of six cases on NestJS
  (not class-validator's `@IsInt()` on a method) and in seven of seven on Leyyo since core 2.0.313
  (five since core 2.0.295, without `@Post` on the class and `@Controller` on a method; only
  `@Inject` before; nvl-t539).

## Findings on Leyyo

1. A renamed DTO class leaves `@Field('velo.shop.Extra[]')` behind. Neither the editor, `tsc` nor
   `leyyo-build manifest` reports it; the start does, with `leyyo.core.handler.unknown-type`
   (the handler, the field, the FQN and a fix), and stops. Since `@leyyo/core` 2.0.195 the fix
   and `near` name the class's new FQN when the new name holds the old one (`velo.shop.BikeExtra`
   for `Extra`); a rename to a name with no word in common (`AddOn`) is still not named. Before that check the first request
   was a 500 and the OpenAPI document said `"items": {}` with no log line (nvl-t531).
2. `import type` of a class that a `@Field('…')` names compiles and builds; the start is refused
   with the same error (nvl-t535); with `@leyyo/cli-ts` the editor warns of it since
   `@leyyo/core` 2.0.312. The repository's lint rule asks for exactly this import: `All imports
in the declaration are only used as types. Use \`import type\`` (`consistent-type-imports`).
3. The type names of `@Field('…')` are neither completed nor checked in the editor without
   `@leyyo/cli-ts` (nvl-t537); with it they are both since 2026-12-24 (nvl-t538).
4. A renamed `@Path()` field leaves the route string behind; the start goes on with the warning
   `leyyo.server.route.param.unknown` and the route answers 500 (nvl-t533). With `@leyyo/cli-ts`
   the editor underlines the route as an error since `@leyyo/server` 2.0.166 (nvl-t533).
5. A renamed config field moves the key of the environment (`SHOP_CURRENCY` to
   `SHOP_CURRENCY_CODE`); the warning `leyyo.core.config.unmatched` comes only while the old key
   is still set (nvl-t532).
6. Every decorator of the framework is typed by its target since `@leyyo/core` 2.0.313, `@leyyo/common-http` 2.0.99 and `@leyyo/server` 2.0.167:
   `@Post` (any route decorator) and `@Controller` were typed for every target before, so on the
   class and on a method they were not underlined; `@Input`, `@Injectable`, `@Field` and `@Inject`
   are since `@leyyo/core` 2.0.295 (only `@Inject` before; nvl-t539; the run is nvl-t107).
7. In `FQN.of('…')` of `const PRICE_LIST = token<PriceList>(FQN.of(''))` the plugin offers
   `PriceList` and `PRICE_LIST` (`PRICE_LIST` only before 2026-12-24; nvl-t538).
8. Lint: `container.provide(PRICE_LIST, { useClass: StaticPriceList })` fails
   `@typescript-eslint/no-unsafe-class-instance-assignment` (`This value is used where an instance
of class \`StaticPriceList\` is expected, but was not created by its constructor`); the
application writes `container.provide<PriceList>(…)`. A DTO answered as an object literal
   fails the same rule on both sides; both services build the DTO.

## Left as it is, on purpose

- The editor features of Leyyo for its strings (the references, the definition and the rename of
  a class named by its FQN, the path parameter, the module under `import type`) come from the
  tsserver plugin `@leyyo/cli-ts`: one dev dependency and one line in `compilerOptions.plugins`
  (`leyyo editor` writes it). NestJS needs nothing, as its decorators name classes, not strings;
  Leyyo's strings are the price of a type expression in one decorator (`'velo.shop.Extra[]'`)
  that is also the name in the contract. The rows give both: without the plugin and with it.

## Not measured

- Editor extensions that are not loaded by tsserver (VS Code extensions for NestJS, the NestJS
  support of the JetBrains IDEs, their own "search in strings" of a rename): it would take
  driving the editors themselves.
- tsserver's `findInStrings` and `findInComments` options of a rename: the suite asks without
  them.
- NestJS with the token in a constant (`constants.ts`, which "Custom providers" also shows) and
  the config read through `ConfigType<typeof shopConfig>`: both are plain values and properties;
  by reading, TypeScript follows them as it follows Leyyo's constant.
- NestJS with the route parameters read into a DTO (`@Param() params: FindOneParams`, the
  "Validation" page): the field would be linked to the route string by its name, as on Leyyo.
- Leyyo with `DEPLOY_ENV=development`: the suite starts both applications without it.
- How long tsserver takes to answer, hover texts, auto-imports and code actions other than the
  rename.
