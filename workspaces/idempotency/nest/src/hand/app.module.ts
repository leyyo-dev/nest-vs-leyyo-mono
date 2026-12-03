import { Module } from '@nestjs/common';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { HandChargesController } from './charges.controller.ts';
import { IdempotencyInterceptor } from './idempotency.interceptor.ts';

/** The row "written by hand": no package, one interceptor of the application. */
@Module({
  controllers: [HandChargesController, LedgerController],
  providers: [LedgerService, IdempotencyInterceptor],
})
export class HandAppModule {}
