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
Leyyo's outbox table, `leyyo_outbox`, is written without a schema; the suite starts every Leyyo
process with `PGOPTIONS=-c search_path=<its schema>,public` (read by pg), so each row of each
scenario has the table in its own schema, and it waits until the start has made the table before
it signs a customer up (finding 11).

No mail leaves the machine: the SMTP server is `suite/test/fake-smtp.ts`, a process of the suite on
`node:net` that keeps the messages it took and can be told to answer the next ones with `451`
(after DATA), with `550` (on RCPT), to take the message and drop the connection, or to stop
answering.

Tested (2026-12-11, macOS): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16 (`postgres:16-alpine`),
pg 8.23.1; `@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/outbox` 0.1.4,
`@nestjs/mail` 0.0.2, `@nestjs/i18n` 0.0.3, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
class-validator 0.14.4 (see "Installing"); `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96 on
`@leyyo/server-node` 2.0.27, `@leyyo/queue` 2.0.73 with `@leyyo/queue-pgboss` 2.0.47 (pg-boss
12.40.1), `@leyyo/outbox` 2.0.7 with `@leyyo/outbox-sql` 0.1.5, `@leyyo/email` 0.1.25 with
`@leyyo/email-smtp` 0.1.19 (nodemailer 10.6.1), `@leyyo/template` 2.0.18 with
`@leyyo/template-mustache` 2.0.14 (mustache 4.2.0), `@leyyo/common-i18n` 2.0.58,
`@leyyo/i18n-locale` 2.0.18, `@leyyo/sql` 2.0.41 with `@leyyo/sql-postgres` 2.0.33; the schema step
of nvl-t620 runs on `@leyyo/cli` 2.0.120.

Run again on the NestJS side (2026-12-25, nvl-1065): `@nestjs/core` and `@nestjs/common` 12.7.6,
`@nestjs/outbox`, `@nestjs/mail` and `@nestjs/i18n` 1.0.1 (the first stable versions),
`@nestjs/typeorm` 12.0.4, class-validator 0.15.1.

Three answers of the Leyyo rows changed with the packages of 2026-12-10, after the first run of
that day (`@leyyo/queue` 2.0.70, `@leyyo/outbox` 2.0.2, `@leyyo/template` 2.0.17): a missing text
is warned about since `@leyyo/template` 2.0.18 (nvl-t605, nvl-t606), a refused address ends its
tries since `@leyyo/queue` 2.0.72 (nvl-t610), and a missing outbox table stops the start since
`@leyyo/outbox` 2.0.5 with `@leyyo/outbox-sql` 0.1.4 (nvl-t620). Two more with the next update of
that day: the failed list keeps the reason of a refused address since `@leyyo/queue-pgboss` 2.0.45
(nvl-t610), and the missing table stops the start before the port opens since `@leyyo/outbox` 2.0.6
(nvl-t620). Three more with the packages of 2026-12-11: the relay of the outbox is woken by the
commit since `@leyyo/outbox` 2.0.7, so the mail no longer waits for the relay's interval
(nvl-t618); a job the relay added twice is run once since `@leyyo/queue` 2.0.73, whose worker
drops the copy by its `event-id` (nvl-t619); and the message of `leyyo.outbox.missing-table` says
"missing or outdated" since `@leyyo/outbox-sql` 0.1.5, whose table has a new column (nvl-t620).
The rows below say what was measured before.

## The rows

| Row                          | Entry                      | What it is                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Leyyo                        | `leyyo/src/main.ts`        | `@leyyo/queue` on pg-boss, the job added with `{ tx }` in the transaction of the customer into the outbox of `@leyyo/outbox` on `@leyyo/outbox-sql` (`OutboxSql.create().configure({ sql: 'main' }).attach()`, the way of the queue README since `@leyyo/queue` 2.0.69), `@leyyo/email` over SMTP, a Mustache template with `{{#t}}` texts, as the READMEs of the packages give them |
| Leyyo with i18n-locale       | `leyyo/src/locale.main.ts` | the same application plus `locales.configure({ allowed: ['en', 'tr'] }); locales.attach();` of `@leyyo/i18n-locale` (three more lines)                                                                                                                                                                                                                                               |
| Leyyo, language set directly | `leyyo/src/set.main.ts`    | the row above with a worker that calls `callLanguage.set(data.language)` instead of `callLanguage.prefer(data.language)`; only nvl-t616 runs it                                                                                                                                                                                                                                      |
| Leyyo, job added directly    | `leyyo/src/direct.main.ts` | the Leyyo row as it was measured up to `@leyyo/queue` 2.0.66, the "before" of the outbox: no outbox, the controller writes the customer and then adds the job; nvl-t617 and nvl-t618 run it                                                                                                                                                                                          |
| Leyyo, outbox line forgotten | `leyyo/src/memory.main.ts` | the Leyyo row without the `OutboxSql` line of its entry, the controller still adding the job with `{ tx }`; only nvl-t621 runs it                                                                                                                                                                                                                                                    |
| NestJS                       | `nest/src/main.ts`         | the documented stack: `@nestjs/outbox` on PostgreSQL (through `@nestjs/typeorm`), `@nestjs/mail` with its `SmtpTransport` and `FileTemplateEngine`, `@nestjs/i18n`                                                                                                                                                                                                                   |

The Leyyo rows were first measured with the outbox of the queue itself (`@leyyo/queue` 2.0.67:
`QueuePgboss.configure(...).outbox({ sql: 'main' })`, the table `leyyo_queue_outbox`). 2.0.69
deprecated that table and 2.0.70 removed it: `.outbox()` now takes the name of an outbox of
`@leyyo/outbox`, and the sample written for 2.0.67 no longer compiled (TS2345). It was rewritten
the documented way on 2026-12-10; where a number changed, the one of 2.0.67 is kept as "before".

The NestJS documentation of version 12 has its own chapters for this scenario (Application > Mail,
Application > Internationalization, Reliability > Transactional outbox), and the outbox runs on
PostgreSQL. So the documented row is measured, on the same database as Leyyo. The community row the
todo line asks for (`@nestjs-modules/mailer` with a pg-boss worker written by hand) was not built;
see "Not measured".

Both sides try a mail four times in the suite. On Leyyo that is the default (`QUEUE_PGBOSS_RETRIES`
3, one second apart). On NestJS the application sets `retry: { attempts: 4, backoff: { delay: '1s',
maxDelay: '1s' } }`; its default is 20 attempts, from one second doubling to five minutes.

## Sign-up and the mail

|                                                                    | Leyyo                                                                                                                                                                                                 | Leyyo with i18n-locale                                                                                                 | NestJS                                                                 |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `POST /customers` while the SMTP server does not answer (nvl-t602) | 201, customer saved                                                                                                                                                                                   | 201, customer saved                                                                                                    | 201, customer saved                                                    |
| English customer (nvl-t603)                                        | subject `Welcome to Velo, Zofia`, HTML and a text part written from it (HTML only up to `@leyyo/email` 0.1.36)                                                                                        | the same                                                                                                               | the same subject and HTML, plus a `text/plain` part made from the HTML |
| Turkish customer (nvl-t604)                                        | `Velo'ya hoş geldin, Zofia`, `Merhaba Zofia!`                                                                                                                                                         | the same                                                                                                               | the same                                                               |
| a text the Turkish file lacks (nvl-t605)                           | mails the English `Ride safe.`; one warning names the key, `tr` and `shownIn: en` (the key `<p>footer</p>` up to `@leyyo/common-i18n` 2.0.62; nothing logged up to `@leyyo/template` 2.0.17)          | mails the English `Ride safe.`; one warning names the key, `tr` and `shownIn: en` (since 2.0.18; nothing up to 2.0.17) | mails the English `Ride safe.`; logs a warning                         |
| German customer, no texts (nvl-t606)                               | the English mail; one warning per text, four with the subject (the keys `<h1>greeting</h1><p>body</p><p>footer</p>` up to `@leyyo/common-i18n` 2.0.62; nothing logged up to `@leyyo/template` 2.0.17) | the English mail; nothing logged                                                                                       | the English mail; nothing logged                                       |
| `<b>Zofia</b>` as the name (nvl-t607)                              | escaped in the body, as it is in the subject                                                                                                                                                          | the same                                                                                                               | the same                                                               |
| a body whose `email` is no address (nvl-t614)                      | 422 `leyyo.core.ValidationError`, nothing saved or queued                                                                                                                                             | the same                                                                                                               | 400 `email must be an email`, nothing saved or queued                  |
| a line in the log for a sent mail (nvl-t603)                       | none                                                                                                                                                                                                  | none                                                                                                                   | none                                                                   |

The warning of NestJS for the missing text (nvl-t605):

```text
WARN [I18nService] Missing translation "mail.footer" for locale "tr"; using "en"
```

and of Leyyo with `@leyyo/i18n-locale`, since `@leyyo/template` 2.0.19 with `@leyyo/common-i18n`
2.0.59, where the `t` helper shows a text through `texts.show` and the warning comes from there
(the parts of its JSON line the suite reads; the plain row has the same line without `shownIn`,
its hint `The key itself is shown.`; in 2.0.18 the logger was `leyyo.template.TemplateHelpers`
and the message `a template text is missing in the language of the call`):

```text
"level":"warn","logger":"leyyo.common-i18n.Texts","message":"a text is missing in the language of the call","fields":{"root":"velo.shop.WelcomeMail","key":"footer","language":"tr","shownIn":"en","hint":"The en text is shown.","fix":"Add \"footer\" under \"velo.shop.WelcomeMail\" to src/assets/i18n/tr.json (or to the text server)."}
```

Plain Leyyo has no fallback language: `{{#t}}velo.shop.WelcomeMail:footer{{/t}}` renders the key's
last part when the language has no text, and the customer reads `footer`. With `@leyyo/i18n-locale`
attached the English text is used. Up to `@leyyo/template` 2.0.17 neither row logged a line; since
2.0.18 the template warns once per text and language in a process, and names the file to add the
text to. The mail still goes out with the key. For the German customer the plain row warns three
times (`greeting`, `body`, `footer`, language `de`); the row with `@leyyo/i18n-locale` runs the job
in English, since `de` is no language the service accepts, and logs nothing, like NestJS. The
subject of the plain Leyyo row for the German customer is English only because the worker itself
writes `texts.find(...) ?? 'Welcome to Velo'`; `texts.find` outside a template warns about nothing.

The escaping differs in one character: Mustache writes `&lt;b&gt;Zofia&lt;&#x2F;b&gt;`, NestJS's
template engine `&lt;b&gt;Zofia&lt;/b&gt;`.

## The SMTP server fails

|                                                               | Leyyo (both rows)                                                                                                                                                                                                                                                     | NestJS                                                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `451` twice (nvl-t608)                                        | one mail on the third try; each failed try logged with `"attempt":1`, `"attempt":2`                                                                                                                                                                                   | one mail on the third try; each failed try logged `(attempt 1 of 4 failed)`, `(attempt 2 of 4 failed)` |
| `451` for good (nvl-t609)                                     | four tries, then in `listFailed`: reason `leyyo.email.EmailUnavailableError`, attempts 4                                                                                                                                                                              | four tries, then in `OutboxDeadLetters.list`: reason `exhausted`, attempts 4, the last error's text    |
| the log line of the last try (nvl-t609)                       | `a job failed and is not tried again` with `"attempt":4,"isFinal":true` (since `@leyyo/queue` 2.0.65)                                                                                                                                                                 | `Dead-lettered customer.signed-up <id> after 4 attempt(s) (exhausted)`                                 |
| `550` on the recipient (nvl-t610)                             | one try, then failed and logged as given up (`leyyo.email.EmailRejectedError`), since `@leyyo/queue` 2.0.72; four tries up to 2.0.71. In `listFailed`: attempts 1 and the reason `leyyo.email.EmailRejectedError` since `@leyyo/queue-pgboss` 2.0.45 (none on 2.0.44) | one try, then dead-lettered with reason `rejected` and the last error's text                           |
| the server takes the mail and drops the connection (nvl-t613) | the customer gets two mails with one `Message-ID`, from the outbox event (`idempotencyKey`, `@leyyo/email` 0.1.36; two before)                                                                                                                                        | the customer gets two mails with one `Message-ID`                                                      |
| a wrong SMTP port in the environment (nvl-t615)               | starts, 201, four tries, failed (`leyyo.email.EmailUnavailableError`)                                                                                                                                                                                                 | starts, 201, four tries, dead-lettered (`exhausted`, `MailConnectionError: …`)                         |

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
error as `NonRetryableMessageError` (five lines of the handler). Leyyo stops there too since
`@leyyo/queue` 2.0.72, without a line of the sample: an error of a client status (4xx) other than
408, 409, 423, 425 and 429 ends the tries of a job, and `EmailRejectedError` is a 422. Its one line
in the log (nvl-t610):

```text
"message":"a job failed and is not tried again" … "attempt":1,"retries":3,"isFinal":true … "error":{"name":"leyyo.email.EmailRejectedError" … 550 5.1.1 No such user here
```

Up to 2.0.71 the error was tried four times like any other, and the queue README named no error
that ends the retries; it now says that a handler ends the tries of its own case by throwing a 4xx
error class.

What the list of failed mails says of that job differs. NestJS answers reason `rejected` and
`NonRetryableMessageError: SMTP RCPT TO failed with 550 5.1.1: No such user here (1 recipient(s)
refused: ...)`. Leyyo's `listFailed` answers the job with `attempts: 1` and the reason
`leyyo.email.EmailRejectedError`, the name of the error's class, as for a job failed after its
last try (nvl-t609). On `@leyyo/queue-pgboss` 2.0.44 the job had no `reason`, and the route of the
sample (`reason: j.reason ?? ''` into a `leyyo.core.PlainText`) answered 500 for that list on
`@leyyo/core` 2.0.176; 2.0.45 keeps the reason, and `leyyo.core.PlainText` takes `''` on the way
out since `@leyyo/core` 2.0.180, so the route is as it was written for 2.0.70.

The duplicate after a dropped connection is the same on both sides: SMTP gives no way to ask
whether a message was taken. NestJS passes the outbox message's id as `idempotencyKey`, which
becomes the `Message-ID`, so a mail server or a reader can drop the copy. The Leyyo worker does
the same with one line, `idempotencyKey: job.headers['event-id'] ?? job.id` (the outbox event, or
the job's own id when it was added directly); `@leyyo/email` 0.1.36 makes the `Message-ID` from
it and the domain of the sender. Up to 0.1.35 every try had a new one.

## A process is killed

|                                                                                                    | Leyyo (both rows)                                                                                                                                                                                                                                                                                                                                                                                                                                                           | NestJS                                                                                    |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| the web process is killed after its 201, no worker ran yet (nvl-t611)                              | a worker started later sends the mail, one copy                                                                                                                                                                                                                                                                                                                                                                                                                             | the same                                                                                  |
| the worker is killed while it sends (nvl-t612)                                                     | another worker sends it after the heartbeat of 30 seconds is missed; on its defaults since `@leyyo/queue-pgboss` 2.0.55                                                                                                                                                                                                                                                                                                                                                     | another process sends it when the lease of 30 seconds ends; on its defaults               |
| the queue cannot be reached at sign-up (nvl-t617)                                                  | 201: the customer and the job are saved in one transaction, the job as a row of `leyyo_outbox` in the SQL database (`@leyyo/outbox`; with the queue's own table since `@leyyo/queue` 2.0.67); the relay logs the warning `an outbox target is unavailable; its messages wait uncounted` (`leyyo.queue.QueueUnavailableError`; `outbox round failed` before) once a second while it cannot reach the queue, and the mail is sent, one copy, once a process reaches the queue | no such case: the outbox table is the queue, in the database of the customer              |
| the same, the job added directly (the sample up to `@leyyo/queue` 2.0.66; nvl-t617)                | 503 `leyyo.core.ServiceUnavailableError`; the customer is saved, no mail follows, also not when a process reaches the queue later                                                                                                                                                                                                                                                                                                                                           | –                                                                                         |
| the table the job is written to is gone at sign-up (nvl-t617)                                      | 500 `leyyo.core.InternalError`; nothing is saved                                                                                                                                                                                                                                                                                                                                                                                                                            | 500; nothing is saved                                                                     |
| from the 201 to the mail at the SMTP server, ten sign-ups (nvl-t618)                               | 7 to 44 ms, nine of ten within 14 ms: the commit wakes the relay (since `@leyyo/outbox` 2.0.7; up to 2.0.6 the relay read the outbox once a second, `intervalMs`: 32 to 900 ms, median about 630 ms); adding directly: 7 to 26 ms                                                                                                                                                                                                                                           | 6 to 13 ms                                                                                |
| the relay dies after it added the job to the queue and before it deleted the outbox row (nvl-t619) | the next relay adds the job again when the lease of 60 seconds ends (`leaseMs`); both jobs carry one `event-id` header, and the worker drops the second by it without running it, with one line at `info` (since `@leyyo/queue` 2.0.73): the customer gets one mail. Up to 2.0.72 the worker ran both: two mails with two `Message-ID`s                                                                                                                                     | no relay between two stores; a handler that dies after its send is nvl-t612 and nvl-t613  |
| production, the outbox table not made yet (nvl-t620)                                               | the process does not start: `application start failed`, `leyyo.core.DeveloperError` `leyyo.outbox.missing-table`, which names `leyyo run core.schema` (since `@leyyo/outbox` 2.0.5 with `@leyyo/outbox-sql` 0.1.4); after that command a start answers 201 and mails. Up to 2.0.4 it started, answered 500 to every sign-up and warned once a second                                                                                                                        | the process does not start: `OutboxSchemaError`, which names `npx @nestjs/outbox migrate` |

On its defaults Leyyo's queue has no heartbeat; a job whose worker died is handed out again when
`QUEUE_PGBOSS_JOB_TIMEOUT_MS` (15 minutes) and its grace have passed, as the README of
`@leyyo/queue-pgboss` says. That wait was not run; the suite sets the heartbeat to its smallest
value instead.

The Leyyo controller writes the customer and adds the job in one transaction of the SQL connection:
the entry says `OutboxSql.create().configure({ sql: 'main' }).attach()`, the controller wraps the
two writes in `this._db.transaction(async (tx) => ...)` and passes `{ tx }` to the dispatcher,
whose method hands its options to `enqueued(data, options)`. The job waits as a row of
`leyyo_outbox` (its target `queue`, its connection `main`, its destination the queue's name) and
the relay of `@leyyo/outbox`, which runs in every process, adds it to the queue. NestJS's
`outbox.add(manager, …)` writes the message in the transaction of the customer the same way; there
the outbox table is what the relay delivers from, with no second store behind it.

nvl-t617 runs two failures. With the queue's port closed (`QUEUE_PGBOSS_PORT=1`) the Leyyo rows
answer 201, the customer and one row of the outbox are saved, no mail is sent and the log has no
line at `error`; a second process of the application that reaches the queue sends the mail, and the
outbox is empty afterwards. The application without the outbox (`direct.main.ts`, two statements on
two connections) answers 503 `leyyo.core.ServiceUnavailableError`, "Service unavailable", has saved
the customer, and no mail follows. Its log names the queue: `leyyo.queue.QueueUnavailableError`,
"Queue connection main is unavailable (connect)", with `leyyo.sql.SqlUnavailableError` as its
cause. With the table of the job dropped after the start (`leyyo_outbox` on Leyyo, the outbox's
`messages` on NestJS) both sides answer 500 and have saved nothing; Leyyo's log says
`leyyo.sql.SqlQueryError`.

The relay no longer costs time (nvl-t618). Since `@leyyo/outbox` 2.0.7 a write wakes the relay of
its process once its transaction committed (`afterCommit` of `@leyyo/sql`), and on PostgreSQL the
insert sends a `NOTIFY` in the same statement, which the relays of the other processes `LISTEN`
for (`@leyyo/outbox-sql` 0.1.5; the listener holds one connection of the pool); `intervalMs` (1000
by default, a setting of `leyyo.outbox.OutboxSettings` or an option of `configure`) is the
fallback. Ten sign-ups in one run, from the 201 to the first SMTP command of the mail, sorted:
7, 12, 12, 13, 13, 13, 13, 14, 14, 44 ms. The application that adds the job directly: 7, 7, 7, 7,
7, 7, 7, 8, 10, 26 ms; NestJS: 6, 6, 7, 8, 11, 12, 13, 13, 13, 13 ms. The three rows ran at once
on a machine that ran other suites; the suite asserts that nine of the ten sign-ups of every row
waited less than 250 ms and the slowest less than 3 seconds. A relay that only polled every
second would keep about half of them above 500 ms, as up to 2.0.6, when the SQL outbox was not
told about a commit: 32, 186, 355, 451, 615, 638, 717, 766, 798, 900 ms, where the direct add took
6 to 32 ms and NestJS 6 to 49 ms. Which of the two wakes acted was not told apart (every process
of the suite writes and relays), and a process that only relays, woken by the `NOTIFY` of
another, was not run. The relay of the queue's own table (2.0.67) was not timed before it was
removed.

Delivery from the outbox is at least once (nvl-t619). The relay adds the job, then deletes the
row. The suite makes that delete fail (a trigger on the table) and kills the process; a second
process adds the job again 60 seconds later (60.5 here), when the claim of the dead relay ends.
pg-boss holds two jobs with one `event-id` header (the id of the outbox row). Since
`@leyyo/queue` 2.0.73 the worker drops the second: before a job with the header runs, the
connection claims its event in the table `leyyo_event` of the queue's schema (made on first use),
and a success marks it finished for `eventWindowMs` (24 hours by default,
`QUEUE_PGBOSS_EVENT_WINDOW_MS`; `0` turns it off). The copy is answered as done without its
handler, the SMTP server sees one conversation and the customer gets one mail; both jobs end as
`completed` in pg-boss, and the process writes one line for the copy, at `info`:

```text
"level":"info","logger":"leyyo.queue.QueueBase","message":"a job whose event was finished or runs in another job is dropped","fields":{"driver":"pgboss","queue":"customers.send-welcome","jobId":"<the second job>","eventId":"<the outbox row>"}
```

The sample did not change for it: no line of the worker, no option. Up to `@leyyo/queue` 2.0.72
the worker ran both and the customer got two mails a minute apart. Not run: a copy that arrives
after the window, a copy taken while the first job still runs, and a first job whose handler
failed (the README of `@leyyo/queue` says the first runs again, the second is held back and the
third is left to the retry).

Who makes the table (nvl-t620): in `development` and `test` the start of the process
(`SCHEMA_ON_START`; finding 11). Everywhere else,
and a process that states no environment in Kubernetes counts as production, the deploy step
`leyyo run core.schema` (in this repository with `-w @leyyo/nest-vs-leyyo-signup-email-leyyo`); it
printed `outbox: ensured`. Without the step the process does not start since `@leyyo/outbox` 2.0.5
(with `@leyyo/outbox-sql` 0.1.4, which asks the catalog of the database for the table): the log
ends with `application start failed` at `error`, a `leyyo.core.DeveloperError` with the key
`leyyo.outbox.missing-table`, "The table of the outbox main is missing or outdated in its store
sql:main" (the words "or outdated" since `@leyyo/outbox-sql` 0.1.5, which also stops the start on
a table of 0.1.4, made before the column `service`, until the same command added the column; read
in its README, not run), and
the fix "Run leyyo run core.schema (its step outbox) against this database before starting the
service, or set SCHEMA_ON_START=true (development and tests make it by default)." The port is
not opened first since `@leyyo/outbox` 2.0.6: the log has no `http server listening` (on 2.0.5 the
line came about 13 ms before the error). Up to `@leyyo/outbox` 2.0.4 the process started without the
table, answered 500 `leyyo.core.InternalError` to every sign-up, saved nothing, and its relay
logged `outbox round failed` once a second until the command had run. NestJS's store has the same
rule (migrations at the start except with `NODE_ENV=production`, then `npx @nestjs/outbox
migrate`), and refuses to start without them. The table is `leyyo_outbox` in the connection's
default schema: `seq` (identity), `id`, `outbox`, `service` (the application that wrote the row,
since `@leyyo/outbox-sql` 0.1.5), `target`, `connection`, `destination`, `payload`
(text), `order_key`, `correlation_id`, `created_at`, `attempts`, `retry_at`, `parked_at`, `failure`,
`claimed_by`, `claimed_until`, and two indexes; a sent row is deleted.

Neither side warns that a mail waits while no worker runs. Leyyo's web process logs `workers held
back until workers.start(...)` at its start when `QUEUE_LISTENERS=off` (nvl-t611).

## What is checked and what silently breaks

| Step forgotten or wrong                                                                                                    | Leyyo                                                                                                                                                                                                                                                                                                                                                                                 | NestJS                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| the output type of the worker's method (`@OnJob` and `@Input`, `Promise<void>`, the form of the queue README up to 2.0.64) | the process does not start: `leyyo.core.handler.untyped-output`, "The output of WelcomeMailWorker.send is unknown; nothing would whitelist it" (seen while building; `@Output('undefined')` or `leyyo gen` fixes it, and the README has the line since `@leyyo/queue` 2.0.65)                                                                                                         | no such check                                                                                                |
| a translation of one language                                                                                              | the English text is mailed, with a warning that names the key, the language and the file and says `shownIn: en` (nvl-t605; the key up to `@leyyo/common-i18n` 2.0.62, silent up to `@leyyo/template` 2.0.17); the same with i18n-locale                                                                                                                                               | the fallback is mailed, with a warning (nvl-t605)                                                            |
| a language nobody translated                                                                                               | the English mail, with a warning per text, the subject included (nvl-t606; the keys up to `@leyyo/common-i18n` 2.0.62); with i18n-locale the default language, silent                                                                                                                                                                                                                 | the default language, silent (nvl-t606)                                                                      |
| the stored language given to the call as it is, with i18n-locale                                                           | no mail: `leyyo.core.DeveloperError` (`leyyo.core.language.invalid`, "Not a language the service accepts: de"), tried four times, logged as given up, then in the failed list (nvl-t616)                                                                                                                                                                                              | `locale: 'de'` falls back to English (nvl-t606)                                                              |
| the SMTP port                                                                                                              | found at the first mail, not at the start; the mail ends in the failed list (nvl-t615)                                                                                                                                                                                                                                                                                                | the same (nvl-t615)                                                                                          |
| a permanent refusal told apart from a temporary one                                                                        | told apart by the status of the error class since `@leyyo/queue` 2.0.72: one try for a 4xx other than 408, 409, 423, 425, 429 (nvl-t610); the failed list keeps the class as its reason since `@leyyo/queue-pgboss` 2.0.45. Not told apart up to 2.0.71: four tries                                                                                                                   | told apart by the five lines of the documented handler; without them it would be retried too (read, not run) |
| the customer and the mail saved together                                                                                   | together when the job is added with `{ tx }` and an outbox is attached (nvl-t617); without `{ tx }` not together (nvl-t617, the row "job added directly")                                                                                                                                                                                                                             | together when `outbox.add` gets the transaction's manager (nvl-t617)                                         |
| the line that attaches the outbox, with `{ tx }` still passed (nvl-t621)                                                   | in `test` and `development` it works: 201 and the mail, the job kept in the memory of the process, one developer warning `leyyo.outbox.memory` at the first sign-up, which names the line to add; a process that dies loses its jobs (read, not run). In production the process starts, and every sign-up answers 500 with `leyyo.outbox.memory-refused` in the log; nothing is saved | not run                                                                                                      |
| the table of the outbox in production (nvl-t620)                                                                           | the start fails with `leyyo.outbox.missing-table` and the command to run, since `@leyyo/outbox` 2.0.5, before the port opens since 2.0.6; up to 2.0.4 found at the first sign-up: 500 for every sign-up, a warning of the relay every second                                                                                                                                          | the start fails with `OutboxSchemaError` and the command to run                                              |
| an invalid address                                                                                                         | 422 before anything is saved (nvl-t614)                                                                                                                                                                                                                                                                                                                                               | 400 before anything is saved (nvl-t614), given the `ValidationPipe` and the DTO's decorators                 |
| the template file's name                                                                                                   | not run                                                                                                                                                                                                                                                                                                                                                                               | not run                                                                                                      |

## Code counted

Files and lines without blank lines and comments, of `src/` of each application.

|                         | Leyyo | Leyyo with i18n-locale | NestJS |
| ----------------------- | ----- | ---------------------- | ------ |
| TypeScript files        | 12    | 12                     | 10     |
| TypeScript lines        | 192   | 195                    | 215    |
| template and text files | 3     | 3                      | 3      |
| template and text lines | 18    | 18                     | 14     |

The parts, in lines: on Leyyo the DTOs 38, the controller 35, the dispatcher 11, the worker 26, the
store 14, the list of failed mails 21, the start and setup files 47; on NestJS the module 55, the
entity and the DTO 23, the controller 12, the service 31, the mailable 21, the handler 32, the list
of failed mails 22, the environment and the start 19. The Leyyo application reads its connections
from the environment through the packages' own keys; the NestJS application writes `env.ts` (16
lines) for them.

What the outbox costs the Leyyo application, and how that moved:

|                                       | job added directly (up to `@leyyo/queue` 2.0.66) | the queue's own outbox (2.0.67 and 2.0.68)              | `@leyyo/outbox` (2.0.69 and later)                       |
| ------------------------------------- | ------------------------------------------------ | ------------------------------------------------------- | -------------------------------------------------------- |
| lines (Leyyo, with i18n-locale)       | 186, 189                                         | 191, 194                                                | 193, 196                                                 |
| the controller                        | 30                                               | 35                                                      | 35                                                       |
| lines of the entry for it             | 0                                                | 0 (`.outbox({ sql: 'main' })` on a line that was there) | 2 (an import, the `OutboxSql` line)                      |
| `@leyyo/*` packages in `package.json` | 15                                               | 15                                                      | 17 (`@leyyo/outbox`, `@leyyo/outbox-sql`)                |
| a deploy step for the table           | none                                             | none (the relay made the table)                         | `leyyo run core.schema` outside `development` and `test` |

In the controller: an import, the SQL connection injected (two lines) and the transaction around
the two writes (two lines); the dispatcher's method takes `options?: DispatchOptions` and passes
them on. The line counts leave out `direct.main.ts`, `memory.main.ts`, `set.main.ts` and their two
classes, which are rows of their own.

## Installing

Since `@nestjs/i18n` 1.0.1 (peer `^0.14.0 || ^0.15.0`) the NestJS application uses
class-validator 0.15.1 like the rest of the repository (2026-12-25). Up to 0.0.3:
`@nestjs/i18n` 0.0.3 had the optional peer `class-validator ^0.14.0`; the repository uses
class-validator 0.15.1, and `npm install` stopped with `ERESOLVE`. The NestJS application of this
topic therefore depended on class-validator `^0.14.4`, a copy of its own.

## Where NestJS is ahead or equal

- Ahead: a fallback language without an extra package; plain Leyyo mails `greeting`, `body`,
  `footer` to a German customer (nvl-t606) and `footer` to a Turkish one (nvl-t605), each with a
  warning in its log since `@leyyo/template` 2.0.18.
- Ahead: the list of failed mails keeps the last error's text, for a refused address the text of
  the SMTP answer next to the reason `rejected`; Leyyo's keeps the name of the error's class
  (nvl-t609, nvl-t610; for a refused address since `@leyyo/queue-pgboss` 2.0.45, no reason on
  2.0.44).
- Equal since `@leyyo/queue-pgboss` 2.0.55: a worker killed while sending is replaced on the
  defaults, NestJS when its lease of 30 seconds ends, Leyyo when its heartbeat of 30 seconds is
  missed; up to 2.0.54 Leyyo needed `QUEUE_PGBOSS_HEARTBEAT_SECONDS`, otherwise the job waited for
  its timeout of 15 minutes (nvl-t612, run on the defaults on 2026-12-27).
- Ahead in the parts, equal in the outcome: one store. Leyyo's job crosses two (the outbox table,
  then pg-boss), and a relay that dies between its add and its delete adds the job a second time
  a minute later; a third table of the queue (`leyyo_event`) is what lets the worker drop that
  copy (nvl-t619, see "Equal").
- Equal since `@leyyo/outbox` 2.0.6: the outbox table exists before the server listens (finding
  11; 48 of 48 starts by hand answered 201 on 2026-12-24).
- Equal: the request does not wait for the mail (nvl-t602); the English and the Turkish mail
  (nvl-t603, nvl-t604); the name escaped in the body (nvl-t607); two failures retried, the mail sent
  on the third try (nvl-t608); four tries and a list of the failed mails over a few lines of code,
  and a log line that says the mail is given up (nvl-t609; NestJS was ahead on the line up to
  `@leyyo/queue` 2.0.64, whose last line read `"attempt":4,"isFinal":false` like the ones before
  it); the mail of a killed web process sent later (nvl-t611); two copies after a dropped
  connection, with one `Message-ID` since `@leyyo/email` 0.1.36 (nvl-t613); a text part beside the
  HTML since 0.1.37 (nvl-t603); an invalid address refused (nvl-t614); a wrong SMTP port found only at the
  first mail (nvl-t615); the customer and the mail written in one transaction, and nothing saved
  when that write fails (nvl-t617; NestJS was ahead up to `@leyyo/queue` 2.0.66, which had no
  outbox: the customer was saved, the request answered 503 and no mail followed); the outbox table
  made at the start outside production and by a command of the package in production, and a
  missing table in production stops the start with the command to run (nvl-t620; NestJS was ahead
  up to `@leyyo/outbox` 2.0.4, which started, answered 500 to every sign-up and warned once a
  second); a missing translation of one language is logged with the text and the language
  (nvl-t605; NestJS was ahead up to `@leyyo/template` 2.0.17, which logged nothing); a permanent
  SMTP refusal ends after one try (nvl-t610; NestJS was ahead up to `@leyyo/queue` 2.0.71, which
  tried a `550` four times; NestJS does it by five lines of its documented handler, Leyyo by the
  status of the error class); the mail leaves within tens of milliseconds of the 201 (nvl-t618:
  6 to 13 ms on NestJS, 7 to 44 ms on Leyyo with the outbox, 7 to 26 ms adding directly, one run
  on a busy machine; NestJS was ahead up to `@leyyo/outbox` 2.0.6, whose relay read the outbox
  once a second: 32 to 900 ms); one mail after a relay died between its add and its delete
  (nvl-t619; NestJS, which has no second store to cross, was ahead up to `@leyyo/queue` 2.0.72,
  whose worker ran both jobs: two mails).
- Leyyo ahead: fewer lines (192 against 215, two of them for one `Message-ID` over the tries since
  2026-12-26; 191 with the queue's own outbox of 2.0.67); the retry
  limit of four is its default, where NestJS needed a `retry` option for the same run; a worker
  method without a known output stops the start; a forgotten outbox line is warned about in
  development and refused in production (nvl-t621); a language without texts is warned about per
  text, where NestJS mails its default language without a line (nvl-t606, since `@leyyo/template`
  2.0.18; the plain Leyyo row mails the default language too since `@leyyo/common-i18n` 2.0.63).

## Findings against Leyyo

1. Fixed in `@leyyo/common-i18n` 2.0.63 (nvl-1043): a missing translation was mailed as its key,
   `<p>footer</p>` (nvl-t605), and for a language without texts the whole mail was keys,
   `<h1>greeting</h1><p>body</p><p>footer</p>` (nvl-t606). `texts.show` now gives the text of the
   default language before the key, as NestJS does, and still warns once per text and language in
   a process (`a text is missing in the language of the call`, with the key, the language, the
   file to add it to and `shownIn: en`), on both rows. Up to `@leyyo/template` 2.0.17 no line was
   logged. The subject is read with `texts.show` too since 2026-12-26, so it is warned about the
   same way; with `texts.find` it had its own English text in the worker (`?? 'Welcome to Velo'`).
2. Fixed in `@leyyo/queue` 2.0.65: the last failed try is logged as `a job failed and is not tried
again` with `"attempt":4,"isFinal":true` (nvl-t609, nvl-t616; with `"attempt":1` for the refused
   address of nvl-t610 since 2.0.72). Up to 2.0.64 it read
   `a job failed` with `"isFinal":false`, and no line said the job was given up.
3. Fixed in `@leyyo/queue` 2.0.72: `leyyo.email.EmailRejectedError` (`550 5.1.1 No such user
here`) ends the tries of its job at the first one (nvl-t610), as every error of a client status
   other than 408, 409, 423, 425 and 429 does, and the queue README says how a handler ends the
   tries of its own case. Up to 2.0.71 it was retried like a temporary failure, four tries. Fixed
   in `@leyyo/queue-pgboss` 2.0.45: the job is in `listFailed` with the name of the error's class
   as its `reason`, as the README of the queue lists it; on 2.0.44 it had none, and the sample's
   route, which writes `j.reason ?? ''` into a `leyyo.core.PlainText`, answered 500 for the list
   on `@leyyo/core` 2.0.176 (an empty text is taken on output since 2.0.180).
4. Fixed in `@leyyo/email` 0.1.36 and 0.1.37 (nvl-1043): a retried mail got a new `Message-ID` on
   each try, so two delivered copies could not be matched (nvl-t613), and a mail of HTML had no
   text part (nvl-t603). The worker now gives `idempotencyKey` (one line, as NestJS gives
   `idempotencyKey`), and a message with HTML only gets a text part written from it, the same
   text NestJS sends (`text: false` sends the HTML alone).
5. Fixed in `@leyyo/queue-pgboss` 2.0.55: the heartbeat is on by default (30 seconds), so a job
   of a killed worker is sent by another one on the defaults. Up to 2.0.54 it waited for
   `QUEUE_PGBOSS_JOB_TIMEOUT_MS` (15 minutes), and the suite passed only with
   `QUEUE_PGBOSS_HEARTBEAT_SECONDS=10` (nvl-t612).
6. With `@leyyo/i18n-locale`, `callLanguage.set('de')` in a worker throws
   `leyyo.core.DeveloperError` (`leyyo.core.language.invalid`, "Not a language the service accepts:
   de"); the job is tried four times, given up, and the customer gets no mail (nvl-t616). Since
   `@leyyo/core` 2.0.227 a worker calls `callLanguage.prefer(data.language)`: the accepted tag,
   else the nearest one, else none, and it never throws for the tag; the sample's worker does
   (it called `languagePolicy.negotiate` and then `set` before). `set` stays strict for a tag
   that code has checked, so the worker of the row "language set directly" still fails.
7. Fixed in the README of `@leyyo/queue` 2.0.65, whose worker sample has `@Output('undefined')`
   (read, not run). The sample up to 2.0.64 (`@OnJob`, `@Input`, a method returning
   `Promise<void>`) did not start: `leyyo.core.handler.untyped-output`, "The output of
   WelcomeMailWorker.send is unknown; nothing would whitelist it".
8. Fixed in `@leyyo/queue` 2.0.67, rebuilt in 2.0.69: the customer and the job are saved together,
   the job in the outbox of `@leyyo/outbox` (`OutboxSql...attach()`, `add(..., { tx })`); with the
   queue unreachable the request answers 201 and the mail is sent once a process reaches the queue
   (nvl-t617). Up to 2.0.66 the request answered 503 `leyyo.core.ServiceUnavailableError` and the
   customer existed without a mail; the application written that way still does (nvl-t617, the row
   "job added directly"). Its logged error names the queue, `leyyo.queue.QueueUnavailableError`
   with `leyyo.sql.SqlUnavailableError` as its cause.
9. The README of `@leyyo/template` has no sample of a render outside a request (a worker); the way
   used here, `TemplateMustache.create().attach()` and `render` on the result, was found in a
   comment of the source.
10. The queue README shows the dispatcher but not its caller. An object literal as the job's data
    fails the repository's lint (`@typescript-eslint/no-unsafe-class-instance-assignment`: "This
    object literal is used where an instance of class `WelcomeMailInput` is expected"); the
    controller builds the instance field by field.

11. Fixed since `@leyyo/outbox` 2.0.6, where the stores open with the checks of the start
    (`@OnVerify`), before any port is opened: the start makes `leyyo_outbox` before the server
    listens. Measured again on 2026-12-24 (`@leyyo/outbox` 2.0.15 with `@leyyo/outbox-sql`, the
    lock of this repository): one sign-up sent the moment the server listened, on an empty schema,
    answered 201 in 48 of 48 starts (by hand, not in the suite). Up to 2.0.5 the server listened
    about 20 ms before `outbox started`, and 17 of 48 such starts answered 500. The suite still
    waits for the table before it signs up.
12. Narrower since `@leyyo/outbox-sql` 0.1.5: the outbox table has no schema, and one name for
    every application (`leyyo_outbox`; another by `configure({ sql, table })` or, new,
    `OUTBOX_SQL_TABLE`, and the name takes no dot). Its rows are told apart by the name of the
    outbox, `main` by default, and since 0.1.5 by the application that wrote them (the column
    `service`, the package name without its scope), which a relay claims only its own of. Up to
    0.1.4 two applications with an outbox `main` in one database would have claimed each other's
    rows and added them to their own queue connection `main`. Both read in the README and the
    source, not run; the suite gives every row a `search_path` of its own.
13. Fixed in `@leyyo/outbox` 2.0.7: the mail no longer waits for the relay (nvl-t618: 7 to 44 ms
    where the direct add took 7 to 26 ms and NestJS 6 to 13 ms). A write wakes the relay of its
    process after the commit, and on PostgreSQL a `NOTIFY` wakes the relays of the others. Up to
    2.0.6 the relay of the SQL store read the table every `intervalMs` and the mail left up to a
    second after the 201 (32 to 900 ms).
14. Fixed in `@leyyo/outbox` 2.0.5 with `@leyyo/outbox-sql` 0.1.4: in production the table is not
    made at the start, and a process without it does not start; its last line is `application
start failed` with `leyyo.outbox.missing-table`, which names `leyyo run core.schema`
    (nvl-t620). Up to 2.0.4 it started, logged `outbox started` and `application started`, then
    answered 500 to every sign-up while the relay logged `outbox round failed` at `warn` every
    second. Fixed in 2.0.6: the table is asked for before the port opens, so the log has no
    `http server listening` (nvl-t620; on 2.0.5 the server listened a few milliseconds before
    the start failed). `leyyo run core.schema --dry-run`
    printed `outbox --dry-run: nothing changed` while the table was missing (seen by hand with
    `@leyyo/outbox` 2.0.2, not run again); the run without the flag printed `outbox: ensured` and
    made it (nvl-t620). Since `@leyyo/outbox-sql` 0.1.5 the message reads "missing or outdated".
15. Fixed in `@leyyo/queue` 2.0.73: a job can still reach the queue twice (nvl-t619), and the
    worker drops the copy by its `event-id` header, with one line at `info`: one mail. The events
    are kept in the table `leyyo_event` of the queue's schema for 24 hours (`eventWindowMs`). Up
    to 2.0.72 nothing dropped the copy: the customer got two mails, a minute apart, and the queue
    README left the drop to the handler and showed no code for it.
16. The outbox moved twice in three days: `.outbox({ sql })` of `@leyyo/queue` 2.0.67 was
    deprecated in 2.0.69 and removed in 2.0.70, all patch releases; the sample of 2.0.67 stopped
    compiling (TS2345 on `.outbox({ sql: 'main' })`). Neither the README nor the changelog says
    what happens to jobs still waiting in `leyyo_queue_outbox` at the upgrade; no code of 2.0.70
    names that table (read, not run).

## Left as it is, on purpose

- **The job crosses the outbox, then the queue.** On both sides the customer and the job are
  written in one transaction. NestJS runs the mail from the outbox row itself (`@nestjs/outbox`,
  one store); Leyyo's outbox only delivers the job, and the queue runs it (`@leyyo/outbox`, then
  pg-boss): the tries, the failed list and the workers are the queue's, the same as for a job
  added without an outbox, and the queue can be another one (Kafka, NATS) without a change to the
  code that signs up. The cost is a second hop and the copy of the next point.
- **A copy is dropped by the worker, not prevented by the relay.** A relay that dies between its
  add and its delete adds the job again when its lease of 60 seconds ends; both copies carry one
  `event-id`, and the worker drops the second against the table `leyyo_event` (nvl-t619). Taking
  the row and adding the job in one transaction would need the queue in the same database, which
  is what the outbox is there not to need.

## Not measured

- The community row: `@nestjs-modules/mailer` with a pg-boss worker written by hand. The documented
  NestJS stack covers the scenario on PostgreSQL, and the row was not built.
- `@nestjs/bullmq`, on Redis or on the PostgreSQL backend of BullMQ that the queues chapter names.
- Leyyo's default wait for a killed worker's job (15 minutes) and NestJS's default of 20 attempts
  with a backoff up to five minutes: both read in the documentation, not run.
- A process killed between the commit of the customer and the relay's add to the queue; nvl-t617
  keeps the queue unreachable instead and lets a second process deliver, and nvl-t619 kills the
  relay after its add. A job the relay parks after `maxAttempts`, the outbox on MySQL and SQLite,
  a smaller `intervalMs` or `leaseMs`, a copy that arrives after `eventWindowMs` or while the first
  job still runs, `eventWindowMs: 0`, a process that only relays (woken by the `NOTIFY` of
  another), a table of `@leyyo/outbox-sql` 0.1.4 without the column `service`, and the outbox of
  `@leyyo/entity` were not tried.
- The relay of the queue's own outbox table (`@leyyo/queue` 2.0.67 and 2.0.68) was not timed before
  it was removed, so nvl-t618 has no "before" of it; the polling relay of `@leyyo/outbox` up to 2.0.6
  is the one it has.
- NestJS in production with its migrations applied, a NestJS consumer that sees a message twice,
  and a NestJS module without a store.
- Putting a failed mail back (`retryFailed` of the queue, the requeue of `OutboxDeadLetters`).
- A wrong template name, a broken template, attachments, TLS and SMTP authentication (the fake
  server speaks neither).
- Timings. The machine ran other suites at the same time.
