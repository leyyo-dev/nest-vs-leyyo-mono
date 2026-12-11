import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { ChargesController } from './charges.controller.ts';

/**
 * The row "as documented": `IdempotencyModule.forRoot()` once, `@Idempotent()` on the routes, the
 * records in the default in-memory store. `IDEMPOTENCY_TTL_MS` sets how long a result is replayed
 * (the module reads no environment itself; 24 hours is its default), and `IDEMPOTENCY_IN_MEMORY=true`
 * sets `allowInMemoryStorage`, the option that lets the in-memory store run under
 * `NODE_ENV=production`.
 */
@Module({
  imports: [
    IdempotencyModule.forRoot({
      ttl: Number(process.env['IDEMPOTENCY_TTL_MS'] ?? 86_400_000),
      allowInMemoryStorage: process.env['IDEMPOTENCY_IN_MEMORY'] === 'true',
    }),
  ],
  controllers: [ChargesController, LedgerController],
  providers: [LedgerService],
})
export class AppModule {}
