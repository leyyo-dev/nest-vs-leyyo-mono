# Testing

The tests a team writes, on NestJS 12 and on Leyyo: a unit test of a service with three
dependencies and the lines that mock them (nvl-48), and an e2e test of a protected route with a
token and a role (nvl-49). Each side has a small shop (`POST /orders/:id/confirm`, a manager only;
`OrderService` uses `OrderRepository`, `MailSender` and `Clock`) and its own tests in its own
workspace, `leyyo/test` and `nest/test`. Those tests are the subject. The suite runs each side's
test runner as a process and asserts which tests pass, which fail and with what message; for a
change of the application it lays the changed files over a copy and runs the unchanged tests and
the type check there; and it starts both built applications from `dist/` to see what the e2e
tests should find.

```sh
npm test -w @leyyo/nest-vs-leyyo-testing
npm test -w @leyyo/nest-vs-leyyo-testing-leyyo   # the Leyyo team's own tests
npm test -w @leyyo/nest-vs-leyyo-testing-nest    # the NestJS team's own tests
```

It needs no container. No time is reported: only counts and outcomes.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3, Vitest 5.1.2 on both sides;
`@nestjs/core`, `@nestjs/common` and `@nestjs/testing` 12.6.3 on Express, `@nestjs/jwt` 12.0.5,
supertest 7.3.2, class-validator 0.15.1, `unplugin-swc` 2.0.0 with `@swc/core` 1.16.22, `jest-mock`
30.5.2 for `useMocker`, and as the community row Suites (`@suites/unit` 4.1.3,
`@suites/doubles.vitest` 4.1.3, `@suites/di.nestjs` 4.0.3); `@leyyo/core` 2.0.167, `@leyyo/server`
2.0.77, `@leyyo/security` 2.0.31, `@leyyo/security-jwt` 2.0.19 (jose 6.2.19), `@leyyo/test` 2.0.36,
esbuild 0.28.2. The Leyyo side was rewritten and re-run on 2026-12-26 (nvl-1036) on `@leyyo/core`
2.0.308, `@leyyo/security` 2.0.60, `@leyyo/security-jwt` 2.0.28 and `@leyyo/test` 2.0.49, with the
four test helpers built for this topic: a strict test application, `jwtTesting.token`, a stand-in
security provider and the Vitest config of `@leyyo/test/vitest-config`.

The tokens are signed with a key made at run time (`randomBytes(32)`); no secret is written down.

## How each side is written

- **NestJS** as its documentation tells: the unit test of the "Testing" page
  (`Test.createTestingModule` with a `useValue` mock per dependency), `useMocker` with `jest-mock`
  as the same page writes it, the e2e test with supertest against `app.getHttpServer()`, the
  `AuthGuard` of the "Authentication" page and the `RolesGuard` of the "Authorization" page, tokens
  from the application's own `JwtService`. The global `ValidationPipe` is added in `main.ts`, as the
  "Validation" page does.
- **The runner.** The documentation and `nest new` use Jest with ts-jest. Here both sides run on
  Vitest, so the runner is the same: the NestJS side follows the "SWC" recipe of the documentation
  (`unplugin-swc`; Vitest's own transformer writes no decorator metadata), `jest.fn()` is `vi.fn()`,
  the e2e test is `orders.e2e.test.ts` in the same `test/` folder instead of an `.e2e-spec.ts` with
  a Jest config of its own, and `App` is imported from `supertest/types.js` (`nest new` writes
  `supertest/types`, which this repository's `nodenext` does not resolve). `jest-mock` runs under
  Vitest as it is. SWC 1.16 does not know the `ES2025` target of this repository's tsconfig
  (`Unknown ES version: ES2025`), so the config gives `es2024`.
- **Community row.** Suites (formerly Automock) is the package of the "Suites" recipe of the
  documentation and has a release for NestJS 12; `@golevelup/ts-vitest` (`createMock`) is the other
  common one and is not measured. Suites needs `globals: true` in the Vitest config (`vi is not
defined` without it), a `.d.ts` with a type reference for its `Mocked` type, and with this
  repository's lint a `void` before `mockResolvedValue` (`no-floating-promises`: its `Mocked` type
  makes the call look like a promise).
- **Leyyo** as the READMEs of `@leyyo/test`, `@leyyo/security` and `@leyyo/security-jwt` tell:
  `vitestKit.mockOf(Class)` and `vitestKit.useTestApp({ classes, strict: true, overrides })` for the
  unit test, `app().inject(...)` for the e2e test, a provider that extends `JwtSecurityProvider`
  and answers `loadPermissions` from the `roles` claim of the token (a shop with an IAM would ask it
  there), the token made by `jwtTesting.token({ roles })` of `@leyyo/security-jwt/testing`. Vitest
  runs the standard decorators through `leyyoVitest.config()` of `@leyyo/test/vitest-config`, the
  file `leyyo new` writes. Until 2026-12-26 the sample used the global container, a token signed
  with jose claim by claim and an esbuild plugin written out (25 lines); those numbers are in git.

## The unit test (nvl-48)

Four tests on each side (velo-t1 to velo-t4): the confirmed order has the clock's time, it is saved
and a mail goes out, a missing order is a not-found error, a mail that fails does not undo the
confirmation (the service catches it and logs a warning).

| What                                                 | NestJS, `useValue` (documented)                                        | NestJS, `useMocker` (documented)      | Suites (community)                             | Leyyo, README form (`strict`)          | Test               |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------- | -------------------------------------- | ------------------ |
| The four tests pass                                  | yes                                                                    | yes                                   | yes                                            | yes                                    | nvl-t462, nvl-t463 |
| Lines of the test file                               | 58                                                                     | 65                                    | 54                                             | 60                                     | nvl-t462, nvl-t463 |
| Lines before the first test (fixture, mocks, setup)  | 22                                                                     | 28                                    | 18                                             | 19                                     | nvl-t462, nvl-t463 |
| Lines per mocked dependency                          | 2                                                                      | 2                                     | 2                                              | 2                                      | nvl-t462, nvl-t463 |
| Method names of the dependencies written in the mock | 4, by hand, on 3 lines (`find`, `save`, `send`, `now`)                 | none                                  | none                                           | none                                   | nvl-t462           |
| Mock typed by the dependency's class                 | no                                                                     | yes (`Mocked` of jest-mock)           | yes (`Mocked` of Suites)                       | yes                                    | nvl-t465           |
| A dependency that is not mocked                      | the module does not compile; the message names the class and its index | a mock that answers `undefined`       | a mock (as the fourth dependency below)        | strict: the start fails and names it   | nvl-t464           |
| A method of a dependency renamed: type check         | passes                                                                 | fails (TS2339)                        | fails (TS2339)                                 | fails (TS2339)                         | nvl-t465           |
| A method of a dependency renamed: the run            | 1 of 4 fails; "a mail that fails" passes although no mail call is made | 2 of 4 fail                           | 1 of 4 fails; "a mail that fails" passes too   | 2 of 4 fail                            | nvl-t466           |
| A fourth dependency added: type check                | passes                                                                 | passes                                | passes                                         | passes                                 | nvl-t467           |
| A fourth dependency added: the run                   | 4 of 4 fail, each naming the new class                                 | 4 pass, the new one is a mock         | 4 pass, the new one is a mock                  | 4 of 4 fail, the start names the class | nvl-t467, nvl-t468 |
| Answers given to a mock, in the next test            | still there                                                            | not run (new mocks before every test) | not run (new mocks before every test)          | still there                            | nvl-t469           |
| Calls of a mock, in the next test                    | gone                                                                   |                                       |                                                | gone                                   | nvl-t469           |
| Vitest config                                        | 7 lines, `unplugin-swc` and `@swc/core`                                | the same, and `jest-mock`             | the same, three packages, `globals`, a `.d.ts` | 2 lines, `leyyoVitest.config()`        | nvl-t462           |

Per dependency both documented forms take two lines: the line that makes the mock and the line that
hands it to the container.

```ts
// NestJS, as documented
const mail = { send: vi.fn() };
{ provide: MailSender, useValue: mail },

// Leyyo
const mail = vitestKit.mockOf(MailSender);
{ key: MailSender, provider: { useValue: mail } },
```

### A dependency that is not mocked (nvl-t464)

| Side and form                             | The mail sender left out                                                                          | The clock left out                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| NestJS, `providers` alone                 | `compile()` rejects, before any test code runs                                                    | the same                                                                               |
| NestJS, `useMocker`                       | a mock; the test passes                                                                           | `now()` answers `undefined`: a `TypeError` inside the service                          |
| Leyyo, README form (the global container) | the real `MailSender` delivers; the test passes                                                   | not run                                                                                |
| Leyyo, `classes: [OrderService]`          | `No provider for MailSender` at its first use, inside the service's own `catch`: one warning line | `DeveloperError` `leyyo.core.di.no-provider` at its first use: `No provider for Clock` |

NestJS's message:

```text
Nest can't resolve dependencies of the OrderService (OrderRepository, ?, Clock). Please make sure that the argument MailSender at index [1] is available in the RootTestModule module.
```

With `useMocker`: `Cannot read properties of undefined (reading 'toISOString')`.

On Leyyo a test application without `classes` sees every class the test file loaded, "as in
production", so a dependency the test forgot is the real one, silently (velo-t20, the file
`test/variants/unmocked.test.ts`). `classes` narrows the container to the listed classes; without
`strict` a missing provider shows when its `@Inject` accessor is first read, so code that catches
errors around that read (the mail of this service) turns it into a log line and the test still
passes (velo-t34). With `strict: true` (`@leyyo/test` 2.0.49, the form the sample uses now) the
start checks every `@Inject` of the classes it sees and fails with
`leyyo.core.di.no-provider`, naming the class and the accessor, as the NestJS module does:

```text
DeveloperError: No provider for StockClient, required by the @Inject accessor OrderService._stock
```

### A method renamed: `MailSender.send` becomes `sendMail` (nvl-t465, nvl-t466)

The application and the service are changed; the tests are not.

| Form                | `tsc --noEmit`                                                         | Run without the type check                                                                                   |
| ------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| NestJS, `useValue`  | passes                                                                 | velo-t2 fails (an `AssertionError` on the mail call); velo-t1, t3 and **t4** pass                            |
| NestJS, `useMocker` | `Property 'send' does not exist on type 'MockedObject<MailSender>'.`   | velo-t2 and t4 fail: `Cannot read properties of undefined (reading 'mock')`, `(reading 'mockRejectedValue')` |
| Suites              | `Property 'send' does not exist on type 'Mocked<MailSender>'.`         | velo-t2 fails; velo-t4 passes (its mock answers any member name)                                             |
| Leyyo               | `Property 'send' does not exist on type 'Mocked<MailSender>'.` (twice) | velo-t2 and t4 fail with the same two `TypeError`s as `useMocker`                                            |

The row that scores is `useMocker`: it is NestJS's own, on the same "Testing" page, and it gives
the same TS2339 as Leyyo and, run without the type check, the same two failures (nvl-t465,
nvl-t466); equal. The `useValue` row is the form written first, kept as a record of what a plain
object mock lets through.

The test that lies is velo-t4, "a mail that fails does not undo the confirmation", in the
documented `useValue` form: the hand-written mock still has `send`, the test tells it to reject,
the service calls `sendMail`, which the mock lacks, the service's own `catch` takes that
`TypeError`, and the test passes without the failing mail it describes. Nothing in the compile
step says so: `useValue` takes any value.

### A fourth dependency: `StockClient` (nvl-t467, nvl-t468)

| Form                          | The four unchanged tests                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| NestJS, `useValue`            | all four fail in `beforeEach`, each with the message below                                              |
| NestJS, `useMocker`           | all four pass; `reserve()` is a mock                                                                    |
| Suites                        | all four pass; `reserve()` is a mock                                                                    |
| Leyyo, README form (`strict`) | the start of the file's application fails and names the class; the four do not run                      |
| Leyyo, without `classes`      | all four pass; the real `StockClient` reserved the bike (velo-t40)                                      |
| Leyyo, `classes`, no `strict` | `DeveloperError` `leyyo.core.di.no-provider` at its first use: `No provider for StockClient` (velo-t41) |

```text
Nest can't resolve dependencies of the OrderService (OrderRepository, MailSender, Clock, ?). Please make sure that the argument StockClient at index [3] is available in the RootTestModule module.
```

## The e2e test (nvl-49)

Four tests on each side (velo-t5 to velo-t8): a manager confirms an order, a call without a token,
a caller with another role, a body without the note.

| What                                        | NestJS (documented)                                                                            | Leyyo                                                                                                    | Test               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------ |
| The four tests pass                         | yes                                                                                            | yes                                                                                                      | nvl-t470           |
| Lines of the test file                      | 59                                                                                             | 43                                                                                                       | nvl-t470           |
| Lines before the first test                 | 15                                                                                             | 11                                                                                                       | nvl-t470           |
| Making a token                              | 3 lines: the application's `JwtService` signs; issuer, audience, lifetime come from the module | 1 line: `jwtTesting.token({ roles })`; issuer, audience, `typ`, lifetime come from the attached provider | nvl-t470           |
| The key                                     | `process.env.JWT_SECRET`, set before the module is built                                       | `config: { SECURITY_JWT_SECRET }` of the test application                                                | nvl-t470           |
| Giving a role                               | a `roles` claim in the payload                                                                 | a `roles` claim in the payload                                                                           | nvl-t470           |
| A role without a token                      | `overrideGuard` with a guard that sets the user (velo-t38)                                     | `TestSecurityProvider` with `isStandIn: true` in `setup` (velo-t42)                                      | nvl-t473           |
| No token                                    | 401 `{"message":"Unauthorized","statusCode":401}`                                              | 401 `leyyo.core.UnauthorizedError`                                                                       | nvl-t470, nvl-t471 |
| Another role                                | 403 `Forbidden resource`                                                                       | 403 `leyyo.core.ForbiddenError`                                                                          | nvl-t470, nvl-t471 |
| A token of another key, an expired token    | 401, 401                                                                                       | 401, 401                                                                                                 | nvl-t472           |
| A body without the note, in the built app   | 400 `note must be a string`                                                                    | 422 `leyyo.core.ValidationError`                                                                         | nvl-t471           |
| The same body in the e2e test               | 400 only when the test repeats `useGlobalPipes` of `main.ts`; 201 without it (velo-t35)        | 422; the test repeats nothing                                                                            | nvl-t470, nvl-t473 |
| A port is opened                            | yes: supertest listens on port 0 for the request (velo-t30)                                    | no (velo-t30)                                                                                            | nvl-t472           |
| A handler called without HTTP               | the controller's method: no token, no role, no validation (velo-t32)                           | `app().call(...)`: 401, 403 and the validation error as over HTTP (velo-t32)                             | nvl-t472           |
| One provider replaced in the e2e test       | `overrideProvider(MailSender).useValue(...)`                                                   | `overrides: [{ key: MailSender, provider: { useValue } }]`                                               | nvl-t477           |
| One application for the file: the next test | finds the order the first one confirmed                                                        | finds the order the first one confirmed                                                                  | nvl-t475           |
| One application per test                    | `beforeEach`: a fresh one                                                                      | `per: 'test'`: a fresh one                                                                               | nvl-t475           |
| The e2e tests after the two changes above   | pass unchanged                                                                                 | pass unchanged                                                                                           | nvl-t476           |

### What the e2e test sets up by hand (nvl-t473, nvl-t474)

- **NestJS: the pipe of `main.ts`.** `createNestApplication()` does not run `main.ts`, so the test
  adds `app.useGlobalPipes(new ValidationPipe(...))` itself. Without that line the test of a body
  without the note gets 201 and the order is confirmed with no note, while the built application
  answers 400 (velo-t35, nvl-t471). Nothing reports the difference. (A pipe registered as
  `APP_PIPE` in the module would come with `AppModule`; the "Validation" page registers it in
  `main.ts`, and so does this application.)
- **NestJS: the guards can be replaced.** `overrideGuard(AuthGuard).useValue({ canActivate: () =>
true })` alone answers 403 to every call, because the role guard finds no user (velo-t36); both
  guards overridden let a call without a token confirm the order (velo-t37); a guard that sets
  `request.user` gives a role without a token, 201 for a manager and 403 for a mechanic (velo-t38).
- **Leyyo: where the security provider is attached.** The e2e test imports `src/shop.ts`, the same
  module `main.ts` imports, and adds only the key. The provider is attached in an `@OnBootstrap`
  hook of the application. Attached when a module is imported instead (the call at the top level, as
  the README of `@leyyo/security` shows it), the first test application of a file starts and the
  second fails its start, because `stop()` of the first forgot the provider and the import does not
  run again (velo-t33):

  ```text
  DeveloperError leyyo.security.provider.none: OrdersController uses security, but no security provider is attached
  ```

  So `per: 'test'` and two `describe` blocks with an application each need the hook form.

### State between tests (nvl-t469, nvl-t475)

Under the same runner both sides behave the same for mocks made once per file: the calls of the
first test are gone in the next one, the answer it set (`mockResolvedValue`) is still there
(velo-t23, velo-t24). Neither side's config resets mocks (`mockReset`); with it on, the outcome was
not measured. The Leyyo test application of a file also keeps its real instances: the
real `MailSender` still holds the mail of the first test (velo-t25). The documented NestJS unit
test builds its module before every test, so its real providers are new each time; its e2e
application made in `beforeAll` keeps its state like Leyyo's (velo-t27).

## Where NestJS is ahead or equal

- **Equal since 2026-12-26 (nvl-1036)**:
  - a dependency that is not mocked (nvl-t464) and a fourth dependency (nvl-t467): both fail
    before a test runs and name the class; Leyyo only with `strict: true` (opt-in, the README form
    of `@leyyo/test`), without it the real class runs, as before;
  - a role without a token (nvl-t473): `overrideGuard` on NestJS, a stand-in `TestSecurityProvider`
    on Leyyo (velo-t42), each a documented form.
- **Ahead: the unit test file** (nvl-t462): 58 against 60; Leyyo's two lines more are `classes`
  and `strict`.
- **Equal**: two lines per mocked dependency; 401 and 403; the refusal of a wrong key and of an
  expired token; replacing one provider in the e2e test; a mock's answers staying for the next
  test; the application of a file keeping its state; the e2e tests passing unchanged after both
  changes; no compile error on either side when the fourth dependency comes.

Where Leyyo is ahead since 2026-12-26: the e2e file takes 43 lines against 59 and its token one
line against three (nvl-t470); the runner's config takes 2 lines against 7, with no SWC packages
(nvl-t462).

Where Leyyo is ahead: its documented mock is made from the class and typed by it, so no method
name is written in the mock. A renamed method is a compile error on Leyyo and on NestJS's
documented `useMocker` alike (equal, nvl-t465, nvl-t466); only the `useValue` form, a plain
object, compiles and lets a test pass that no longer tests what it says, and Suites lets velo-t4
pass at run time. The Leyyo e2e test repeats
nothing of the entry point, so it cannot run with less validation than the application (nvl-t473);
it opens no port; and a handler called without HTTP goes through the same checks (nvl-t472).

## Findings against Leyyo

1. `strict` is opt-in: a test application without it runs every dependency the test did not
   replace as the real one, silently: the mail sender (velo-t20) and a dependency added later
   (velo-t40) (nvl-t464, nvl-t467). Opt-in on purpose, so tests that rely on the real classes keep
   running (decided 2026-12-24).
2. With `classes` and without `strict`, a missing provider is found at the first read of its
   accessor, not at the start; inside a `try` of the application it becomes a log line and the test
   passes (velo-t34, nvl-t464).
3. A security provider attached on import serves one test application per file; the next one
   fails with `leyyo.security.provider.none` (velo-t33, nvl-t474). The README of `@leyyo/security`
   shows the attach call at the top level and does not say where it must stand for tests.
4. `Promise<OrderDto>` with an object literal, the handler form of the READMEs, fails this
   repository's lint (`This object literal is used where an instance of class OrderDto is
expected`, `@typescript-eslint/no-unsafe-class-instance-assignment`); the handler returns an
   interface instead.

## Not measured

- Time: of the runs, of a test, of the start of a test application or a testing module.
- Jest, the runner of the NestJS documentation and of `nest new`; both sides ran on Vitest.
- `@golevelup/ts-vitest` (`createMock`), the other community mock package.
- `vitestKit.mockOf<Interface>(undefined)` and `mockInPlace` of `@leyyo/test`.
- Tokens signed with an asymmetric key and verified against a key set (`SECURITY_JWT_JWKS_URL`,
  `jwks-rsa`); both sides used one shared HS256 key.
- A global guard or pipe registered in the module (`APP_GUARD`, `APP_PIPE`) on the NestJS side.
- The `WWW-Authenticate: Bearer` header of Leyyo's 401 was seen by hand on the built application
  and is not asserted. Seen by hand too: Leyyo casts a `note` of `42` to `"42"` and answers 201;
  the NestJS side was not sent that body.
- Role guards inside the application are the subject of the `roles` topic, not of this one.
