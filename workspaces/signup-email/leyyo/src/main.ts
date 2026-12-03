// The entry point: `POST /customers` writes the customer, adds a job to the queue `customers.send-welcome` and answers;
// the worker of the same image renders the welcome e-mail in the customer's language and sends it
// by SMTP. The queue is pg-boss on PostgreSQL (`QUEUE_PGBOSS_*`, else `SQL_POSTGRES_*`), the
// sender `EMAIL_SMTP_*`. A web pod that only adds jobs runs this entry with `QUEUE_LISTENERS=off`.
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
