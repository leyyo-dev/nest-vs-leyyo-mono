import { Module } from '@nestjs/common';
import { SmtpMailer } from './smtp-mailer.ts';
import { TypeOnlyReceiptsController } from './type-only-receipts.controller.ts';

/** The receipts, with the mailer provided by its class. */
@Module({ controllers: [TypeOnlyReceiptsController], providers: [SmtpMailer] })
export class TypeOnlyReceiptsModule {}
