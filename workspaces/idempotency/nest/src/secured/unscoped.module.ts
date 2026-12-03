import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { JwtModule } from '@nestjs/jwt';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { SecuredChargesController } from './charges.controller.ts';

/** Signed-in callers, with the `scope` option forgotten. */
@Module({
  imports: [
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    IdempotencyModule.forRoot(),
  ],
  controllers: [SecuredChargesController, LedgerController],
  providers: [LedgerService],
})
export class UnscopedAppModule {}
