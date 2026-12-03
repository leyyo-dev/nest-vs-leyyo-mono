import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { I18nModule, JsonI18nLoader } from '@nestjs/i18n';
import { FileTemplateEngine, MailModule, SmtpTransport } from '@nestjs/mail';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromTypeOrm, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Customer } from './customers/customer.entity.ts';
import { CustomersController } from './customers/customers.controller.ts';
import { CustomersService } from './customers/customers.service.ts';
import { ENV } from './env.ts';
import { FailedMailsController } from './mail/failed-mails.controller.ts';
import { WelcomeEmailHandler } from './mail/welcome-email.handler.ts';
import { WelcomeMail } from './mail/welcome.mail.ts';

const ASSETS = join(import.meta.dirname, 'assets');

/** The sign-up of the shop and its welcome e-mail, sent through the transactional outbox. */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...ENV.database,
      entities: [Customer],
    }),
    I18nModule.forRoot({
      defaultLocale: 'en',
      supportedLocales: ['en', 'tr'],
      loader: new JsonI18nLoader({ path: join(ASSETS, 'i18n') }),
    }),
    MailModule.forRoot({
      transport: new SmtpTransport(ENV.smtp),
      templates: new FileTemplateEngine({ dir: join(ASSETS, 'templates') }),
      from: ENV.from,
    }),
    OutboxModule.forRoot({
      relay: { enabled: ENV.isRelay },
      retry: { attempts: 4, backoff: { delay: '1s', maxDelay: '1s' } },
    }),
  ],
  controllers: [CustomersController, FailedMailsController],
  providers: [
    CustomersService,
    WelcomeMail,
    WelcomeEmailHandler,
    {
      provide: PostgresOutboxStore,
      inject: [DataSource, OutboxStorage],
      useFactory: (dataSource: DataSource, storage: OutboxStorage) =>
        new PostgresOutboxStore(
          { executor: fromTypeOrm(dataSource), schema: ENV.outboxSchema },
          storage,
        ),
    },
  ],
})
export class AppModule {}
