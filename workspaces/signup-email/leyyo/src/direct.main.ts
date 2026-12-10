// The application as it was before the outbox of `@leyyo/queue` 2.0.67: `POST /customers` writes
// the customer, then adds the job to the queue itself, two writes on two connections. Kept as the
// "before" row; nvl-t617 and nvl-t618 run it.
import './shop/guard.ts';
import '@leyyo/common-i18n';
import './shop/app-setup.service.ts';
import './shop/mail-templates.ts';
import './customers/direct-customers.controller.ts';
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
