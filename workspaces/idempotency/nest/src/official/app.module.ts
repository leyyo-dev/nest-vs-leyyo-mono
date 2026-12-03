import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { ChargesController } from './charges.controller.ts';

/**
 * The row "as documented": `IdempotencyModule.forRoot()` once, `@Idempotent()` on the routes, the
 * records in the default in-memory store. `IDEMPOTENCY_TTL_MS` sets how long a result is replayed
 * (the module reads no environment itself; 24 hours is its default).
 */
@Module({
  imports: [
    IdempotencyModule.forRoot({ ttl: Number(process.env['IDEMPOTENCY_TTL_MS'] ?? 86_400_000) }),
  ],
  controllers: [ChargesController, LedgerController],
  providers: [LedgerService],
})
export class AppModule {}
