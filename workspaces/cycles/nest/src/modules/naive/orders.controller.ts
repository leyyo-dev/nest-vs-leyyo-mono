import { Controller, Get, Param } from '@nestjs/common';
import type { Receipt } from '../../shop/order-data.ts';
import { OrdersService } from './orders.service.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders of the web shop over HTTP. */
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
  ) {}

  /** The receipt of an order. */
  @Get(':id/receipt')
  receipt(@Param('id') id: string): Receipt {
    return {
      id,
      totalCents: this.orders.totalOf(id),
      isPaid: this.payments.isPaid(id),
    };
  }
}
