import { Controller, Get, Param } from '@nestjs/common';
import type { Receipt } from '../../shop/order-data.ts';
import { OrderLedger } from './order-ledger.ts';

/** The orders of the web shop over HTTP. */
@Controller('orders')
export class OrdersController {
  constructor(private readonly ledger: OrderLedger) {}

  /** The receipt of an order. */
  @Get(':id/receipt')
  receipt(@Param('id') id: string): Receipt {
    return this.ledger.receiptOf(id);
  }
}
