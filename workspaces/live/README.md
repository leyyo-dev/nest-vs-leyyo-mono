# Changes while running

Three things an operator changes in a running Velo web shop without starting it again: the level
of two named loggers, the text of an error and of a validation message, and a limit of the config.
Each is written on Leyyo and on NestJS 12, built with its own compiler settings and started from
`dist/` as **two processes per side** ("two pods"); the suite plays the sender and asserts what
both processes then do (nvl-27, nvl-28, nvl-29).

```sh
npm test -w @leyyo/nest-vs-leyyo-live
```

It needs no container, no broker and no real config or text server: the suite is the sender. For
Leyyo it is a fake central application that speaks the HTTP form of the hub
(`test/hook-server.ts`) and a fake text server (`test/text-server.ts`); for NestJS it is whatever
the row has: a route of the team, a file on the disk, the env file.

Tested (2026-12-11): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common` 12.6.3
on Express, `@nestjs/config` 12.1.1 (nvl-t1097: 12.1.2 with `@nestjs/core` 12.7.6, 2026-12-25), nestjs-i18n 10.8.5, class-validator 0.15.1, nestjs-pino 5.3.2
on pino 10.4.0 and pino-http 11.0.0; `@leyyo/core` 2.0.195, `@leyyo/app-hub` 2.0.23,
`@leyyo/app-config` 2.0.22, `@leyyo/log-levels` 2.0.16, `@leyyo/http` 2.0.52 on
`@leyyo/http-fetch` 2.0.27, `@leyyo/i18n-client` 2.0.19, `@leyyo/i18n-http` 2.0.14,
`@leyyo/i18n-webhook` 2.0.18, `@leyyo/webhook-receiver` 0.1.10, `@leyyo/webhook-signature` 0.1.13,
`@leyyo/caller-language` 2.0.14, `@leyyo/server` 2.0.96 on `@leyyo/server-node` 2.0.27.

## How each side is reached

| Part       | Leyyo: packages and delivery form                                                                                                                                                                                                                                                                                                                                                                                                        | NestJS                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Log levels | `@leyyo/log-levels` (`logLevels.install()`) and `@leyyo/app-hub` (`hubAreas.logger(logLevels)`), opted in with `HUB_LOGGER_CAN_SET_LEVELS=true`. The hub runs over HTTP: `hub.use(httpHookTransport(client, { pollMs, instance }))` of `@leyyo/http`, so each process polls `GET /leyyo/hooks/logger.set-levels?mode=broadcast` of the central application. Commands are signed with Ed25519.                                            | `Logger.overrideLogger(levels)` behind a route the team writes; a hand-written `ConsoleLogger` subclass; nestjs-pino's `PinoLogger.root.level` |
| Texts      | `@leyyo/i18n-client` with `@leyyo/i18n-http` (the process reads its catalogs from the text server at its start, `isLive: true`) and `@leyyo/i18n-webhook` (`textWebhookApi`): the text server posts a signed notice (Standard Webhooks) to `POST /leyyo/i18n/changes` of one process, which names the catalogs; the process reads them again. The webhook keeps no ids of the notices and needs no store. The hub has no area for texts. | nestjs-i18n with `loaderOptions.watch: true`: it reads the files of a folder again when one changes. There is no push path                     |
| Config     | `@leyyo/app-config` and `@leyyo/app-hub` (`hubAreas.config(configChanges, settingsChanges)`), opted in with `HUB_CONFIG_CAN_CHANGE=true`, over the same HTTP hub: the command comes on `config.change`, each process answers on `config.results` and declares its keys on `config.declared`                                                                                                                                              | `@nestjs/config`: `ConfigModule.forRoot({ envFilePath })` reads the file when the module is made                                               |

A process of the Leyyo application is one more poller of the hub, so a command reaches every
process with no list of pods on the sender's side. A NestJS route reaches the process that
answers the call; behind a load balancer that is one of them.

## Part A: log levels (nvl-27)

`GET /logs/:run` writes one `debug`, `info`, `warn` and `error` line through each of the loggers
`velo.billing`, `velo.reports` and `velo.orders`; the suite reads what each process printed. The
change asked for: `velo.billing` to `warn`, `velo.reports` to `silent`.

| Row                                            | Only the two loggers change       | Both processes                  | Audited                                                                                             | Reverted                                   | Test             |
| ---------------------------------------------- | --------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------- |
| Leyyo, hub command                             | yes; `velo.orders` keeps all four | yes, one command                | yes, two `warn` lines per process, before it applies: `leyyo.audit.hub` and `leyyo.audit.LogLevels` | yes: the same command with `null` per name | nvl-t282 to t284 |
| NestJS, `Logger.overrideLogger` behind a route | no: every context of the process  | no: the process that was called | no: nothing is written                                                                              | by a second call with the full list        | nvl-t287         |
| NestJS, hand-written logger per context        | yes                               | no: the process that was called | only what the team writes; nothing here                                                             | yes: a second call per context             | nvl-t288         |
| NestJS with nestjs-pino                        | no: one level for every context   | no: the process that was called | no                                                                                                  | by a second call                           | nvl-t289         |

What else the Leyyo rows showed:

- The audit lines carry the whole change. Each process writes
  `{"level":"warn","logger":"leyyo.audit.hub","message":"log levels change from the hub","fields":{"kind":"a change","version":1,"levels":{...},"reason":"too much noise"}}`
  and one `leyyo.audit.LogLevels` line (`"message":"log levels changed"`, `"source":"ota","actor":"hub"`), both before the first line at the new level (nvl-t283).
  They go to the process's own log; the central application gets no report for a level change, as
  it does for a config change.
- A command that sets `*` to `silent` hides neither the audit loggers nor the next change
  (nvl-t283); `*` is the general level, so a logger with a level of its own (`velo.billing` at
  `warn`) keeps it.
- A command without the signature is dropped on both processes with
  `"message":"a hub message without a valid signature is dropped"` and the reason `unsigned`; no
  level changes (nvl-t285).
- A process that starts later asks `logger.levels` at its start and has the levels with no new
  command (nvl-t286). Since `@leyyo/core` 2.0.166 it asks before its server listens: the audit
  line `"kind":"the state at start"` and the `leyyo.audit.LogLevels` line come before
  `http server listening`, so no request meets the levels of before. On 2.0.159 it asked after
  that line, and the suite had to wait for the audit line before its first request.

NestJS: `Logger.overrideLogger` and `app.useLogger` set the levels of the whole process. NestJS
12 has no documented path to change the level of one context while running; the hand-written row
is the smallest honest form of it: a `ConsoleLogger` subclass that keeps a table per context and
asks it before every `debug`, `log`, `warn` and `error` line, and a controller that fills the table. Reaching
every pod, signing the call and writing an audit line are not part of it and were not built: a
team would add a broker subscription or a call per pod address, a guard, and a log line.
nestjs-pino's README gives `PinoLogger.root.level = 'x'` as its runtime path; it is the root level,
not one per context.

## Part B: texts (nvl-28)

`PATCH /orders/o-7` answers 409 with the text of the locked order; a body with `quantity: 0`
answers the validation text. Both are asked with `Accept-Language: tr` and `en`.

| Row                                      | New text in the next answer, per language     | Both processes                                                                | Validated before it is used                                                                             | Test                 |
| ---------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------- |
| Leyyo, webhook notice of the text server | yes, error and validation text, `tr` and `en` | no: the process that got the notice; the other keeps the old texts until told | the signature (401) and the shape of the notice (422) are; the texts are checked only for being strings | nvl-t290, t292, t293 |
| NestJS with nestjs-i18n, file watch      | yes, error and validation text, `tr` and `en` | no: the process whose files changed                                           | only that the file is JSON                                                                              | nvl-t294, t295       |
| Leyyo, file watch (`texts.watch()`)      | yes, error and validation text, `tr` and `en` | no: the process whose files changed                                           | only that the file is JSON                                                                              | nvl-t1141            |

The todo expected a text that lost its placeholder to be refused. Neither side does it:

| What is pushed                                                   | Leyyo (nvl-t292)                                                                                                                                                                                                                            | nestjs-i18n (nvl-t295)                                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tr` text without its `{{orderId}}`                              | served as it is: `Bu sipariş kilitli`; no log line                                                                                                                                                                                          | served as it is: `Bu sipariş kilitli`; no log line                                                                                                 |
| `en` text with a placeholder nobody fills (`orderNo`)            | served raw: `This order is locked {{orderNo}}`; no log line                                                                                                                                                                                 | served empty: `This order is locked `; no log line                                                                                                 |
| a value that cannot be used (a number / a file that is not JSON) | the whole load is refused, the old texts stay: `remote texts could not be loaded again`, `text server velo.shop.texts: velo.shop.error.OrderLockedError is not a text` (`leyyo.i18n.invalid-file`); the sender of the notice still gets 204 | ignored, the old texts stay: `ERROR [I18nAbstractLoader] Error while parsing i18n translations. Ignoring this change.`; the next good file applies |

Findings on the Leyyo side:

- The webhook needs nothing more than its route and its secret (nvl-t290): since
  `@leyyo/i18n-webhook` 2.0.18 `textWebhookApi` keeps no ids of the notices it handled
  (`ids: false` by default), so it needs no store and no stated reason, and the processes of this
  topic start as `staging` with no database and no `leyyo.webhook.receiver.memory*` line. A notice
  repeated with the same `webhook-id` runs again, which is harmless: it only clears caches and the
  texts are read again. `ids: 'main'` turns the deduplication back on, with the store rules of
  `@leyyo/webhook-receiver` (a store shared by the pods, or a stated reason for memory outside
  `development` and `test`). Short history: on `@leyyo/webhook-receiver` 0.1.9 with
  `@leyyo/i18n-webhook` 2.0.17 the ids were kept by default and the start was refused in `staging`
  (`leyyo.webhook.receiver.memory-refused`) without a database or
  `WEBHOOK_RECEIVER_MEMORY_REASON`; fixed in `@leyyo/i18n-webhook` 2.0.18.
- Fixed since `@leyyo/security` 2.0.49 (nvl-t291 asserts the start now): up to 2.0.48, with
  `@leyyo/security` loaded (one `@Public()` route is enough), the application that mounts
  `textWebhookApi` as the README of `@leyyo/i18n-webhook` shows did not start:
  `"message":"application start failed"`, `"code":"leyyo.security.auth.no-authentication"`,
  `"message":"TextChangeController checks the caller but does not authenticate the caller"`,
  `"rule":"leyyo.webhook.receiver.VerifyWebhook"`. The application of this topic therefore loads
  no `@leyyo/security` and its processes run with `SERVER_SHOULD_CLOSE_UNSECURED_ROUTES=false`.
- A notice reaches the process that received it. The READMEs give broker topics (`textHub`) as
  the way to reach every process; that needs a broker and is under "Not measured".
- The answer to the notice is 204 before the texts are read again, so a text server cannot learn
  from it that the load was refused (nvl-t292).
- Since `@leyyo/common-i18n` 2.0.60 an error told in another language than the call's is warned
  about once per text and language (`a text is missing in the language of the call`, logger
  `leyyo.common-i18n.Texts`, with `root`, `key`, `language` and a `fix`). The 422 of the quantity
  check is a `ValidationError` of `@leyyo/core`, whose text only `en` had, so a Turkish caller got
  the message of the error class, with a warning (`"hint":"The message of the error class is
shown."`). The Turkish file of this topic now has the
  text too (`Girdi geçerli değil`), and nvl-t292 still finds no line of `leyyo.common-i18n.Texts`
  for the placeholders.

## Part C: config (nvl-29)

`GET /limits` answers the values of `velo.shop.limits` in the process and every call its
listeners got. The key `maxItems` has a rule (1 to 100), the listener of `maxWeightKg` throws, the
listener of `maxParcels` does not end, `region` is `@Sealed()`.

| What is pushed on Leyyo                | Value after it, both processes | Listener                              | Each process reports on `config.results`                                              | Test     |
| -------------------------------------- | ------------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------- | -------- |
| `maxItems: 20`                         | 20                             | ran: `maxItems 10 -> 20`              | `applied`; audited before it applies                                                  | nvl-t296 |
| `maxItems: 500`                        | stays 10                       | did not run                           | `refused`: `Change of velo.shop.limits was refused: invalid value`                    | nvl-t297 |
| `maxWeightKg: 40`, the listener throws | back to 30                     | ran and threw                         | `rolled-back`: `Change of velo.shop.limits was rolled back: a listener failed`        | nvl-t298 |
| `maxParcels: 5`, the listener hangs    | back to 3                      | ran; stopped waiting for after 400 ms | `rolled-back`, the same message; the next change of the section applies               | nvl-t299 |
| `region: 'us'`, a sealed key           | stays `eu`                     | none                                  | `unchanged`; the key is declared `isSealed: true, isOpen: false` on `config.declared` | nvl-t300 |

| Row                                                                                         | Value after the change                                                                                                               | Test      |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| NestJS as documented (scores): `ConfigService#set` behind a route, a listener on `changes$` | 20 on the process that was called, its listener heard `LIMITS_MAX_ITEMS 10 -> 20`; the other process keeps 10; `500` is set as it is | nvl-t1097 |
| NestJS, first written: the env file rewritten                                               | `ConfigService` keeps 10; a process started again has 20                                                                             | nvl-t301  |

Notes on the Leyyo rows:

- The report of the timed-out listener says `a listener failed`, as for the one that threw; only
  the log of the process names it: `"message":"change listener timed out"` with `timeoutMs: 400`
  (`CONFIG_CHANGES_HANDLER_TIMEOUT_MS`) (nvl-t299).
- A sealed key is not answered `refused`: the command is dropped and the outcome is `unchanged`
  (nvl-t300), as the README of `@leyyo/app-config` says. The sender can know it beforehand from
  `config.declared`.
- The `pod` field of a report is the host name of the machine, the same for two processes on one
  machine; the suite tells the processes apart by giving each its own base path on the fake
  central application.

NestJS: the first row rewrote the env file and read `ConfigService`, which answers from what
`ConfigModule.forRoot` read when the module was made. That is not the runtime path `@nestjs/config`
12.1.2 documents: `ConfigService#set` changes a value of the running process and `changes$`
delivers `{ path, oldValue, newValue }` to its listeners (`config.service.d.ts:42-46, 109-114`,
`config.service.js:122-145`). The scoring row uses it, behind a route of the team
(`nest/src/limits/config-changes.controller.ts`, 24 lines), as part A does for
`Logger.overrideLogger`. With it **the value does change while running and the listener runs**,
so "NestJS keeps the value of the start" is no longer the result. What is still Leyyo's, on the
receiving side (nvl-t296 to t300 against nvl-t1097): the change reaches every process with one
command (NestJS: the process the route reached), the key's rule is checked (NestJS set `500`),
a listener that throws or hangs rolls the value back, a sealed key is refused, the command is
signed and audited, and each process reports its outcome. On NestJS each of these is the team's
to write; none was built here.

## Code written

Lines without blanks and comments. Both applications share the same probe routes (`/logs/:run`,
`/limits`, `PATCH /orders/:orderId`); the table counts what the changes while running need.

| Row                                   | Leyyo                                                                                                                                                      | NestJS                                                                                                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| The hub transport (parts A and C)     | 1 file, 19 lines (`hub/hub-setup.service.ts`), 2 fields of `PrjConfig`                                                                                     | –                                                                                                                              |
| A: levels                             | 2 lines of `main.ts` (`logLevels.install()`, `hubAreas.logger(logLevels)`), 2 env values                                                                   | global: 1 file, 9 lines. Per context, hand-written: 4 files, 58 lines. nestjs-pino: 3 files, 25 lines. All reach one process   |
| B: texts                              | 3 files, 44 lines (`texts/`), 2 env values; the texts live on the text server (with `TEXTS_WATCH_FILES`: the files, read again by `texts.watch()`, 1 line) | 9 lines of `shop.module.ts`, 2 lines of `start.ts`, 1 option on the DTO's rule; 4 JSON files                                   |
| C: config                             | 1 line of `main.ts`, 1 env value; the section 18 lines, the service with its three listeners 33 lines (`limits.service.ts`)                                | `ConfigService#set` behind a route and one `changes$` listener: 1 file, 24 lines (`config-changes.controller.ts`); one process |
| The whole application                 | 20 files, 287 lines, 2 JSON files                                                                                                                          | 17 files, 206 lines over three entry points, 4 JSON files                                                                      |
| The sender (suite, not an app's code) | `hook-server.ts` 118 lines, `text-server.ts` 78 lines                                                                                                      | none: the tests call the routes and write the files                                                                            |

## Where NestJS is ahead or equal

- **Texts from files: equal** (nvl-t294, nvl-t1141; 2026-12-26). nestjs-i18n with `watch: true`
  changes texts while running with one option and no server; Leyyo does the same with one line,
  `texts.watch()` of `@leyyo/common-i18n` (the sample switches to it with `TEXTS_WATCH_FILES`, 6
  lines with the switch). Both change the process whose files changed, error and validation
  texts in both languages, in under a second; where the texts are files shipped to every pod (a
  mounted ConfigMap), the watch reaches every pod with nothing more. Up to 2026-12-26 only the text
  server's webhook was measured on Leyyo, which takes a text server, a client, a webhook route
  and a secret (nothing more since `@leyyo/i18n-webhook` 2.0.18, nvl-t290).
- **Placeholders: equal.** Neither side checks a changed text against its placeholders (nvl-t292,
  nvl-t295). An unfilled placeholder is rendered empty by nestjs-i18n and raw (`{{orderNo}}`) by
  Leyyo; the caller sees less noise on NestJS.
- **A broken change: equal.** Both keep the old texts and write one error line.
- **Texts on every process: equal in what was measured.** Both rows changed the process that was
  reached (nvl-t290, nvl-t294).
- **The security finding is Leyyo's alone** (nvl-t291): the NestJS application has nothing like
  it.
- **A config value changes while running on NestJS too**, with `ConfigService#set` and
  `changes$` (nvl-t1097): equal for one process; the difference is what happens around the change
  (part C).
- **Fewer lines for the application as a whole**, since it has no hub to attach: 206 against 287,
  1.39 times. On the same work, without the 19 lines of the hub transport that carry a change to
  every process (the NestJS rows reach the one that was called), 206 against 268.
- NestJS has no row where a level per logger, a fan-out to every process, an audit line, a signed
  command or a config change with rollback comes with the framework or the packages measured.

## Lint and the README idiom

A handler whose return type is a DTO class and that returns an object literal, as the Leyyo
READMEs write it, fails the repository's lint:
`@typescript-eslint/no-unsafe-class-instance-assignment` ("This object literal is used where an
instance of class `OrderDto` is expected"). The handlers of this application return interfaces.

## Left as it is, on purpose

- **An unfilled placeholder of an error's text shows as `{{orderNo}}`** (the user's rule of
  2026-12-24, common-t2114): a sentence with a hole that is visible is found and fixed, one that
  reads `Order  was cancelled` is not. A text given params drops a param without a value since
  `@leyyo/common-i18n` 2.0.62.
- **The hub transport carries a change to every process of the service** (19 lines): a level or
  a config value changed through one process holds on all of them. The NestJS rows change the
  process that was called; without the transport the sample is 268 lines against 206.

## Not measured

- A real config server, text server or central application; `@leyyo/app-config-client`.
- The hub or the text notices over a broker (`textHub`, the broker topics), which is how the
  READMEs reach every process with a text change.
- The rotation of the Ed25519 key, the gate that asks for a key in production, settings changes
  (`settingsChanges`).
- On NestJS: any hand-written fan-out, audit, signature, rule check or rollback around
  `ConfigService#set`; `@nestjs/config` with a custom loader.
- Timings.
