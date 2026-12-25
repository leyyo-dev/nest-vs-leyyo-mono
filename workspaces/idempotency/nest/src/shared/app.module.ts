import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { ChargesController } from '../official/charges.controller.ts';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { PostgresIdempotencyStore } from './postgres-idempotency.store.ts';

/**
 * The documented row for a service of several pods: the same module and routes, the records in a
 * store of the application's own on PostgreSQL, registered with `IdempotencyStorage` (nvl-t1133).
 */
@Module({
  imports: [IdempotencyModule.forRoot()],
  controllers: [ChargesController, LedgerController],
  providers: [LedgerService, PostgresIdempotencyStore],
})
export class SharedAppModule {}
