import { Idempotent } from '@leyyo/caller-idempotency';
import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { ChargeRecord } from '../shop/charge-record.ts';
import { ChargeDto, ChargeInput } from '../shop/charge.dto.ts';
import { Ledger } from '../shop/ledger.ts';

/** The payments of the shop, each route idempotent by the `Idempotency-Key` header. */
@Controller()
@Public()
export class ChargesController {
  @Inject(Ledger)
  private accessor _ledger!: Ledger;

  /** Charges the card for an order; a key is optional. */
  @Post('/charges')
  @Idempotent()
  @Input(ChargeInput)
  @Output(ChargeDto)
  charge(input: ChargeInput): Promise<ChargeRecord> {
    return this._ledger.charge(input.orderId, input.amountCents);
  }

  /** Charges the card for an order; refused without a key. */
  @Post('/payments')
  @Idempotent({ required: true })
  @Input(ChargeInput)
  @Output(ChargeDto)
  pay(input: ChargeInput): Promise<ChargeRecord> {
    return this._ledger.charge(input.orderId, input.amountCents);
  }

  /**
   * Charges the card for an order and keeps a 5xx too: a failure after the charge is answered
   * again, never charged twice (nvl-1041).
   */
  @Post('/charges/kept')
  @Idempotent({ keepServerErrors: true })
  @Input(ChargeInput)
  @Output(ChargeDto)
  chargeKept(input: ChargeInput): Promise<ChargeRecord> {
    return this._ledger.charge(input.orderId, input.amountCents);
  }

  /** Pays an order back; a key is optional. */
  @Post('/refunds')
  @Idempotent()
  @Input(ChargeInput)
  @Output(ChargeDto)
  refund(input: ChargeInput): ChargeRecord {
    return this._ledger.refund(input.orderId, input.amountCents);
  }
}
