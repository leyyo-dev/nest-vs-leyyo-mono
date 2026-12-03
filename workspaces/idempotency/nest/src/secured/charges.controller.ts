import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Idempotent } from '@nestjs/idempotency';
import { ChargeDto } from '../shop/charge.dto.ts';
import type { Charge } from '../shop/charge.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { AuthGuard } from './auth.guard.ts';

/** The charges of signed-in customers. */
@Controller()
@UseGuards(AuthGuard)
export class SecuredChargesController {
  constructor(private readonly ledgerService: LedgerService) {}

  /** Charges the card of the signed-in customer for an order. */
  @Post('charges')
  @Idempotent()
  charge(@Body() dto: ChargeDto): Promise<Charge> {
    return this.ledgerService.charge(dto.orderId, dto.amountCents);
  }
}
