# Decorators

What a team writes to make and use its own decorators, on NestJS 12 and on Leyyo (nvl-17). The
Velo web shop defines a class decorator (`@Audited()`), two method decorators of one category
(`@Report({ kind })` and `@Export({ format })`, the back office), a role decorator
(`@Roles(...)`) and a narrower name for one use of it (`@AdminOnly()`). At the start the
application lists the classes that carry `@Audited`, the methods of the back office with their
class and options, and the uses of `@Roles`, and answers the three lists on `GET
/decorators/audited`, `/decorators/back-office` and `/decorators/roles`. Then four mistakes with
these decorators, each an entry point of its own on both sides. Every entry point is built with
its application's compiler settings and started from `dist/` as a process of its own; the suite
asserts what the process printed, how it ended and what its lookups answered.

```sh
npm test -w @leyyo/nest-vs-leyyo-decorators
```

It needs no container.

Tested (2026-12-12): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, and as a row of its own `@golevelup/nestjs-discovery` 7.1.0; `@leyyo/core` 2.0.216,
`@leyyo/server` 2.0.105 on `@leyyo/server-node` 2.0.22.

The NestJS side is written as its documentation tells: `DiscoveryService.createDecorator()` for
the class decorator and `Reflector.createDecorator<T>()` for the others ("Discovery service",
"Execution context"), `applyDecorators` for `@AdminOnly` ("Custom decorators"), and the
`DiscoveryService` with the `MetadataScanner` and the `Reflector` for the lookups. The Leyyo side
uses the registry of `@leyyo/core`: `registry.define`, `def.factory`, `def.alias`,
`def.conflicts`, and `registry.classesBy`, `registry.definitions` and `registry.decoratorsOf` for
the lookups.

`workspaces/mistakes` measured a decorator of the framework on a wrong target and a conflict of
the framework (nvl-t107 to nvl-t109); this topic is about decorators the team defines.

## The lookups

| Lookup                                                                            | NestJS                                                           | NestJS, `@golevelup/nestjs-discovery` | Leyyo                                                           | Test               |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------- | ------------------ |
| The classes that carry `@Audited`                                                 | `OrdersService`, `RefundsService`                                | the same                              | the same                                                        | nvl-t165, nvl-t168 |
| The methods of the back office, with class and options                            | the four methods, by a list of the two decorators the team keeps | the same                              | the four methods, by the category of the two decorators         | nvl-t166, nvl-t168 |
| The name of the decorator in a result                                             | none of its own; the key of the team's list (`Report`)           | the same                              | its FQN (`velo.shop.Report`)                                    | nvl-t166           |
| The uses of `@Roles`, `@AdminOnly` among them                                     | both found; `@AdminOnly` cannot be told from `@Roles(['admin'])` | the same                              | both found; the use of the alias is named `velo.shop.AdminOnly` | nvl-t167, nvl-t168 |
| `@Audited` on a plain class the entry point imports (no service, in no module)    | not listed                                                       | not measured                          | listed                                                          | nvl-t169           |
| `@Report` on a method of a plain class with no class decorator, imported as above | not listed                                                       | not measured                          | not listed                                                      | nvl-t169           |

Both sides answer the same three lists for the shop with no mistake in it. They differ in what
the lookup can see:

- NestJS reads the modules: a class is found when it is a provider or a controller of a module,
  whatever it imports. A decorated class in no module is not listed (nvl-t169).
- Leyyo reads its registry: a class is found when a class decorator linked it, service or not.
  `registry.classesBy` does not list a class whose only decorators are on its members
  (nvl-t169); the typings of `Registry.link` say such a class is linked when it is first queried
  by itself. In this shop every class with a `@Report` is an `@Injectable()` service, so the
  lookup is complete; a team with decorated methods on plain classes has to know the classes.
- `@AdminOnly` on NestJS is a function that calls `@Roles(['admin'])`: nothing of it is left
  where the metadata is read. To tell the two apart a team adds a second metadata key to the
  alias and reads it. On Leyyo the alias is a definition of its own that `isA` the original.

## The four mistakes

"Compile" is `tsc`; "import" is the moment Node.js loads the compiled files, before a line of
the framework's start runs, and ends the process with exit code 1 before it listens; "start"
is the framework's start, which also ends the process with exit code 1 before it listens; "never"
means the process started, logged no error or warning, and answered its lookups.

| Mistake                                              | Side                               | When    | What it says, or what happens                                                                                                                                                                                                           | Test     |
| ---------------------------------------------------- | ---------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1: `@Report` on a class                              | NestJS                             | never   | starts; the lookup of the back office does not list it                                                                                                                                                                                  | nvl-t170 |
|                                                      | Leyyo                              | compile | `TS1238` (the definition names its targets as a type, as `leyyo generate decorator` writes it since `@leyyo/cli` 2.0.183); emitted anyway, the import: `@velo.shop.Report cannot be used on a class (ShippingService); allowed: method` | nvl-t170 |
|                                                      | NestJS, typed as `MethodDecorator` | compile | `TS1238` and `TS1270`                                                                                                                                                                                                                   | nvl-t171 |
|                                                      | Leyyo, typed as a method decorator | compile | `TS1238`                                                                                                                                                                                                                                | nvl-t171 |
| 2: `@Report` and `@Export`, either-or, on one method | NestJS                             | never   | starts; the method is listed as a report and as an export                                                                                                                                                                               | nvl-t172 |
|                                                      | Leyyo                              | start   | `@velo.shop.Export and @velo.shop.Report cannot be used together: InvoicesService.monthlyInvoices`                                                                                                                                      | nvl-t172 |
|                                                      | NestJS, checks written by hand     | import  | the team's own: `@Report and @Export cannot be used together: InvoicesService.monthlyInvoices`                                                                                                                                          | nvl-t173 |
| 2 on a class with no class decorator                 | Leyyo                              | start   | `@velo.shop.Export and @velo.shop.Report cannot be used together: InvoicePrinter.monthlyInvoices` (the method only before core 2.0.315)                                                                                                 | nvl-t174 |
|                                                      | NestJS, checks written by hand     | import  | `@Report and @Export cannot be used together: InvoicePrinter.monthlyInvoices`                                                                                                                                                           | nvl-t174 |
| 3: `@Report` twice on one method                     | NestJS                             | never   | starts; the upper one wins (`daily` over `monthly`)                                                                                                                                                                                     | nvl-t175 |
|                                                      | Leyyo                              | start   | `@velo.shop.Report can be used only once on InvoicesService.monthlyInvoices`                                                                                                                                                            | nvl-t175 |
|                                                      | NestJS, checks written by hand     | import  | the team's own: `@Report can be used only once on InvoicesService.monthlyInvoices`                                                                                                                                                      | nvl-t176 |
| 4: a role given to `@AdminOnly`, which fixed it      | NestJS                             | compile | `TS2554: Expected 0 arguments, but got 1.`; run all the same, the role is ignored                                                                                                                                                       | nvl-t177 |
|                                                      | Leyyo                              | compile | `TS2554: Expected 0 arguments, but got 1.`; run all the same, the role is ignored                                                                                                                                                       | nvl-t177 |
| 4: `@AdminOnly`, meant for methods, on a class       | NestJS                             | never   | starts; the class is listed with the role `admin`                                                                                                                                                                                       | nvl-t178 |
|                                                      | Leyyo                              | import  | `@velo.shop.AdminOnly cannot be used on a class (CouriersService); allowed: method`                                                                                                                                                     | nvl-t178 |
|                                                      | NestJS, typed as `MethodDecorator` | compile | `TS1238` and `TS1270`                                                                                                                                                                                                                   | nvl-t171 |

### 1: the method decorator on a class

`@Report({ kind: 'daily' })` above `ShippingService` instead of above its method.

NestJS: what `Reflector.createDecorator` (and `SetMetadata`, and `DiscoveryService
.createDecorator`) returns is typed for a class and for a method, so it compiles, and it writes
its metadata on the class, where the lookup of methods never reads it (nvl-t170). Nothing is
logged.

Leyyo: `tsc` refuses it with `TS1238`, as `registry.define<ReportOptions, 'method'>` names its
targets as a type too, the form `leyyo generate decorator` writes since `@leyyo/cli` 2.0.183
(`registry.define<ReportOptions>` alone gives a decorator for every target, and `tsc` passed
before). So the mistake is kept out of the sources (`src/assets/unbuilt/on-class`, emitted with
`--noCheck`). What `tsc` emits anyway stops at the import, as Node.js prints an uncaught error;
since `@leyyo/core` 2.0.216 its `where` is the line of the source that declares the class, read
through the source map (nvl-t170):

```text
DeveloperError: @velo.shop.Report cannot be used on a class (ShippingService); allowed: method
  hint: 'A decorator is defined for some kinds of targets only; elsewhere its work would not fit.'
  fix: 'Move @velo.shop.Report to a method, or use a decorator meant for a class.'
  '$code': 'leyyo.core.decorator.invalid-target'
  where: 'src/assets/unbuilt/on-class/shipping.service.ts:7'
```

NestJS moves the mistake to the compiler with one more type: the function of the decorator
says it returns a method decorator (nvl-t171). Leyyo needed the same before its definitions named
their targets as a type; the hand-written type still works:

```ts
// NestJS
export const TypedReport = (options: ReportOptions): MethodDecorator => Report(options);

// Leyyo
type MethodOnly = (
  value: (...args: never[]) => unknown,
  context: ClassMethodDecoratorContext,
) => void;
export const TypedReport = reportDef.factory((options: ReportOptions): MethodOnly =>
  reportDef.decorate(options),
);
```

```text
NestJS  shipping.service.ts(6,1): error TS1238: Unable to resolve signature of class decorator when called as an expression.
          The runtime will invoke the decorator with 1 arguments, but the decorator expects 3.
        shipping.service.ts(6,2): error TS1270: Decorator function return type 'void | TypedPropertyDescriptor<unknown>' is not assignable to type 'void | typeof ShippingService'.
Leyyo   shipping.service.ts(6,2): error TS1238: Unable to resolve signature of class decorator when called as an expression.
          Argument of type 'typeof ShippingService' is not assignable to parameter of type '(...args: never[]) => unknown'.
```

### 2: two decorators declared as conflicting on one member

A method of the back office is a report or an export. `InvoicesService.monthlyInvoices` carries
both.

NestJS has no place to say that two decorators exclude each other. The application starts and
the lookup lists the method twice, as a report and as an export (nvl-t172).

Leyyo: the definition of `@Export` says `.conflicts(Report)`; the start fails (nvl-t172):

```text
application start failed
  leyyo.core.DeveloperError: @velo.shop.Export and @velo.shop.Report cannot be used together: InvoicesService.monthlyInvoices
  code: leyyo.core.decorator.conflict
  fix: Remove @velo.shop.Export or @velo.shop.Report from InvoicesService.monthlyInvoices; an inherited one is cleared with @ClearProto.
  where: src/conflict/invoices.service.ts:7
```

with a `hint`. Since `@leyyo/core` 2.0.302 the conflict is found at the import and held until the
start's checks, which report it together with their other problems (nvl-1016; see
`workspaces/mistakes`, "Five mistakes in one application"). The check of the class, made when its
class decorator links it, names the class and the method; `where` is the class's line. Up to
2.0.301 the import stopped on it alone, when the second decorator was applied; the message then
named the method without its class (`monthlyInvoices`) and `where` the method's line (11).

- `InvoicePrinter` has no class decorator, only the two decorators on its method: its start fails
  with the conflict held when the second decorator was applied (nvl-t174), which names the class
  and the method (`InvoicePrinter.monthlyInvoices`) since `@leyyo/core` 2.0.315, read from the
  compiled file at the static block that runs the decorators; the method only before, the class
  in `where`, `src/conflict-plain/invoice-printer.ts:9`. Up
  to 2.0.159 that application started, logged nothing and answered its lookups. The check written
  by hand on NestJS runs inside the decorator and stops the import for this class as well
  (nvl-t174): equal, both refuse to run. The team's own message on NestJS names both (nvl-t173).

### 3: the same decorator twice on one member

`@Report({ kind: 'daily' })` above `@Report({ kind: 'monthly' })` on one method.

NestJS: the second write of the metadata replaces the first; decorators run from the lower to the
upper, so the method is a daily report, and nothing says the other was dropped (nvl-t175). A
check at the start cannot find it, since one value is left; it has to be made in the decorator.

Leyyo: a definition is `repeat: 'once'` unless it says `multiple`; the start fails (nvl-t175):

```text
application start failed
  leyyo.core.DeveloperError: @velo.shop.Report can be used only once on InvoicesService.monthlyInvoices
  code: leyyo.core.decorator.repeated
  fix: Keep one @velo.shop.Report (or one of its aliases) on InvoicesService.monthlyInvoices and merge the options into it.
  where: src/twice/invoices.service.ts:6
```

with a `hint`. Since `@leyyo/core` 2.0.303 a repeat is found at the import and held until the
start's checks, like the conflict of mistake 2 (nvl-1021): the first decorator stays, and the
link of the class by its class decorator names the class and the method; `where` is the class's
line. Up to 2.0.302 the import stopped on it alone, with the method without its class
(`monthlyInvoices`) and the method's line (10). The team's own check on NestJS names both
(nvl-t176).

### 4: the alias used against what it narrowed

`@AdminOnly()` fixes the role. On both sides it is a function without parameters, so
`@AdminOnly(['clerk'])` (NestJS) and `@AdminOnly('clerk')` (Leyyo) do not compile, with the same
`TS2554: Expected 0 arguments, but got 1.` at the same position; what `tsc` still emits starts on
both sides, ignores the role and lists the method with `admin` (nvl-t177). Equal.

The team also means `@AdminOnly` for methods only, while `@Roles` takes a class too. The alias of
Leyyo says so (`rolesDef.alias({ fqn, targets: ['method'] })`) and the import of a class that
carries it stops with `leyyo.core.decorator.invalid-target` (nvl-t178). `applyDecorators` returns
a decorator for every target and has no option for it: the class is listed with the role `admin`
(nvl-t178). With `MethodDecorator` as the result type of the function it does not compile
(nvl-t171).

## Allowed targets and conflicts: a feature or checks written by hand

| Rule                                   | NestJS                                                                 | Leyyo                                                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Allowed targets                        | a type the team writes on the decorator's function; checked at compile | `targets` of the definition, required; checked at compile when the options type is given with them (`define<O, 'method'>`, as generated) and at import |
| The same, at compile                   | the same type                                                          | the second type argument of `define` (inferred when no options type is given)                                                                          |
| Once per member                        | written by hand, inside the decorator                                  | the default of a definition (`repeat`); checked at import                                                                                              |
| Conflicts with another decorator       | written by hand, inside both decorators                                | `def.conflicts(...)`; checked at import, with or without a class decorator                                                                             |
| A narrower name for one use (an alias) | `applyDecorators` in a function; narrows the arguments, at compile     | `def.alias`; narrows the arguments at compile, the targets at import                                                                                   |
| A category of decorators               | a list the team keeps                                                  | `category` of the definition, `registry.definitions({ category })`                                                                                     |

The checks written by hand on NestJS are `checked/checked-method.ts` and
`checked/checked-back-office.ts`: a function that wraps a decorator of `Reflector
.createDecorator`, reads `Reflect.hasOwnMetadata` for its own key and for the keys of the
decorators it conflicts with, and throws while the class is defined. Each side of a conflict
names the other, since the decorator written lower runs first and sees nothing yet. Used as
meant, the lookups list its methods as before (nvl-t173).

## Code

Lines without blank lines and comments; the suite counts them (nvl-t179 to nvl-t181). Both sides
pass the same lint and `strict` settings of this repository.

| What                                                                                        | NestJS                      | NestJS, `@golevelup/nestjs-discovery` | Leyyo                                       |
| ------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------- | ------------------------------------------- |
| The five decorators: `@Audited`, `@Report`, `@Export`, `@Roles`, `@AdminOnly`, the category | 21 lines, 6 files           | the same                              | 42 lines, 5 files                           |
| The three lookups of the start                                                              | 56 lines, 1 file            | 58 lines, 1 file                      | 34 lines, 1 file                            |
| Targets, once per member, the conflict                                                      | 37 lines, 2 files more      | the same                              | in the 38 lines                             |
| Mistake 1 at compile                                                                        | a result type per decorator | the same                              | a result type per decorator, one type alias |

Per decorator, Leyyo writes an FQN, the targets and a `factory` line that NestJS does not:
`@Audited` is 2 lines on NestJS and 4 on Leyyo, `@Roles` 2 and 7, `@Report` 5 and 13 (3 of them
the category). The lookups of NestJS walk every provider and controller and every method name
of its prototype, with the guards the walk needs; those of Leyyo ask the registry.
`@golevelup/nestjs-discovery` gives the methods with their class in one call per key, and is as
long here because each key is asked for providers and for controllers.

## Where NestJS is ahead or equal

- Defining the decorators takes fewer lines on NestJS: 21 against 42 (nvl-t179); with the checks
  Leyyo's definitions hold (targets at compile, once per member, the conflict), 58 against 42.
- A method decorator on a class fails at compile on both: on NestJS when typed as
  `MethodDecorator` (one line), on Leyyo with the targets as a type of the definition, as
  `leyyo generate decorator` writes it (nvl-t170, nvl-t171). Equal; NestJS's `createDecorator` as
  first written compiles and its lookup never lists the method.
- The check written by hand on NestJS finds the conflict on a class with no class decorator;
  since `@leyyo/core` 2.0.160 the declared conflict of Leyyo finds it too (nvl-t174). Equal.
- The messages for two conflicting decorators and for a decorator used twice name the class and
  the method on both, on a class with no class decorator too since `@leyyo/core` 2.0.315
  (nvl-t172 to nvl-t176). Equal.
- A role given to `@AdminOnly` is the same compile error on both, and ignored alike when run
  (nvl-t177).
- The lookups answer the same lists for the shop with no mistake in it (nvl-t165, nvl-t166).
- Neither lists a decorated method of a plain class with no class decorator (nvl-t169).

## Left as it is, on purpose

- A Leyyo decorator is a definition: an FQN, its targets (as a list and, with an options type,
  as a type), a category or a conflict, then a `factory` line. That is 42 lines for the five
  against 21 for NestJS's `createDecorator`, which has no place for them; the 37 lines of checks
  NestJS needs for the same (targets at compile, once per member, the conflict) bring it to 58.
  The lines buy a compile error on a wrong target, a refused start that names the class for a
  conflict or a repeat, and a lookup by category without a list of its own (nvl-1021).

## Not measured

- Property, accessor, field and parameter decorators; only class and method decorators.
- Request-scoped and transient providers on NestJS, whose instances the lookup does not have at
  the start; lazy modules; lazy units of Leyyo (`catalog.onLoaded`).
- `registry.onApply`, `registry.assign`, `inherit` and `requiresClass` of a Leyyo definition, and
  inheritance of metadata on NestJS: no class of the shop extends another.
- `validate` of a Leyyo definition (wrong options) and its counterpart on NestJS.
- `@golevelup/nestjs-discovery` with the mistakes and with the plain classes: it reads the same
  metadata of the same modules, so only its lookups were run.
- A decorated controller: the lookups ask the controllers too, but no controller of the shop
  carries a decorator of the team.
- ESLint on the projects kept out of the checked sources (`src/assets/unbuilt/`); editor
  diagnostics.
- Timings.
