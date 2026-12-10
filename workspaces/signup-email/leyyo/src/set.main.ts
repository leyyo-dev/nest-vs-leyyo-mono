// The application with `@leyyo/i18n-locale` attached and the worker that sets the stored language
// as it is: a customer whose language the shop does not write in fails the job.
import './shop/guard.ts';
import '@leyyo/common-i18n';
import './shop/app-setup.service.ts';
import './shop/mail-templates.ts';
import './customers/customers.controller.ts';
import './customers/failed-mails.controller.ts';
import './customers/set-language-mail.worker.ts';
import { lifecycle } from '@leyyo/core';
import { EMAIL_SMTP_CONFIG, EmailSmtp } from '@leyyo/email-smtp';
import { locales } from '@leyyo/i18n-locale';
import { OutboxSql } from '@leyyo/outbox-sql';
import { QUEUE_PGBOSS_CONFIG, QueuePgboss } from '@leyyo/queue-pgboss';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

locales.configure({ allowed: ['en', 'tr'] });
locales.attach();
SqlPostgres.configure(SQL_POSTGRES_CONFIG);
OutboxSql.create().configure({ sql: 'main' }).attach();
QueuePgboss.configure(QUEUE_PGBOSS_CONFIG);
EmailSmtp.configure(EMAIL_SMTP_CONFIG);

await lifecycle.start();
