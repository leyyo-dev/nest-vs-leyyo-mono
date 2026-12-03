import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { JwtModule } from '@nestjs/jwt';
import { LedgerController } from '../shop/ledger.controller.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { SecuredChargesController } from './charges.controller.ts';
import type { ShopRequest } from './shop-user.ts';

/** Signed-in callers, with the `scope` of the documentation: a namespace of keys per user. */
@Module({
  imports: [
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    IdempotencyModule.forRoot({ scope: (req: ShopRequest) => req.user?.sub }),
  ],
  controllers: [SecuredChargesController, LedgerController],
  providers: [LedgerService],
})
export class ScopedAppModule {}
