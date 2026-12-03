import { Body, Controller, Post, UseInterceptors } from '@nestjs/common';
import { ChargeDto } from '../shop/charge.dto.ts';
import type { Charge } from '../shop/charge.ts';
import { LedgerService } from '../shop/ledger.service.ts';
import { IdempotencyInterceptor } from './idempotency.interceptor.ts';

/** The payments of the shop behind the hand-written interceptor. */
@Controller()
@UseInterceptors(IdempotencyInterceptor)
export class HandChargesController {
  constructor(private readonly ledgerService: LedgerService) {}

  /** Charges the card for an order. */
  @Post('charges')
  charge(@Body() dto: ChargeDto): Promise<Charge> {
    return this.ledgerService.charge(dto.orderId, dto.amountCents);
  }

  /** Pays an order back. */
  @Post('refunds')
  refund(@Body() dto: ChargeDto): Charge {
    return this.ledgerService.refund(dto.orderId, dto.amountCents);
  }
}
