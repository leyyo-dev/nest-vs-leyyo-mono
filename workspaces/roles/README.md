# Roles and the current user

The staff of the Velo shop sign in with a token; some routes are for the admin, some for a
mechanic, one is public. The topic measures two things on Leyyo and on NestJS 12, each on the
built processes (nvl-42):

1. protecting a route by role: what a caller without a token, with a wrong role, with an expired
   or a tampered token gets, and what happens when a step is forgotten (a new route with no
   decorator, a role without authentication, a role on a public route, a typo in a role name);
2. reaching the current user inside a service without passing `req`: two levels deep, after a
   timer, in an event handler and in a scheduled job, and what it costs in instances per request.

```sh
npm test -w @leyyo/nest-vs-leyyo-roles
```

It needs no container.

Tested (2026-12-04): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/jwt` 12.0.5 (jsonwebtoken 9.0.3), `@nestjs/event-emitter` 12.0.3,
`@nestjs/schedule` 12.0.4, `nestjs-cls` 7.1.0; `@leyyo/core` 2.0.165, `@leyyo/security` 2.0.31,
`@leyyo/security-jwt` 2.0.19 (jose 6.2.19), `@leyyo/caller` 2.0.16, `@leyyo/app-events` 2.0.9,
`@leyyo/scheduler` 2.0.42 with `@leyyo/scheduler-croner` 2.0.17, `@leyyo/server` 2.0.75 on
`@leyyo/server-node` 2.0.22.

## The rows

| Row                    | The route rules                                                                                                                                                         | The current user below the handler                                                               | Entry point               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------- |
| Leyyo                  | `JwtSecurityProvider` extended with `loadPermissions`; `pipeline.use(registry.get(Authenticate))` and `LoadPermissions` for the app; `@HasRole(...)`, `@Public()`       | `caller.userId` of `@leyyo/caller`, written by the `jwt` scheme                                  | `leyyo/src/main.ts`       |
| NestJS as documented   | the `AuthGuard` of the authentication chapter (`@nestjs/jwt`) and the `RolesGuard` of the authorization chapter, both as `APP_GUARD`; `@Roles(Role.Admin)`, `@Public()` | a `Scope.REQUEST` provider with `@Inject(REQUEST)`; or `request.user` passed down as a parameter | `nest/src/main.ts`        |
| NestJS with nestjs-cls | the same guards; the `AuthGuard` also does `cls.set('user', payload)`                                                                                                   | `cls.get('user')` of `nestjs-cls` (the community row); `ClsModule.forRoot` mounts its middleware | `nest/src/cls.main.ts`    |
| Per controller, Leyyo  | nothing for the app; `@Authenticate()` and `@LoadPermissions()` on the controller                                                                                       | not read                                                                                         | `leyyo/src/local.main.ts` |
| Per controller, NestJS | no `APP_GUARD`; `@UseGuards(AuthGuard, RolesGuard)` on the controller, as the guards chapter first binds them                                                           | not read                                                                                         | `nest/src/local.main.ts`  |

The tokens are HS256 access tokens (`typ: at+jwt`, `iss`, `aud`, `sub`, `roles`, five minutes),
signed in the suite with a key made for the run; the applications read it from their environment
(`SECURITY_JWT_SECRET`, `JWT_SECRET`). On both sides the roles of a caller are the `roles` claim of
its verified token: NestJS reads `request.user.roles` as its chapter does, the Leyyo provider
answers `loadPermissions` from the claims where a real shop would ask its IAM.

## Results: the routes

| Scenario                                                                                           | Leyyo                                                                                                                                                                            | NestJS as documented                                                                                                                               |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| No token (nvl-t402)                                                                                | 401 `leyyo.core.UnauthorizedError`, `params.middleware: leyyo.security.Authenticate`, `WWW-Authenticate: Bearer`                                                                 | 401 `{"message":"Unauthorized","statusCode":401}`, no `WWW-Authenticate`                                                                           |
| A wrong role, or no roles (nvl-t403)                                                               | 403 `leyyo.core.ForbiddenError`, `params.middleware: leyyo.security.HasRole`                                                                                                     | 403 `{"message":"Forbidden resource","error":"Forbidden","statusCode":403}`                                                                        |
| The right role; one of two roles (nvl-t403)                                                        | 200                                                                                                                                                                              | 200                                                                                                                                                |
| An expired token (nvl-t404)                                                                        | 401 `leyyo.security.TokenExpiredError`, "Token expired"                                                                                                                          | 401, the same body as for no token                                                                                                                 |
| A tampered token: payload rewritten, another key, `alg: none` (nvl-t405)                           | 401 `leyyo.security.TokenInvalidError` for each                                                                                                                                  | 401 for each                                                                                                                                       |
| An admin token of another issuer and audience, the same key (nvl-t406)                             | 401: the setup names its issuers and audiences                                                                                                                                   | **200 `sales`**: `JwtModule.register({ secret })` of the chapter checks neither                                                                    |
| A new route with no decorator, rules for the app (nvl-t407)                                        | 401 without a token; 200 for every signed-in user                                                                                                                                | the same                                                                                                                                           |
| A new route with no decorator, rules per controller (nvl-t408)                                     | a `warn` at start (`leyyo.server.route.unsecured`); 500 with `DEPLOY_ENV=production`, 200 with `DEPLOY_ENV=development`                                                          | **200 for everyone**; nothing in the log                                                                                                           |
| A role on a route nobody authenticates (nvl-t409)                                                  | does not start: `leyyo.security.auth.no-authentication`, names `PayrollController.payroll`                                                                                       | **200 for everyone**: `@Roles` without `@UseGuards` is read by nobody                                                                              |
| A route both public and with a role (nvl-t410)                                                     | does not start: `leyyo.security.auth.no-authentication`, names `PricesController.prices`                                                                                         | starts; **500 for every caller, the admin too**: `TypeError: Cannot read properties of undefined (reading 'roles')` in the log                     |
| A typo in a role name (nvl-t411)                                                                   | **`@HasRole('admn')` starts without a word; 403 for everyone, the admin too**. A constant of the team (`Role.Admn`) does not compile (TS2551)                                    | `Role.Admn` of the chapter's enum does not compile: `TS2551: Property 'Admn' does not exist on type 'typeof Role'`                                 |
| A role on the class, another on a method (nvl-t412)                                                | both are asked: the admin alone 403, the mechanic alone 403                                                                                                                      | the method's replaces the class's (`getAllAndOverride`): the mechanic 200, **the admin 403**                                                       |
| What is logged for a 401 or a 403 (nvl-t413)                                                       | nothing                                                                                                                                                                          | nothing                                                                                                                                            |
| The guards as `APP_GUARD` in the staff module only, a catalogue in another module (A20, nvl-t1000) | no modules: the rules on the staff controller do not reach the catalogue, which has no rule of its own: a `warn` at start, 500 in production, 200 in development, as in nvl-t408 | **the catalogue of the other module is guarded too**: 401 without a token, 200 for any signed-in caller; the staff routes as meant (401, 403, 200) |

The row with `nestjs-cls` has the same guards and answers the routes the same (nvl-t418).

Read by step, "what is checked for you and what silently breaks if forgotten":

- **A guard meant for one module** (A20). The guards chapter says a guard listed as
  `APP_GUARD` is global "regardless of the module where this construction is employed": listed
  in the staff module, it also guards the catalogue of another module, whose team never wrote a
  guard (nvl-t1000). Leyyo has no modules: a rule is on a controller or a route, or for the
  whole app through `pipeline.use`, a call named for the app, wherever it is written.
- **Forgetting the rule on a new route.** With the rules for the whole app both frameworks are
  closed by default to a caller without a token, and both are open to every signed-in user: the
  role is the step nobody checks (nvl-t407). With the rules per controller NestJS serves the new
  route to everyone without a line in the log; Leyyo writes a warning at start that names the
  route, and outside development it answers the route with a 500 until somebody says
  `@Public()` or adds a rule (nvl-t408).
- **Forgetting the authentication under a role.** NestJS's `@Roles()` is metadata; without the
  guards bound it does nothing and the payroll route answered an anonymous caller 200
  (nvl-t409). Leyyo checks the chain at start and stops.
- **Contradicting yourself** (`@Public()` and a role). Leyyo stops at start. NestJS starts; the
  `RolesGuard` of the chapter reads `user.roles` of a request that has no user and every call
  ends in a 500 (nvl-t410): closed, but as a crash.
- **A typo in the role.** Here NestJS as documented is ahead: its chapter declares
  `enum Role`, and a typo does not compile. `@HasRole` of Leyyo takes any text; `'admn'` starts,
  logs nothing and refuses everybody (nvl-t411). A team that writes its own `Role` constant gets
  the same compile error on Leyyo; the README of `@leyyo/security` does not suggest one.
- **Class and method.** The two frameworks mean different things, and neither says so at start:
  on Leyyo rules add up (class and method must both pass), on NestJS the method wins, so a method
  rule can open a class to a role the class did not name, and close it to the one it did
  (nvl-t412).

## Results: the current user below the handler

| Where it is read                                           | Leyyo, `caller.userId`     | NestJS as documented, `Scope.REQUEST`                                                                                                           | NestJS with nestjs-cls     | NestJS, passed down                |
| ---------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------- |
| Two levels deep; two callers at once (nvl-t414)            | the caller                 | the caller                                                                                                                                      | the caller                 | the caller (a parameter per level) |
| After a timer and a promise chain (nvl-t414)               | the caller                 | the caller                                                                                                                                      | the caller                 | not measured                       |
| In a timer that fires after the answer (nvl-t415)          | the caller                 | the caller                                                                                                                                      | the caller                 | not measured                       |
| In an event handler (nvl-t415)                             | the caller                 | **`(no user)`**: the listener is created for the event and its `REQUEST` is not the HTTP request; no error, no log line                         | the caller                 | the event has to carry the user    |
| In a scheduled job (nvl-t416)                              | runs; no user, `undefined` | **the job never runs**; one `WARN [Scheduler] Cannot register interval "StockJob@run" because it is defined in a non static provider.` at start | runs; no user, `undefined` | there is nobody to pass            |
| Instances created by 5 calls of `GET /who/deep` (nvl-t417) | 0                          | 15: the controller, `OrdersService` and `AuditService` again for every call                                                                     | 0                          | not measured                       |

- **Leyyo and nestjs-cls are equal here.** Both keep the user in an `AsyncLocalStorage` of the
  call, both answer the four places the same, both read `undefined` in a job without an error,
  and neither constructs anything per request.
- **`Scope.REQUEST` is the documented way, and it has the two holes its documentation warns of.**
  The scope bubbles up: one request-scoped service made the service above it and the controller
  request-scoped, three constructions per call (nvl-t417). A job that injects such a service is
  not registered; NestJS says so in one warning at start and the job stays silent after that
  (nvl-t416). A listener that injects it does run, with no user, and nothing says so (nvl-t415).
- **Passing the user down** named the caller two levels deep (nvl-t414) and needs no package: one
  parameter per method on the way. For an event handler the user then travels in the payload,
  which was not run here.

## What each row wrote

Lines without blanks and comments.

| Row                    | Written for the whole app                                                                                                                                                                                                                                      | Per protected route  | Per public route | To read the user in a service                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------- | --------------------------------------------------------------------------------------- |
| Leyyo                  | 19 lines in 2 files: `shop-security.provider.ts` (12), and in `main.ts` the provider's setup (3) and the two `pipeline.use` (2) with their imports (2)                                                                                                         | `@HasRole('admin')`  | `@Public()`      | `caller.userId`; nothing else                                                           |
| NestJS as documented   | 89 lines in 7 files: `auth.guard.ts` (41), `roles.guard.ts` (20), `roles.decorator.ts` (4), `public.decorator.ts` (3), `role.enum.ts` (5), `shop-user.ts` (9), and in the module `JwtModule.register` and the two `APP_GUARD` providers with their imports (7) | `@Roles(Role.Admin)` | `@Public()`      | `@Injectable({ scope: Scope.REQUEST })` and `@Inject(REQUEST)` on the service (2 lines) |
| NestJS with nestjs-cls | the same 89, and 32 more in 3 files: `cls-auth.guard.ts` (25), `shop-store.ts` (5), `ClsModule.forRoot` and its import (2)                                                                                                                                     | `@Roles(Role.Admin)` | `@Public()`      | `ClsService` in the constructor, `cls.get('user')`                                      |

The whole applications, with the sample's controllers, services, listener and job: Leyyo
`main.ts` 281 lines in 18 files; NestJS as documented 351 lines in 23 files (29 of them the three
files of the passed-down route); NestJS with nestjs-cls 352 lines in 22 files. The Leyyo
application has one route more (`/refunds`, the typo), the NestJS ones one more (`/prices`, the
public role).

## Messages

Leyyo, no token (nvl-t402), status 401 with `WWW-Authenticate: Bearer`:

```json
{
  "name": "leyyo.core.UnauthorizedError",
  "message": "Unauthorized",
  "params": { "middleware": "leyyo.security.Authenticate" },
  "status": 401
}
```

and `time` and `correlation`. Up to `@leyyo/core` 2.0.164 the body also carried
`"services": ["nest-vs-leyyo-roles-leyyo"]`; since 2.0.165 a caller outside the platform, which a
plain HTTP caller is by default, no longer gets it, on any error body of the topic (nvl-t402 to
nvl-t405, nvl-t408).

Leyyo, a role without authentication (nvl-t409), the process ends with code 1:

```text
"message":"application start failed" ... "code":"leyyo.security.auth.no-authentication","where":"PayrollController.payroll" ...
"message":"PayrollController.payroll checks the caller but does not authenticate the caller"
"fix":"Put @Authenticate() on PayrollController (or on the method, under @Public), or add it for the app: pipeline.use(registry.get(Authenticate))."
```

Leyyo, a route with no rule (nvl-t408), a `warn` at start and an `error` per call while closed:

```text
"code":"leyyo.server.route.unsecured" ... "message":"GET /later/stock of LocalLaterController.stock has neither security nor @Public"
"message":"a closed route was called" ... "code":"leyyo.http.unsecured-route"
```

NestJS, a public route with a role (nvl-t410), a 500 and in the log:

```text
ERROR [ExceptionsHandler] TypeError: Cannot read properties of undefined (reading 'roles')
    at RolesGuard.canActivate (.../dist/shop/roles.guard.js:29:30)
```

NestJS, the job that injects a request-scoped service (nvl-t416), at start:

```text
WARN [Scheduler] Cannot register interval "StockJob@run" because it is defined in a non static provider.
```

NestJS, the typo in the enum (nvl-t411):

```text
error TS2551: Property 'Admn' does not exist on type 'typeof Role'. Did you mean 'Admin'?
```

## Where NestJS is ahead or equal

- **A typo in a role name is a compile error on NestJS as documented**, since the authorization
  chapter starts from `enum Role`; `@HasRole('admn')` of Leyyo starts and refuses everyone
  without a line anywhere (nvl-t411). Both fail closed; only one tells the developer.
- **The plain cases are equal**: no token 401, a wrong role 403, the right role 200, an expired
  token 401, a rewritten payload, another key and `alg: none` 401 (nvl-t402 to nvl-t405).
- **A new route under app-wide rules is equal**: closed without a token, open to every signed-in
  user on both (nvl-t407). Neither framework asks a new route for a role.
- **Neither logs a refused call** (nvl-t413).
- **nestjs-cls equals Leyyo for the current user** in every place measured, with no instance per
  request (nvl-t414 to nvl-t417). It is a community package, and its setup is 32 lines.
- **NestJS warns about the job it cannot register** (nvl-t416); the job is lost, but not without
  a word.
- **`getAllAndOverride` lets a method replace the rule of its class**, which is what a team
  sometimes wants; on Leyyo a method cannot loosen the role of its class, only `@Public()` drops
  it (nvl-t412). Which default is safer is a judgement; the measured fact is that they differ.
- **Passing the user down** needs no framework feature (nvl-t414).

## Findings against Leyyo

1. `@HasRole('admn')`: a role name nobody holds starts without a warning, and the route answers
   every caller 403 with nothing logged (nvl-t411). The decorator takes any text, and the README of
   `@leyyo/security` shows no typed form.
2. Fixed since `@leyyo/server` 2.0.73: the 500 of a closed route (`leyyo.http.unsecured-route`)
   and its log line carry a correlation id of the call (`"kind":"http"`), the one the request
   sent in `Correlation-Id` when it sent one (nvl-t408). Up to 2.0.72 they carried the id of the
   application's start, the same in every answer and log line.
3. A route with no rule is answered `leyyo.core.InternalError`, 500, when closed (nvl-t408): the
   caller cannot tell a closed route from a crash; the reason is only in the log.
4. Vitest sets `NODE_ENV=test`, and Leyyo reads it as the environment: the per-controller
   application that answered the unsecured route 500 when started by hand answered it 200 inside
   the suite until `DEPLOY_ENV=production` was given (nvl-t408 states the environment on both
   runs). A test suite therefore sees an unsecured route open that production closes.
5. A 401 and a 403 leave no log line at any level seen in the output (nvl-t413), so a run of
   refused calls is invisible without an access log; the same on NestJS.

## Not measured

- `@nestjs/passport` with `passport-jwt` (the recipe the authentication chapter links to at its
  end): the chapter's own guard on `@nestjs/jwt` is the documented default measured here.
- An asymmetric key and a key set (`SECURITY_JWT_JWKS_URL`, `JwtModule` with a public key), key
  rotation, token revocation, refresh tokens.
- `@LoadPermissions` forgotten on Leyyo (its README: the start fails with
  `leyyo.security.auth.no-grants`), and the permission rules (`@HasPermission`), which the README
  prefers over roles; CASL on NestJS.
- The guards chapter's other `RolesGuard`, which reads `reflector.get(Roles, context.getHandler())`
  only: a `@Roles` on the class would not be read at all there. Read in the documentation, not run.
- `Reflector.createDecorator<string[]>()` with plain texts on NestJS: a typo there would behave
  as on Leyyo. Not run.
- The unsecured route of Leyyo with no environment stated at all: run by hand (500, as with
  `DEPLOY_ENV=production`), not in the suite, where Vitest states `NODE_ENV=test`.
- Durable request-scoped providers (`durable: true` with a `ContextIdStrategy`), which the
  documentation offers against the cost per request.
- WebSocket, GraphQL and microservice handlers; `caller.userId` on a broker message or a queue job.
- Timings: the cost of `Scope.REQUEST` is counted in constructions, not in milliseconds.
