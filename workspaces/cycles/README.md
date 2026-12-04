# Circular dependencies

Six ways two parts of the Velo web shop come to need each other, each written on NestJS 12 and on
Leyyo: first as a developer writes it before knowing, then with the fix the documentation or the
error gives. Every variant is an entry point of its own (`src/{case}.{variant}.main.ts`), built
with its application's compiler settings and started from `dist/` as a process of its own; the
suite asserts what that process printed, how it ended and what it answered to
`GET /orders/:id/receipt` (nvl-36).

```sh
npm test -w @leyyo/nest-vs-leyyo-cycles
```

It needs no container.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, reflect-metadata 0.2.2; `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on
`@leyyo/server-node` 2.0.22; the type records of the Leyyo application
(`leyyo/src/assets/leyyo/types.json`, committed) written by `leyyo gen` of `@leyyo/cli` 2.0.115
(`@leyyo/cli-manifest` 2.0.80).

Both applications are ES modules, as the other topics of this repository are and as the NestJS
documentation says new projects are. Because three of NestJS's own messages show only when a
class is `undefined` instead of unreadable, the NestJS sources of cases 1, 3 and 4 are also built
as CommonJS (`tsconfig.commonjs.json`, into `dist/commonjs/`, entry points `src/cjs/*.main.ts`).
Leyyo has no CommonJS build.

## The cases

| Case | What is written                                                                                                                  | Leyyo, as first written                                    | NestJS, as first written                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| 1    | `OrdersService` and `PaymentsService` in two files; a receipt asks the payments, a payment asks the order's total                | `@Inject(Other)` accessors on both                         | constructor parameters on both                              |
| 2    | a ring: orders → payments → inventory → orders                                                                                   | `@Inject(Next)` accessors                                  | constructor parameters                                      |
| 3    | only the payments take the orders, but `orders.service.ts` imports a constant (`MIN_CHARGE_CENTS`) of `payments.service.ts`      | an `@Inject(OrdersService)` accessor                       | a constructor parameter                                     |
| 4    | `OrdersModule` imports `PaymentsModule` (its controller asks the payments) and the other way round (the payments ask the orders) | no modules: the same two services and controller (`split`) | `imports: [PaymentsModule]` and `imports: [OrdersModule]`   |
| 5    | a cycle nothing stops at the import, so only the container can find it                                                           | `inject(Other)` in a field initializer on both             | `@Inject(TOKEN)` constructor parameters typed by interfaces |
| 6    | two async factories: the ledger of the orders needs the payment gateway, the gateway the ledger                                  | `container.provide(..., { useFactory, deps })` on both     | `{ provide, useFactory, inject }` on both                   |

Case 5 on NestJS with classes in the constructors is case 1: on ES modules the import stops before
NestJS runs. To let NestJS's container see a cycle the services ask for each other by a string
token and an interface; the Leyyo side keeps the classes, since `inject()` runs when an instance
is constructed, after every file has loaded.

The Leyyo services of case 5 are `@Injectable()` alone, as `leyyo generate service` writes a
service and as the "Services that need each other" section of the `@leyyo/core` README writes
them. On `@leyyo/core` 2.0.167 the start reads cycles of `inject()` from what `leyyo gen` recorded
(`injects` of `types.json`), and `leyyo gen` records only a class with an FQN. So the case has a
second Leyyo variant, `eager.named`: the same two services with `@Fqn(FQN)` on both and nothing
else changed (nvl-t101).

## Results

"Import" is the moment Node.js loads the entry point's files, before either framework runs any of
its code; "start" is `NestFactory.create` / `lifecycle.start()`. No variant fails to compile: `tsc`
builds every one of them on both sides, which the suite does before its first scenario.

| Case | Side                                                 | Starts?                                                    | Fails when                       | Who reports it, and how                                                                                               | Fix                                                                                                            | Code lines changed                                                 | Test               |
| ---- | ---------------------------------------------------- | ---------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------ |
| 1    | Leyyo                                                | no, exit 1                                                 | import                           | Node.js: `ReferenceError`; no Leyyo key, no hint                                                                      | `lazyRef(() => OrdersService)` in the file that loads first                                                    | 1 file, +2 −2                                                      | nvl-t89, nvl-t90   |
| 1    | NestJS                                               | no, exit 1                                                 | import                           | Node.js: `ReferenceError`; no line of NestJS                                                                          | `forwardRef()` on both sides is not enough (still the `ReferenceError`); with `WrapperType<T>` on both it runs | 2 files, +12 −4, and the type                                      | nvl-t89, nvl-t90   |
| 1    | NestJS, CommonJS                                     | no, exit 1                                                 | start                            | NestJS: a log line (`circular import`), then `can't resolve dependencies ... index [0]` with the `import type` hint   | `forwardRef()` on both sides                                                                                   | 2 files, +10 −4                                                    | nvl-t92            |
| 2    | Leyyo                                                | no, exit 1                                                 | import                           | Node.js: `ReferenceError`                                                                                             | one `lazyRef` in the file that loads first (the inventory)                                                     | 1 file, +2 −2                                                      | nvl-t93, nvl-t94   |
| 2    | NestJS                                               | no, exit 1                                                 | import                           | Node.js: `ReferenceError`                                                                                             | `forwardRef()` and `WrapperType<T>` on the three sides                                                         | 3 files, +18 −6, and the type                                      | nvl-t93, nvl-t94   |
| 3    | Leyyo                                                | no, exit 1; yes when the payments are imported first       | import                           | Node.js: `ReferenceError`                                                                                             | `lazyRef` in the payments                                                                                      | 1 file, +2 −2                                                      | nvl-t95, nvl-t96   |
| 3    | NestJS                                               | no, exit 1; yes when the payments are imported first       | import                           | Node.js: `ReferenceError`                                                                                             | `forwardRef()` and `WrapperType<T>` in the payments                                                            | 1 file, +6 −2, and the type                                        | nvl-t95, nvl-t96   |
| 3    | NestJS, CommonJS                                     | no, exit 1                                                 | start                            | NestJS: the log line and `index [0]` message of case 1                                                                | not run on this build                                                                                          | –                                                                  | nvl-t97            |
| 4    | Leyyo                                                | yes                                                        | –                                | nothing to report: there are no modules                                                                               | –                                                                                                              | –                                                                  | nvl-t98            |
| 4    | NestJS                                               | no, exit 1                                                 | import                           | Node.js: `ReferenceError` in `payments.module.js`                                                                     | `forwardRef()` on both `imports`                                                                               | 2 files, +4 −4                                                     | nvl-t98, nvl-t99   |
| 4    | NestJS, CommonJS                                     | no, exit 1                                                 | start                            | NestJS: `UndefinedModuleException`, the module, the index, `forwardRef()` and the scope                               | not run on this build                                                                                          | –                                                                  | nvl-t98            |
| 5    | Leyyo                                                | **yes**, also with the records of `leyyo gen` in the build | first request                    | Leyyo: 500 `Internal error` to the client; the log has `leyyo.core.di.cycle` with the chain and a fix                 | the `@Inject` accessor the error names, in `OrdersService`                                                     | 1 file, +3 −2                                                      | nvl-t100, nvl-t102 |
| 5    | Leyyo, `eager: true`                                 | no, exit 1                                                 | start                            | Leyyo: `application start failed` with the same error                                                                 | as above                                                                                                       | (+1 −1 to get it at the start)                                     | nvl-t101           |
| 5    | Leyyo, `@Fqn(FQN)` on both services, `leyyo gen` run | no, exit 1                                                 | start, before the server listens | Leyyo: `application start failed` with `leyyo.core.di.cycle`; the chain and the code of the fix are written with FQNs | not run                                                                                                        | (2 files, +6 −2 and the generated records, to get it at the start) | nvl-t101           |
| 5    | NestJS, by token                                     | no, exit 1                                                 | start                            | NestJS: `CircularDependencyException`, one of the two classes, `forwardRef()`                                         | `forwardRef(() => TOKEN)` on both sides                                                                        | 2 files, +10 −4                                                    | nvl-t100, nvl-t102 |
| 6    | Leyyo                                                | no, exit 1                                                 | start                            | Leyyo: `leyyo.core.di.cycle` with the chain and which dep to drop                                                     | drop one dep and read it through `container.get` when it is used                                               | 2 files, +4 −5                                                     | nvl-t103, nvl-t104 |
| 6    | NestJS                                               | no, exit 1                                                 | start                            | NestJS: `CircularDependencyException`, one of the two providers, "factories ... are not supported"                    | `ModuleRef` in one factory, read when it is used                                                               | 2 files, +7 −5                                                     | nvl-t103, nvl-t104 |

"Code lines changed" is `git diff --numstat` between the folder of the variant as first written
and the folder of its fix, blank lines and comments left out, as Prettier lays the code out (a
NestJS constructor with a decorated parameter takes four lines). "The type" is
`src/shop/wrapper-type.ts` of the NestJS application, one line of code, a single file shared by all of
its fixes.

## The messages, as shown

Paths are shortened to the file; nothing else is changed.

### Cases 1, 2 and 3 as first written, both sides (nvl-t89, nvl-t93, nvl-t95)

Leyyo, case 1 (`node dist/two-services.naive.main.js`); the decorator argument is read while the
class is defined:

```text
.../leyyo/dist/two-services/naive/payments.service.js:51
            __orders_decorators = [Inject(OrdersService)];
                                          ^

ReferenceError: Cannot access 'OrdersService' before initialization
    at <static_initializer> (.../payments.service.js:51:43)
```

NestJS, case 1 (`node dist/two-services.naive.main.js`); the constructor's types are read for
`emitDecoratorMetadata` while the class is defined:

```text
.../nest/dist/two-services/naive/payments.service.js:26
    __metadata("design:paramtypes", [OrdersService])
                                     ^

ReferenceError: Cannot access 'OrdersService' before initialization
    at .../payments.service.js:26:38
```

Neither output has a line of its framework: no `leyyo.core.` key, no `[Nest]` line. Which file is
named follows from the import order, not from the code that is wrong: in the ring it is
`inventory.service.js` on Leyyo and `payments.service.js` on NestJS, whose module imports the
inventory first (nvl-t93).

With `@Inject(forwardRef(() => OrdersService))` on both sides, as NestJS's "Circular dependency"
page shows it, the output is the same `ReferenceError` at the same `__metadata` line (nvl-t90):
`forwardRef()` delays the token, the emitted metadata still reads the class. The type of the
parameter has to stop naming the class too, with the `WrapperType<T>` of the "Common pitfalls" of
the SWC recipe (`private readonly orders: WrapperType<OrdersService>`).

### Cases 1 and 3 on a CommonJS build of NestJS (nvl-t92, nvl-t97)

```text
[Nest] 6836  - 12/03/2026, 5:11:37 PM     LOG [NestFactory] Starting Nest application...
[Nest] 6836  - 12/03/2026, 5:11:37 PM     LOG [InjectorLogger] Nest encountered an undefined dependency. This may be due to a circular import or a missing dependency declaration.
[Nest] 6836  - 12/03/2026, 5:11:37 PM   ERROR [ExceptionHandler] UndefinedDependencyException [Error]: Nest can't resolve dependencies of the PaymentsService (?). Please make sure that the argument at index [0] is available in the current module.

Potential solutions:
- The dependency at index [0] appears to be undefined at runtime
- This commonly occurs when using 'import type' instead of 'import' for injectable classes
- Check your imports and change:
  ❌ import type { SomeService } from './some.service';
  ✅ import { SomeService } from './some.service';
- Ensure the imported class is decorated with @Injectable() or is a valid provider
- If using dynamic imports, ensure the class is available at runtime, not just for type checking

For more common dependency resolution issues, see: https://docs.nestjs.com/faq/common-errors
```

The log line says "circular import"; the solutions of the error speak of `import type`, and
`forwardRef` is in neither. On this build `forwardRef()` on both sides is the whole fix of case 1
(nvl-t92).

### Case 4 on NestJS (nvl-t98)

ES modules:

```text
.../nest/dist/modules/naive/payments.module.js:15
        imports: [OrdersModule],
                  ^

ReferenceError: Cannot access 'OrdersModule' before initialization
```

CommonJS:

```text
[Nest] 6831  - 12/03/2026, 5:11:37 PM   ERROR [ExceptionHandler] UndefinedModuleException [Error]: Nest cannot create the PaymentsModule instance.
The module at index [0] of the PaymentsModule "imports" array is undefined.

Potential causes:
- A circular dependency between modules. Use forwardRef() to avoid it. Read more: https://docs.nestjs.com/fundamentals/circular-dependency
- The module at index [0] is of type "undefined". Check your import statements and the type of the module.

Scope [AppModule -> OrdersModule]
```

Leyyo has no modules, so there is nothing to write wrong: `split.main` is the same controller and
the same two services with no declaration of who may use whom, and it answers (nvl-t98).

### Case 5 (nvl-t100, nvl-t101)

NestJS, at the start (`node dist/eager.naive.main.js`):

```text
[Nest] 6812  - 12/03/2026, 5:11:36 PM   ERROR [ExceptionHandler] CircularDependencyException [Error]: A circular dependency has been detected inside "OrdersService". Please, make sure that each side of a bidirectional relationships are decorated with "forwardRef()". Note that circular relationships between custom providers (e.g., factories) are not supported since functions cannot be called more than once.
```

Leyyo logs `application started` and listens. The first `GET /orders/order-000001/receipt` is
answered

```json
{ "name": "leyyo.core.InternalError", "message": "Internal error", "params": {}, "status": 500 }
```

(with its `time`, `correlation` and `services`), and the log has one `error` line, `handler
failed` at `OrdersController.receipt`, whose error is (the stack left out):

```json
{
  "name": "leyyo.core.DeveloperError",
  "code": "leyyo.core.di.cycle",
  "where": "dist/eager/naive/payments.service.js:53",
  "address": "https://leyyo.dev/e-leyyo.core.di.cycle/",
  "group": "developer",
  "message": "Dependency cycle: OrdersService → PaymentsService → OrdersService; break it with a lazy @Inject accessor",
  "params": {
    "chain": ["OrdersService", "PaymentsService", "OrdersService"],
    "hint": "Each class needs the other to be created first, so neither can be; a lazy accessor reads its dependency on first use, after both exist.",
    "fix": "In one of the classes (OrdersService), take the other as a lazy accessor instead of a constructor-time value:\n@Inject(PaymentsService) accessor other!: PaymentsService;\n(@Inject(lazyRef(() => PaymentsService)) on both sides when their files import each other), or move what both use into a third class."
  }
}
```

The second request of the scenario gets the same 500 and a second such log line (nvl-t100). With
`@Injectable({ eager: true })` on `OrdersService` the same error fails the start
(`application start failed`, exit 1; nvl-t101).

This is still so on `@leyyo/core` 2.0.167 with the records of `leyyo gen` 2.0.115 in the build
(`dist/assets/leyyo/types.json`): the two services have no FQN, so `injects` of the file does not
hold them (nvl-t100 asserts the whole of `injects`).

With `@Fqn(FQN)` on both services (`eager.named`; `src/namespace.ts` holds the prefix
`velo.shop`), `leyyo gen` writes

```json
"injects": {
  "velo.shop.OrdersService": ["velo.shop.PaymentsService"],
  "velo.shop.PaymentsService": ["velo.shop.OrdersService"]
}
```

and `node dist/eager.named.main.js` ends with exit 1 after "config loaded": one `error` line,
`application start failed`, no `http server listening` and no `application started` (nvl-t101).
Its error (the stack left out):

```json
{
  "name": "leyyo.core.DeveloperError",
  "code": "leyyo.core.di.cycle",
  "address": "https://leyyo.dev/e-leyyo.core.di.cycle/",
  "group": "developer",
  "message": "Dependency cycle: velo.shop.PaymentsService → velo.shop.OrdersService → velo.shop.PaymentsService; break it with a lazy @Inject accessor",
  "params": {
    "chain": ["velo.shop.PaymentsService", "velo.shop.OrdersService", "velo.shop.PaymentsService"],
    "hint": "Each class needs the other to be created first, so neither can be; a lazy accessor reads its dependency on first use, after both exist.",
    "fix": "In one of the classes (velo.shop.PaymentsService), take the other as a lazy accessor instead of a constructor-time value:\n@Inject(velo.shop.OrdersService) accessor other!: velo.shop.OrdersService;\n(@Inject(lazyRef(() => velo.shop.OrdersService)) on both sides when their files import each other), or move what both use into a third class."
  }
}
```

The names are FQNs, also in the line of code of the fix, where the code needs the class
(`@Inject(OrdersService) accessor other!: OrdersService;`), and the error has no `where`. It names
the payments as the class to change; the error of the first request names the orders.

Three things had to be true for the start to fail, each found by running:

1. Both classes carry `@Fqn(...)`. Without it `leyyo gen` writes no record for the class and the
   start succeeds as before, with no line about it.
2. The namespace of the package is in `src/namespace.ts`. The application had it in
   `src/shop/namespace.ts`, which works at runtime; there `leyyo gen` 2.0.115 warned "the package
   has no FQN prefix for its interfaces", ended with exit 1 (`leyyo.cli.gen.open`: "0 generated
   files are out of date, 1 types cannot be written") and wrote a `types.json` without `injects`,
   also with `@Fqn(FQN)` on both services; the application then started. The file was moved for
   this run.
3. `leyyo gen` was run and its file is in the build (`dist/assets/leyyo/types.json`).

### Case 6 (nvl-t103)

NestJS: the message of case 5 with `inside "OrderLedger"`. Leyyo, at the start:

```json
{
  "name": "leyyo.core.DeveloperError",
  "code": "leyyo.core.di.cycle",
  "message": "Dependency cycle: OrderLedger → PaymentGateway → OrderLedger; break it by reading one dependency when it is used",
  "params": {
    "chain": ["OrderLedger", "PaymentGateway", "OrderLedger"],
    "hint": "A factory runs only after every key of its deps is resolved, so factories that list each other in their deps can never run; an @Inject accessor does not help them, as a factory has no fields.",
    "fix": "Remove PaymentGateway from the deps of the factory of OrderLedger and read it when its value is used, after both exist:\ncontainer.provide(OrderLedger, { useFactory: () => create(() => container.get(PaymentGateway)) });\nor move what both use into a third provider listed in the deps of both."
  }
}
```

## After a move (nvl-t91, nvl-t95)

The cheapest change that can break a fix again is one that makes the other file of the cycle load
first: a new file that imports the payments before anything imports the orders. The `*.moved` and
`*.reordered` entry points do only that, with the sources unchanged.

| Variant                                                        | Orders loaded first | Payments loaded first                                                | Test    |
| -------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------- | ------- |
| Leyyo, case 1, one `lazyRef` (in the payments)                 | answers             | exit 1, `ReferenceError` on `PaymentsService` in `orders.service.js` | nvl-t91 |
| Leyyo, case 1, `lazyRef` on both sides (2 files, +4 −4)        | answers             | answers                                                              | nvl-t91 |
| NestJS, case 1, `forwardRef()` and `WrapperType<T>` both sides | answers             | answers                                                              | nvl-t91 |
| Leyyo, case 3, as first written                                | exit 1              | answers                                                              | nvl-t95 |
| NestJS, case 3, as first written                               | exit 1              | answers                                                              | nvl-t95 |

A fix on one side is a fix for one load order. NestJS's documentation asks for `forwardRef()` on
both sides, so its fix is the one that holds; Leyyo's holds when both accessors take a `lazyRef` (nvl-t91).

## Where NestJS is ahead or equal

- **Cases 1, 2 and 3 as first written: equal.** Both stop at the import with the same
  `ReferenceError` of Node.js, and neither framework adds a word (nvl-t89, nvl-t93, nvl-t95).
- **Case 1 after a move: ahead.** The fix NestJS documents is on both sides and holds; the
  smallest Leyyo fix, one `lazyRef`, breaks again (nvl-t91).
- **Case 5: ahead as first written.** NestJS creates every provider at the start, so the cycle
  fails the start; Leyyo creates a service on first use, so its start succeeds and the first
  request fails, on `@leyyo/core` 2.0.167 too, with the records of `leyyo gen` 2.0.115 in the
  build (nvl-t100). Leyyo fails the start once the class is marked `eager`, and, on these
  versions, once both services carry `@Fqn(FQN)` and `leyyo gen` has run; then it is equal: both
  fail the start (nvl-t101). NestJS needs neither a generated file nor a second decorator for it.
- **Case 6: equal.** Both fail the start with a message of their own; NestJS's says that
  factories cannot be circular, Leyyo's names the chain and the dep to drop (nvl-t103).
- **CommonJS builds: ahead of both ES module rows.** There NestJS starts and reports cases 1, 3
  and 4 itself, case 4 with the module, the index, `forwardRef()` and the scope (nvl-t92, nvl-t97,
  nvl-t98). Leyyo has no such build to compare.

## Where Leyyo is weaker than expected

- **No Leyyo error for the most common cycle.** `@Inject(Other)` on both sides of two files
  (cases 1 to 3) ends in Node.js's `ReferenceError`, with no `leyyo.core.` key, no hint and no
  mention of `lazyRef` (nvl-t89, nvl-t93, nvl-t95).
- **One `lazyRef` is a fix for one import order** (nvl-t91).
- **A cycle through `inject()` is refused at the start only for classes with an FQN.** As first
  written (`@Injectable()` alone) the application still starts and answers 500 from the first
  request on; the chain in the log is right (nvl-t100). The README of `@leyyo/core` 2.0.167 says
  such a cycle "fails the start before anything is made, also for services made on first use",
  by the records of `leyyo gen`; its own example services there carry no `@Fqn`, and that a class
  without an FQN is not recorded is said in the type declarations (`injectsOf`), not in that
  section. With `@Fqn(FQN)` on both services the claim holds (nvl-t101).
- **The start error writes its fix with FQNs**:
  `@Inject(velo.shop.OrdersService) accessor other!: velo.shop.OrdersService;` is not code that
  compiles; the error of the first request writes the class names (nvl-t101, nvl-t100).
- **`leyyo gen` fails when the namespace is not in `src/namespace.ts`**, with a message about
  interfaces, and then records no `inject()` of any class; nothing at the start says that the
  records are missing (seen while writing nvl-t101; the state is not kept as a test).

## Where Leyyo is ahead

- The fix of cases 1 to 3 is one call in one file (+2 −2) against a decorator and a wrapper type
  per side on NestJS (+6 −2 per side), and NestJS's "Circular dependency" page alone does not get
  an ES module application running (nvl-t90).
- Case 4 cannot be written (nvl-t98).
- The cycle errors of cases 5 and 6 name the whole chain and a fix with the classes of the
  application in it; NestJS names one class and, for factories, no way out (nvl-t100, nvl-t103).
  The start error of case 5 from the records names the chain too, in FQNs (nvl-t101).

## Code

Files and lines of code (no blank lines, no comments) of a variant: its folder and its entry
point; for the NestJS fixes that use it, `wrapper-type.ts` too. Shared by every variant and not
counted in the rows: `src/shop/` and `src/namespace.ts` of Leyyo (6 files, 64 lines: the package
guard, the HTTP server setup, the config, the namespace, the DTOs, the data), the generated
`src/assets/leyyo/types.json`, and the data of NestJS
(`src/shop/order-data.ts`, 19 lines; its bootstrap is in `workspaces/shared`).

| Case | Leyyo, first written | Leyyo, fixed | NestJS, first written | NestJS, fixed                          |
| ---- | -------------------- | ------------ | --------------------- | -------------------------------------- |
| 1    | 4 files, 57          | 4 files, 57  | 5 files, 51           | 6 files, 60 (`forwardRef` only: 5, 57) |
| 2    | 5 files, 70          | 5 files, 70  | 6 files, 67           | 7 files, 80                            |
| 3    | 4 files, 56          | 4 files, 56  | 5 files, 52           | 6 files, 57                            |
| 4    | 4 files, 54          | –            | 7 files, 69           | 7 files, 69                            |
| 5    | 4 files, 55          | 4 files, 56  | 6 files, 68           | 6 files, 74                            |
| 6    | 5 files, 72          | 5 files, 71  | 5 files, 70           | 5 files, 72                            |

As first written NestJS is shorter in cases 1 to 3 (a constructor parameter is one line, an
accessor with its decorator two) and Leyyo in cases 4 and 5. Case 5 with `@Fqn(FQN)` on both
services (`eager.named`) is 4 files, 59 lines: an import and a decorator in each service.

## Not measured

- A rename. Only a move (another load order) was run; no variant here depends on a name.
- The fix by design on either side: a third class or file that both use, or the constant of
  case 3 in a file of its own.
- `forwardRef()` on one side only, or on fewer than three sides of the ring, on NestJS; a
  `lazyRef` in another file than the one that loads first on Leyyo.
- The accessor of Leyyo's case 5 fix in the other class (`PaymentsService`), which the error of
  the first request does not name and the start error of `eager.named` does. No fix of
  `eager.named` was run: a second pair of services under the same FQNs in one package would share
  its records with the first.
- `@Fqn` on one of the two services only, `inject(lazyRef(() => Class))`, `inject()` in a
  constructor, a cycle through a class of another package, and a build whose `types.json` is
  older than the code.
- The fixes of cases 3 and 4 on the CommonJS build.
- Request-scoped and transient providers, property injection, barrel files (`index.ts`), which
  NestJS's documentation names as a cause.
- Other compilers and runners: SWC, `nest start`, a test runner that loads the sources. Every
  variant was built with `tsc` and run with `node`.
- Lint rules and tools that find import cycles before the code runs (`import/no-cycle`, madge);
  the ESLint setup of this repository passes every variant as first written.
- How often each case shows up in real applications.
