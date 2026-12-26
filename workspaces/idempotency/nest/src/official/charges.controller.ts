import { Body, Controller, Post } from '@nestjs/common';
import { Idempotent } from '@nestjs/idempotency';
import { ChargeDto } from '../shop/charge.dto.ts';
import type { Charge } from '../shop/charge.ts';
import { LedgerService } from '../shop/ledger.service.ts';

/** The payments of the shop, each route idempotent by the `Idempotency-Key` header. */
@Controller()
export class ChargesController {
  constructor(private readonly ledgerService: LedgerService) {}

  /** Charges the card for an order; a key is optional. */
  @Post('charges')
  @Idempotent()
  charge(@Body() dto: ChargeDto): Promise<Charge> {
    return this.ledgerService.charge(dto.orderId, dto.amountCents);
  }

  /** Charges the card for an order; refused without a key. */
  @Post('payments')
  @Idempotent({ required: true })
  pay(@Body() dto: ChargeDto): Promise<Charge> {
    return this.ledgerService.charge(dto.orderId, dto.amountCents);
  }

  /**
   * Charges the card for an order and keeps a 5xx too: a failure after the charge is answered
   * again, never charged twice (nvl-1041).
   */
  @Post('charges/kept')
  @Idempotent({ storeIf: () => true })
  chargeKept(@Body() dto: ChargeDto): Promise<Charge> {
    return this.ledgerService.charge(dto.orderId, dto.amountCents);
  }

  /** Pays an order back; a key is optional. */
  @Post('refunds')
  @Idempotent()
  refund(@Body() dto: ChargeDto): Charge {
    return this.ledgerService.refund(dto.orderId, dto.amountCents);
  }
}
