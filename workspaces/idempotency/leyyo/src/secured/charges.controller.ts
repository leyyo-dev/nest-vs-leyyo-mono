import { Idempotent } from '@leyyo/caller-idempotency';
import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import type { ChargeRecord } from '../shop/charge-record.ts';
import { ChargeDto, ChargeInput } from '../shop/charge.dto.ts';
import { Ledger } from '../shop/ledger.ts';

/** The charges of signed-in customers: the same `@Idempotent()`, nothing about the user. */
@Controller()
export class SecuredChargesController {
  @Inject(Ledger)
  private accessor _ledger!: Ledger;

  /** Charges the card of the signed-in customer for an order. */
  @Post('/charges')
  @Idempotent()
  @Input(ChargeInput)
  @Output(ChargeDto)
  charge(input: ChargeInput): Promise<ChargeRecord> {
    return this._ledger.charge(input.orderId, input.amountCents);
  }
}
