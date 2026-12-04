# An e-mail after sign-up

What it takes to send a welcome e-mail after `POST /customers` on NestJS 12 and on Leyyo (nvl-47):
the body from a template, the texts in the customer's language (English, Turkish, one Turkish text
missing, a German customer), the mail queued on PostgreSQL, sent by a worker, tried again when the
SMTP server fails and given up after a limit. Each application is built with its own compiler
settings and started from `dist/` as a process of its own; the suite asserts what reached the SMTP
server, what the process answered and what it wrote to its log.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... \
  SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-signup-email
```

It needs a PostgreSQL (the container `ly-postgres` of the leyyo catalog); without
`SQL_POSTGRES_HOST` every test is skipped. The suite creates the table `signup_email_customers` and,
per scenario and row, a schema `signup_email_<run>_<n>_<row>` for the queue or the outbox, and drops
them at its end; it touches nothing else of the database. No credential is in the repository.
Leyyo's outbox table, `leyyo_queue_outbox`, is written without a schema; the suite starts every
Leyyo process with `PGOPTIONS=-c search_path=<its schema>,public` (read by pg), so each row of each
scenario has the table in its own schema, and it waits until the relay has created the table
before it signs a customer up (finding 11).

No mail leaves the machine: the SMTP server is `suite/test/fake-smtp.ts`, a process of the suite on
`node:net` that keeps the messages it took and can be told to answer the next ones with `451`
(after DATA), with `550` (on RCPT), to take the message and drop the connection, or to stop
answering.

Tested (2026-12-04, macOS): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16 (`postgres:16-alpine`),
pg 8.23.1; `@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/outbox` 0.1.4,
`@nestjs/mail` 0.0.2, `@nestjs/i18n` 0.0.3, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
class-validator 0.14.4 (see "Installing"); `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on
`@leyyo/server-node` 2.0.22, `@leyyo/queue` 2.0.67 with `@leyyo/queue-pgboss` 2.0.41 (pg-boss
12.40.1), `@leyyo/email` 0.1.24 with `@leyyo/email-smtp` 0.1.19 (nodemailer 10.6.1),
`@leyyo/template` 2.0.17 with `@leyyo/template-mustache` 2.0.14 (mustache 4.2.0),
`@leyyo/common-i18n` 2.0.55, `@leyyo/i18n-locale` 2.0.18, `@leyyo/sql` 2.0.37 with
`@leyyo/sql-postgres` 2.0.31.

## The rows

| Row                          | Entry                      | What it is                                                                                                                                                                                                                                                                       |
| ---------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                        | `leyyo/src/main.ts`        | `@leyyo/queue` on pg-boss with its outbox (`.outbox({ sql: 'main' })`, the job added with `{ tx }` in the transaction of the customer, since `@leyyo/queue` 2.0.67), `@leyyo/email` over SMTP, a Mustache template with `{{#t}}` texts, as the READMEs of the packages give them |
| Leyyo with i18n-locale       | `leyyo/src/locale.main.ts` | the same application plus `locales.configure({ allowed: ['en', 'tr'] }); locales.attach();` of `@leyyo/i18n-locale` (three more lines)                                                                                                                                           |
| Leyyo, language set directly | `leyyo/src/set.main.ts`    | the row above with a worker that calls `callLanguage.set(data.language)` instead of asking `languagePolicy.negotiate` first; only nvl-t616 runs it                                                                                                                               |
| Leyyo, job added directly    | `leyyo/src/direct.main.ts` | the Leyyo row as it was measured up to `@leyyo/queue` 2.0.66, the "before" of the outbox: no `.outbox(...)`, the controller writes the customer and then adds the job; only nvl-t617 runs it                                                                                     |
| NestJS                       | `nest/src/main.ts`         | the documented stack: `@nestjs/outbox` on PostgreSQL (through `@nestjs/typeorm`), `@nestjs/mail` with its `SmtpTransport` and `FileTemplateEngine`, `@nestjs/i18n`                                                                                                               |

The NestJS documentation of version 12 has its own chapters for this scenario (Application > Mail,
Application > Internationalization, Reliability > Transactional outbox), and the outbox runs on
PostgreSQL. So the documented row is measured, on the same database as Leyyo. The community row the
todo line asks for (`@nestjs-modules/mailer` with a pg-boss worker written by hand) was not built;
see "Not measured".

Both sides try a mail four times in the suite. On Leyyo that is the default (`QUEUE_PGBOSS_RETRIES`
3, one second apart). On NestJS the application sets `retry: { attempts: 4, backoff: { delay: '1s',
maxDelay: '1s' } }`; its default is 20 attempts, from one second doubling to five minutes.

## Sign-up and the mail

|                                                                    | Leyyo                                                             | Leyyo with i18n-locale                         | NestJS                                                                 |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| `POST /customers` while the SMTP server does not answer (nvl-t602) | 201, customer saved                                               | 201, customer saved                            | 201, customer saved                                                    |
| English customer (nvl-t603)                                        | subject `Welcome to Velo, Zofia`, HTML only                       | the same                                       | the same subject and HTML, plus a `text/plain` part made from the HTML |
| Turkish customer (nvl-t604)                                        | `Velo'ya hoş geldin, Zofia`, `Merhaba Zofia!`                     | the same                                       | the same                                                               |
| a text the Turkish file lacks (nvl-t605)                           | mails `<p>footer</p>`, the key; nothing logged                    | mails the English `Ride safe.`; nothing logged | mails the English `Ride safe.`; logs a warning                         |
| German customer, no texts (nvl-t606)                               | mails `<h1>greeting</h1><p>body</p><p>footer</p>`; nothing logged | the English mail; nothing logged               | the English mail; nothing logged                                       |
| `<b>Zofia</b>` as the name (nvl-t607)                              | escaped in the body, as it is in the subject                      | the same                                       | the same                                                               |
| a body whose `email` is no address (nvl-t614)                      | 422 `leyyo.core.ValidationError`, nothing saved or queued         | the same                                       | 400 `email must be an email`, nothing saved or queued                  |
| a line in the log for a sent mail (nvl-t603)                       | none                                                              | none                                           | none                                                                   |

The warning of NestJS for the missing text (nvl-t605):

```text
WARN [I18nService] Missing translation "mail.footer" for locale "tr"; using "en"
```

Plain Leyyo has no fallback language: `{{#t}}velo.shop.WelcomeMail:footer{{/t}}` renders the key's
last part when the language has no text, and the customer reads `footer`. With `@leyyo/i18n-locale`
attached the English text is used, but the log does not say that a Turkish text is missing. The
subject of the plain Leyyo row for the German customer is English only because the worker itself
writes `texts.find(...) ?? 'Welcome to Velo'`.

The escaping differs in one character: Mustache writes `&lt;b&gt;Zofia&lt;&#x2F;b&gt;`, NestJS's
template engine `&lt;b&gt;Zofia&lt;/b&gt;`.

## The SMTP server fails

|                                                               | Leyyo (both rows)                                                                                     | NestJS                                                                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `451` twice (nvl-t608)                                        | one mail on the third try; each failed try logged with `"attempt":1`, `"attempt":2`                   | one mail on the third try; each failed try logged `(attempt 1 of 4 failed)`, `(attempt 2 of 4 failed)` |
| `451` for good (nvl-t609)                                     | four tries, then in `listFailed`: reason `leyyo.email.EmailUnavailableError`, attempts 4              | four tries, then in `OutboxDeadLetters.list`: reason `exhausted`, attempts 4, the last error's text    |
| the log line of the last try (nvl-t609)                       | `a job failed and is not tried again` with `"attempt":4,"isFinal":true` (since `@leyyo/queue` 2.0.65) | `Dead-lettered customer.signed-up <id> after 4 attempt(s) (exhausted)`                                 |
| `550` on the recipient (nvl-t610)                             | four tries (`leyyo.email.EmailRejectedError`), then failed                                            | one try, then dead-lettered with reason `rejected`                                                     |
| the server takes the mail and drops the connection (nvl-t613) | the customer gets two mails with two `Message-ID`s                                                    | the customer gets two mails with one `Message-ID`                                                      |
| a wrong SMTP port in the environment (nvl-t615)               | starts, 201, four tries, failed (`leyyo.email.EmailUnavailableError`)                                 | starts, 201, four tries, dead-lettered (`exhausted`, `MailConnectionError: …`)                         |

A failed try on Leyyo (nvl-t608), the parts of its JSON line the suite reads:

```text
"message":"a job failed" … "attempt":1,"isFinal":false … "error":{"name":"leyyo.email.EmailUnavailableError" … Message failed: 451 4.3.0 Try again later
```

The fourth and last one (nvl-t609; up to `@leyyo/queue` 2.0.64 it read like the others, with
`"isFinal":false`):

```text
"message":"a job failed and is not tried again" … "attempt":4,"retries":3,"isFinal":true … "error":{"name":"leyyo.email.EmailUnavailableError"
```

and on NestJS:

```text
WARN [OutboxRelay] Retrying customer.signed-up <id> in <n>ms (attempt 1 of 4 failed): MailSmtpError: SMTP DATA failed with 451 4.3.0: Try again later (the message was refused after it was transmitted)
```

The failed list of Leyyo keeps the error's name and no message, by design of the queue; NestJS
keeps the text (`MailSmtpError: SMTP DATA failed with 451 4.3.0: Try again later (the message was
refused after it was transmitted)`).

NestJS stops at the first `550` because the handler of its documentation rethrows a permanent mail
error as `NonRetryableMessageError` (five lines of the handler). Leyyo's `EmailRejectedError` is
retried like any other error; its queue README names no error that ends the retries.

The duplicate after a dropped connection is the same on both sides: SMTP gives no way to ask
whether a message was taken. NestJS passes the outbox message's id as `idempotencyKey`, which
becomes the `Message-ID`, so a mail server or a reader can drop the copy; `@leyyo/email` makes a
new `Message-ID` on each try.

## A process is killed

|                                                                                     | Leyyo (both rows)                                                                                                                                                                                                                                                                                                                   | NestJS                                                                       |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| the web process is killed after its 201, no worker ran yet (nvl-t611)               | a worker started later sends the mail, one copy                                                                                                                                                                                                                                                                                     | the same                                                                     |
| the worker is killed while it sends (nvl-t612)                                      | another worker sends it after the heartbeat is missed; run with `QUEUE_PGBOSS_HEARTBEAT_SECONDS=10`                                                                                                                                                                                                                                 | another process sends it when the lease of 30 seconds ends; on its defaults  |
| the queue cannot be reached at sign-up (nvl-t617)                                   | 201: the customer and the job are saved in one transaction, the job in the outbox table of the SQL database (since `@leyyo/queue` 2.0.67); the relay logs the warning `outbox round failed` (`leyyo.queue.QueueUnavailableError`) while it cannot reach the queue, and the mail is sent, one copy, once a process reaches the queue | no such case: the outbox table is the queue, in the database of the customer |
| the same, the job added directly (the sample up to `@leyyo/queue` 2.0.66; nvl-t617) | 503 `leyyo.core.ServiceUnavailableError`; the customer is saved, no mail follows, also not when a process reaches the queue later                                                                                                                                                                                                   | –                                                                            |
| the table the job is written to is gone at sign-up (nvl-t617)                       | 500 `leyyo.core.InternalError`; nothing is saved                                                                                                                                                                                                                                                                                    | 500; nothing is saved                                                        |

On its defaults Leyyo's queue has no heartbeat; a job whose worker died is handed out again when
`QUEUE_PGBOSS_JOB_TIMEOUT_MS` (15 minutes) and its grace have passed, as the README of
`@leyyo/queue-pgboss` says. That wait was not run; the suite sets the heartbeat to its smallest
value instead.

Since `@leyyo/queue` 2.0.67 the Leyyo controller writes the customer and adds the job in one
transaction of the SQL connection: the entry says `QueuePgboss.configure(QUEUE_PGBOSS_CONFIG).outbox({
sql: 'main' })`, the controller wraps the two writes in `this._db.transaction(async (tx) => ...)`
and passes `{ tx }` to the dispatcher, whose method hands its options to `enqueued(data, options)`.
The job waits in `leyyo_queue_outbox` and a relay of the process adds it to the queue. NestJS's
`outbox.add(manager, …)` writes the message in the transaction of the customer the same way; there
the outbox table is what the relay delivers from, with no second store behind it.

nvl-t617 runs two failures. With the queue's port closed (`QUEUE_PGBOSS_PORT=1`) the Leyyo rows
answer 201, the customer and one row of the outbox are saved, no mail is sent and the log has no
line at `error`; a second process of the application that reaches the queue sends the mail, and the
outbox is empty afterwards. The application without the outbox (`direct.main.ts`, two statements on
two connections) answers 503 `leyyo.core.ServiceUnavailableError`, "Service unavailable", has saved
the customer, and no mail follows. Its log names the queue since `@leyyo/queue` 2.0.67:
`leyyo.queue.QueueUnavailableError`, "Queue connection main is unavailable (connect)", with
`leyyo.sql.SqlUnavailableError` as its cause (up to 2.0.66 the logged error was the SQL one alone).
With the table of the job dropped after the start (`leyyo_queue_outbox` on Leyyo, the outbox's
`messages` on NestJS) both sides answer 500 and have saved nothing; Leyyo's log says
`leyyo.sql.SqlQueryError`.

Neither side warns that a mail waits while no worker runs. Leyyo's web process logs `workers held
back until workers.start(...)` at its start when `QUEUE_LISTENERS=off` (nvl-t611).

## What is checked and what silently breaks

| Step forgotten or wrong                                                                                                    | Leyyo                                                                                                                                                                                                                                                                                           | NestJS                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| the output type of the worker's method (`@OnJob` and `@Input`, `Promise<void>`, the form of the queue README up to 2.0.64) | the process does not start: `leyyo.core.handler.untyped-output`, "The output of WelcomeMailWorker.send is unknown; nothing would whitelist it" (seen while building; `@Output('undefined')` or `leyyo gen` fixes it, and the README has the line since `@leyyo/queue` 2.0.65)                   | no such check                                                                                                |
| a translation of one language                                                                                              | silent: the key is mailed (nvl-t605); with i18n-locale the fallback is mailed, silent                                                                                                                                                                                                           | the fallback is mailed, with a warning (nvl-t605)                                                            |
| a language nobody translated                                                                                               | silent: the keys are mailed (nvl-t606); with i18n-locale the default language, silent                                                                                                                                                                                                           | the default language, silent (nvl-t606)                                                                      |
| the stored language given to the call as it is, with i18n-locale                                                           | no mail: `leyyo.core.DeveloperError` (`leyyo.core.language.invalid`, "Not a language the service accepts: de"), tried four times, logged as given up, then in the failed list (nvl-t616)                                                                                                        | `locale: 'de'` falls back to English (nvl-t606)                                                              |
| the SMTP port                                                                                                              | found at the first mail, not at the start; the mail ends in the failed list (nvl-t615)                                                                                                                                                                                                          | the same (nvl-t615)                                                                                          |
| a permanent refusal told apart from a temporary one                                                                        | not told apart; four tries (nvl-t610)                                                                                                                                                                                                                                                           | told apart by the five lines of the documented handler; without them it would be retried too (read, not run) |
| the customer and the mail saved together                                                                                   | together when the job is added with `{ tx }` on a queue that has `.outbox({ sql })` (nvl-t617; since `@leyyo/queue` 2.0.67); `{ tx }` without the outbox is the developer error `leyyo.queue.no-outbox` (read, not run); without `{ tx }` not together (nvl-t617, the row "job added directly") | together when `outbox.add` gets the transaction's manager (nvl-t617)                                         |
| an invalid address                                                                                                         | 422 before anything is saved (nvl-t614)                                                                                                                                                                                                                                                         | 400 before anything is saved (nvl-t614), given the `ValidationPipe` and the DTO's decorators                 |
| the template file's name                                                                                                   | not run                                                                                                                                                                                                                                                                                         | not run                                                                                                      |

## Code counted

Files and lines without blank lines and comments, of `src/` of each application.

|                         | Leyyo | Leyyo with i18n-locale | NestJS |
| ----------------------- | ----- | ---------------------- | ------ |
| TypeScript files        | 12    | 12                     | 10     |
| TypeScript lines        | 191   | 194                    | 215    |
| template and text files | 3     | 3                      | 3      |
| template and text lines | 18    | 18                     | 14     |

The parts, in lines: on Leyyo the DTOs 38, the controller 35, the dispatcher 11, the worker 27, the
store 14, the list of failed mails 21, the start and setup files 45; on NestJS the module 55, the
entity and the DTO 23, the controller 12, the service 31, the mailable 21, the handler 32, the list
of failed mails 22, the environment and the start 19. The Leyyo application reads its connections
from the environment through the packages' own keys; the NestJS application writes `env.ts` (16
lines) for them.

The outbox costs the Leyyo application five lines and two changed ones: in the controller an import,
the SQL connection injected (two lines) and the transaction around the two writes (two lines); the
entry's `QueuePgboss.configure(...)` gets `.outbox({ sql: 'main' })`, and the dispatcher's method
takes `options?: DispatchOptions` and passes them on. Before it (the row "job added directly",
`@leyyo/queue` up to 2.0.66) the rows were 186 and 189 lines, the controller 30.

## Installing

`@nestjs/i18n` 0.0.3 has the optional peer `class-validator ^0.14.0`; the repository uses
class-validator 0.15.1, and `npm install` stopped with `ERESOLVE`. The NestJS application of this
topic therefore depends on class-validator `^0.14.4`, a copy of its own.

## Where NestJS is ahead or equal

- Ahead: a missing translation is logged (`Missing translation "mail.footer" for locale "tr"; using
"en"`); Leyyo mails the key without a line, or the fallback without a line (nvl-t605).
- Ahead: a fallback language without an extra package; plain Leyyo mails `greeting`, `body`,
  `footer` to a German customer (nvl-t606).
- Ahead: a permanent SMTP refusal ends after one try and is listed as `rejected`; Leyyo tries a
  `550` four times (nvl-t610).
- Ahead: the list of failed mails keeps the last error's text; Leyyo's keeps the error's name
  (nvl-t609).
- Ahead: a worker killed while sending is replaced on the defaults (a lease of 30 seconds); Leyyo
  needs `QUEUE_PGBOSS_HEARTBEAT_SECONDS`, otherwise the job waits for its timeout of 15 minutes
  (nvl-t612).
- Ahead: the copies of a mail sent twice carry one `Message-ID` (nvl-t613).
- Ahead: the mail has a text part next to the HTML without a line of code (nvl-t603).
- Equal: the request does not wait for the mail (nvl-t602); the English and the Turkish mail
  (nvl-t603, nvl-t604); the name escaped in the body (nvl-t607); two failures retried, the mail sent
  on the third try (nvl-t608); four tries and a list of the failed mails over a few lines of code,
  and a log line that says the mail is given up (nvl-t609; NestJS was ahead on the line up to
  `@leyyo/queue` 2.0.64, whose last line read `"attempt":4,"isFinal":false` like the ones before
  it); the mail of a killed web process sent later (nvl-t611); two copies after a dropped
  connection (nvl-t613); an invalid address refused (nvl-t614); a wrong SMTP port found only at the
  first mail (nvl-t615); the customer and the mail written in one transaction, and nothing saved
  when that write fails (nvl-t617; NestJS was ahead up to `@leyyo/queue` 2.0.66, which had no
  outbox: the customer was saved, the request answered 503 and no mail followed).
- Ahead: the outbox table is made before the first request; on Leyyo the first sign-up of an empty
  database can fail while the relay creates its table (finding 11, seen by hand, not in the suite).
- Leyyo ahead: fewer lines (191 against 215); the retry limit of four is its default, where NestJS
  needed a `retry` option for the same run; a worker method without a known output stops the start.

## Findings against Leyyo

1. A missing translation is mailed as its key, silently: `<p>footer</p>` (nvl-t605); for a language
   without texts the whole mail is keys: `<h1>greeting</h1><p>body</p><p>footer</p>` (nvl-t606). No
   log line on either Leyyo row, also not with `@leyyo/i18n-locale`, which falls back silently.
2. Fixed in `@leyyo/queue` 2.0.65: the last failed try is logged as `a job failed and is not tried
again` with `"attempt":4,"isFinal":true` (nvl-t609, nvl-t610, nvl-t616). Up to 2.0.64 it read
   `a job failed` with `"isFinal":false`, and no line said the job was given up.
3. `leyyo.email.EmailRejectedError` (`550 5.1.1 No such user here`) is retried like a temporary
   failure, four tries (nvl-t610); the queue README names no way to end the retries from a handler.
4. A retried mail gets a new `Message-ID` on each try, so two delivered copies cannot be matched
   (nvl-t613).
5. On its defaults a job of a killed worker waits for `QUEUE_PGBOSS_JOB_TIMEOUT_MS` (15 minutes,
   read in the README, not run); the suite passes only with `QUEUE_PGBOSS_HEARTBEAT_SECONDS=10`
   (nvl-t612).
6. With `@leyyo/i18n-locale`, `callLanguage.set('de')` in a worker throws
   `leyyo.core.DeveloperError` (`leyyo.core.language.invalid`, "Not a language the service accepts:
   de"); the job is tried four times, given up, and the customer gets no mail (nvl-t616). A worker has to call
   `languagePolicy.negotiate` first; the READMEs of the queue and the template do not say so.
7. Fixed in the README of `@leyyo/queue` 2.0.65, whose worker sample has `@Output('undefined')`
   (read, not run). The sample up to 2.0.64 (`@OnJob`, `@Input`, a method returning
   `Promise<void>`) did not start: `leyyo.core.handler.untyped-output`, "The output of
   WelcomeMailWorker.send is unknown; nothing would whitelist it".
8. Fixed in `@leyyo/queue` 2.0.67: the customer and the job are saved together through the outbox
   of the queue (`.outbox({ sql })`, `add(..., { tx })`); with the queue unreachable the request
   answers 201 and the mail is sent once a process reaches the queue (nvl-t617). Up to 2.0.66 the
   request answered 503 `leyyo.core.ServiceUnavailableError` and the customer existed without a
   mail; the application written that way still does (nvl-t617, the row "job added directly"). Its
   logged error names the queue now, `leyyo.queue.QueueUnavailableError` with
   `leyyo.sql.SqlUnavailableError` as its cause; up to 2.0.66 it was `leyyo.sql.SqlUnavailableError`,
   "SQL database main is unavailable (connect)", alone.
9. The README of `@leyyo/template` has no sample of a render outside a request (a worker); the way
   used here, `TemplateMustache.create().attach()` and `render` on the result, was found in a
   comment of the source.
10. The queue README shows the dispatcher but not its caller. An object literal as the job's data
    fails the repository's lint (`@typescript-eslint/no-unsafe-class-instance-assignment`: "This
    object literal is used where an instance of class `WelcomeMailInput` is expected"); the
    controller builds the instance field by field.

11. New with the outbox (`@leyyo/queue` 2.0.67): the first sign-up of a database that has no
    `leyyo_queue_outbox` yet can fail. The relay creates the table on its first round and a job
    written before that creates it in the caller's transaction; when the two meet, the request
    answers 409 `leyyo.sql.SqlDuplicateError`, "SQL database main rejected the statement: the key is
    taken (transaction)", with `pg_class` or `pg_type` as the table in its params, or 500
    `leyyo.core.InternalError` (logged: `relation "leyyo_queue_outbox" already exists`), and the
    customer is not saved. Seen by hand, not in the suite: of 16 starts on an empty schema with one
    sign-up sent the moment the server listened, 10 answered 409, 2 answered 500 and 4 answered 201.
    The suite waits for the table before it signs up. A second request, or a database that has the
    table (the `CREATE TABLE` of the queue README run as a migration), is not affected (read, not
    run).
12. The outbox table has no schema, no environment key and one name for every application
    (`leyyo_queue_outbox`; another only by `.outbox({ sql, table })` in the code); its rows are
    told apart by the name of the queue connection. Two processes whose queue connection is `main`
    with different `QUEUE_PGBOSS_SCHEMA` values in one database would relay each other's jobs (read
    in the README and the source, not run); the suite gives every row a `search_path` of its own for
    this.

## Not measured

- The community row: `@nestjs-modules/mailer` with a pg-boss worker written by hand. The documented
  NestJS stack covers the scenario on PostgreSQL, and the row was not built.
- `@nestjs/bullmq`, on Redis or on the PostgreSQL backend of BullMQ that the queues chapter names.
- Leyyo's default wait for a killed worker's job (15 minutes) and NestJS's default of 20 attempts
  with a backoff up to five minutes: both read in the documentation, not run.
- A process killed between the commit of the customer and the relay's add to the queue; nvl-t617
  keeps the queue unreachable instead and lets a second process deliver. A job the relay parks
  after `maxAttempts`, the outbox on MySQL and SQLite, and the outbox of `@leyyo/entity` were not
  tried.
- Putting a failed mail back (`retryFailed` of the queue, the requeue of `OutboxDeadLetters`).
- A wrong template name, a broken template, attachments, TLS and SMTP authentication (the fake
  server speaks neither).
- Timings. The machine ran other suites at the same time.
