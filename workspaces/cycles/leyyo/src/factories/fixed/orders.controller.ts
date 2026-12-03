import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { Receipt } from '../../shop/order-data.ts';
import { OrderIdDto, ReceiptDto } from '../../shop/receipt.dto.ts';
import { OrderLedger } from './order-ledger.ts';

/** The orders of the web shop over HTTP. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(OrderLedger)
  private accessor _ledger!: OrderLedger;

  /** The receipt of an order. */
  @Get('/:id/receipt')
  @Input(OrderIdDto)
  @Output(ReceiptDto)
  receipt(input: OrderIdDto): Receipt {
    return this._ledger.receiptOf(input.id);
  }
}
