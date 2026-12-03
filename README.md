<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
                                ░██
                                ░██
░████████  ░███████  ░███████░████████    ░██    ░██ ░███████
░██    ░██░██    ░██░██         ░██░██████░██    ░██░██
░██    ░██░█████████ ░███████   ░██        ░██  ░██  ░███████
░██    ░██░██              ░██  ░██         ░██░██         ░██
░██    ░██ ░███████  ░███████    ░████       ░███    ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

░█████████████  ░███████ ░████████  ░███████
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██ ░███████ ░██    ░██ ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 monorepo
🟩 nestjs
🟩 comparison
🟩 velo

🟦 typescript

🟥 x-monorepo

# @leyyo/nest-vs-leyyo-mono

NestJS next to Leyyo, topic by topic. Every topic is a small web shop of Velo written twice, once
on NestJS and once on Leyyo, and a suite of scenarios that sends both applications the same
requests and asserts what each really answers. A claim about either framework is a test that
runs it, not a sentence.

Both sides are written the way their documentation tells a normal team to write them, neither
crippled nor tuned: design is compared to design, bugs to bugs. Where NestJS does not show a
reported pitfall on its current major, the test records what it does instead; where Leyyo has a
defect, the test asserts it as it is today, so it flips when it is fixed.

Everything of Velo is made up; see
[Velo is made up](https://github.com/leyyo-dev/test-mono/blob/main/docs/velo.md).

## Tested versions

| Side   | Packages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NestJS | `@nestjs/*` 12.6.3 on Express, `@nestjs/cqrs` 12.1.3, `@nestjs/schedule` 12.0.4, class-validator 0.15.1, class-transformer 0.5.1, kafkajs 2.2.4; `@nestjs/graphql` and `@nestjs/apollo` 14.2.2, `@apollo/server` 5.5.2, graphql 16.15.0; `@casl/ability` 7.1.4 (a row of `workspaces/input`); `@nestjs/swagger` 12.1.3, `@nestjs/mapped-types` 12.0.1, `@nestjs/axios` 12.0.2 (axios 1.22.0); community rows: `@nestjsx/crud` 5.0.0-alpha.3 and `@dataui/crud` 5.3.4 (`workspaces/rules`), `@golevelup/nestjs-discovery` 7.1.0 (`workspaces/decorators`), typia 15.5.0 with `@nestia/core`, `@nestia/sdk`, `@nestia/fetcher` 14.4.0, built by ttsc 0.39.1 on TypeScript 7.0.2 (the alias `native-typescript` in those two workspaces only; `workspaces/types`, `workspaces/contract`); `@nestjs/config` 12.1.1, nestjs-pino 5.3.2 on pino 10.4.0 (community rows of `workspaces/mistakes`, `workspaces/secrets`, `workspaces/live`); `@mikro-orm/core` and `@mikro-orm/sqlite` 7.2.13 with `@mikro-orm/nestjs` 7.1.0, `@nestjs/cache-manager` 12.0.5 (`workspaces/tenancy`); nestjs-i18n 10.8.5 (`workspaces/live`); `@nestjs/microservices` 12.6.3 (`workspaces/api-docs`); `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4, Prisma 7.10.1 on `@prisma/adapter-pg`, pg 8.23.1, PostgreSQL 16.15 (`workspaces/conflict`); `@nestjs/throttler` 6.8.0, `@nestjs/platform-ws` 12.6.3, `@grpc/grpc-js` 1.14.7 (`workspaces/rate-limit`); `@nestjs/cli` 12.0.15, `@nestjs/schematics` 12.0.17 (`workspaces/crud`); nestjs-paginate 16.0.2 on sql.js 1.17.0 (`workspaces/list`); `@nestjs/jwt` 12.0.5, `@nestjs/event-emitter` 12.0.3, nestjs-cls 7.1.0 (`workspaces/roles`); Joi 18.3.2, zod 4.6.7 (`workspaces/config`); `@nestjs/testing` 12.6.3, supertest 7.3.2, `unplugin-swc` 2.0.0 on `@swc/core` 1.16.22, jest-mock 30.5.2, `@suites/unit` 4.1.3 (`workspaces/testing`); `@nestjs/platform-fastify` 12.6.3 on Fastify 5.12.8 (`workspaces/abort`); `@nestjs/idempotency` 0.0.4 (`workspaces/idempotency`); `@nestjs/cli` 12.0.15 scaffolding in a temporary project (`workspaces/first-endpoint`) |
| Leyyo  | `@leyyo/core` 2.0.160, `@leyyo/server` 2.0.69 on `@leyyo/server-node`, `@leyyo/security`, `@leyyo/broker-kafka`, `@leyyo/scheduler`, `@leyyo/websocket`, `@leyyo/app-events`; `@leyyo/graphql` 2.0.36, `@leyyo/graphql-http` 2.0.16, graphql 17.1.0; `@leyyo/http` 2.0.50 on `@leyyo/http-fetch` 2.0.27, `@leyyo/common-http` 2.0.65, `@leyyo/doc-openapi` 2.0.30 (`@leyyo/doc` 2.0.24), `@leyyo/rule-types` 2.0.23, `@leyyo/cli` 2.0.92 (`leyyo gen`); `@leyyo/entity` 2.0.63, `@leyyo/cache` 2.0.29, `@leyyo/cache-aside` 2.0.20 (`workspaces/tenancy`); `@leyyo/doc-asyncapi` 2.0.26 (`workspaces/api-docs`); `@leyyo/app-hub` 2.0.21, `@leyyo/app-config` 2.0.21, `@leyyo/log-levels` 2.0.13, `@leyyo/i18n-client` 2.0.18, `@leyyo/i18n-http` 2.0.14, `@leyyo/i18n-webhook` 2.0.15 (`workspaces/live`); `@leyyo/sql` 2.0.33 on `@leyyo/sql-postgres` 2.0.23 (`workspaces/conflict`); `@leyyo/caller-limit` 2.0.22, `@leyyo/caller-ip` 2.0.15, `@leyyo/grpc` 2.0.44 on `@leyyo/grpc-grpcjs` 2.0.19 (`workspaces/rate-limit`); `@leyyo/caller-language` 2.0.12 (`workspaces/sdk`); `@leyyo/cli` 2.0.92 (`workspaces/crud`); `@leyyo/security-jwt` 2.0.19 on jose 6.2.19 (`workspaces/roles`, `workspaces/testing`); `@leyyo/common-i18n` 2.0.55, `@leyyo/i18n-locale` 2.0.18 (`workspaces/texts`); `@leyyo/rule-validator` 2.0.21 (`workspaces/config`); `@leyyo/test` 2.0.36 (`workspaces/testing`); `@leyyo/cli-ts` 2.0.44 (`workspaces/ide`); `@leyyo/caller-idempotency` 0.1.11, `@leyyo/lock` 0.1.7, `@leyyo/caller-testing` 0.1.5, `@leyyo/lock-testing` 0.1.4 (`workspaces/idempotency`); `@leyyo/create` 2.0.48 with `@leyyo/cli` 2.0.108, scaffolding `@leyyo/core` 2.0.161 and `@leyyo/server` 2.0.70 in a temporary project (`workspaces/first-endpoint`)                                                                                                                                                                                                                                                                                                                           |
| Node   | 26 (`.nvmrc`), `engines` `>=24`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

`@nestjs/graphql` 14 is the GraphQL package of NestJS 12. Apollo Server 5 takes graphql 16 and
Leyyo's GraphQL graphql 17, so the Nest GraphQL application has a graphql 16 of its own (the
`overrides` of the root `package.json`).

## Layout

Every topic is a folder of three workspaces: `leyyo/` and `nest/` are the applications, each
built with its own compiler settings (Leyyo on the standard decorators, NestJS on TypeScript's
legacy decorators and their metadata), and `suite/` holds the scenarios.

| Folder                      | Topic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Scenarios                              | Needs                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `workspaces/validation`     | input validation (A6, A7, A8, A9, C1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | samples-t1 to samples-t8               | nothing                                                                                              |
| `workspaces/output-routes`  | answers and routes (A10, A11, A14)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | samples-t9 to samples-t12              | nothing                                                                                              |
| `workspaces/di`             | dependency injection (A1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | samples-t13                            | nothing                                                                                              |
| `workspaces/cycles`         | circular dependencies: two services, a ring, an import cycle, modules, eager resolution, async factories (nvl-36)                                                                                                                                                                                                                                                                                                                                                                                                                                   | nvl-t89 to nvl-t104                    | nothing                                                                                              |
| `workspaces/mistakes`       | what a developer sees after a mistake: ten mistakes one at a time, five at once (nvl-37, nvl-25)                                                                                                                                                                                                                                                                                                                                                                                                                                                    | nvl-t105 to nvl-t124                   | nothing                                                                                              |
| `workspaces/input`          | hostile input: mass assignment with per-caller write rights, bodies made to exhaust a server (nvl-61, nvl-63)                                                                                                                                                                                                                                                                                                                                                                                                                                       | nvl-t206 to nvl-t221                   | nothing                                                                                              |
| `workspaces/rules`          | rules (parametric bases): one CRUD base for three entities, a Leyyo rule next to a NestJS mixin, `@nestjsx/crud` and `@dataui/crud` (nvl-13)                                                                                                                                                                                                                                                                                                                                                                                                        | nvl-t125 to nvl-t138                   | nothing                                                                                              |
| `workspaces/contract`       | an HTTP API contract and its client: three routes, a second service that calls them, and what an unchanged client sees after the server changed (nvl-15, nvl-18)                                                                                                                                                                                                                                                                                                                                                                                    | nvl-t145 to nvl-t160                   | nothing                                                                                              |
| `workspaces/decorators`     | decorators of the team: three decorators, an alias, the lookups of the start, four mistakes (nvl-17)                                                                                                                                                                                                                                                                                                                                                                                                                                                | nvl-t165 to nvl-t181                   | nothing                                                                                              |
| `workspaces/types`          | generics and interfaces as DTOs: `Page<T>` validated, cut and documented per item type; an interface validated as written (nvl-19, nvl-20)                                                                                                                                                                                                                                                                                                                                                                                                          | nvl-t185 to nvl-t203                   | nothing                                                                                              |
| `workspaces/secrets`        | personal data and secrets: a `@Pii` field in the log, in errors and in a chain of causes; two secrets of the environment after the start (nvl-21, nvl-30)                                                                                                                                                                                                                                                                                                                                                                                           | nvl-t222 to nvl-t241                   | nothing                                                                                              |
| `workspaces/tenancy`        | multi-tenancy: two shops in one application; a forgotten tenant filter, a cache key without the tenant, a forged tenant in a body, a job outside a request (nvl-22)                                                                                                                                                                                                                                                                                                                                                                                 | nvl-t242 to nvl-t261                   | nothing                                                                                              |
| `workspaces/api-docs`       | API documents: two `Address` classes in one application, what OpenAPI, AsyncAPI and a generated client make of them (nvl-26)                                                                                                                                                                                                                                                                                                                                                                                                                        | nvl-t262 to nvl-t276                   | nothing                                                                                              |
| `workspaces/live`           | changes while running: log levels, texts and config changed through a hook on two processes per side, without a restart (nvl-27, nvl-28, nvl-29)                                                                                                                                                                                                                                                                                                                                                                                                    | nvl-t282 to nvl-t301                   | nothing                                                                                              |
| `workspaces/conflict`       | a unique conflict on a real PostgreSQL: a duplicate email, a second column, a composite key, a race and an update, with TypeORM, Prisma and `@leyyo/sql` (nvl-23)                                                                                                                                                                                                                                                                                                                                                                                   | nvl-t302 to nvl-t318                   | PostgreSQL (`NVL_CONFLICT_PG_*`; skipped without it)                                                 |
| `workspaces/rate-limit`     | rate limit: 5 calls in 10 s per caller on HTTP, GraphQL, WebSocket and gRPC; what call 6 gets, what one budget covers, the window (nvl-24)                                                                                                                                                                                                                                                                                                                                                                                                          | nvl-t322 to nvl-t338                   | nothing                                                                                              |
| `workspaces/crud`           | a CRUD endpoint from zero, a new field, a renamed field: what is written, what a tool checks, what fails silently (nvl-38, nvl-39, nvl-40)                                                                                                                                                                                                                                                                                                                                                                                                          | nvl-t342 to nvl-t361                   | nothing                                                                                              |
| `workspaces/sdk`            | Two services, one calling the other through the package it publishes: the contract with `@Remote`, a shared library with an `HttpService` client, the SDK nestia generates (nvl-35)                                                                                                                                                                                                                                                                                                                                                                 | nvl-t362 to nvl-t379                   | nothing                                                                                              |
| `workspaces/list`           | a list endpoint with paging, filters and sort: the window, the allowed fields and operators, the total, the OpenAPI document next to the route; Leyyo's `httpListFilter`, a hand-written NestJS list, the same as first written, `nestjs-paginate` (nvl-41)                                                                                                                                                                                                                                                                                         | nvl-t382 to nvl-t401                   | nothing                                                                                              |
| `workspaces/roles`          | Roles and the current user (nvl-42): a route by role with a hand-signed JWT (no token, wrong role, expired, tampered, another audience), a new route with no decorator, a role without authentication, a role on a public route, a typo in a role, class versus method; the current user two levels deep, after a timer, in an event handler and in a job; instances per request. Leyyo (`@leyyo/security`, `@leyyo/security-jwt`, `@leyyo/caller`) next to NestJS as documented (`AuthGuard`, `RolesGuard`, `Scope.REQUEST`) and with `nestjs-cls` | nvl-t402 to nvl-t418                   | nothing                                                                                              |
| `workspaces/texts`          | An own error and the validation messages in the caller's language (Turkish, English, German without texts), from text files: the answer per `Accept-Language`, fallbacks, missing texts, plurals, formats, the log line (nvl-44)                                                                                                                                                                                                                                                                                                                    | nvl-t422 to nvl-t438                   | nothing                                                                                              |
| `workspaces/config`         | config: a typed value with a default, a boolean, an empty value, keys missing or wrong at the start, a key misspelled at the read and in the environment, a read at import time, a `.env` file next to the environment, a secret added with a step forgotten (nvl-45)                                                                                                                                                                                                                                                                               | nvl-t442 to nvl-t461                   | nothing                                                                                              |
| `workspaces/testing`        | the tests a team writes: a unit test of a service with three mocked dependencies (nvl-48) and an e2e test of a protected route with a token and a role (nvl-49); each side's own tests run as processes, also against a changed copy of the application                                                                                                                                                                                                                                                                                             | nvl-t462 to nvl-t477                   | nothing                                                                                              |
| `workspaces/trace`          | a 500 in production: whether one log line leads to the cause (the cause chain, the correlation id, the handler and the route, what the caller gets, the personal data in the line), on the default logger, `json: true`, nestjs-pino, nestjs-cls with a filter, and Leyyo (nvl-50)                                                                                                                                                                                                                                                                  | nvl-t482 to nvl-t501                   | nothing                                                                                              |
| `workspaces/first-endpoint` | zero to the first endpoint: `nest new` and `npm create @leyyo` run in a temporary folder, the steps, files and packages of each, and what it takes until `GET /bikes` of each generator answers 200 (nvl-51); one workspace, `suite`, the applications are scaffolded at every run                                                                                                                                                                                                                                                                  | nvl-t502 to nvl-t519                   | the npm registry and the registry of the `@leyyo` scope (`NVL_FIRST_ENDPOINT=1`; skipped without it) |
| `workspaces/ide`            | The IDE experience through a real `tsserver` (nvl-53): go to definition from a handler to its service and through a token, find all references of a DTO, a field and a method, rename of a service method, a DTO field, a DTO class, a config field, a path parameter and a token (each rename written to a copy, built and started), completion in decorator arguments, what is underlined before a build; Leyyo's tsserver plugin `@leyyo/cli-ts` as a row of its own                                                                             | nvl-t522 to nvl-t541                   | nothing                                                                                              |
| `workspaces/abort`          | the client leaves mid-request: whether the handler's outgoing call and its step work stop when the client closes the connection after 100 ms, with a time limit on the handler and with the caller's `Request-Timeout`; what is logged, what the signal costs to write, what runs on when it is forgotten (nvl-59)                                                                                                                                                                                                                                  | nvl-t542 to nvl-t561                   | nothing                                                                                              |
| `workspaces/idempotency`    | idempotency: the same `POST /charges` twice with one `Idempotency-Key`; one charge or two, the second answer, two at once, another body, after a 500, a 402 and a validation error, no key, the lifetime, the store, whose key it is (nvl-64)                                                                                                                                                                                                                                                                                                       | nvl-t562 to nvl-t576                   | nothing                                                                                              |
| `workspaces/websocket`      | WebSocket authentication (A21)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | samples-t14                            | nothing                                                                                              |
| `workspaces/messaging`      | events on Kafka (A22, A23, A24)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | samples-t15 to samples-t17             | `ly-kafka-test`                                                                                      |
| `workspaces/cron`           | a cron job on two replicas (A25)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | samples-t18                            | `ly-postgres`                                                                                        |
| `workspaces/shutdown`       | SIGTERM while a request runs (A28)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | samples-t19                            | nothing                                                                                              |
| `workspaces/interceptor`    | interceptors and guards (A15)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | samples-t20                            | nothing                                                                                              |
| `workspaces/cqrs`           | in-process events (A26)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | samples-t21                            | nothing                                                                                              |
| `workspaces/graphql`        | GraphQL: N+1, guards per field, errors (A27)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | nvl-t1 to nvl-t5                       | nothing                                                                                              |
| `workspaces/lazy`           | lazy loading: five feature areas, eager and lazy on both sides, plain and bundled (nvl-9)                                                                                                                                                                                                                                                                                                                                                                                                                                                           | nvl-t10 to nvl-t12, nvl-t79, nvl-t80   | nothing                                                                                              |
| `workspaces/lazy-curve`     | where lazy loading pays: twenty areas and four jobs over a simulated week, a worker per heavy call (nvl-68, nvl-76)                                                                                                                                                                                                                                                                                                                                                                                                                                 | nvl-t69 to nvl-t74, nvl-t81 to nvl-t87 | nothing                                                                                              |
| `workspaces/footprint`      | the size and the start of a new application (common-78): `node_modules`, packages, the first 200                                                                                                                                                                                                                                                                                                                                                                                                                                                    | –                                      | the Leyyo registry                                                                                   |
| `workspaces/shared`         | what the topics share: the shop data, the NestJS bootstrap, the helpers of the suites                                                                                                                                                                                                                                                                                                                                                                                                                                                               | –                                      | –                                                                                                    |

The Leyyo applications each attach their own HTTP server and security: in Leyyo only the
application attaches providers, never a package it imports (common-t938).

## Run it

Once, at the root (the `@leyyo` packages come from the Leyyo registry through `@leyyo:registry`
in `.npmrc` until they are published to npm):

```sh
npm install
```

Every topic (it builds every workspace first):

```sh
npm test
```

One topic; its suite builds the shared workspace and its two applications first:

```sh
npm test -w @leyyo/nest-vs-leyyo-graphql
```

The messaging and cron scenarios need the containers `ly-kafka-test` and `ly-postgres` of the
leyyo catalog (`test-containers/README.md` of leyyo/docker-compose; start them with
`docker compose -f ~/projects/leyyo/docker-compose/test-containers/compose.yaml --profile kafka-test --profile postgres up -d`)
and their keys; without the keys they are skipped. Both applications of a topic read the same keys:

```sh
export BROKER_KAFKA_BROKERS=localhost:39095
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=leyyo SQL_POSTGRES_PASSWORD='Foobar123!!'
npm test
```

Each Kafka run makes topics of its own (`shop-leyyo-{run}.*`, `shop-nest-{run}.*`) and deletes
them at the end; each cron run writes rows of its own into `samples_cron_ticks` and deletes them.

One application on its own, then try it with `curl`:

```sh
npm run build -w @leyyo/nest-vs-leyyo-shared
npm run build -w @leyyo/nest-vs-leyyo-validation-leyyo
npm start -w @leyyo/nest-vs-leyyo-validation-leyyo   # http://127.0.0.1:7261 (PRJ_PORT)

npm run build -w @leyyo/nest-vs-leyyo-validation-nest
npm start -w @leyyo/nest-vs-leyyo-validation-nest    # http://127.0.0.1:7262 (PORT)

curl 'http://127.0.0.1:7261/bikes?inStock=false'
curl 'http://127.0.0.1:7262/bikes?inStock=false'
```

## What each answers

| Pitfall                                                                                | NestJS answers                                                                                                                                               | Leyyo answers                                                                                                                                                                               | Test        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| A6 `lines[]` without `@ValidateNested` / `@Type`, a quantity of `"many"`               | 201, the order is placed with `quantity: "many"` and `totalCents: null`                                                                                      | 422 at `$.lines[0].quantity`                                                                                                                                                                | samples-t2  |
| A7 `?inStock=false` with `@Type(() => Boolean)`                                        | 200, the bikes **in** stock (`Boolean('false')` is true)                                                                                                     | 200, the bikes out of stock                                                                                                                                                                 | samples-t3  |
| A7 `?isElectric=false` without a conversion                                            | 400 `isElectric must be a boolean value`                                                                                                                     | 200, the bikes that are not electric                                                                                                                                                        | samples-t4  |
| A8 `{ "nickname": null }` to `nickname?: string`                                       | 200, `nickname` stored as `null`                                                                                                                             | 200, null is no value of `string \| undefined`; the nickname stays                                                                                                                          | samples-t5  |
| A9 a sign-up with `isAdmin: true`                                                      | 201, `isAdmin` dropped (whitelist)                                                                                                                           | 201, `isAdmin` dropped (strip, the default)                                                                                                                                                 | samples-t6  |
| A9 a review with `isVerified: true`                                                    | 201, dropped silently; refusing needs `forbidNonWhitelisted` on the pipe                                                                                     | 422 at `$.isVerified`, `unknown field`, with `@Dto({ extra: 'reject' })` on the DTO                                                                                                         | samples-t7  |
| C1 a body of `[]`, `null` or `"x"` to an all-optional DTO                              | 400 (class-validator: object expected; the JSON parser refuses `null` and strings)                                                                           | 422, one `TypeMismatchError` at `$` (since `@leyyo/server` 2.0.37; 200 and `{}` before)                                                                                                     | samples-t8  |
| A14 `GET /bikes/featured` after `GET /bikes/:id`                                       | 404 `Bike featured not found`                                                                                                                                | 200, the bike of the week                                                                                                                                                                   | samples-t9  |
| A10 a customer record with `passwordHash` returned from the handler                    | 200 with `passwordHash`                                                                                                                                      | 200 without it: `@Output(CustomerDto)` is a whitelist                                                                                                                                       | samples-t10 |
| A11 a branch whose bikes point back to it                                              | 500; log: `TypeError: Converting circular structure to JSON`                                                                                                 | 200 through `@Output(BranchDto)`, the back reference is not declared                                                                                                                        | samples-t11 |
| A11 the same cycle with no answer type (`@Output('unknown')` on Leyyo)                 | 500, as above                                                                                                                                                | 500; log: `leyyo.core.handler.circular-output` at `BranchesController.raw`, with a fix                                                                                                      | samples-t12 |
| A1 a mailer asked for by an interface, or by a class imported with `import type`       | the start fails: `can't resolve dependencies ... (?)`, the argument at index [0] (`Function` for the type-only import)                                       | `@Inject` takes a value, so neither compiles; a key nobody provides fails the start: `No provider for Token(velo.shop.Mailer), required by the @Inject accessor ReceiptsController._mailer` | samples-t13 |
| A21 a WebSocket client without a token, `@UseGuards` on the gateway / `isAuthRequired` | stays connected and receives the broadcast; its guarded message is answered `Internal server error` (an `HttpException` on WebSocket)                        | receives nothing, closed with 1008 `authentication timeout` after 1 s                                                                                                                       | samples-t14 |
| A22 a Kafka event with `quantity: "many"`, hybrid app without `inheritAppConfig`       | the handler gets it unchecked: the global `ValidationPipe` is not applied                                                                                    | `@Input` refuses it: to the dead letters with `dlq-attempts: 1`, `leyyo.core.ValidationError`, never retried                                                                                | samples-t15 |
| A23 a `Correlation-Id` on the request that publishes                                   | the message carries no headers; the consumer's log line has no id                                                                                            | the consumer runs in the call: `asl.correlationId` and its log line carry the id                                                                                                            | samples-t16 |
| A24 a handler that always fails, a good message behind it on the partition             | kafkajs retries it 6 times in the consumer, then the consumer crashes (`KafkaJSNumberOfRetriesExceeded`); the good message is never handled; no dead letters | 4 tries (1 s, 2 s, 4 s), then `.dlq` with `dlq-attempts: 4`; the good message is handled                                                                                                    | samples-t17 |
| A25 a job every 2 s on two replicas, rows into one PostgreSQL table                    | every replica runs every tick: 2 rows per tick                                                                                                               | one replica claims each tick in the scheduler's SQL store: 1 row per tick                                                                                                                   | samples-t18 |
| A28 SIGTERM while a 2 s request runs, a keep-alive client                              | with `enableShutdownHooks()`: the request completes, new connections are refused, the process ends by the signal after Node's 5 s keep-alive timeout         | the request completes, new connections are refused; its answer carries `Connection: close`, so the process exits 0 right after it (after `@leyyo/server` 2.0.39, todo server-370)           | samples-t19 |
| A15 a 401 from the token guard and a 403 from the staff guard, a global interceptor    | the interceptor sees neither; guards run before interceptors                                                                                                 | the default interceptor (`wraps: 'handler'`) sees neither; one with `wraps: 'call'` sees both                                                                                               | samples-t20 |
| A26 one of two in-process event handlers throws                                        | `@nestjs/cqrs` logs it (`has thrown an unhandled exception`); the process stays up, the other handler runs                                                   | `@leyyo/app-events` logs it (`a local event listener failed`); the process stays up, the other listener runs                                                                                | samples-t21 |
| A27 50 orders, each with its customer                                                  | the field resolver runs 50 times: 1 order read + 50 customer reads                                                                                           | the batch field (`isBatch`) runs once: 1 + 1 reads                                                                                                                                          | nvl-t1      |
| A27 the same with the DataLoader recipe                                                | still 50 resolver calls, 1 + 1 reads; the loader is two files of the application and its context wiring                                                      | –                                                                                                                                                                                           | nvl-t2      |
| A27 a staff-only note under a public root, guarded per field                           | the guard of the field resolver never runs: every caller reads the note                                                                                      | `@CanView({ role: ['staff'] })`: `null` with no error for everyone but the staff, under a public root too: no token needed, a refused one is no caller (`ReadCaller`)                       | nvl-t3      |
| A27 the note with `fieldResolverEnhancers: ['guards']`                                 | the guard runs per order: 50 `FORBIDDEN` errors for a customer, the notes for the staff                                                                      | with the field rule the staff reads the note and a customer `null`, no error at all                                                                                                         | nvl-t4      |
| A27 a not-found and an outage in a resolver                                            | nothing is logged for either; both answer `INTERNAL_SERVER_ERROR` (with a stack trace unless `NODE_ENV` is `production` or `test`)                           | the 404 is a `debug` line (`handler refused the call`), the 503 an `error` line (`handler failed`); the 503 answers `Internal error`                                                        | nvl-t5      |

Where NestJS did not show the reported pitfall:

- A7: the default setup does not turn `"false"` into `true`; it refuses it (400). The flip happens
  with the usual fix, `@Type(() => Boolean)` on the field (samples-t3), and with
  `enableImplicitConversion`, which the default setup leaves out.
- A1: NestJS 12 fails the start too, as Leyyo does; its message names the index of the argument,
  not the dependency, and its hint about `import type` shows on the interface case, not on the
  type-only import.
- A11 with no answer type: both answer 500; the difference is the log.
- A21: the guards of a gateway do run for its messages; they do not run for the connection, so
  the claim holds for what a gateway sends (broadcasts), not for what it answers.
- A24: Nest does not lose the message; it retries it inside the consumer, which then crashes, and
  the partition stays stuck behind it. A dead-letter topic is the application's own work.
- A15 holds, and Leyyo's default interceptor behaves as Nest's; the difference is that Leyyo has
  `wraps: 'call'` for an interceptor that must see the guards' errors.
- A27, expected errors in the log (nestjs/graphql#2060): `@nestjs/graphql` 14 logs nothing for a
  `NotFoundException` of a resolver, so the complaint does not hold; it logs nothing for a 5xx
  either, and answers a 404 with the code `INTERNAL_SERVER_ERROR`.

## Circular dependencies

Six ways two parts of the shop come to need each other, each as first written and with the fix
its documentation or its error gives; every variant is a process of its own (nvl-36). The
messages as shown, the lines each fix changes and what was not measured:
`workspaces/cycles/README.md`.

| Case                                                                                       | NestJS answers                                                                                                                                                                                                                                                                                                                              | Leyyo answers                                                                                                                                                                                                                | Test                 |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1: `OrdersService` and `PaymentsService` in two files, each takes the other                | the import stops with a `ReferenceError` of Node.js at the emitted `design:paramtypes`, no line of NestJS; `forwardRef()` on both sides alone changes nothing on ES modules, with the `WrapperType<T>` of the SWC recipe it runs; built as CommonJS the start fails: `can't resolve dependencies ... index [0]` with the `import type` hint | the import stops with the same `ReferenceError` at the argument of `@Inject`, no Leyyo key; one `lazyRef` in the file that loads first runs, and breaks again when the other file loads first; `lazyRef` on both sides holds | nvl-t89 to nvl-t92   |
| 2: a ring of three services                                                                | the same `ReferenceError`; `forwardRef()` and `WrapperType<T>` on the three sides run                                                                                                                                                                                                                                                       | the same `ReferenceError`; one `lazyRef` in the file that loads first runs                                                                                                                                                   | nvl-t93, nvl-t94     |
| 3: no cycle of services, but the two files import each other (a constant)                  | the `ReferenceError` when the orders load first, 200 when the payments do; built as CommonJS a log line says `circular import` and the start fails at `index [0]`                                                                                                                                                                           | the `ReferenceError` when the orders load first, 200 when the payments do; a `lazyRef` in the payments runs in both orders                                                                                                   | nvl-t95 to nvl-t97   |
| 4: `OrdersModule` and `PaymentsModule` import each other                                   | the `ReferenceError` in `payments.module.js`; built as CommonJS `Nest cannot create the PaymentsModule instance`, with the index, `forwardRef()` and the scope; `forwardRef()` on both imports runs                                                                                                                                         | no modules, so no counterpart: the same two services and controller answer 200 with nothing declared                                                                                                                         | nvl-t98, nvl-t99     |
| 5: a cycle only the container can find (NestJS by token, Leyyo `inject()` at construction) | the start fails: `A circular dependency has been detected inside "OrdersService"`, naming `forwardRef()`                                                                                                                                                                                                                                    | the start succeeds; the first request is a 500, the log has `leyyo.core.di.cycle` with `OrdersService → PaymentsService → OrdersService` and a fix; with `eager: true` the start fails with it                               | nvl-t100 to nvl-t102 |
| 6: two async factories that need each other                                                | the start fails with the same message and `factories ... are not supported`; `ModuleRef` in one factory runs                                                                                                                                                                                                                                | the start fails: `leyyo.core.di.cycle` with the chain and the dep to drop; `container.get` in one factory runs                                                                                                               | nvl-t103, nvl-t104   |

## Mistakes

What a developer sees after a mistake: ten everyday mistakes, each an entry point and a process
of its own, and one application per side with five mistakes at once (nvl-37, nvl-25). "When" is
the first moment the mistake shows; a start or an import that fails ends the process before it
listens. The messages as printed, the yes/no columns (where, why, fix, key, `.TODO.md`), the
lines of code and what was not measured: `workspaces/mistakes/README.md`.

| Mistake                                                       | NestJS                                                                                                                                           | Leyyo                                                                                                                                                                                                                                                   | Test               |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1: a provider nobody registered                               | the start fails: `Nest can't resolve dependencies of the BikesController (?)`, with the dependency, the module and three things to check; no key | the start fails: `leyyo.core.di.no-provider`, with the dependency, the member that asked and a fix; no file                                                                                                                                             | nvl-t106           |
| 2: `@Get` on the class                                        | does not compile: `TS1238` with the file and the line                                                                                            | compiles; the import stops with `leyyo.core.decorator.invalid-target` and a fix, its `where` a helper line of the emitted file                                                                                                                          | nvl-t107           |
| 3: two sources on one input                                   | never shows: the path wins, 201, nothing logged                                                                                                  | the import stops with `leyyo.core.decorator.conflict`, naming the field but not its class                                                                                                                                                               | nvl-t108           |
| 4: a field of the input with no decorator                     | never shows: the value is dropped, 201, nothing logged                                                                                           | the value is dropped, 201; a warning at the request names the type, the field and a fix, with the key `leyyo.core.dto.input.dropped`                                                                                                                    | nvl-t110           |
| 5: a route declared twice                                     | never shows: both logged as mapped, the first answers                                                                                            | a warning at the start, `leyyo.server.route.duplicate`, the second closed; written to `.TODO.md` under another key                                                                                                                                      | nvl-t112, nvl-t122 |
| 6: an environment key missing, one malformed                  | the start fails and names the key and the constraint (class-validator) or the reason (Joi); no fix, no key                                       | the start fails and names the key, the expected type and a fix; no key of the error                                                                                                                                                                     | nvl-t113, nvl-t114 |
| 7: a secret in a log call                                     | the default logger prints the password; nestjs-pino too, and the caller's `Authorization` header, until both paths are listed in `redact`        | the field is `[Redacted]` by its name; a secret inside the text stays clear, as on NestJS                                                                                                                                                               | nvl-t115, nvl-t116 |
| 8: the handler returns a field its type has not               | sent to the client, also with the class given to the `ClassSerializerInterceptor`; left out only with `@Expose` and `excludeExtraneousValues`    | dropped; a warning names the type, the field and a fix, with the key `leyyo.core.dto.output.dropped`                                                                                                                                                    | nvl-t117           |
| 9: the answer holds itself                                    | a plain 500; the log has the `TypeError` of `JSON.stringify` with the path of the circle (a `RangeError` under the `ClassSerializerInterceptor`) | a plain 500; with `@Output` the log has `leyyo.core.handler.invalid-output` and a type mismatch 21 levels deep, no word of a circle; with `@RawOutput()` `leyyo.core.handler.circular-output` with the path of the circle (`$.set.bikes[0] is $ again`) | nvl-t118, nvl-t119 |
| 10: a second copy of the framework in a plugin                | never shows as such: a 404 thrown by the plugin is answered 500                                                                                  | the import stops with `leyyo.core.package.duplicate`, the folders of both copies and a fix                                                                                                                                                              | nvl-t120           |
| Five at once (three environment keys, a provider, a conflict) | start 1 reports the three keys, start 2 the provider, start 3 runs: 4 of 5 reported, the conflict still in it                                    | start 1 reports the conflict, start 2 the three keys, start 3 the provider, start 4 runs: 5 of 5 reported                                                                                                                                               | nvl-t123, nvl-t124 |

## Hostile input

What a caller who means harm gets (nvl-61, nvl-63). Both sides use the same stand-in for "who is
calling", two fixed bearer tokens. The messages, every setup, the measuring method, the lines of
code and what was not measured: `workspaces/input/README.md`; the raw numbers:
`workspaces/input/results/`.

A customer sends `{ "name": "Ada R.", "role": "admin" }` to `PATCH /customers/:id` for its own
profile; `role` is a field of the update DTO, because an admin may change it. Later `creditCents`
joins the DTO and the one more step of the variant is forgotten:

| Row                                             | Side   | Customer becomes admin?                                                                           | Answer                                                                    | The fix takes                | `creditCents` added, a step forgotten                                 | Test               |
| ----------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------- | ------------------ |
| The naive handler                               | NestJS | yes                                                                                               | 200, `role: "admin"`                                                      | –                            | –                                                                     | nvl-t206           |
|                                                 | Leyyo  | yes                                                                                               | 200, `role: "admin"`                                                      | –                            | –                                                                     | nvl-t206           |
| `whitelist: true`, `forbidNonWhitelisted: true` | NestJS | yes: `role` is in the DTO                                                                         | 200, `role: "admin"`                                                      | –                            | –                                                                     | nvl-t207           |
| The field rule `@CanUpdate` alone               | Leyyo  | yes: nothing asks the rule                                                                        | 200, `role: "admin"`                                                      | 2 lines that check nothing   | –                                                                     | nvl-t209           |
| A check in the handler                          | NestJS | no                                                                                                | 403 `Only an admin may change role`                                       | 10 lines, 1 file             | the customer writes it, 200, silently                                 | nvl-t211, nvl-t214 |
| A second DTO, an admin route, the roles guard   | NestJS | **yes** with the default pipe; no with `whitelist` (200, dropped) or `forbidNonWhitelisted` (400) | 400 `property role should not exist` at best                              | 39 lines, 6 files            | the customer writes it, 200, silently                                 | nvl-t212, nvl-t214 |
| CASL                                            | NestJS | no                                                                                                | 403 `Not allowed to change role`                                          | 47 lines, 3 files, a package | **refused**, 403: the ability fails closed                            | nvl-t213, nvl-t215 |
| The field rule and `fieldGuard.authorizeWrite`  | Leyyo  | no                                                                                                | 403 `leyyo.security.FieldAccessDeniedError`, `Not allowed to change role` | 5 lines, 2 files             | the customer writes it, 200, silently: a field without a rule is open | nvl-t210, nvl-t214 |

Three bodies against `POST /orders` with a DTO, the nesting once in a free object and once in a
typed field. Results (2026-12-03): Node.js 26.12.1, macOS arm64, Apple M3 Max, a busy machine; a
fresh process per sample, 5 samples per cell, median (min–max) of the time to answer; the event
loop counts as blocked when a trivial `GET` sent meanwhile waited as long. (NestJS − Leyyo) /
NestJS of the medians, positive when Leyyo is lower, a lead only where the ranges do not overlap.
Every process survived and answered a normal order right after (nvl-t218 to nvl-t221).

| Body                                      | Setup                                                       | NestJS                                                                              | Leyyo                                                                                                                                   | Time                      | Test     |
| ----------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | -------- |
| Array of 1,000,000 items, 4.0 MB          | defaults (body limit 100 KB / 1 MiB)                        | 413, 2.9 (2.5–3.7) ms                                                               | 413, 3.1 (2.9–3.5) ms                                                                                                                   | equal                     | nvl-t218 |
|                                           | body limit 10 MB                                            | **201**, 179.3 (179.1–180.2) ms, loop blocked, peak RSS 332 MB                      | 422 `more than 10000 items`, 18.1 (17.1–20.0) ms, peak RSS 164 MB                                                                       | +90%                      | nvl-t218 |
|                                           | and the limits (`@ArrayMaxSize(50)` / `INPUT_MAX_ITEMS=50`) | 400 after the same work, 239.5 (238.4–247.4) ms                                     | 422, 18.1 (17.7–18.8) ms                                                                                                                | +92%                      | nvl-t218 |
| Nested 10,000 levels, free object, 60 KB  | every setup                                                 | 500, `RangeError: Maximum call stack size exceeded` in the log, 27.7 (27.1–28.3) ms | 422 `deeper than 64 levels` (8 with `INPUT_MAX_DEPTH=8`) since `@leyyo/core` 2.0.160; not timed (201 in 2.2 (1.9–2.5) ms up to 2.0.159) | not measured again        | nvl-t219 |
| Nested 10,000 levels, typed field, 90 KB  | every setup                                                 | 500, the same `RangeError`, 31.5 (30.0–32.7) ms                                     | 422 `deeper than 64 levels`, 5.4 (4.9–5.7) ms                                                                                           | +83%                      | nvl-t220 |
| Object with 100,000 keys, 0.85 MB         | defaults                                                    | 413, 2.0 (1.7–2.2) ms                                                               | 422 `more than 1000 keys`, 67.5 (62.8–75.4) ms, loop blocked                                                                            | **−3,275%**, NestJS ahead | nvl-t221 |
|                                           | body limit 10 MB                                            | **201**, 4,298.5 (4,269.8–4,355.6) ms, loop blocked for all of it                   | 422, 70.7 (66.8–73.7) ms                                                                                                                | +98%                      | nvl-t221 |
|                                           | and `forbidNonWhitelisted: true` / `INPUT_MAX_KEYS=50`      | 400 with a 0.97 MB list of messages, 4,395.7 (4,348.8–4,424.4) ms                   | 422, 68.0 (66.2–70.9) ms                                                                                                                | +98%                      | nvl-t221 |
| The most keys that fit each default limit | defaults                                                    | 201, 12,800 keys in 100 KB, 103.2 (102.1–105.6) ms, loop blocked                    | 422, 121,837 keys in 1 MiB, 84.4 (78.1–89.1) ms, loop blocked                                                                           | +18%                      | nvl-t217 |

- NestJS has no limit of its own on the items of an array, the keys of an object or the depth of
  a body: its default body limit of 100 KB is its protection, and it is a good one. Raised, as an
  application with larger bodies does, the pipe works on 100,000 keys for 4.3 s before any option
  answers; `@ArrayMaxSize` refuses after the work, not before.
- Leyyo's input limits are on by default and refuse the array, the keys and the nesting
  with a 422, in a typed field and, since `@leyyo/core` 2.0.160, in a free object
  (`Record<string, unknown>`) too; refusing 100,000 keys still blocks its event loop for about
  66 ms.
- On Leyyo the field rule is a decorator and one call, and the rule alone protects nothing in a
  hand-written handler; nothing warns about it (nvl-t209).

## Rules (parametric bases)

The list, get, create, update and delete of bikes, customers and rentals written once: a Leyyo
rule (`defineRule`, `extends Crud({ ... })`), a hand-written NestJS mixin, and the community CRUD
packages (nvl-13). Bodies as answered, code counts and what was not measured:
`workspaces/rules/README.md`.

| What                                        | NestJS answers                                                                                                                                                | Leyyo answers                                                                                                                           | Test                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Validation, output and 404 across the three | the same for the three: 400 with a message per field, only the exposed fields, 404 with one body                                                              | the same for the three: 422 with an item per field, only the declared fields, 404 with `{ entity, id }`                                 | nvl-t125 to nvl-t128 |
| The base as first written                   | a mixin whose bodies are typed by type parameters checks nothing (`email: 42` stored, 201); a `ValidationPipe` with `expectedType` per body fixes it (+18 −6) | `@Input(o.create)` takes the class as a value                                                                                           | nvl-t129             |
| Code                                        | base 70 lines in 1 file; an entity 26 to 30 lines in 2 files                                                                                                  | base 79 lines in 2 files; an entity 29 to 33 lines in 2 files                                                                           | –                    |
| One entity without its delete route         | an override without decorators, +4 −1: 404                                                                                                                    | `@IgnoreRules()` on an override, +6 −1: 405 with `Allow`                                                                                | nvl-t130             |
| One handler overridden as plain TypeScript  | the route is gone (404) and nothing says so; with `@Post()` and its body pipe repeated it works (+10 −3)                                                      | route, input check and output stay (+7 −1)                                                                                              | nvl-t131             |
| A second base on the same controller        | `GET /bikes/count` answers                                                                                                                                    | `GET /bikes/count` answers (since `@leyyo/server` 2.0.69; a 404 from `/bikes/:id` before)                                               | nvl-t138             |
| `@nestjsx/crud` 5.0.0-alpha.3, unmaintained | installs and starts on NestJS 12; list and create answer, every route with an id is a 500 (`Cannot read properties of null (reading 'parsed')`)               | –                                                                                                                                       | nvl-t132             |
| `@dataui/crud` 5.3.4                        | runs: the same validation, output and 404 for the three; delete answers 200                                                                                   | –                                                                                                                                       | nvl-t133             |
| OpenAPI with nothing written for it         | 15 routes, no body, no answer type, no schema (`@nestjs/swagger` without the CLI plugin)                                                                      | 15 routes with answers, `POST` bodies, 404 and 422 typed per entity; the `PATCH` body and its `id`, typed by an expression, are missing | nvl-t134, nvl-t137   |
| Route list                                  | a log line per route at start                                                                                                                                 | a count at start; the build manifest has no route for a controller on a rule                                                            | nvl-t135             |

## An HTTP API and its client

The stock service of the bike shop (three routes) and a second service that calls it, as real
processes (nvl-15, nvl-18). Leyyo writes one `@HttpApi` contract that the controller and a
`@Remote` client both extend; NestJS a controller and a hand-written client on `HttpService`;
nestia (a community package, on TypeScript 7 and CommonJS) generates the client. Full tables and
messages: `workspaces/contract/README.md`.

|                                                            | Leyyo                                             | NestJS (`HttpService`)         | nestia                                                       |
| ---------------------------------------------------------- | ------------------------------------------------- | ------------------------------ | ------------------------------------------------------------ |
| Written for three routes and their client (nvl-t147)       | 13 files, 147 lines                               | 10 files, 158 lines            | 6 files, 105 lines; the client is generated                  |
| A route's path changes                                     | 1 place; the client needs no edit (nvl-t149)      | 2 places, nothing ties them    | 1 place and a generation; every call site changes (nvl-t149) |
| Answer field renamed, client not rebuilt (nvl-t153)        | 502, the log names the field                      | 200 without the value, silent  | 500 that names the field                                     |
| The same, client on the new contract (nvl-t152)            | compile error                                     | nothing to compile against     | compile error                                                |
| Request field made required, client not rebuilt (nvl-t155) | the server's 422 with its item reaches the caller | 500 `Internal server error`    | 400 around the body as a string                              |
| A second error with a known status (nvl-t158)              | passes through by its name                        | read as "out of stock", silent | read as "out of stock", silent                               |
| A server error in the client (nvl-t150, nvl-t151)          | its class, with its params                        | `AxiosError`: status and body  | `HttpError`: status and body as text                         |

## Decorators of the team

A class decorator (`@Audited`), two method decorators of one category (`@Report`, `@Export`), a
role decorator and a narrower name for it (`@AdminOnly`), the lookups of the start, and four
mistakes with them (nvl-17). Details: `workspaces/decorators/README.md`.

| What                                                  | NestJS                                                         | Leyyo                                                                                                                                                           | Test                                   |
| ----------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| The classes of a decorator, the methods of a category | the same lists; 56 lines (58 on `@golevelup/nestjs-discovery`) | the same lists; 34 lines                                                                                                                                        | nvl-t165, nvl-t166, nvl-t168, nvl-t180 |
| Defining the five decorators                          | 21 lines                                                       | 38 lines                                                                                                                                                        | nvl-t179                               |
| A method decorator on a class                         | never; at compile when typed `MethodDecorator`                 | import (`leyyo.core.decorator.invalid-target`); at compile when typed                                                                                           | nvl-t170, nvl-t171                     |
| Two decorators meant as either-or on one method       | never; at import with 37 lines written by hand                 | import (`leyyo.core.decorator.conflict`), also on a class with no class decorator (since `@leyyo/core` 2.0.160); the message names the method without its class | nvl-t172 to nvl-t174, nvl-t181         |
| The same decorator twice on one method                | never, the upper one wins; at import by hand                   | import (`leyyo.core.decorator.repeated`)                                                                                                                        | nvl-t175, nvl-t176                     |
| An argument the alias fixed                           | compile (TS2554)                                               | compile (TS2554)                                                                                                                                                | nvl-t177                               |
| The alias on a target it narrowed away                | never (`applyDecorators` takes every target)                   | import                                                                                                                                                          | nvl-t178                               |

## Generics and interfaces as DTOs

`Page<T>` for two item types and an interface used as a DTO (nvl-19, nvl-20). Every message and the
code counts: `workspaces/types/README.md`. Speed was not measured.

| Question                                                    | NestJS, as documented                                                                               | NestJS, typia / nestia (ttsc on TypeScript 7)           | Leyyo                                                                                        | Test                 |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------- |
| `Page<Bike>` as a body, one bad item among good ones        | 400 at `items.1.gears` with the mixin factory; as `GenericPageDto<BikeDto>` 201 and every item `{}` | 400 at `$input.items[1].gears`                          | 422 at `$.items[1].gears`                                                                    | nvl-t186, nvl-t187   |
| A handler returns `costCents` / `passwordHash` in the items | both reach the client; cut only with `@Expose()` on every field and `excludeExtraneousValues`       | cut per item                                            | cut per item, the log names the keys                                                         | nvl-t189, nvl-t190   |
| OpenAPI: one schema per item type, `items` typed            | yes with a named class per item type; the factory used in place documents bikes as customers        | yes: `PageBike`, `PageCustomer`                         | yes: `velo.shop.Page_velo.shop.Bike`, `…Customer`                                            | nvl-t191 to nvl-t195 |
| `interface CreateBike` as the body                          | 201 for anything: nothing validated, nothing stripped; a class with 16 decorators validates         | validated as written                                    | validated as written, through the record of `leyyo gen`                                      | nvl-t198, nvl-t199   |
| `isElectric: "yes"`, `gears: "22"` in a JSON body           | 400                                                                                                 | 400                                                     | 201: cast to `true` and `22`                                                                 | nvl-t200             |
| `isElectric: null` to an optional boolean                   | 201 with `"isElectric": null`                                                                       | 400                                                     | 201 with `"isElectric": false`: read as left out (since `@leyyo/core` 2.0.160; a 500 before) | nvl-t201             |
| The typia sources built by the repository's `tsc`           | –                                                                                                   | exit 1 at the start: `no transform has been configured` | –                                                                                            | nvl-t196             |

## Personal data and secrets

A customer whose `email`, `phone` and `taxNo` are personal data, and a database password and an
API key read from the environment (nvl-21, nvl-30). Leyyo: `@Pii()` on the three fields,
`@Secret()` on the two config fields. NestJS: the default logger and filter and `@nestjs/config`;
nestjs-pino with `redact` paths is a row of its own. Details: `workspaces/secrets/README.md`.

| Place                                                  | NestJS                                    | nestjs-pino with `redact`                                                                                     | Leyyo                                                                        | Test                                   |
| ------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------- |
| the record in a log line, nested, in a list            | clear                                     | 3 paths mask only the record written as the line; 16 paths mask it nested and in a list                       | masked at every depth, 3 lines written                                       | nvl-t222, nvl-t223, nvl-t230, nvl-t231 |
| the params of an error, to the caller of a 409         | clear                                     | clear, `redact` works on the log                                                                              | masked, also inside a message made from a template                           | nvl-t226                               |
| the params of a 500 and a chain three errors deep, log | clear at every level                      | the messages of the causes stay clear in `err.message` and `err.stack`; the params of a cause below a 409 too | masked at every level and in the stack                                       | nvl-t227, nvl-t228, nvl-t231           |
| a value written into a text                            | clear                                     | clear                                                                                                         | clear                                                                        | nvl-t225, nvl-t237                     |
| a plain row that is no DTO                             | clear                                     | masked by the key                                                                                             | `email`, `phone` masked by name; `taxNo` clear until `LOG_PII_KEYS` names it | nvl-t224                               |
| the secrets in `process.env` and in a child process    | both stay; a child inherits both          | –                                                                                                             | both removed after the start; a child inherits neither                       | nvl-t233, nvl-t234                     |
| the secrets in a config dump, a startup line, an error | clear                                     | –                                                                                                             | `[Redacted]`; `config.report()` has no values                                | nvl-t235, nvl-t236                     |
| a failed start on the key next to them                 | no value printed                          | –                                                                                                             | no value printed                                                             | nvl-t238                               |
| an uncaught error, as Node.js prints it                | params in clear                           | –                                                                                                             | params in clear                                                              | nvl-t239                               |
| the diagnostic report of the crash                     | both secrets under `environmentVariables` | –                                                                                                             | neither                                                                      | nvl-t240                               |
| the environment the operating system lists (`ps eww`)  | both                                      | –                                                                                                             | both                                                                         | nvl-t241                               |

## Multi-tenancy

Two bike shops, `north` and `south`, in one application; the tenant of a call is its `Tenant-Id`
header on every row (nvl-22). Does the data of north reach south? Details:
`workspaces/tenancy/README.md`.

| Mistake                                    | Leyyo (`isolation: ['tenant']`)      | NestJS, hand-written condition                     | NestJS, MikroORM filter                              | Test                         |
| ------------------------------------------ | ------------------------------------ | -------------------------------------------------- | ---------------------------------------------------- | ---------------------------- |
| A read added later without the tenant step | no: there is no step                 | **yes**, 200, no log line                          | no                                                   | nvl-t245 to nvl-t247         |
| A cache key without the tenant             | **yes**, 200                         | **yes**, 200                                       | **yes**, 200                                         | nvl-t249, nvl-t251, nvl-t252 |
| `tenant` of the other shop in a DTO body   | no: dropped, `warn` line             | no: dropped by `whitelist`, silent                 | no                                                   | nvl-t253 to nvl-t255         |
| The same in a body passed on as it came    | no: replaced by the caller's, silent | **yes**, 201 in the other shop                     | **yes**, 201: a filter covers no insert              | nvl-t253 to nvl-t255         |
| A job outside a request that names no shop | refused, `IsolationMissingError`     | what the team wrote (`UnauthorizedException`)      | refused, `No arguments provided for filter 'tenant'` | nvl-t256 to nvl-t258         |
| A request that names no shop               | 403 on every read                    | 401 where asked, both shops' bikes where forgotten | 200 with nothing                                     | nvl-t259 to nvl-t261         |

## API documents: two classes of one name

Two `Address` classes in two folders (billing with `taxId`, shipping with `floor`), each the body
and answer of a route and the payload of an event (nvl-26). Details:
`workspaces/api-docs/README.md`.

| What                                             | Leyyo                                                                                                                                    | NestJS                                                                                         | Test                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------- |
| `Address` schemas in the OpenAPI document        | 2, named by FQN                                                                                                                          | **1**, the class of the controller listed last; the billing route points to the shipping shape | nvl-t262 to nvl-t264         |
| What says so                                     | –                                                                                                                                        | one `WARN` when the document is first built; the document is served                            | nvl-t265                     |
| Client generated from the document, billing body | has `taxId`                                                                                                                              | **has `floor`, no `taxId`**; the route answers 400 to it                                       | nvl-t266, nvl-t269, nvl-t270 |
| The fix                                          | `@Fqn` per class, +3 −1 lines                                                                                                            | `@ApiSchema({ name })` per class, +2 −1 lines                                                  | nvl-t267, nvl-t271           |
| The classes left indistinguishable               | no `@Fqn`: document refused with 500, `leyyo.core.contract.name-clash`; one FQN twice: process ends at load, `leyyo.core.fqn.duplicated` | –                                                                                              | nvl-t272 to nvl-t274         |
| AsyncAPI document of the two events              | written, each payload with its own `Address`                                                                                             | no feature; `nestjs-asyncapi` 2.0.1 does not install with `@nestjs/swagger` 12                 | nvl-t275, nvl-t276           |

## Changes while running

Two processes per side; the suite plays the sender: a fake central application over the HTTP hub
and a fake text server for Leyyo; routes, files and the env file for NestJS (nvl-27, nvl-28,
nvl-29). Details: `workspaces/live/README.md`.

| What changes                                   | Leyyo                                                                                                                                                                | NestJS                                                                                                                                                                          |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Level of two named loggers                     | one signed hub command, both processes, only those loggers, audited before it applies, reverted with `null` (nvl-t282 to nvl-t286)                                   | `Logger.overrideLogger` is the whole process and the called process only (nvl-t287); per context only hand-written, 58 lines (nvl-t288); nestjs-pino: one root level (nvl-t289) |
| An error text and a validation text            | webhook notice of the text server: next answer in `tr` and `en`, on the process that was told (nvl-t290)                                                             | nestjs-i18n `watch: true`: the same on the process whose files changed (nvl-t294)                                                                                               |
| A text that lost its placeholder               | served as it is, no warning (nvl-t292)                                                                                                                               | served as it is, no warning (nvl-t295)                                                                                                                                          |
| A limit of the config                          | `@OnConfigChange` runs; invalid refused, throwing and timed-out listeners rolled back, a `@Sealed` key left `unchanged`; each process reports (nvl-t296 to nvl-t300) | `ConfigService` keeps the value read at start; a restart reads the new one (nvl-t301)                                                                                           |
| The text webhook with `@leyyo/security` loaded | the start stops with `leyyo.security.auth.no-authentication` (nvl-t291)                                                                                              | –                                                                                                                                                                               |

## A unique conflict

A customer whose email exists already, written to a real PostgreSQL; TypeORM is the default row of
NestJS, Prisma a row of its own, each without and with an exception filter. Leyyo runs
`@leyyo/sql` without code for the conflict, with the catch its README tells a service to write,
and with one `pipeline.mapError`. Details: `workspaces/conflict/README.md`.

| Row                                  | Status | Body                                                                                            | Of the database on the wire | Logged at the default level                                                       | Test               |
| ------------------------------------ | ------ | ----------------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------- | ------------------ |
| Leyyo, no code for the conflict      | 409    | `leyyo.sql.SqlDuplicateError`, `params: { database, op, constraint, table, fields: ["email"] }` | constraint, table, columns  | nothing                                                                           | nvl-t302, nvl-t309 |
| Leyyo, the README's catch (38 lines) | 409    | `velo.shop.FieldTakenError`, `params: { entity, field: "email" }`                               | the field                   | nothing                                                                           | nvl-t303           |
| Leyyo, one `pipeline.mapError` (20)  | 409    | the same                                                                                        | the field                   | nothing                                                                           | nvl-t304           |
| NestJS, TypeORM                      | 500    | `{"statusCode":500,"message":"Internal server error"}`                                          | nothing                     | ERROR with the INSERT, its parameters and `Key (email)=(<value>) already exists.` | nvl-t305, nvl-t310 |
| NestJS, TypeORM and a filter (30)    | 409    | `{"statusCode":409,"error":"Conflict","field":"email"}`                                         | the field                   | nothing                                                                           | nvl-t306           |
| NestJS, Prisma                       | 500    | `{"statusCode":500,"message":"Internal server error"}`                                          | nothing                     | ERROR with `P2002`, the constraint and the table; no SQL, no value                | nvl-t307, nvl-t311 |
| NestJS, Prisma and a filter (30)     | 409    | `{"statusCode":409,"error":"Conflict","field":"email"}`                                         | the field                   | nothing                                                                           | nvl-t308           |

Eight inserts of one email at once store one customer on every row: one 201 and seven 409, or
seven 500 in the two NestJS rows without a filter (nvl-t316). An update to a taken email answers
like the insert (nvl-t317). A composite key `(shop, card_no)` comes out of `@leyyo/sql` as the
columns `["shop","card_no"]`, not as the property `cardNo` (nvl-t315). Prisma 7 on its pg adapter
names the constraint only, not its fields (nvl-t311).

## Rate limit on four transports

The same limit, 5 calls in 10 seconds per caller, on HTTP, GraphQL, WebSocket and gRPC of one
application per side. Leyyo: `@leyyo/caller-limit`, `pipeline.use(registry.get(RateLimit))` for
every call (or `@RateLimit` per route). NestJS: `@nestjs/throttler` with the guards its
documentation writes for GraphQL and WebSockets; it names nothing for gRPC. Both count in memory.
Details: `workspaces/rate-limit/README.md`.

| Call 6 on | Leyyo                                                                             | NestJS, a guard per transport                                    | Test     |
| --------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------- |
| HTTP      | 429, `Retry-After`, `RateLimit` and `RateLimit-Policy` on every answer            | 429, `Retry-After`; `X-RateLimit-*` on the allowed answers       | nvl-t322 |
| GraphQL   | HTTP 429, the error's name and `retryAfterSeconds` in `extensions`; **no header** | HTTP 200, `INTERNAL_SERVER_ERROR`; `Retry-After` in the headers  | nvl-t323 |
| WebSocket | an `error` frame with status 429 and `retryAfterSeconds`                          | the `exception` event `Internal server error`                    | nvl-t324 |
| gRPC      | `RESOURCE_EXHAUSTED` with an `ErrorInfo` (`retryAfterSeconds`)                    | **not limited**; the stock guard refuses as `UNKNOWN` (nvl-t338) | nvl-t325 |

| Question                              | Leyyo                                                  | NestJS                                                      | Test                 |
| ------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- | -------------------- |
| One caller across transports          | one budget for every call; per route with `@RateLimit` | a budget per handler                                        | nvl-t327, nvl-t328   |
| Two processes                         | each counts on its own                                 | each counts on its own                                      | nvl-t330             |
| Two callers behind a trusted proxy    | five each on all four transports                       | five each on HTTP and GraphQL; one budget on WebSocket      | nvl-t331 to nvl-t333 |
| Five calls, one more 5.5 s later      | fixed window from call 1: free at 11 s                 | a 10 s block from the refused call: free at 16.5 s          | nvl-t336             |
| `ThrottlerGuard` as `APP_GUARD` alone | –                                                      | every GraphQL call fails with a `TypeError`; gRPC unlimited | nvl-t337             |
| Written for the limit                 | 1 file, 7 lines; 0 per transport                       | 2 files, 64 lines: HTTP 2, GraphQL 22, WebSocket 38, gRPC 0 | –                    |

## A CRUD endpoint, a new field, a renamed field

One `Bike` endpoint written from zero, then `color` added, then `price` renamed to `priceCents`
(nvl-38, nvl-39, nvl-40). Every "does not compile" is `tsc` on a variant with that place
forgotten; every "runs" is that variant started as a process. Details and messages:
`workspaces/crud/README.md`.

| What                                             | Leyyo                                              | NestJS                                        | NestJS, Swagger plugin | Test               |
| ------------------------------------------------ | -------------------------------------------------- | --------------------------------------------- | ---------------------- | ------------------ |
| The endpoint, files and code lines               | 11 files, 198                                      | 8 files, 131                                  | 8 files, 119           | nvl-t347           |
| With document setup and client                   | 15 files, 232                                      | 12 files, 191                                 | 12 files, 179          | nvl-t347           |
| One generate command                             | 10 files, 155 lines; not registered in the entry   | 8 files, 98 lines; module registered          | –                      | nvl-t342           |
| A new field, server lines                        | 4 files, +7 −2                                     | 3 files, +8 −2                                | 3 files, +6 −2         | nvl-t348           |
| Field forgotten in the `POST` body               | does not compile                                   | does not compile                              | –                      | nvl-t349           |
| Field forgotten in the record / entity           | does not compile                                   | runs; the document lacks it                   | –                      | nvl-t349, nvl-t352 |
| Field's decorator forgotten in the body          | create 500, record stored, the list 500 afterwards | 201, stored without the value, nothing logged | –                      | nvl-t351           |
| `@ApiProperty()` forgotten                       | no such place                                      | runs; the document lacks the field            | no such place          | nvl-t352           |
| Unchanged client, contract changed               | does not compile, at each use                      | compiles: its types are its own copy          | –                      | nvl-t353, nvl-t357 |
| Unchanged client at run after the rename, a read | 502, the field in the client's log                 | 200 `"Gravel One: NaN EUR"`                   | –                      | nvl-t358           |
| The same, a price change                         | 502, nothing changed                               | 200 `{}`, nothing changed, nothing logged     | –                      | nvl-t360           |
| Front end, types generated again                 | does not compile                                   | does not compile                              | does not compile       | nvl-t355, nvl-t357 |

## One service using the SDK of another

`workspaces/sdk` (nvl-35): `inventory` publishes a package, `orders` installs it and calls
`inventory` through it; a third service stands between them in one test. Three rows: Leyyo (the
contract and `@Remote`), NestJS as documented (a shared library with a client on `HttpService`)
and the SDK nestia generates (a community package).

|                                                        | Leyyo                                            | NestJS                            | nestia                                    |
| ------------------------------------------------------ | ------------------------------------------------ | --------------------------------- | ----------------------------------------- |
| Written for the first version (nvl-t363)               | 14 files, 171 lines                              | 10 files, 147 lines               | 7 files, 120 lines, and 13 in the caller  |
| "Out of stock" in the `catch` of the caller (nvl-t364) | `OutOfStockError`, `instanceof`, `e.sku`         | `AxiosError`, status and body     | `HttpError`, status and the body as text  |
| The same through a third service (nvl-t365)            | the same class and params                        | a 500                             | the status; the params one level too deep |
| A timeout, an unreachable service (nvl-t369, nvl-t370) | their own classes, 504 and 502                   | `AxiosError`, a 500 to the caller | `DOMException`, `TypeError`, a 500        |
| Correlation id, language, time left sent on (nvl-t371) | yes, without code                                | no                                | no                                        |
| A renamed answer field, old package (nvl-t376)         | a 502, the field in the log                      | a silent 200 without the value    | a 500 that names the field                |
| A renamed answer field, new package (nvl-t375)         | compile error                                    | compile error                     | compile error                             |
| A new error class, old package (nvl-t378)              | `GoneError` with the new error's name and params | `AxiosError` of a 410             | `HttpError` of a 410                      |

The language of the caller reaches the Leyyo `inventory` only when it trusts its callers
(`SERVER_IS_BAGGAGE_TRUSTED=true`, nvl-t367).

## A list endpoint: paging, filters, sort

The 25 customers of the shop as `GET /customers?limit&offset` and `POST /customers/filter` (nvl-41), kept in memory: Leyyo with `PageQuery`, `HttpFilterRequest` and `httpListFilter` of `@leyyo/common-http`; NestJS by hand (query and filter DTOs with class-validator, a check per field type, a filter service); the same as a first version (the pipes of the "Pipes" chapter, any field name); and `nestjs-paginate` on TypeORM over SQLite in memory. The stored customers have two fields that must never be filtered by, `passwordHash` and `internalNote`. The full tables, the messages and the documents are in `workspaces/list/README.md`.

| What                                 | Leyyo                                                                                                           | NestJS, hand-written                                                                 | NestJS, as first written                                | `nestjs-paginate` 16.0.2                                          | Test               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| `limit=1000&offset=-5`               | corrected to 100 and 0; `pagination` says so                                                                    | 400, both bounds named                                                               | 200, the last five customers                            | 1000 becomes 100; `limit=-3` answers all 25 with `totalPages: -8` | nvl-t383           |
| `limit=abc`                          | 422 naming `$.limit`                                                                                            | 400                                                                                  | 200 with the default                                    | 200 with the default                                              | nvl-t384           |
| A filter on `passwordHash`           | 400, as for an unknown field                                                                                    | 400, as for an unknown field                                                         | **200: the customer whose hash starts with the letter** | 200, **all customers** (ignored); 400 with `throwOnInvalidFilter` | nvl-t388, nvl-t389 |
| `points starts "1"`, `points gt "5"` | 400                                                                                                             | 400 (33 lines by hand)                                                               | 200, compared as texts                                  | ignored, or 400 with the option                                   | nvl-t390, nvl-t391 |
| Sort by `passwordHash`               | 400                                                                                                             | 400                                                                                  | 200, sorted by it                                       | 200, the default sort, also with the option                       | nvl-t393           |
| `__proto__` as a field               | 400                                                                                                             | 400                                                                                  | 200, empty                                              | **500** for `filter.__proto__=x`                                  | nvl-t392           |
| The total                            | the matches, also beyond the last page                                                                          | the same                                                                             | the same                                                | the same; a `COUNT` statement per list                            | nvl-t395           |
| OpenAPI, `limit` and `offset`        | ranges; **`required: true`, no default, though the route needs neither**                                        | optional, ranges and defaults, as the route behaves                                  | –                                                       | in prose                                                          | nvl-t398, nvl-t399 |
| OpenAPI, the filter                  | shape typed, 400 and 422 with schemas; **field, operator and direction are any text; its own example is a 400** | enums of fields, operators, directions (written twice: validator and `@ApiProperty`) | –                                                       | a parameter per allowed column                                    | nvl-t400           |
| Code of the list                     | 4 files, 98 lines                                                                                               | 15 files, 337 lines (118 of them filter, sort, page and check)                       | 99 lines of its own                                     | 5 files, 117 lines                                                | nvl-t401           |

## Roles and the current user

`workspaces/roles` (nvl-42) protects the staff routes of the shop by role and reads the current user below the handler without passing `req`. Tokens are HS256, signed in the suite with a key made for the run. Details, messages and code counts: `workspaces/roles/README.md`.

| Scenario                                                                   | Leyyo                                                                                                            | NestJS as documented                                               | NestJS with nestjs-cls   |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------ |
| No token, wrong role, right role, expired, tampered (nvl-t402 to nvl-t405) | 401 / 403 / 200 / 401 / 401; the 401 names the reason (`TokenExpiredError`) and sends `WWW-Authenticate: Bearer` | 401 / 403 / 200 / 401 / 401; one body for every 401, no challenge  | as documented (nvl-t418) |
| An admin token of another issuer and audience, same key (nvl-t406)         | 401                                                                                                              | **200**: `JwtModule.register({ secret })` checks neither           | as documented            |
| A new route with no decorator, rules for the app (nvl-t407)                | 401 without a token, 200 for any signed-in user                                                                  | the same                                                           | the same                 |
| A new route with no decorator, rules per controller (nvl-t408)             | a warning at start; 500 in production, 200 in development                                                        | **200 for everyone**, nothing logged                               | not run                  |
| `@Roles` / `@HasRole` on a route nobody authenticates (nvl-t409)           | does not start (`leyyo.security.auth.no-authentication`)                                                         | **200 for everyone**                                               | not run                  |
| A route both public and with a role (nvl-t410)                             | does not start                                                                                                   | starts; **500 for every caller** (`TypeError ... reading 'roles'`) | the same guard           |
| A typo in a role name (nvl-t411)                                           | **starts; 403 for everyone, no log line**                                                                        | does not compile (`enum Role`, TS2551)                             | the same                 |
| A role on the class, another on a method (nvl-t412)                        | both asked                                                                                                       | the method's replaces the class's                                  | the same                 |
| The user two levels deep, after a timer (nvl-t414, nvl-t415)               | the caller                                                                                                       | the caller                                                         | the caller               |
| The user in an event handler (nvl-t415)                                    | the caller                                                                                                       | **`(no user)`**, no error                                          | the caller               |
| A scheduled job (nvl-t416)                                                 | runs, no user                                                                                                    | **never runs**; one warning at start                               | runs, no user            |
| Instances created by 5 calls (nvl-t417)                                    | 0                                                                                                                | 15                                                                 | 0                        |
| Security code written for the app                                          | 19 lines, 2 files                                                                                                | 89 lines, 7 files                                                  | 121 lines, 10 files      |

## Texts in the caller's language

`OutOfStockError({ sku, available })` and the validation of an order, asked in Turkish, English and German (no texts); every row reads its texts from files. Four rows: Leyyo (`@leyyo/common-i18n`, `@leyyo/caller-language`), Leyyo with `@leyyo/i18n-locale`, NestJS with the texts kept by hand (class-validator's `message`, an exception filter), NestJS with nestjs-i18n. Full tables: [`workspaces/texts`](workspaces/texts/README.md).

| What                                                                     | Leyyo                                                            | Leyyo with i18n-locale          | NestJS, by hand                                              | NestJS with nestjs-i18n                           | Test             |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------ | ------------------------------------------------- | ---------------- |
| the error for `tr`, `en`, `de`, no header, `tr-TR`, `tr;q=0.5, en;q=0.9` | Turkish, English, English, English, Turkish, English             | the same                        | the same                                                     | the same                                          | nvl-t422 to t425 |
| `Content-Language`, `Vary: Accept-Language`                              | both, on errors and successes                                    | both                            | `Content-Language` on errors, as the team's filter writes it | neither                                           | nvl-t426         |
| a stable name beside the message                                         | `name: velo.shop.OutOfStockError` and `params`                   | the same                        | the key the team's filter writes                             | none: `error: "Conflict"`                         | nvl-t432         |
| two invalid fields in Turkish                                            | Turkish, from two lines of `tr.json` for every DTO               | the same                        | Turkish, a `message` per decorator                           | Turkish, an `i18nValidationMessage` per decorator | nvl-t427         |
| built-in messages (missing field, wrong type) in a Turkish answer        | English: `Expected leyyo.core.Integer at $.quantity, got string` | the same                        | English: `quantity must be an integer number`                | the same English                                  | nvl-t428         |
| an error with no Turkish text                                            | English, `Content-Language: en`                                  | English, `Content-Language: tr` | English                                                      | English                                           | nvl-t429         |
| an error with a text in no file                                          | the message of the error class                                   | the same                        | the raw key                                                  | the raw key                                       | nvl-t430         |
| a placeholder nobody fills                                               | `{{expiredOn}}` reaches the caller                               | the same                        | a hole in the sentence                                       | a hole in the sentence                            | nvl-t431         |
| a text that is no error, missing in Turkish                              | no text (`undefined`)                                            | English                         | English                                                      | English                                           | nvl-t436         |
| a German caller asks for texts that are no errors                        | `{"locale":"de"}`, `Content-Language: de`, no text               | English                         | English                                                      | English                                           | nvl-t437         |
| the language two services deep, not passed                               | read from the call; singletons                                   | the same                        | `Scope.REQUEST`: both services made again per request        | `I18nContext.current()`; singletons               | nvl-t433         |
| a plural                                                                 | by the team: `Intl.PluralRules` and a key variation              | the same                        | by the team                                                  | built in                                          | nvl-t434         |
| the log line of the error for a Turkish caller                           | English                                                          | English                         | the key                                                      | Turkish                                           | nvl-t438         |
| code, text files                                                         | 16 files, 220 lines; 2 files                                     | 223 lines; 2 files              | 12 files, 230 lines (86 only for texts); 2 files             | 8 files, 145 lines; 6 files                       |                  |

## Config: a typed value with a default, and a secret added

Nine keys of the shop (`SHOP_*`) given to five rows: `@nestjs/config` without a schema (`ConfigService.get<T>()`), with a Joi `validationSchema`, with the `validate` function and class-validator, with a zod schema in `validate` (the community row), and one `@Config` section of Leyyo. Details: `workspaces/config/README.md`.

| What                                       | no schema                                                                       | Joi                       | class-validator                     | zod                                                                            | Leyyo                                                                                                  | Test               |
| ------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------- | ----------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------ |
| `SHOP_PAGE_SIZE=25`, read as a number      | the string `"25"`; `+ 1` is `"251"`                                             | 25                        | 25                                  | 25                                                                             | 25                                                                                                     | nvl-t442           |
| `SHOP_IS_PREVIEW=false`                    | the string `"false"`, taken as true                                             | `false`                   | `true`                              | `false`                                                                        | `false`                                                                                                | nvl-t443           |
| `SHOP_IS_PREVIEW=maybe`                    | the string                                                                      | the start stops           | `true`                              | the start stops                                                                | the start stops                                                                                        | nvl-t461           |
| the key not set                            | `undefined`; 20 with `get(key, 20)`                                             | 20                        | `undefined`; 20 with `get(key, 20)` | 20                                                                             | 20                                                                                                     | nvl-t444           |
| `SHOP_PAGE_SIZE=` (empty)                  | `""`, the default of the read not used                                          | the start stops           | 0                                   | 0                                                                              | 20, the default                                                                                        | nvl-t445           |
| three required keys missing                | starts, `undefined`, no line                                                    | exit 1, all three named   | exit 1, all three named             | exit 1, all three named                                                        | exit 1, all three named                                                                                | nvl-t446           |
| `SHOP_PORT=abc`                            | "successfully started", on a Unix socket named `abc`                            | exit 1                    | exit 1                              | exit 1                                                                         | exit 1                                                                                                 | nvl-t447           |
| a currency not allowed, a URL that is none | runs with it                                                                    | exit 1, key named         | exit 1, key named                   | exit 1, key named                                                              | exit 1, key named                                                                                      | nvl-t448, nvl-t449 |
| `SHOP_CACHE_TTL_MS=30s`                    | the namespace's `parseInt` hands 30                                             | exit 1                    | exit 1                              | exit 1                                                                         | exit 1; no row has a unit type                                                                         | nvl-t455           |
| a secret that fails its pattern            | runs with it                                                                    | exit 1, value not printed | exit 1, value not printed           | exit 1, value not printed                                                      | exit 1, value not printed                                                                              | nvl-t456           |
| `SHOP_PAGE_SZIE=50` in the environment     | no line                                                                         | no line                   | no line                             | no line                                                                        | starts, warning `leyyo.core.config.unmatched`                                                          | nvl-t459           |
| `get('SHOP_PAGE_SZIE')` at the read        | compiles, `undefined`                                                           | the same                  | the same                            | the same; `ConfigService<Env, true>` and the injected namespace do not compile | `config.get(ShopConfig).pageSzie` does not compile                                                     | nvl-t450, nvl-t451 |
| a value read at import time                | `process.env`: `undefined` for a key of the `.env` file, the application starts | the same                  | the same                            | the same                                                                       | `config.get` stops the process with `leyyo.core.config.not-loaded`                                     | nvl-t452           |
| `.env` with 25, the environment with 40    | 40                                                                              | 40                        | 40                                  | 40                                                                             | 40, the file read by `node --env-file-if-exists`; Leyyo itself reads `config/default.json`, not `.env` | nvl-t453, nvl-t454 |
| a secret added with one step left out      | not in the schema: starts without the key, `undefined`, no line                 | the same                  | the same                            | the same                                                                       | no `@Secret()`: clear in the dump, stays in `process.env`, no line                                     | nvl-t457, nvl-t458 |
| lines for the eight checked keys           | 0, unchecked                                                                    | 15                        | 49                                  | 18                                                                             | 27                                                                                                     | –                  |

- `get<number>()` of `@nestjs/config` is a type parameter and no cast: without a schema the application runs with the strings of the environment, with missing keys and with `SHOP_PORT=abc` (nvl-t442, nvl-t446, nvl-t447).
- The class-validator form of the docs (`enableImplicitConversion`) turns `"false"` and `"maybe"` into `true` (nvl-t443, nvl-t461).
- With Joi or zod the NestJS rows convert, fill defaults and stop a wrong start as Leyyo does; what differs is the read (`get('KEY')` takes any string, nvl-t450), the misspelled key in the environment (nvl-t459) and the secret, which NestJS neither masks nor removes (`workspaces/secrets`).
- Each side has one step of a new secret that nothing checks: the schema on NestJS, `@Secret()` on Leyyo (nvl-t457, nvl-t458).

## Testing: the unit test and the e2e test a team writes

`workspaces/testing` (nvl-48, nvl-49). Each side has its own tests in its own workspace, both on Vitest; the suite runs them as processes, lays a change over a copy of the application and runs the unchanged tests and `tsc --noEmit` there, and starts the built applications. No time is reported. Details: [workspaces/testing/README.md](workspaces/testing/README.md).

| What                                               | NestJS, `useValue` (documented)                                | NestJS, `useMocker`          | Suites (community) | Leyyo, README form                 |
| -------------------------------------------------- | -------------------------------------------------------------- | ---------------------------- | ------------------ | ---------------------------------- |
| Unit test file, lines; lines before the first test | 58; 22                                                         | 65; 28                       | 54; 18             | 58; 17                             |
| Lines per mocked dependency                        | 2                                                              | 2                            | 2                  | 2                                  |
| Method names written in the mocks                  | 4, by hand                                                     | none                         | none               | none                               |
| A dependency that is not mocked                    | the module does not compile; the class and its index are named | a mock answering `undefined` | a mock             | the real one runs, the test passes |
| A method renamed: type check                       | passes                                                         | fails                        | fails              | fails                              |
| A method renamed: the run                          | 1 of 4 fails; one test passes without testing what it says     | 2 of 4 fail                  | 1 of 4 fails       | 2 of 4 fail                        |
| A fourth dependency added                          | 4 of 4 fail, naming the class                                  | 4 pass (a mock)              | 4 pass (a mock)    | 4 pass, the real one runs          |

| What (e2e test of `POST /orders/:id/confirm`, a manager only) | NestJS (documented)                                                                               | Leyyo                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Test file, lines; lines before the first test                 | 59; 15                                                                                            | 51; 18                                           |
| Making a token                                                | 3 lines, the application's `JwtService`                                                           | 8 lines, jose claim by claim                     |
| No token; another role                                        | 401; 403                                                                                          | 401; 403                                         |
| A body without the note                                       | 400 only when the test repeats `useGlobalPipes` of `main.ts`, else 201; the built application 400 | 422, as the built application; nothing to repeat |
| A port is opened                                              | yes, supertest listens on port 0                                                                  | no                                               |
| A handler called without HTTP                                 | skips token, role and validation                                                                  | `call` runs the same checks                      |
| A role without a token                                        | `overrideGuard`                                                                                   | no documented way                                |

## A 500 in production

A checkout fails because the stock server is down: `node:net` rejects with `ECONNREFUSED`, the store wraps it, the service wraps the store's error. What the log has for that request and what its caller gets, with `NODE_ENV=production`. nestjs-pino (as its README sets it up, then with `genReqId` and `redact`) and nestjs-cls with an interceptor and a filter of the application are rows of their own. Details: `workspaces/trace/README.md`.

| What the reader of the 500 needs                                  | NestJS, default                                        | NestJS, `json: true`      | nestjs-pino                                          | nestjs-pino, `genReqId` and `redact` | nestjs-cls and a filter (91 lines) | Leyyo                                                             | Test                                   |
| ----------------------------------------------------------------- | ------------------------------------------------------ | ------------------------- | ---------------------------------------------------- | ------------------------------------ | ---------------------------------- | ----------------------------------------------------------------- | -------------------------------------- |
| the failure in the log                                            | one record of 34 text lines                            | one JSON line             | two JSON lines, level 50 and `request errored` at 30 | the same                             | one JSON line                      | one JSON line                                                     | nvl-t484, nvl-t493, nvl-t495           |
| the three errors of the chain, with their frames                  | yes                                                    | yes, nested, a stack each | messages joined, one stack                           | the same                             | yes, one inspected text            | yes, `causes` and one stack                                       | nvl-t485, nvl-t493, nvl-t496, nvl-t501 |
| `code`, `errno`, `syscall` of the root error                      | yes                                                    | yes                       | no                                                   | no                                   | yes                                | no, its name and message                                          | nvl-t485, nvl-t493, nvl-t496           |
| the params of the errors                                          | both levels                                            | none                      | the outer error's                                    | the outer error's                    | both levels                        | both levels                                                       | nvl-t486, nvl-t493, nvl-t496           |
| the handler                                                       | a frame of the stack                                   | a frame of the stack      | no                                                   | no                                   | yes                                | yes                                                               | nvl-t487, nvl-t494, nvl-t495, nvl-t501 |
| the method, the path, the route template                          | none                                                   | none                      | method and URL with its query                        | method; the URL redacted             | method and template                | method, template, path without its query                          | nvl-t487, nvl-t494, nvl-t495, nvl-t499 |
| the caller's `Correlation-Id` in the line                         | no                                                     | no                        | among the logged headers; `req.id` is a counter      | yes                                  | yes                                | yes                                                               | nvl-t488, nvl-t495, nvl-t499, nvl-t501 |
| an id when the caller sent none                                   | no                                                     | no                        | 1, 2, … per process                                  | a UUID                               | a UUID                             | a UUID                                                            | nvl-t489, nvl-t495, nvl-t499           |
| the id on the service's own line                                  | no                                                     | no                        | the counter                                          | yes                                  | no                                 | yes                                                               | nvl-t482, nvl-t488, nvl-t499, nvl-t501 |
| the id in the answer                                              | no                                                     | no                        | no                                                   | header                               | header and body                    | header and body                                                   | nvl-t488, nvl-t499, nvl-t501           |
| an id of 2,000 characters, or with `"` and `<`                    | –                                                      | –                         | –                                                    | taken as it is                       | taken as it is                     | replaced by a new UUID                                            | nvl-t500, nvl-t501                     |
| the two emails of the request                                     | clear                                                  | not logged (no params)    | clear: URL, query, params, three lines               | `[Redacted]` at four listed paths    | clear, inside a text               | masked (`@Pii`)                                                   | nvl-t486, nvl-t493, nvl-t497, nvl-t499 |
| the failure thrown as an HTTP error of 500 or 503, with its cause | not logged                                             | not logged                | one line at level 30, none at 50                     | the same                             | logged                             | logged at `error` with the chain                                  | nvl-t492, nvl-t494, nvl-t498, nvl-t501 |
| what the caller of that error gets                                | the message the service wrote                          | the same                  | the same                                             | the same                             | `Internal server error`            | `leyyo.core.InternalError`, `Internal error`                      | nvl-t492, nvl-t494, nvl-t498, nvl-t501 |
| the cause forgotten when wrapping                                 | the outer error only                                   | the same                  | the same                                             | the same                             | the same                           | the outer error only                                              | nvl-t491, nvl-t494, nvl-t498, nvl-t501 |
| the body of the 500                                               | `{"statusCode":500,"message":"Internal server error"}` | the same                  | the same                                             | the same                             | and `correlation`                  | `leyyo.core.InternalError` with `correlation`, `time`, `services` | nvl-t483, nvl-t499, nvl-t501           |

- The cause is in the log wherever the error is logged; which request it was is not: the default record and the `json: true` line of NestJS have no method, path, route or id, so two failing checkouts differ only in their time (nvl-t490). Leyyo's one line has the handler, the route, the id and the chain, with nothing written for it.
- An HTTP exception of status 500 or 503 with a `cause`, as the docs wrap a caught error, is answered and not logged by the default filter of NestJS (nvl-t492, nvl-t494); nestjs-pino logs it at `info` (nvl-t498).
- `ConsoleLogger({ json: true })` drops the params of an error: the line says neither which order nor which bike (nvl-t493).
- Code: the application is 161 lines in 9 files on NestJS and 198 in 14 on Leyyo; nestjs-pino is 15 lines to set up and 12 more for `genReqId` and `redact`; the cls row is 91 lines in 4 files; Leyyo writes 2 lines (`@Pii()`).

## Zero to the first endpoint

From an empty folder to an own endpoint answering 200 (nvl-51): `nest new` next to
`npm create @leyyo`, then `GET /bikes` from the generator of each side. Every command runs in a
temporary folder outside the repository, as a real process. `npm create leyyo` itself cannot run
for Leyyo 2.x yet: on npm the name is the 4.1.53 scaffolder of the earlier generation, and the
registry of the `@leyyo` scope serves no other package (`E403` on `figlet`, nvl-t502);
`npm create @leyyo` is the same command and is what was run. Details:
`workspaces/first-endpoint/README.md`.

| What                                                                            | Leyyo                                                                                                                              | NestJS                                                                                                                      | Test                              |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Commands to the first 200 of the new project                                    | 4: `npm create @leyyo velo-shop`, `cd`, `npm install`, `npm run dev`                                                               | 4 and 1 prompt: `npm i -g @nestjs/cli`, `nest new velo-shop`, `cd`, `npm run start:dev` (3 with `npx`; `nest new` installs) | nvl-t503, nvl-t504, nvl-t508      |
| Files written                                                                   | 24 (21 without agent files)                                                                                                        | 63 (17 without the 44 agent skills, `AGENTS.md`, `CLAUDE.md`)                                                               | nvl-t503, nvl-t504                |
| Application code, tests                                                         | 6 files, 46 lines; 1 file, 13 lines                                                                                                | 4 files, 45 lines; 2 files, 42 lines                                                                                        | nvl-t505                          |
| Packages: named, installed, on disk                                             | 5 + 16; 249; 173 MB                                                                                                                | 6 + 16; 387; 170 MB                                                                                                         | nvl-t506                          |
| The first `check` of the new project                                            | `npm run check` fails with `leyyo.cli.gen.open` until `leyyo gen` ran (dev, test or build run it)                                  | every script passes                                                                                                         | nvl-t507, nvl-t515                |
| The generator                                                                   | `leyyo generate resource Bike --no-remote`: 6 files, 147 lines, the entry untouched                                                | `nest generate resource bikes`: 8 files, 92 lines, the module registered, a package added                                   | nvl-t509, nvl-t510                |
| `GET /bikes` right after it                                                     | **404**, and `npm run check` passes                                                                                                | **200** `This action returns all bikes`                                                                                     | nvl-t509, nvl-t510                |
| By hand until `GET /bikes` is 200                                               | 3 lines in 2 files: the import in `main.ts` (then 500, the log names `BikeController.list is not written yet`), the body of `list` | nothing                                                                                                                     | nvl-t511, nvl-t512, nvl-t510      |
| Who may call the new routes                                                     | the built application answers 500 and warns `has neither security nor @Public` until the route says so (2 lines)                   | open to everyone, also `POST` and `DELETE`; nothing logged                                                                  | nvl-t513, nvl-t514                |
| `PORT=abc`                                                                      | the start fails: `PRJ_PORT: Expected leyyo.core.Integer at $.port, got string`                                                     | starts, listening on a socket file named `abc`                                                                              | nvl-t516, nvl-t517                |
| Machine time to `GET /bikes` 200 (indicative, 3 runs, warm cache, busy machine) | 10.1, 9.9, 12.2 s, without the typing                                                                                              | 11.6, 7.3, 7.2 s                                                                                                            | nvl-t519 (recorded, not asserted) |

## The IDE experience: what tsserver finds, renames, completes and underlines

`workspaces/ide` (nvl-53). A real `tsserver` of TypeScript 6.0.3 is started on each application and asked what VS Code and IntelliJ ask it; a rename is written to a copy of the application, built with the application's compiler settings and started as a process. One route (`POST /bikes/:bikeId/reservations`), a service asked for by its class, a price list behind an interface asked for by a token (NestJS: the string `'PRICE_LIST'`; Leyyo: `token<PriceList>(fqn)`), a DTO inside a DTO, one config value, the OpenAPI document. No time is reported. Details: [workspaces/ide/README.md](workspaces/ide/README.md).

| Step                                                     | NestJS                                                                                      | Leyyo                                                                                                                     | Ahead  | Test               |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------ |
| Handler to service method (by class)                     | one hop, the implementation                                                                 | the same                                                                                                                  | equal  | nvl-t522           |
| A method behind a token                                  | the interface; the class with "go to implementation"                                        | the same                                                                                                                  | equal  | nvl-t523           |
| The token itself                                         | `'PRICE_LIST'`: no definition, the provider is not among its references                     | `PRICE_LIST`: its definition and five references with `container.provide`                                                 | Leyyo  | nvl-t524           |
| From an address to its handler                           | the route string is no symbol; the handler's name is                                        | the same                                                                                                                  | equal  | nvl-t525           |
| References of the input DTO, a field, a method           | every use                                                                                   | every use                                                                                                                 | equal  | nvl-t526, nvl-t528 |
| References of a DTO inside another                       | all 5, the decorators among them                                                            | 3; `@Field('velo.shop.Extra[]')` is a string and is not found                                                             | NestJS | nvl-t527           |
| Rename a service method                                  | 2 places; answers as before                                                                 | the same                                                                                                                  | equal  | nvl-t529           |
| Rename a DTO field                                       | every use; the wire name and the OpenAPI document change, the old body is a 400, no warning | the same, a 422                                                                                                           | equal  | nvl-t530           |
| Rename the class of the DTO inside another               | 5 places; answers as before; the OpenAPI schema takes the new name                          | 3 places; the string keeps the old FQN: build and start pass, the first request is a 500, the document says `"items": {}` | NestJS | nvl-t531           |
| Rename a config field                                    | `'shop.currency'` is left behind: the value is empty, no log                                | every use follows; the key of the environment moves with the field, the default is answered, a warning at the start       | mixed  | nvl-t532           |
| Rename the path parameter                                | the string of `@Param` is apart; nothing changes                                            | the `@Path()` field leaves `'/:bikeId'` behind: a warning at the start, the route answers 500                             | NestJS | nvl-t533           |
| Rename the token                                         | "You cannot rename this element."; by hand at one place it compiles and stops the start     | 5 places; answers as before                                                                                               | Leyyo  | nvl-t534           |
| A class under `import type`, named in a decorator        | underlined (TS1361)                                                                         | not underlined; builds, starts, 500 at the first request                                                                  | NestJS | nvl-t535           |
| Completion: keys of an options object                    | completed                                                                                   | completed                                                                                                                 | equal  | nvl-t536           |
| Completion and checks inside a string                    | none                                                                                        | none                                                                                                                      | equal  | nvl-t537           |
| A tsserver plugin                                        | none in the documentation                                                                   | `@leyyo/cli-ts`: config prefix, `@Fqn('…')`, a warning for an FQN off the class name; not the types of `@Field('…')`      | Leyyo  | nvl-t538           |
| A framework decorator on the wrong target, in the editor | underlined in five of six cases                                                             | `@Inject` only                                                                                                            | NestJS | nvl-t539           |
| A dependency that does not fit its token, in the editor  | nothing                                                                                     | TS2322 at the provider, TS1270 at the accessor                                                                            | Leyyo  | nvl-t540           |
| Code of the shop / of its start                          | 93 lines in 8 files / 19 in 2                                                               | 101 in 9 / 36 in 4                                                                                                        | –      | nvl-t541           |

One rule explains every difference: what is written as a value (a class, a constant) is found, renamed and checked by the editor; what is written as a string is not. NestJS writes the token, the config key and the route parameter as strings; Leyyo writes the type of a field, the link of a `@Path()` field to its route and, through the field name, the key of the environment.

## The client leaves mid-request

A quote takes 1.2 seconds: the handler asks a second service (a warehouse process that records whether its request was canceled and whether it finished its work) or counts in 12 steps of 100 ms. The client closes its connection after 100 ms, or the handler has a time limit of 300 ms (nvl-59).

| Case                                                             | Leyyo                                                                                                                                                    | Nest (Express; Fastify the same, nvl-t561)                                                                                                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| where the signal comes from                                      | `ctx.signal` of the handler, nothing to write                                                                                                            | none for a plain route; a hand-written parameter decorator (15 lines)                                                                                                                    |
| client leaves, awaited outgoing call, signal passed on           | canceled at the warehouse (nvl-t542)                                                                                                                     | canceled at the warehouse (nvl-t550)                                                                                                                                                     |
| client leaves, awaited outgoing call, signal forgotten           | the warehouse does all its work for nobody (nvl-t543)                                                                                                    | the same (nvl-t551)                                                                                                                                                                      |
| client leaves, the handler returned the `HttpService` observable | no such form                                                                                                                                             | canceled with nothing written (nvl-t552)                                                                                                                                                 |
| client leaves, step work with / without the signal               | stops (nvl-t544) / all 12 steps (nvl-t545)                                                                                                               | stops (nvl-t553) / all 12 steps (nvl-t554)                                                                                                                                               |
| `POST` with a JSON body                                          | the same signal: 201 for the client that stays (nvl-t546)                                                                                                | a signal on the request's `close` aborts once the body was read: the client that stays gets 500 (nvl-t555); on the response's `close` it works (nvl-t556)                                |
| time limit of 300 ms                                             | `@Timeout(300)`: 504, the call and the steps that got `ctx.signal` stop; a call without it goes on (nvl-t547)                                            | the documentation's `TimeoutInterceptor`: 408 and an awaited call and the steps go on (nvl-t557); a returned observable is canceled, `AbortSignal.any` by hand stops the rest (nvl-t558) |
| the caller's `Request-Timeout: 0.3`                              | the outgoing call is cut at 300 ms without a signal and the warehouse gets the time left; a handler that ignores the signal still answers 200 (nvl-t548) | not read: 200 after the whole work (nvl-t559)                                                                                                                                            |
| logged when the client left                                      | nothing for stopped steps; one `error` line `handler failed` (`HttpClientCanceledError`) for a canceled call (nvl-t549)                                  | `ERROR [ExceptionsHandler]` with an `AbortError`, or the whole axios `CanceledError` (about 550 lines) (nvl-t560)                                                                        |
| the process afterwards                                           | runs and answers (nvl-t549)                                                                                                                              | runs and answers (nvl-t560)                                                                                                                                                              |

Neither framework stops work that did not get the signal. Details: `workspaces/abort/README.md`.

## Idempotency: the same POST twice

Both frameworks have the feature as a package of their own for any route, both below 1.0: `@nestjs/idempotency` 0.0.4 (documented in the chapter "Idempotency keys"; the expectation that NestJS has no such feature is out of date) and `@leyyo/caller-idempotency` 0.1.11 (experimental; not only in payment, whose key goes out to the provider). A third row is the interceptor a team writes by hand (46 lines). The application counts every charge that reached its provider. Every row keeps its keys in the memory of one process, which protects nothing across pods or restarts on either side (nvl-t573).

| Scenario                                    | Leyyo                                                                                                 | NestJS, as documented                                                                              | NestJS, written by hand                                       | Test     |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------- |
| the same POST twice, one key                | one charge; the first answer again (201), `Idempotent-Replayed: true`, the key echoed, `Cache-Status` | one charge; the first answer again, `Idempotent-Replayed: true`                                    | one charge; the first answer again, unmarked                  | nvl-t562 |
| two at once, one key                        | one charge; 409 with `Retry-After: 1`                                                                 | one charge; 409 with `Retry-After: 1`                                                              | one charge; 409                                               | nvl-t563 |
| the same key, another body                  | 422, no charge                                                                                        | 422, no charge                                                                                     | 422, no charge; also 422 for the same fields in another order | nvl-t564 |
| a 500 before the card was charged           | the key is free, the retry charges once                                                               | the same                                                                                           | the same                                                      | nvl-t565 |
| a 500 **after** the card was charged        | **the retry charges again**                                                                           | **the retry charges again** (the chapter names the gap and `storeIf`)                              | **the retry charges again**                                   | nvl-t566 |
| the handler refused with 402                | kept and answered again                                                                               | kept and answered again                                                                            | not kept: the retry runs and charges                          | nvl-t567 |
| a validation error, then the corrected body | 422 not kept; the corrected body runs under the same key                                              | 400 kept; the corrected body is 422 `IDEMPOTENCY_KEY_REUSED`                                       | 400 not kept; the corrected body runs                         | nvl-t568 |
| no key                                      | two charges; `required: true` answers 400                                                             | two charges; `required: true` answers 400                                                          | two charges                                                   | nvl-t569 |
| an empty key; `X-Idempotency-Key`           | 400; read as the key                                                                                  | **no key, the request charges**; no key, charges again                                             | –                                                             | nvl-t570 |
| the key of a charge on `POST /refunds`      | a key per route: the refund is made                                                                   | a key per caller: 422                                                                              | **the stored charge is answered, no refund is made**          | nvl-t571 |
| the lifetime                                | 24 h by default; `CALLER_IDEMPOTENCY_TTL_MS`, no code                                                 | 24 h by default; the `ttl` option                                                                  | no lifetime: still the first result                           | nvl-t572 |
| a restart; a second process                 | the key is unknown, the POST runs again                                                               | the same                                                                                           | the same                                                      | nvl-t573 |
| no store set up                             | starts; the first request with a key is 500, the log names `leyyo.caller.idempotency.no-store`        | the in-memory store is the default                                                                 | –                                                             | nvl-t574 |
| keys in memory, in production               | starts, no warning                                                                                    | **refuses to start** under `NODE_ENV=production`                                                   | –                                                             | nvl-t575 |
| two signed-in users, the same key and body  | each charged, keys per user with no code                                                              | the same with `scope`; **without it the second user gets the first user's receipt**, a `WARN` line | –                                                             | nvl-t576 |

Code for idempotency on three routes: NestJS as documented 6 lines and one package; Leyyo 11 lines, two packages and two test kits for the memory stores; by hand 50 lines. The community package `@node-idempotency/nestjs` 1.0.9 does not install next to NestJS 12 (`ERESOLVE`, peer `@nestjs/common@"^9.0.0 || ^10.3.8 || ^11.0.0"`).

Details: `workspaces/idempotency/README.md`.

## Lazy loading

One application with five feature areas (rentals, billing, reports, notifications, admin), each
with a controller, a service and a package of its own (luxon, stripe, pdfkit, nodemailer,
exceljs), measured after the start and after a first `GET /reports`. Leyyo three ways: eager
controllers, `@Lazy()` controllers mounted from the records of `leyyo gen`, and units taken
through `lazyEntry`; NestJS twice, with eager feature modules and with `LazyModuleLoader` as its
documentation shows. Built output, ES modules as `nest new` 12 generates them, fresh processes,
the modules counted by the same `module.registerHooks` on every side; every row also bundled into
one file with esbuild. Method, code and what was not measured: `workspaces/lazy/README.md`; run it
with `node workspaces/lazy/commands/lazy.cjs`; every run in `workspaces/lazy/results/`.

Results (2026-12-02): Node.js 26.12.1, macOS arm64, Apple M3 Max; `@leyyo/core` 2.0.140,
`@leyyo/server` 2.0.56, `@nestjs/core` 12.6.3 on Express; 20 runs per row, median (min–max).
Like with like, (Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; "equal" where
the min–max ranges overlap. The first 200 is from a repeat of the timings on a quieter machine,
where its verdict changed ("Busy against quiet machine" in `workspaces/lazy/README.md`):

| Measure                | Eager: Leyyo / NestJS            | Eager                    | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy                     |
| ---------------------- | -------------------------------- | ------------------------ | -------------------------------------- | ------------------------ |
| Modules at start       | 1,125 / 1,791                    | +37%                     | 137 / 849                              | +84%                     |
| First 200 of `/ping`   | 282 (260–303) / 334 (304–363) ms | +16% (+0 to +28)         | 136 (124–146) / 195 (180–217) ms       | +30% (+19 to +43)        |
| First `/reports`       | 5.5 (4.9–6.4) / 6.6 (4.9–9.2) ms | equal (+16%, −30 to +47) | 35.3 (32.8–76.7) / 32.3 (28.3–45.7) ms | equal (−9%, −171 to +28) |
| Heap at start          | 32.5 / 34.8 MB                   | +7%                      | 15.8 / 18.6 MB                         | +15%                     |
| Heap after `/reports`  | 32.9 / 35.2 MB                   | +7%                      | 19.9 / 22.6 MB                         | +12%                     |
| RSS at start           | 163 / 163 MB                     | equal (+0%)              | 118 / 120 MB                           | equal (+2%)              |
| Bundled: first 200     | 205 / 220 ms                     | equal (+7%)              | 171 / 181 ms                           | equal (+6%)              |
| Bundled: heap at start | 22.8 / 26.0 MB                   | +12%                     | 16.0 / 19.1 MB                         | +16%                     |
| Bundled: RSS at start  | 158 / 165 MB                     | +4% (+1 to +9)           | 140 / 148 MB                           | equal (+6%)              |

- On a quiet machine Leyyo starts faster beyond the spread on the plain builds (+16% eager, +30%
  lazy, and so spawn to `/reports`); in the first run, with other builds on the machine, every
  time was equal. The first `/reports` stays equal, with NestJS's median lower on the lazy rows
  (27.9 against 32.3 ms), and the bundled rows stay equal. Both lazy rows keep every area package out of the start, and the
  first report adds the same 53 modules and about 4 MB on both.
- Leyyo is lower beyond the spread only in modules and heap, the framework under the areas (see
  `workspaces/footprint`), not the lazy loading. The units row (`lazyEntry`) measures as the
  `@Lazy()` row.
- With `@Lazy()` the lazy wiring is one decorator per controller (95 lines against 90 eager);
  NestJS's lazy row adds a module per area and a four-line load per handler (85 lines against 60
  eager). Total lines are still higher on Leyyo (95 against 85).

### Where it pays (nvl-68, nvl-76)

Twenty areas, each with a real package (the five above and fifteen lighter ones), and four jobs
(every 10 minutes, hourly, daily, weekly), called slowly: a step curve (the areas 1 to 20 in turn),
a simulated week with a compressed clock, and the rare heavy calls (admin with exceljs, reports
with pdfkit, the weekly export) also in a worker per call: Leyyo's `@Isolated()`, NestJS with a
hand-written `worker_threads` worker and with Piscina (NestJS has nothing of its own). Same
method, 20 runs per row; `@leyyo/scheduler` 2.0.42, Piscina 5.3.2. Method, code, every table and
what was not measured: `workspaces/lazy-curve/README.md`; run it with
`node workspaces/lazy-curve/commands/curve.cjs`; every run in `workspaces/lazy-curve/results/`.

| Areas (modules, heap)                         | Start, first 200       | Step 20        | 1 week of the areas | Weekly call (admin) |
| --------------------------------------------- | ---------------------- | -------------- | ------------------- | ------------------- |
| Leyyo, eager controllers                      | 1,911, 43.0 MB, 475 ms | 1,913, 47.1 MB | 1,913, 47.2 MB      | 14.0 ms             |
| NestJS, eager modules                         | 2,577, 46.3 MB, 625 ms | 2,579, 48.6 MB | 2,579, 49.5 MB      | 13.8 ms             |
| Leyyo, `@Lazy()` controllers                  | 137, 15.9 MB, 163 ms   | 1,914, 47.6 MB | 1,488, 42.3 MB      | 282.2 ms            |
| NestJS, `LazyModuleLoader`                    | 864, 19.0 MB, 260 ms   | 2,599, 49.0 MB | 2,173, 43.5 MB      | 268.0 ms            |
| Leyyo, reports and admin `@Isolated()`        | 137, 15.9 MB, 158 ms   | 1,190, 35.7 MB | 764, 30.4 MB        | 343.7 ms            |
| NestJS, reports and admin in `worker_threads` | 865, 19.0 MB, 276 ms   | 1,916, 37.2 MB | 1,490, 31.7 MB      | 354.4 ms            |
| NestJS, reports and admin in Piscina          | 879, 19.3 MB, 246 ms   | 1,930, 37.5 MB | 1,504, 32.1 MB      | 367.0 ms            |

| Like with like, (Nest − Leyyo) / Nest | Eager      | Lazy: `@Lazy()` | Worker: `worker_threads` | Worker: Piscina |
| ------------------------------------- | ---------- | --------------- | ------------------------ | --------------- |
| First 200 (quiet repeat)              | +15%       | +31%            | +31%                     | +31%            |
| Modules / heap at start               | +26% / +7% | +84% / +16%     | +84% / +16%              | +84% / +17%     |
| Modules / heap at step 20             | +26% / +3% | +26% / +3%      | +38% / +4%               | +38% / +5%      |
| Start plus the 20 first calls (quiet) | equal      | equal           | equal                    | +9%             |
| Modules / heap after a week           | +26% / +5% | +32% / +3%      | +49% / +4%               | +49% / +5%      |
| RSS at every point                    | equal      | equal           | equal                    | equal           |
| The weekly call                       | equal      | equal           | equal                    | equal           |

The jobs: at start the lazy job rows (`@Lazy()`, `scheduler.lazy`, `lazyEntry`) hold 179–183
modules and 16.6–16.8 MB against 871 and 20.0 MB on `@Cron` with `LazyModuleLoader` (+79%,
+16 to +17%), the plain rows 1,164 and 32.5 MB against 1,811 and 35.4 MB (+36%, +8%); after the
week the lazy rows hold what the plain ones hold on both sides (1,167 and 1,817 modules). The
first runs are equal on every pair but two: the synchronous payouts job, 0.0 ms on NestJS against
2.1 ms on Leyyo (eager rows, quiet; 2.4 ms busy), and, in the quiet repeat, reminders on `scheduler.lazy` (13.9
against 16.1 ms). The quiet repeat also puts the start of the lazy and worker job rows +28% on
Leyyo, and the sum of the twenty first calls of the eager areas −69% (42.4 against 71.5 ms, NestJS
ahead); details in "Busy against quiet machine" of `workspaces/lazy-curve/README.md`.

- Lazy loading pays for code a process never or seldom calls, the same on both sides; once
  every area is called the lazy rows hold what the eager ones hold (nvl-t69, nvl-t81, nvl-t71).
- Loaded code is never unloaded on the main thread, on either side (nvl-t69, nvl-t81, nvl-t71). A worker per heavy call
  (`@Isolated()`, `worker_threads`, Piscina) keeps ExcelJS and PDFKit off the main thread on both:
  its modules and heap after the call are those before it (764 against 1,488 modules after the
  week on Leyyo). On Linux an isolated admin call adds to the process's RSS 26–42 MB after the first call and
  27–49 MB after five (medians of 10, glibc and musl, 512 MB and 1 GB; on macOS 30–50 MB, 179 MB
  after five admin calls on Leyyo, 174 and 176 MB on NestJS's workers), and it comes back once the
  process is idle: 10–30 s after the last call
  on Linux, about 60 s on macOS ("RSS on Linux" in `workspaces/lazy-curve/README.md`). Each call pays the worker: about 170 ms
  for admin on Leyyo and 194 ms on NestJS, equal by the ranges.
- `@Isolated()` is one decorator and an `isolated.entry` at the caller, or `@Lazy() @Isolated()`
  on a job (13 lines); NestJS's hand-written worker takes a runner, a worker file and the caller
  (35 lines for the job), Piscina a task file and a pool with `minThreads: 0` (19 lines).

## Where NestJS is ahead or equal

- **C1**, a body that is no object: NestJS refused it from the start; Leyyo read it as `{}` until
  `@leyyo/server` 2.0.37. Since 2.0.37 both refuse it (samples-t8).
- **A9**, unknown fields: `whitelist: true` drops them as Leyyo's strip mode does; Leyyo only adds
  refusing them per DTO (samples-t6, samples-t7).
- **A26**, a failing in-process event handler: `@nestjs/cqrs` 12 catches and logs it, and the other
  handlers run, as `@leyyo/app-events` does (samples-t21).
- **A28**, graceful shutdown: both drain well. NestJS with `enableShutdownHooks()` ends at Node's
  keep-alive timeout (about 5 s after the signal); Leyyo closes the kept-alive connection with the
  answer and exits 0 about 2 s after it. Until the fix of server-370 Leyyo waited for that
  connection its whole drain time and exited 1 (samples-t19).
- **A27**, a field rule under a public root: a NestJS guard per field (with `fieldResolverEnhancers`)
  lets the staff read the note through any root. Leyyo's `@CanView` hid it from the staff too under
  a public root, whose operation does not run the app's security, until graphql-210 (2026-11-26):
  `ReadCaller` of `@leyyo/security` now reads the caller of a public call that sends credentials,
  so both give the staff the note, and Leyyo with no error for anyone (nvl-t3, nvl-t4).
- **Lazy loading** (2026-12-02, nvl-9, nvl-88): on a quiet machine the start is lower on Leyyo
  beyond the spread (plain builds); everything else is equal by the overlap rule, bundled starts
  too. The first `/reports` has a lower median on NestJS's lazy row (27.9 against 32.3 ms quiet;
  bundled 16.6 against 19.3 ms) and so has the bundled eager one (5.0 against 5.5 ms);
  RSS is equal on the plain builds (nvl-t10 to nvl-t12, nvl-t79, nvl-t80, `workspaces/lazy`).
- **Where lazy loading pays** (2026-12-02, nvl-68, nvl-76, nvl-88): on a quiet machine the start
  is lower on Leyyo beyond the spread on every pair but the eager jobs; the twenty first calls,
  the weekly call, the heavy calls and the first job runs are equal, with lower NestJS medians for
  the sum of the first calls of the lazy rows, every first run of the lazy jobs and the first
  heavy call on the main thread. NestJS is ahead beyond the spread in four places: the sum of the
  twenty first calls on the eager rows (42.4 against 71.5 ms, −69%, quiet), the first reminders run on
  `scheduler.lazy` (13.9 against 16.1 ms, −16%, quiet), the first run of the synchronous payouts
  job on the eager rows (0.0 against 2.1 ms quiet, 2.4 ms busy) and the RSS after a day of the areas on the unit row
  (161 against 181 MB, −12%). RSS is equal almost everywhere; with a worker per call it comes back on both sides once the
  process is idle (10–30 s on Linux), and 60 s after the calls Leyyo's isolated row is lower than
  NestJS's workers on seven of eight Linux pairs (+3% to +11%, partly its 2–3 MB lower start; equal
  on glibc 512 MB against `worker_threads`); the workers cost the same per call (nvl-t69 to nvl-t74, nvl-t81 to nvl-t87,
  `workspaces/lazy-curve`).
- **Cycles 1 to 3**, services or files that need each other (nvl-36): equal as first written, both
  stop at the import with the same `ReferenceError` of Node.js and neither framework adds a word
  (nvl-t89, nvl-t93, nvl-t95). NestJS is ahead after a move: the fix its documentation gives is on
  both sides and holds when the other file loads first, while one `lazyRef`, the smallest Leyyo
  fix, breaks again (nvl-t91). Built as CommonJS NestJS starts and reports the cycle itself
  (nvl-t92, nvl-t97, nvl-t98); Leyyo has no such build (`workspaces/cycles`).
- **Cycles 5**, a cycle only the container can find: NestJS fails the start; Leyyo starts and
  answers 500 from the first request, because a service is created on first use (nvl-t100). Marked
  `eager`, Leyyo fails the start too (nvl-t101).
- **Cycles 6**, async factories that need each other: both fail the start with a message of
  their own (nvl-t103).
- **Mistakes 1**, a provider nobody registered (nvl-37): equal. Both fail the start and name the
  class, the dependency, why and a fix, and neither names a file; NestJS adds the module to look
  in, Leyyo a key of the error (nvl-t106).
- **Mistakes 2**, a decorator on the wrong target: NestJS is ahead. `@Get` on a class does not
  compile there (`TS1238`, with the file and the line); on Leyyo it compiles and stops at the
  import, and the `where` of the error is a helper line of the emitted file (nvl-t107).
- **Mistakes 3**, two sources on one input: Leyyo's conflict message names the field without its
  class since `@leyyo/core` 2.0.160 (`id`; `velo.shop.NewReview.id` before); the class is only in
  the file of `where` (nvl-t108).
- **Mistakes 4**, a field of the input with no decorator: the outcome is equal, both drop the
  value and answer 201; Leyyo only adds a warning, with a key since
  `@leyyo/core` 2.0.160 (nvl-t110).
- **Mistakes 6**, the environment: equal on when and where, all rows fail the start and name the
  key. Joi says most plainly what is wrong; no row shows the value or has a key of the error; only
  Leyyo adds a fix, which since `@leyyo/core` 2.0.160 no longer offers a default the field has
  not (nvl-t113, nvl-t114).
- **Mistakes 7**, a secret in a log call: with its paths listed in `redact`, nestjs-pino masks the
  field as Leyyo does; a secret written into the text stays clear on every row (nvl-t115,
  nvl-t116).
- **Mistakes 9**, a circular answer: equal for the client, a plain 500 on both. NestJS is ahead in
  the log: it passes on Node.js's message with the path of the circle, while Leyyo with a typed
  `@Output` reports a type mismatch 21 levels deep with no word of a circle (nvl-t118); with
  `@RawOutput()` Leyyo names the circle and, since `@leyyo/core` 2.0.160, its path (nvl-t119).
- **Mistakes, five at once** (nvl-25): NestJS reports three of the five in the first start and
  runs at the third; Leyyo reports one in the first and runs at the fourth. Both report all wrong
  environment keys in one start, and neither gathers mistakes of different kinds (nvl-t123,
  nvl-t124).

- **Hostile input, the naive handler** (nvl-61): equal. A customer who sends `role`, a field of
  the update DTO, becomes admin on both, and neither logs a word (nvl-t206).
- **Hostile input, a field added later**: NestJS with CASL is ahead. Its ability lists what a
  customer may update, so a new `creditCents` is refused until somebody allows it; a Leyyo field
  without a rule is open, and so is the field under NestJS's handler check and second DTO
  (nvl-t214, nvl-t215).
- **Hostile input, a field outside the DTO**: `whitelist: true` equals Leyyo's default, both drop
  it (nvl-t208).
- **Hostile input, the body limit** (nvl-63): equal in behaviour, exact to the byte on both
  (nvl-t216); NestJS's default (100 KB) is ten times tighter than Leyyo's (1 MiB), so the array
  is stopped by both in about 3 ms (nvl-t218) and **100,000 keys only by NestJS**: 413 in 2.0 ms
  against Leyyo's 422 after 67.5 ms with its event loop blocked (nvl-t221).
- **Hostile input, survival**: equal. No process of either side stopped in any cell
  (nvl-t218 to nvl-t221).
- **Rules**, the result: with the mixin written right, validation, output and errors are the same
  for three entities on both sides (nvl-t125 to nvl-t128); the mixin is 70 lines in one file
  against 79 in two, and an entity 26 to 30 lines against 29 to 33.
- **Rules**, a second base: equal. A mixin stacked on the CRUD mixin and a stacked Leyyo rule
  both serve `GET /bikes/count`; NestJS was ahead up to `@leyyo/server` 2.0.68, whose router
  handed the request to `/bikes/:id` (nvl-t138).
- **Rules**, the route list: NestJS logs every route of a mixin at start; Leyyo logs a count, and
  its build manifest lists a controller on a rule with no route (nvl-t135).
- **Rules**, a partial body: equal. `PartialType` with `whitelist` gives a handler only the
  fields sent, and so does a Leyyo DTO class since `@leyyo/core` 2.0.160 (every declared field,
  the missing ones as `undefined`, up to 2.0.159) (nvl-t136).
- **Rules**, the document of `PATCH`: `@nestjs/swagger` lists its `id` parameter; `@leyyo/doc-openapi`
  has neither the parameter nor the body of an input typed by a type expression (nvl-t137).
- **Rules**, the community row: `@dataui/crud` 5.3.4 runs on NestJS 12 (nvl-t133).
- **Contract** (nvl-15): nestia writes the least (6 files, 105 lines, no client code; Leyyo 13 files, 147 lines; nvl-t147) and stops an unchanged client at compile time on a renamed or newly required field exactly as Leyyo does (nvl-t152, nvl-t154).
- **Contract** (nvl-18): no row checks the client against the server at start (nvl-t159), and none sees a new error class at compile time (nvl-t156).
- **Contract**: after a renamed answer field nestia's 500 names the field to the caller; Leyyo's 502 keeps it for the log (nvl-t153).
- **Contract**: the Leyyo sources need a disable of `@typescript-eslint/no-unsafe-class-instance-assignment` to pass plain objects where the contract names DTO classes; the NestJS rows lint as written.
- **Decorators of the team** (nvl-17): defining them takes 21 lines on NestJS and 38 on Leyyo (nvl-t179).
  A team decorator typed as `MethodDecorator` fails at compile on a class; Leyyo's declared targets
  fail at import, and the compile error takes a hand-written type there too (nvl-t170, nvl-t171).
  A declared conflict on a class with no class decorator is found by both: by the check written
  inside the NestJS decorator and, since `@leyyo/core` 2.0.160, by Leyyo (nvl-t174). Leyyo's
  messages for two conflicting decorators and for a decorator used twice name the method without
  its class; the team's own messages on NestJS name both (nvl-t172, nvl-t173, nvl-t175, nvl-t176). An argument given to an alias that fixed it is the same
  TS2554 on both (nvl-t177). Neither side lists a decorated method of a plain class that has no
  class decorator (nvl-t169).
- **Generic page** (nvl-19, `workspaces/types`): with the documented mixin factory NestJS validates every item and drops undeclared keys as Leyyo does (nvl-t186, nvl-t188), and a named class per item type gives the right OpenAPI schemas without the `allOf` recipe (nvl-t192).
- **Coercion** (`workspaces/types`): class-validator and typia refuse `"yes"` for a boolean and `"22"` for an integer in a JSON body; Leyyo casts both (nvl-t200).
- **`null` for an optional boolean** (`workspaces/types`): none fails. NestJS answers 201 with `null`, typia 400, and Leyyo 201 with the handler's default since `@leyyo/core` 2.0.160 (500 up to 2.0.159) (nvl-t201).
- **typia / nestia** (`workspaces/types`): equal to Leyyo on item validation, the cut of the answer, the interface as a DTO and the OpenAPI document, with fewer lines and no generated file; its cost is a second compiler, `ttsc` on TypeScript 7 (nvl-t186, nvl-t189, nvl-t195, nvl-t196, nvl-t198).
- **Interfaces** (nvl-20, `workspaces/types`): Leyyo's row needs `leyyo gen`, a committed `types.json` and an `@Fqn` on the controller; the NestJS class row needs no build step (nvl-t202).
- **Secrets, a value inside a text** (nvl-21, nvl-30): no row masks a personal value or a secret written into a log
  line or into the message of an error (nvl-t225, nvl-t237).
- **Secrets, a plain row**: nestjs-pino with the three field names in `redact` masks the `taxNo` of
  a row that is no DTO; Leyyo writes it in clear until `LOG_PII_KEYS` names the key (nvl-t224,
  nvl-t230).
- **Secrets, the caller's own value**: NestJS answers a 409 with the email as it was sent; Leyyo
  masks it in the answer too (nvl-t226).
- **Secrets, outside the logger**: equal. An uncaught error is printed by Node.js with its params
  in clear on both sides (nvl-t239), `JSON.stringify` of the config prints both secrets
  (nvl-t235), the operating system lists both for the process (nvl-t241), and a failed start
  prints no value on either side (nvl-t238).
- **Secrets, code**: the NestJS applications are shorter (148 against 209 lines, 134 against 178).
- **Tenant in a cache key** (nvl-22, `workspaces/tenancy`): equal and equally unsafe. A cached method written without the tenant step answers south with north's price list on Leyyo's `@Cacheable`, on NestJS's `CacheInterceptor` and under a MikroORM filter (nvl-t249, nvl-t251, nvl-t252).
- **A MikroORM filter** (`workspaces/tenancy`): equals Leyyo's isolation for reads added later and for a job without a tenant, which it refuses by name (nvl-t247, nvl-t258); it does not cover inserts (nvl-t255).
- **A forged tenant in a DTO** (`workspaces/tenancy`): both drop it; Leyyo logs a warning, NestJS's `whitelist` is silent (nvl-t253, nvl-t254).
- **Types** (`workspaces/tenancy`): MikroORM refuses `tenant: string | undefined` in a condition at compile time, so the team decides what a missing tenant is before the code runs; Leyyo decides at run time (403).
- **Store** (`workspaces/tenancy`): the NestJS rows ran on SQLite in the process; the Leyyo row on the memory store of `@leyyo/entity/testing`, since no Leyyo entity store runs without a server.
- **API documents** (nvl-26, `workspaces/api-docs`): both sides notice two classes of one name only when the document is first built (nvl-t265, nvl-t272). NestJS's fix is one line shorter per class, and with it the body is a named schema, while Leyyo writes bodies in place (nvl-t271, nvl-t262). NestJS still serves a document where Leyyo without `@Fqn` answers 500 with `Internal error` (nvl-t272), and it needs no broker attached to start (nvl-t275).
- **API documents, Leyyo's clash message**: the OpenAPI message names `"Address.Response"`, which is in no source and no document, and no route or file (nvl-t272).
- **Changes while running, texts** (nvl-28, `workspaces/live`): nestjs-i18n needs one option (`watch: true`) and no server; Leyyo needs a text server, a client, a webhook route and a secret (nvl-t290, nvl-t294). Neither side checks a changed text against its placeholders; an unfilled one is rendered empty by nestjs-i18n and raw (`{{orderNo}}`) by Leyyo (nvl-t292, nvl-t295). Both keep the old texts when a change cannot be read, with one error line, and a text change reached one process on both sides in what was measured (nvl-t290, nvl-t294).
- **Changes while running, code** (`workspaces/live`): the NestJS application is shorter (182 against 289 lines); it has no path for levels per logger on every process or for a config change with rollback, and none was built.
- **A unique conflict, the default answer leaks nothing.** The default 500 of NestJS names no
  constraint, table or column (nvl-t305, nvl-t307); the default 409 of Leyyo sends the constraint,
  the table, the columns and the connection name to the caller (nvl-t302).
- **A unique conflict, handled: equal.** A filter of 30 lines gives 409 with the field on TypeORM
  and on Prisma, for the insert, the second column, the composite key, the race and the update
  (nvl-t306, nvl-t308, nvl-t313 to nvl-t317); Leyyo needs 20 lines (a mapper) or 38 (the README's
  catch), and its `FieldTakenError` is the application's own class.
- **A unique conflict, the operator: NestJS logs it.** An unhandled conflict is an ERROR line in
  NestJS; Leyyo writes nothing for a 409 at its default level (nvl-t309). With TypeORM that line
  holds the email and the phone of the request (nvl-t310).
- **A unique conflict, less code:** 106 lines (TypeORM) and 99 (Prisma) against 125, since the ORM
  writes the statements.
- **Rate limit** (`workspaces/rate-limit`): on GraphQL the throttler sends `X-RateLimit-*` and
  `Retry-After`, Leyyo sends no header there (nvl-t323). Equal on HTTP (nvl-t322), on a client's
  own `X-Forwarded-For` (nvl-t334), per forwarded address on HTTP and GraphQL (nvl-t331), on
  counting per process in memory (nvl-t330), on two WebSocket connections of one address
  (nvl-t329), on the end of the window (nvl-t335) and on logging nothing for a refusal (nvl-t326).
- **CRUD, code size.** The endpoint is 131 lines on NestJS against 198 on Leyyo, 191 against 232
  with the document setup and the client; 179 with the Swagger plugin (nvl-t347).
- **CRUD, generator.** `nest g resource` registers its module and leaves routes that answer;
  `leyyo g resource` leaves the entry point as it was (nvl-t342), and its endpoint needed four more
  steps by hand before it answered (done outside the suite). It also writes `PATCH` with
  `PartialType`; Leyyo's writes `PUT`.
- **CRUD, places of a field.** One declaration fewer on NestJS: the entity is the answer and the
  stored class (nvl-t348). A field forgotten in the `POST` body stops both at compile time
  (nvl-t349); the front end with generated types behaves the same on both (nvl-t355, nvl-t357).
- **CRUD, a forgotten field decorator.** NestJS loses the value and goes on; Leyyo answers 500,
  has stored the record, and fails the list of all bikes from then on (nvl-t351).
- **CRUD, a rename and a stale client.** The NestJS desk's count still answers; the Leyyo desk
  answers 502 on every read, with the missing field only in its log (nvl-t358).
- **A service-to-service SDK, less code: both NestJS rows.** The shared library is 10 files and 147 lines, nestia 7 files and 120 lines with 13 in the caller, Leyyo 14 files and 171 lines; with the shared library the caller only registers a module (nvl-t363).
- **A service-to-service SDK, equal at compile time: all three.** A renamed answer field stops the unchanged caller on every row once the new package is installed, the shared library included (nvl-t375); an added field passes (nvl-t373) and none sees a new error class (nvl-t377).
- **A service-to-service SDK, equal on a 5xx and at start: all three.** No cause on the wire, the cause in the callee's log (nvl-t368); no caller checks its package against the service, and each starts without it (nvl-t370).
- **A renamed answer field at run time: nestia tells the caller more.** Its 500 names the field; Leyyo's 502 keeps it for the log (nvl-t376).
- **The language between two Leyyo services needs a key.** It is sent, and ignored until the callee sets `SERVER_IS_BAGGAGE_TRUSTED=true` (nvl-t367).
- **List, the result.** The hand-written NestJS list finds the same customers for the same filters and refuses the same fields, operators, values and sorts as Leyyo (nvl-t387 to nvl-t394); it costs 337 lines against 98 (nvl-t401).
- **List, the message of a refused field.** NestJS's `where.0.name must be one of the following values: givenName, address.city, ...` names what is allowed; Leyyo answers `"message": "Bad Request"` with `params: { field, value }` (nvl-t388).
- **List, the document.** The NestJS document has `limit` and `offset` optional with their defaults and the filter's fields, operators and directions as enums; the Leyyo document marks both parameters required, has the filter's names as any text and generates an example the route refuses (nvl-t398 to nvl-t400).
- **List, one error form.** Every refusal of the NestJS row is a 400; Leyyo answers 422 with `$.where[0].op` for the shape and 400 with `where.0.op` for the filter (nvl-t391).
- **List, a window outside the range.** NestJS refuses it with a 400 that names the bound, Leyyo corrects it and reports what it used: two designs, neither silent (nvl-t383).
- **List, the community row.** `nestjs-paginate` 16.0.2 runs on NestJS 12 and gives paging, sort, search, filters with an allow-list per column and operator, page links and their document from one config (117 lines), and runs the filter in the database, which `httpListFilter` (an array filter) does not; by default it ignores a filter it does not allow and answers the whole list (nvl-t388, nvl-t389).
- **Roles: a typo in a role name is a compile error on NestJS as documented** (`enum Role` of the authorization chapter); `@HasRole('admn')` of Leyyo starts and refuses everyone without a log line (nvl-t411).
- **Roles: the plain cases are equal**: no token 401, a wrong role 403, the right role 200, an expired or tampered token 401 (nvl-t402 to nvl-t405); a new route under app-wide rules is closed without a token and open to every signed-in user on both (nvl-t407); neither logs a refused call (nvl-t413).
- **Roles: `nestjs-cls` equals Leyyo for the current user** two levels deep, after a timer, in an event handler and in a job, with no instance per request (nvl-t414 to nvl-t417).
- **Roles: NestJS warns at start about the job it cannot register** on a request-scoped provider (nvl-t416), and `getAllAndOverride` lets a method replace the role of its class where Leyyo only adds rules (nvl-t412): a different default, not a defect.
- **Texts** (`workspaces/texts`): every `Accept-Language` of the table (`tr`, `en`, `de`, none, `tr-TR`, weighted) answers the same text on the four rows (nvl-t422 to t425); the hand-written row gets it from `request.acceptsLanguages` of Express.
- **Texts**: nestjs-i18n falls back to English for a text that is no error and for a German caller; plain Leyyo answers no text and `Content-Language: de`, and needs `@leyyo/i18n-locale` with `allowed` for the same (nvl-t436, nvl-t437).
- **Texts**: nestjs-i18n has plural forms; Leyyo has none, the team picks a key variation with `Intl.PluralRules` (nvl-t434).
- **Texts**: the nestjs-i18n application is the shortest: 8 files and 145 lines against 16 and 220 on Leyyo.
- **Texts**: nobody ships Turkish for built-in validation messages; every row mixes English into a Turkish answer until the team writes the text (nvl-t428). Missing texts and unfilled placeholders pass without a log line on every row (nvl-t429 to t431). Numbers and dates are formatted with `Intl` in the team's code on every row (nvl-t435).
- **Config values with Joi or zod**: a number, a boolean and a default are equal to Leyyo's (nvl-t442 to nvl-t444); keys missing or wrong stop the start with exit code 1, all named at once, no value printed, on Joi, class-validator and zod as on Leyyo (nvl-t446 to nvl-t449, nvl-t455, nvl-t456).
- **Config messages**: Joi's are plainer ("is required", "must be one of [EUR, TRY]") than Leyyo's "Expected leyyo.core.PlainText at $.supplierUrl, got undefined" (nvl-t446, nvl-t448). Only Leyyo adds a fix per key; since `@leyyo/core` 2.0.160 it no longer offers a default a required key does not have (nvl-t446).
- **An empty config value**: Joi refuses it at the start; Leyyo takes the default without a line (nvl-t445).
- **The `.env` file**: `ConfigModule` reads it; Leyyo leaves it to `node --env-file-if-exists`, and without the flag stops on keys that are in the file while its message names ".env" (nvl-t453, nvl-t454). The environment wins over the file on both (nvl-t453).
- **A misspelled key at the read, with the typed forms of the NestJS docs** (`ConfigService<Env, true>`, the injected namespace): a compile error as on Leyyo (nvl-t451).
- **A value read at import time with the key in the environment**: NestJS answers it, Leyyo refuses `config.get` at import (nvl-t452).
- **A unit of a duration or a size**: equal, neither side has a type for it (nvl-t455).
- **Config lines**: the Joi schema (15 lines) and the zod schema (18) are shorter than the Leyyo section (27); every NestJS application of the topic is shorter than the Leyyo one (93 to 142 lines against 150).
- **Testing, a dependency that is not mocked** (nvl-t464): the documented NestJS unit test does not start and names the class and its index (`Nest can't resolve dependencies of the OrderService (OrderRepository, ?, Clock)...`); the Leyyo test of the README form runs the real one and passes.
- **Testing, a fourth dependency** (nvl-t467): every documented NestJS test fails with the name of the new class until its mock is added; the Leyyo tests pass with the real `StockClient` running. With `classes: [OrderService]` Leyyo answers `No provider for StockClient`, at the first use.
- **Testing, making a token** (nvl-t470): three lines against eight; the NestJS test asks the application's `JwtService`, the Leyyo test signs with jose and repeats the issuer, the audience, the expiry and `typ: at+jwt`.
- **Testing, a role without a token** (nvl-t473): `overrideGuard` is documented on NestJS; Leyyo documents no way.
- **Testing, the runner's config** (nvl-t462): 7 lines with `unplugin-swc` against 25 lines of an esbuild plugin written out.
- **Testing, equal**: two lines per mocked dependency (nvl-t462), 401 and 403 (nvl-t471), a wrong key and an expired token (nvl-t472), one provider replaced in the e2e test (nvl-t477), a mock's answers staying for the next test (nvl-t469), the application of a file keeping its state (nvl-t475), the e2e tests passing unchanged after both changes (nvl-t476).
- **A 500 in production, the chain** (`workspaces/trace`): equal. The default logger and `json: true` of NestJS print every level of the cause chain with its stack (nvl-t485, nvl-t493).
- **The fields of the root error**: NestJS's default logger and `json: true` print `code: 'ECONNREFUSED'`, `errno`, `syscall`, `address` and `port`; Leyyo keeps the name and the message of an error that is not its own (nvl-t485, nvl-t493).
- **A 503 meant for the caller**: `ServiceUnavailableException('Checkout is paused: …')` reaches the caller with its message; Leyyo answers status 503 as `leyyo.core.InternalError`, `Internal error` (nvl-t492).
- **What the caller of a 500 gets**: equal, nothing of the failure; NestJS's body is two fields, Leyyo's also names the service (`services`) (nvl-t483).
- **The cause forgotten when wrapping**: equal, lost on both sides without a warning (nvl-t491).
- **No email in the line without marking a field**: `json: true` logs no params of an error, so no email either (nvl-t493).
- **The request in the line**: nestjs-pino logs the method, the URL, the query, the headers and the caller's address with every line of a request (nvl-t495).
- **Lines of the application**: NestJS writes fewer (161 against 198, `workspaces/trace`).
- **Zero to the first endpoint, the generated endpoint: NestJS is ahead.** `nest generate resource bikes` registers the module and `GET /bikes` answers 200 with nothing written by hand (nvl-t510). `leyyo generate resource Bike` leaves `main.ts` as it was: the route is a 404 that no check reports (nvl-t509), then a 500 until the body is written (nvl-t511); three lines by hand and two restarts (nvl-t512).
- **Zero to the first endpoint, the first check: NestJS is ahead.** Every script of the NestJS project passes straight after `nest new`; the first `npm run check` of the Leyyo project fails with `leyyo.cli.gen.open` until the generated type records are written (nvl-t507).
- **Zero to the first endpoint, steps: NestJS by one.** `nest new` installs the packages; `npm create @leyyo` leaves `npm install` as a step (nvl-t503, nvl-t504).
- **Zero to the first endpoint, size and waiting: equal.** 173 MB against 170 MB on disk, 46 against 45 lines of application code, about ten seconds of machine time on both sides (nvl-t505, nvl-t506, nvl-t519); NestJS writes three times the test code, with an e2e test.
- **A resource registered nowhere: equal when it happens.** Both answer 404 and pass their checks (nvl-t509, nvl-t518); NestJS needs `--skip-import` to get there, on Leyyo it is the generator's default.
- **IDE, plain TypeScript, equal** (`workspaces/ide`): from a handler to its service in one hop (nvl-t522), through an interface (nvl-t523), from a name to its handler (nvl-t525), the uses of a DTO, a field and a method (nvl-t526, nvl-t528), the rename of a method (nvl-t529) and of a DTO field with the same silent change of the wire name (nvl-t530), the keys of options objects (nvl-t536), strings neither completed nor checked (nvl-t537).
- **IDE: a DTO inside another is a class in NestJS's decorators**: every use is found (nvl-t527) and follows a rename, after which the application answers as before (nvl-t531); Leyyo's `@Field('velo.shop.Extra[]')` is not found and does not follow: the application builds, starts and answers 500 on the first request, and its OpenAPI document says `"items": {}`.
- **IDE: `import type` of a class a decorator needs** is underlined on NestJS (TS1361); on Leyyo the string needs no value and the 500 comes at the first request (nvl-t535).
- **IDE: the path parameter of NestJS is not linked to a field name**, so a rename cannot break the route (nvl-t533); Leyyo's renamed `@Path()` field closes the route, with a warning at the start.
- **IDE: a framework decorator on the wrong target** is underlined in five of six cases on NestJS, for `@Inject` only on Leyyo (nvl-t539; the build and the run are nvl-t107).
- **The client leaves mid-request** (`workspaces/abort`): an outgoing call that the handler returns as the `HttpService` observable is canceled with nothing written, when the client leaves (nvl-t552) and when the `TimeoutInterceptor` fires (nvl-t558); Leyyo's client is canceled only when the handler passes `ctx.signal` on or the caller sent `Request-Timeout` (nvl-t543, nvl-t547). Passed on by hand, both stop the same outgoing call and the same step work (nvl-t542, nvl-t550, nvl-t544, nvl-t553), both run on the same way when the signal is forgotten, both processes stay up, and both log a client that left as an error when a call was canceled. Fastify gave the same results as Express (nvl-t561).
- **Idempotency** (`workspaces/idempotency`): NestJS has it as a documented package, `@nestjs/idempotency`, and is equal on the retry itself: one charge for the same POST twice and for two at once, 409 with `Retry-After`, 422 for another body, a 500 frees the key, a 4xx of the handler is kept, `required` (nvl-t562 to nvl-t567, nvl-t569). It is ahead on the setup: 6 lines and one package against 11 lines, two packages and two test kits; its in-memory store is the default, it names the store at the start and refuses to start on it in production, where Leyyo finds a missing store at the first request with a key and says nothing about a memory store in production (nvl-t574, nvl-t575). Its chapter documents the failure after the side effect and has `storeIf` for it; the default is a second charge on both (nvl-t566).

## Test ids

The scenarios keep the ids they had in leyyo/samples-mono, where they started as the sample
05.1 nest-pitfalls; numbers never change. New scenarios take `nvl-t` ids from the counter of the
key `nvl` (`node commands/next-id.cjs nvl N --kind t` in leyyo/common-mono).

| Ids                        | Workspace                                               |
| -------------------------- | ------------------------------------------------------- |
| samples-t1 to samples-t8   | `workspaces/validation`                                 |
| samples-t9 to samples-t12  | `workspaces/output-routes`                              |
| samples-t13                | `workspaces/di`                                         |
| samples-t14                | `workspaces/websocket`                                  |
| samples-t15 to samples-t17 | `workspaces/messaging`                                  |
| samples-t18                | `workspaces/cron`                                       |
| samples-t19                | `workspaces/shutdown`                                   |
| samples-t20                | `workspaces/interceptor`                                |
| samples-t21                | `workspaces/cqrs`                                       |
| nvl-t1 to nvl-t5           | `workspaces/graphql`                                    |
| nvl-t10 to nvl-t12         | `workspaces/lazy`                                       |
| nvl-t69 to nvl-t74         | `workspaces/lazy-curve`                                 |
| nvl-t79, nvl-t80           | `workspaces/lazy`                                       |
| nvl-t81 to nvl-t87         | `workspaces/lazy-curve`                                 |
| nvl-t89 to nvl-t104        | `workspaces/cycles`                                     |
| nvl-t105 to nvl-t124       | `workspaces/mistakes`                                   |
| nvl-t125 to nvl-t138       | `workspaces/rules`                                      |
| nvl-t145 to nvl-t160       | `workspaces/contract`                                   |
| nvl-t165 to nvl-t181       | `workspaces/decorators`                                 |
| nvl-t185 to nvl-t203       | `workspaces/types`                                      |
| nvl-t206 to nvl-t221       | `workspaces/input`                                      |
| nvl-t222 to nvl-t241       | `workspaces/secrets`                                    |
| nvl-t242 to nvl-t261       | `workspaces/tenancy`                                    |
| nvl-t262 to nvl-t276       | `workspaces/api-docs`                                   |
| nvl-t282 to nvl-t301       | `workspaces/live`                                       |
| nvl-t302 to nvl-t318       | `workspaces/conflict`                                   |
| nvl-t322 to nvl-t338       | `workspaces/rate-limit`                                 |
| nvl-t342 to nvl-t361       | `workspaces/crud`                                       |
| nvl-t362 to nvl-t379       | `workspaces/sdk`                                        |
| nvl-t382 to nvl-t401       | `workspaces/list`                                       |
| nvl-t402 to nvl-t418       | `workspaces/roles`                                      |
| nvl-t422 to nvl-t438       | `workspaces/texts`                                      |
| nvl-t442 to nvl-t461       | `workspaces/config`                                     |
| nvl-t462 to nvl-t477       | `workspaces/testing`                                    |
| nvl-t482 to nvl-t501       | `workspaces/trace`                                      |
| nvl-t502 to nvl-t519       | `workspaces/first-endpoint` (nvl-t520, nvl-t521 unused) |
| nvl-t522 to nvl-t541       | `workspaces/ide`                                        |
| nvl-t542 to nvl-t561       | `workspaces/abort`                                      |
| nvl-t562 to nvl-t576       | `workspaces/idempotency`                                |

## Continuous integration

`.github/workflows/scenarios.yml` runs every topic against the newest NestJS 12.x (`npm update`
inside the ranges, so a fix in NestJS turns its row red), with Kafka and PostgreSQL as service
containers. It is started by hand only (`workflow_dispatch`) for now: the `@leyyo` packages come
from a private registry that GitHub's runners cannot reach. Once a reachable registry serves them,
set the variable `LEYYO_REGISTRY_URL` and the secret `LEYYO_REGISTRY_TOKEN` and turn on the
weekly schedule and the push trigger written in the workflow.

## A result looks wrong?

Open an issue with the scenario's id and what you expected. If NestJS or Leyyo is set up in a way
its documentation does not recommend, or a pitfall is shown in a way a normal team would not hit,
that is a bug of this repository, and the test changes.

## Commands

```sh
npm install      # the @leyyo packages come from the registry of @leyyo:registry
npm test         # every topic's scenarios
npm run check    # x:type, lint, format, knip, test
npm run fix      # format and lint fixes
```
