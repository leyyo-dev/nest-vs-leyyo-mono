// The application with the line of the outbox forgotten: no `OutboxSql...attach()`, while the
// controller still adds the job with `{ tx }`. `@leyyo/outbox` then keeps the job in the memory of
// the process (allowed in `development` and `test` only). Only nvl-t621 runs it.
import './shop/guard.ts';
import '@leyyo/common-i18n';
import './shop/app-setup.service.ts';
import './shop/mail-templates.ts';
import './customers/customers.controller.ts';
import './customers/failed-mails.controller.ts';
import './customers/welcome-mail.worker.ts';
import { lifecycle } from '@leyyo/core';
import { EMAIL_SMTP_CONFIG, EmailSmtp } from '@leyyo/email-smtp';
import { QUEUE_PGBOSS_CONFIG, QueuePgboss } from '@leyyo/queue-pgboss';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.configure(SQL_POSTGRES_CONFIG);
QueuePgboss.configure(QUEUE_PGBOSS_CONFIG);
EmailSmtp.configure(EMAIL_SMTP_CONFIG);

await lifecycle.start();
